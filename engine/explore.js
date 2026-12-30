import { UMAP } from "umap-js";
import { cutoff } from "./search.js";
import { exploration as cfg } from "./config.js";

import { cluster, cosine } from "./communities.js";
import { topics, nameTopics } from "./topics.js";
function project(points) {
  if (points.length === 1) return [[0.5, 0.5]];
  if (points.length < 5)
    return points.map((_, i) => [
      0.5 + 0.29 * Math.cos((i * 2 * Math.PI) / points.length),
      0.5 + 0.29 * Math.sin((i * 2 * Math.PI) / points.length),
    ]);
  let seed = cfg.seed;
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

export function atlas(rows, vectors, projectMap = true) {
  const docs = rows
    .filter((r) => vectors.has(r.id))
    .sort((a, b) => a.id - b.id);
  const points = docs.map((r) => vectors.get(r.id));
  const groups = cluster(points);
  const labels = topics(docs, points, groups);
  nameTopics(labels);
  const map = docs.map((r, i) => {
    const group = groups[i],
      label = labels.get(group);
    return {
      id: r.id,
      name: r.name,
      group,
      topic: label?.name ?? cfg.outliers,
      terms: label?.terms ?? [],
      coverage: label?.coverage,
      representative: label?.representative,
      similarity: label ? cosine(points[i], label.center) : null,
      cohesion: label?.cohesion,
    };
  });
  if (projectMap && map.length) layout(map, vectors);
  return { map, labels };
}

export function layout(map, vectors) {
  const xy = project(map.map((p) => vectors.get(p.id)));
  map.forEach((p, i) => {
    [p.x, p.y] = xy[i];
  });
}

export async function semanticLabels({ map, labels }, encode, cache) {
  const terms = new Set();
  for (const { candidates } of labels.values())
    for (const { term } of candidates) if (!cache.has(term)) terms.add(term);
  const pending = [...terms];
  for (let i = 0; i < pending.length; i += cfg.labelBatch) {
    const batch = pending.slice(i, i + cfg.labelBatch);
    const vectors = await encode(batch);
    batch.forEach((term, j) => cache.set(term, vectors[j]));
  }
  nameTopics(labels, cache);
  for (const p of map) {
    const label = labels.get(p.group);
    if (label)
      Object.assign(p, {
        topic: label.name,
        terms: label.terms,
        coverage: label.coverage,
      });
  }
}

// Filter membership without recalculating the library's clusters or centroids.
export function clusterView(items, map, view) {
  const ids = new Set(items.map((r) => r.id));
  const points = map.filter((p) => ids.has(p.id));
  const groups = new Map();
  for (const p of points) {
    if (!groups.has(p.group))
      groups.set(p.group, {
        id: p.group,
        name: p.topic,
        coverage: p.coverage,
        representative: p.representative,
        scores: {},
        ids: [],
      });
    const group = groups.get(p.group);
    group.ids.push(p.id);
    if (p.similarity != null) group.scores[p.id] = p.similarity;
  }
  if (view === "Heatmap") {
    const heat = heatmap(items, points);
    for (const line of heat.lines)
      if (line.id >= 0) line.cluster = groups.get(line.id);
    return { heat };
  }
  return {
    points: view === "Galaxy" ? points : undefined,
    groups: [...groups.values()].sort(
      (a, b) =>
        Number(a.id < 0) - Number(b.id < 0) || b.ids.length - a.ids.length,
    ),
  };
}

export function heatmap(rows, points, now = new Date()) {
  const months = cfg.bands.map(([n]) => (n ? cutoff(n, now) : 0));
  const columns = months.map(() => []);
  const memberships = new Map(points.map((p) => [p.id, p]));
  const groups = new Map();
  for (const r of rows) {
    const point = memberships.get(r.id);
    const id = point?.group ?? -2;
    if (!groups.has(id))
      groups.set(id, {
        id,
        name: point?.topic ?? "Unclustered",
        count: 0,
        cells: months.map(() => []),
      });
    const row = groups.get(id);
    const band = months.findIndex((t) => r.pushed >= t);
    row.cells[band].push(r.id);
    columns[band].push(r.id);
    row.count++;
  }
  const lines = [...groups.values()].sort(
    (a, b) => Number(a.id === -1) - Number(b.id === -1) || b.count - a.count,
  );
  return {
    lines,
    columns,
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

// Reuse the graph's live scores, including after the user recenters.
export function graphRows(rows, graph, sort) {
  const scores = new Map(graph.nodes.map((n) => [n.id, n.score]));
  const center = rows.find((r) => r.id === graph.center.id);
  const rest = rows
    .filter((r) => r !== center)
    .map((r) => ({ ...r, centerScore: scores.get(r.id) }));
  if (sort === "center")
    rest.sort(
      (a, b) => (b.centerScore ?? -Infinity) - (a.centerScore ?? -Infinity),
    );
  return [center, ...rest];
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
