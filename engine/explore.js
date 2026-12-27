import { UMAP } from "umap-js";
import { cutoff } from "./search.js";
import { exploration as cfg } from "./config.js";

function cosine(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return Math.min(1, Math.max(-1, sum));
}

// Farthest-first seeds, then spherical k-means on full-size vectors.
export function partition(points, k) {
  if (!points.length) return [];
  let centers = [points[0]];
  const nearest = points.map(() => -Infinity);
  while (centers.length < k) {
    let best = 0;
    points.forEach((x, i) => {
      nearest[i] = Math.max(nearest[i], cosine(x, centers.at(-1)));
      if (nearest[i] < nearest[best]) best = i;
    });
    if (nearest[best] > 0.99999) break;
    centers.push(points[best]);
  }
  const membership = points.map(() => -1);
  for (let step = 0; step < cfg.iterations; step++) {
    const sums = centers.map(() => new Float64Array(points[0].length));
    let changed = false;
    points.forEach((x, i) => {
      let best = 0,
        score = -Infinity;
      centers.forEach((c, j) => {
        const s = cosine(x, c);
        if (s > score) {
          best = j;
          score = s;
        }
      });
      if (membership[i] !== best) changed = true;
      membership[i] = best;
      const sum = sums[best];
      for (let j = 0; j < x.length; j++) sum[j] += x[j];
    });
    if (!changed) break;
    centers = sums.map((s, i) => {
      const length = Math.hypot(...s);
      return length ? s.map((x) => x / length) : centers[i];
    });
  }
  return membership;
}
const stop = new Set(
  "the and for from into this with that are your repository github project tools open source using based library framework more you all code data".split(
    " ",
  ),
);
function describe(rows, groups) {
  const excluded = new Set([
    ...cfg.genericTerms,
    ...rows.flatMap((r) =>
      (r.language || "").toLowerCase().split(/[^a-z0-9]+/),
    ),
  ]);
  const global = new Map(),
    local = new Map();
  rows.forEach((r, i) => {
    const counts = local.get(groups[i]) || new Map();
    local.set(groups[i], counts);
    const words =
      r.description.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) || [];
    const topics = new Set(r.topics.map((t) => t.toLowerCase()));
    for (const w of new Set([...words, ...topics])) {
      if (
        w.length < 3 ||
        w.split(/[-_.]/).some((part) => excluded.has(part)) ||
        stop.has(w)
      )
        continue;
      global.set(w, (global.get(w) || 0) + 1);
      counts.set(w, (counts.get(w) || 0) + (topics.has(w) ? 2 : 1));
    }
  });
  return new Map(
    [...local].map(([group, counts]) => {
      const score = (w) =>
        counts.get(w) * Math.log(1 + rows.length / global.get(w));
      const terms = [...counts.keys()]
        .sort((a, b) => score(b) - score(a))
        .slice(0, 4);
      return [
        group,
        {
          name: terms.slice(0, 2).join(" · ") || "Cluster " + (group + 1),
          terms,
        },
      ];
    }),
  );
}

function project(points) {
  if (points.length === 1) return [[0.5, 0.5]];
  if (points.length < 5)
    return points.map((_, i) => [
      0.5 + 0.29 * Math.cos((i * 2 * Math.PI) / points.length),
      0.5 + 0.29 * Math.sin((i * 2 * Math.PI) / points.length),
    ]);
  let seed = 42;
  const layout = new UMAP({
    random: () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    nNeighbors: Math.min(cfg.neighbors, points.length - 1),
    nEpochs: cfg.epochs,
    distanceFn: (a, b) => 1 - cosine(a, b),
    minDist: 0.18,
  }).fit(points);
  for (const axis of [0, 1]) {
    const values = layout.map((p) => p[axis]),
      min = Math.min(...values),
      span = Math.max(...values) - min;
    layout.forEach((p) => (p[axis] = span ? (p[axis] - min) / span : 0.5));
  }
  return layout;
}

// Split oversized topics using their original vectors. Identical vectors
// cannot be separated by cosine distance, so keep their stable ID order.
export function cluster(points) {
  const initial = partition(
    points,
    Math.min(cfg.initialGroups, Math.ceil(Math.sqrt(points.length / 3))),
  );
  const pending = [];
  initial.forEach((g, i) => (pending[g] ??= []).push(i));
  const groups = new Array(points.length);
  let id = 0;
  for (const ids of pending) {
    if (!ids) continue;
    if (ids.length <= cfg.maxClusterSize) {
      for (const i of ids) groups[i] = id;
      id++;
      continue;
    }
    const split = partition(
      ids.map((i) => points[i]),
      2,
    );
    const parts = [[], []];
    ids.forEach((i, j) => parts[split[j]].push(i));
    if (parts.every((part) => part.length)) pending.push(...parts);
    else {
      const mid = Math.ceil(ids.length / 2);
      pending.push(ids.slice(0, mid), ids.slice(mid));
    }
  }
  return groups;
}

export function atlas(rows, vectors) {
  const docs = rows
    .filter((r) => vectors.has(r.id))
    .sort((a, b) => a.id - b.id);
  const points = docs.map((r) => vectors.get(r.id));
  const groups = cluster(points);
  const names = describe(docs, groups);
  const used = new Set();
  for (const [id, label] of names) {
    if (used.has(label.name)) label.name += " · " + (id + 1);
    used.add(label.name);
  }
  const xy = project(points);
  return docs.map((r, i) => ({
    id: r.id,
    name: r.name,
    group: groups[i],
    topic: names.get(groups[i]).name,
    terms: names.get(groups[i]).terms,
    x: xy[i][0],
    y: xy[i][1],
  }));
}

export function heatmap(rows, points, now = new Date()) {
  const months = cfg.bands.map(([n]) => (n ? cutoff(n, now) : 0));
  const memberships = new Map(points.map((p) => [p.id, p]));
  const groups = new Map();
  for (const r of rows) {
    const point = memberships.get(r.id);
    const id = point?.group ?? -1;
    if (!groups.has(id))
      groups.set(id, {
        id,
        name: point?.topic ?? "Unclustered",
        count: 0,
        cells: months.map(() => []),
      });
    const row = groups.get(id);
    row.cells[months.findIndex((t) => r.pushed >= t)].push(r.id);
    row.count++;
  }
  const lines = [...groups.values()].sort((a, b) => b.count - a.count);
  return {
    lines,
    max: Math.max(
      1,
      ...lines.flatMap((row) => row.cells.map((cell) => cell.length)),
    ),
  };
}

const brief = ({ id, name, stars, language, pushed, archived }) => ({
  id,
  name,
  stars,
  language,
  pushed,
  archived,
});
export function neighborhood(rows, vectors, focus) {
  const indexed = rows.filter((r) => vectors.has(r.id));
  const center = indexed.find((r) => r.id === focus) || indexed[0];
  if (!center) return null;
  const base = vectors.get(center.id);
  const nodes = indexed
    .filter((r) => r !== center)
    .map((r) => ({ ...brief(r), score: cosine(base, vectors.get(r.id)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, cfg.links);
  const edges = [];
  nodes.forEach((a, i) =>
    nodes.slice(0, i).forEach((b, j) => {
      const score = cosine(vectors.get(a.id), vectors.get(b.id));
      if (score >= cfg.edge) edges.push({ i, j, score });
    }),
  );
  return { center: brief(center), nodes, edges };
}

// Only retain high-scoring pairs. Bound the working set even for many identical descriptions.
export function overlaps(rows, vectors, threshold) {
  const indexed = rows.filter((r) => vectors.has(r.id));
  let pairs = [],
    total = 0;
  for (let i = 0; i < indexed.length; i++) {
    const a = indexed[i],
      v = vectors.get(a.id);
    for (let j = 0; j < i; j++) {
      const b = indexed[j],
        score = cosine(v, vectors.get(b.id));
      if (score < threshold) continue;
      total++;
      pairs.push({ a: brief(a), b: brief(b), score });
      if (pairs.length >= cfg.maxPairs * 2)
        pairs = pairs.sort((a, b) => b.score - a.score).slice(0, cfg.maxPairs);
    }
  }
  return {
    total,
    pairs: pairs.sort((a, b) => b.score - a.score).slice(0, cfg.maxPairs),
  };
}
