import { Graph, leiden } from "leiden-ts";
import { exploration } from "./config.js";

export function cosine(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return Math.max(-1, Math.min(1, dot));
}

export function centroid(points) {
  const sum = new Float64Array(points[0].length);
  for (const v of points) for (let j = 0; j < v.length; j++) sum[j] += v[j];
  const norm = Math.hypot(...sum) || 1;
  return sum.map((x) => x / norm);
}

// Keep reciprocal neighbors so a generic hub cannot attract every project.
function graphEdges(points, cfg) {
  const near = points.map(() => []);
  function add(i, j, s) {
    const list = near[i];
    // Break ties by proximity in stable ID order so identical vectors retain mutual links.
    const compare = ([a, x], [b, y]) =>
      y - x || Math.abs(i - a) - Math.abs(i - b) || a - b;
    if (
      list.length === cfg.communityNeighbors &&
      compare([j, s], list.at(-1)) >= 0
    )
      return;
    list.push([j, s]);
    list.sort(compare);
    if (list.length > cfg.communityNeighbors) list.pop();
  }
  for (let i = 0; i < points.length; i++)
    for (let j = 0; j < i; j++) {
      const score = cosine(points[i], points[j]);
      if (score >= cfg.communityEdge) {
        add(i, j, score);
        add(j, i, score);
      }
    }
  const edges = [];
  near.forEach((list, i) => {
    for (const [j, score] of list)
      if (i < j && near[j].some(([k]) => k === i))
        edges.push([i, j, score ** 2]);
  });
  return edges;
}

// Excluding the candidate from the centroid avoids inflating a weak fit.
function core(ids, points, neighbors, cfg) {
  while (ids.length >= cfg.minClusterSize) {
    const center = centroid(ids.map((i) => points[i]));
    const scores = ids.map((i) => cosine(points[i], center));
    const norm = scores.reduce((sum, x) => sum + x, 0);
    const members = new Set(ids);
    const keep = ids.filter((i, j) => {
      const links = neighbors[i].filter((k) => members.has(k));
      if (
        links.length < cfg.minLinks &&
        !links.some((k) => cosine(points[i], points[k]) >= cfg.strongLink)
      )
        return false;
      const dot = scores[j] * norm;
      return (
        (dot - 1) / Math.sqrt(Math.max(1e-10, norm * norm - 2 * dot + 1)) >=
        cfg.minPeerSimilarity
      );
    });
    if (keep.length === ids.length)
      return norm / ids.length >= cfg.minCohesion ? ids : [];
    ids = keep;
  }
  return [];
}

function partition(points, cfg) {
  const groups = points.map(() => -1);
  const edges = graphEdges(points, cfg);
  const neighbors = points.map(() => []);
  for (const [a, b] of edges) {
    neighbors[a].push(b);
    neighbors[b].push(a);
  }
  let next = 0;
  function split(ids, resolution) {
    if (ids.length < cfg.minClusterSize) return;
    const local = new Map(ids.map((id, i) => [id, i]));
    const subset = edges
      .filter(([a, b]) => local.has(a) && local.has(b))
      .map(([a, b, w]) => [local.get(a), local.get(b), w]);
    if (!subset.length) return;
    const graph = Graph.fromEdgeList(ids.length, subset);
    const { assignments } = leiden(graph, {
      seed: cfg.seed,
      resolution,
    }).partition;
    const parts = new Map();
    assignments.forEach((key, i) => {
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push(ids[i]);
    });
    for (const part of parts.values()) {
      if (part.length > cfg.maxClusterSize) {
        // Repartition the induced subgraph. Increase resolution only if it stalled.
        const gamma =
          part.length === ids.length ? resolution * 2 : cfg.resolution;
        if (gamma <= cfg.maxResolution) split(part, gamma);
        continue;
      }
      const members = core(part, points, neighbors, cfg);
      if (!members.length) continue;
      for (const i of members) groups[i] = next;
      next++;
    }
  }
  split(
    points.map((_, i) => i),
    cfg.resolution,
  );
  return { groups, count: next };
}

export function cluster(points, secondary = exploration.secondaryClustering) {
  const { groups, count } = partition(points, exploration);
  if (!secondary.enabled) return groups;

  // Rebuild the neighbor graph only among first-pass outliers.
  const remaining = [];
  groups.forEach((id, i) => {
    if (id < 0) remaining.push(i);
  });
  if (remaining.length < secondary.minClusterSize) return groups;
  const extra = partition(
    remaining.map((i) => points[i]),
    { ...exploration, ...secondary },
  );
  extra.groups.forEach((id, i) => {
    if (id >= 0) groups[remaining[i]] = count + id;
  });
  return groups;
}
