import {
  legendScope,
  legendFilters,
  fitCluster,
  galaxyPosition,
  fitRegion,
  homeCamera,
} from "./galaxy.js";
import assert from "node:assert/strict";
import test from "node:test";
import {
  atlas,
  clusterView,
  semanticLabels,
  heatmap,
  neighborhood,
  graphRows,
  overlaps,
} from "./explore.js";
import { cluster } from "./communities.js";
import { results, index, searchable } from "./search.js";
import { defaults, exploration } from "./config.js";

const docs = Array.from({ length: 6 }, (_, id) => ({
  id,
  name: "user/repo" + id,
  topics: id < 3 ? ["solver"] : ["graphics"],
  language: id < 3 ? "Python" : "Go",
  description: "",
  pushed: Date.parse("2025-01-31"),
  archived: id === 2,
}));
const vectors = new Map([
  [0, [1, 0]],
  [1, [0.8, 0.6]],
  [2, [0.8, -0.6]],
  [3, [0, 1]],
  [4, [0, 1]],
  [5, [0, 1]],
]);
test("a library has deterministic positions independent of display order", () => {
  const vectors = new Map(docs.map((d) => [d.id, d.id < 3 ? [1, 0] : [0, 1]]));
  const layout = atlas(docs, vectors).map;
  assert.deepEqual(layout, atlas([...docs].reverse(), vectors).map);
  assert.equal(layout.length, docs.length);
  for (const point of layout)
    for (const value of [point.x, point.y]) assert.ok(value >= 0 && value <= 1);
  assert.equal(layout[0].topic, "solver");
});
test("partial and duplicate libraries have usable clusters", () => {
  assert.deepEqual(atlas(docs, new Map()).map, []);
  assert.equal(atlas(docs, new Map([[3, [0, 1]]])).map[0].group, -1);
  assert.deepEqual(
    cluster([
      [1, 0],
      [1, 0],
      [1, 0],
      [0, 1],
    ]),
    [0, 0, 0, -1],
  );
});
test("selections intersect with active sidebar filters and queries", () => {
  const scope = results(docs, index(docs), {
    ...defaults,
    query: "solver",
    selection: { ids: [1, 2, 3] },
    archived: "hide",
  });
  assert.deepEqual(
    scope.map((r) => r.id),
    [1],
  );
  assert.equal(neighborhood(scope, vectors, 1).nodes.length, 0);
  assert.equal(overlaps(scope, vectors, 0.35).total, 0);
});
test("heatmap puts each repository in one activity band including unknown dates", () => {
  const rows = [...docs, { ...docs[0], id: 6, pushed: 0 }];
  const points = rows.map((r) => ({
    id: r.id,
    group: r.id % 2,
    topic: r.id % 2 ? "graphics" : "solver",
  }));
  const { lines, max } = heatmap(rows, points, new Date("2025-02-28"));
  assert.equal(lines[0].name, "solver");
  assert.equal(max, 3);
  assert.deepEqual(lines[0].cells[0], [0, 2, 4]);
  assert.deepEqual(lines[0].cells.at(-1), [6]);
  assert.equal(lines.flatMap((l) => l.cells.flat()).length, 7);
});
test("graph recenters and excludes the center, filtered and unindexed records", () => {
  const subset = docs.slice(0, 4);
  const v = new Map(vectors);
  v.delete(2);
  const graph = neighborhood(subset, v, 1);
  assert.equal(graph.center.id, 1);
  assert.deepEqual(
    graph.nodes.map((r) => r.id),
    [0, 3],
  );
  assert.equal(graph.nodes[0].score, 0.8);
  assert.equal(neighborhood([], v, 0), null);
});
test("overlap counts unique unordered pairs and caps output", () => {
  const { pairs, total } = overlaps(docs, vectors, 0.8);
  assert.equal(total, 5);
  assert.equal(pairs[0].score, 1);
  assert.equal(
    new Set(pairs.map(({ a, b }) => [a.id, b.id].sort().join())).size,
    5,
  );
  const many = Array.from({ length: 20 }, (_, id) => ({ id }));
  const full = overlaps(many, new Map(many.map((r) => [r.id, [1, 0]])), 0.9);
  assert.equal(full.total, 190);
  assert.equal(full.pairs.length, exploration.maxPairs);
});

test("cluster terms exclude programming languages and generic frameworks", () => {
  const data = [
    {
      ...docs[0],
      description: "Python PYTORCH python3",
      topics: ["python", "pytorch", "python-package", "solver"],
    },
  ];
  assert.deepEqual(
    atlas(
      docs.slice(3).map((d) => ({ ...data[0], id: d.id })),
      vectors,
    ).map[0].terms,
    ["solver"],
  );
  assert.equal(heatmap(data, []).lines[0].name, "Unclustered");
});

test("clusters obey the size limit even with identical vectors", () => {
  const limit = exploration.maxClusterSize;
  for (const same of [true, false]) {
    const points = Array.from({ length: limit * 4 + 1 }, (_, i) =>
      same || i < limit * 2 ? [1, 0] : [Math.cos(i), Math.sin(i)],
    );
    const groups = cluster(points);
    assert.deepEqual(groups, cluster(points));
    assert.equal(groups.length, points.length);
    if (same) assert.ok(groups.every((id) => id >= 0));
    for (const group of new Set(groups)) {
      assert.ok(Number.isInteger(group));
      if (group >= 0)
        assert.ok(groups.filter((g) => g === group).length <= limit);
    }
  }
});

test("embedding text omits owner and language while keywords keep them", () => {
  const r = {
    ...docs[0],
    description: "Solve schedules",
    topics: ["python", "constraint-solving"],
  };
  assert.equal(searchable(r), "Solve schedules. constraint solving. repo0");
  assert.equal(index([r]).search("Python").length, 1);
});
test("semantic labels rerank supported phrases and reuse their vectors", async () => {
  const rows = docs.slice(3).map((d) => ({
    ...d,
    topics: ["rendering", "mesh", ...(d.id === 3 ? ["noise"] : [])],
  }));
  const data = atlas(rows, vectors, false),
    cache = new Map();
  await semanticLabels(
    data,
    (b) => b.map((t) => (t === "mesh" ? [0, 1] : [1, 0])),
    cache,
  );
  assert.equal(data.map[0].terms[0], "mesh");
  assert.equal(cache.has("noise"), false);
  await semanticLabels(data, () => assert.fail("already encoded"), cache);
});
test("centroid order applies within a filtered cluster", () => {
  const selection = {
    ids: [0, 1, 2],
    cluster: { scores: { 0: 0.6, 1: 0.9, 2: 0.95 } },
  };
  assert.deepEqual(
    results(docs, index(docs), {
      ...defaults,
      selection,
      sort: "centroid",
      archived: "hide",
    }).map((d) => d.id),
    [1, 0],
  );
});

test("closest member leads even when the input order changes", () => {
  const rows = docs.slice(0, 3);
  const data = atlas(
    rows,
    new Map([
      [0, [0.96, 0.28]],
      [1, [1, 0]],
      [2, [0.96, -0.28]],
    ]),
    false,
  );
  const scores = Object.fromEntries(data.map.map((p) => [p.id, p.similarity]));
  assert.equal(data.map[0].representative, rows[1].name);
  const selection = { ids: rows.map((r) => r.id), cluster: { scores } };
  assert.deepEqual(
    results(rows, index(rows), {
      ...defaults,
      selection,
      sort: "centroid",
    }).map((d) => d.id),
    [1, 0, 2],
  );
});

test("second pass appends strong pairs without touching first-pass IDs", () => {
  const pair = [
    [0, 1, 0],
    [0, 0.56, Math.sqrt(1 - 0.56 ** 2)],
  ];
  const points = [...pair, [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]];
  assert.deepEqual(cluster(points, { enabled: false }), [-1, -1, 0, 0, 0, -1]);
  assert.deepEqual(cluster(points), [1, 1, 0, 0, 0, -1]);
  assert.deepEqual(cluster(pair), [0, 0]);
  assert.deepEqual(
    cluster([
      [1, 0],
      [0.54, Math.sqrt(1 - 0.54 ** 2)],
    ]),
    [-1, -1],
  );
});
test("primary groups retain shared labels when a pair appears earlier", () => {
  const rows = docs.slice(0, 5).map((d) => ({ ...d, topics: ["solver"] }));
  const points = new Map(rows.map((d) => [d.id, d.id < 2 ? [0, 1] : [1, 0]]));
  const { map } = atlas(rows, points, false);
  assert.equal(map[2].topic, "solver");
  assert.notEqual(map[0].topic, map[2].topic);
});

test("Galaxy fits a region from a panned and zoomed view", () => {
  const camera = { x: -230, y: -150, z: 2 };
  const box = { x: 120, y: 90, width: 100, height: 70 };
  const next = fitRegion(camera, box);
  assert.ok(next.z > camera.z);
  const { width, height, padding, maxZoom } = exploration.galaxy;
  for (const [axis, size, span] of [
    ["x", width, box.width],
    ["y", height, box.height],
  ]) {
    const start = ((box[axis] - camera[axis]) * next.z) / camera.z + next[axis];
    const end = start + (span * next.z) / camera.z;
    assert.ok(start >= padding - 1e-8 && end <= size - padding + 1e-8);
    assert.ok(Math.abs(start + end - size) < 1e-8);
  }
  assert.equal(
    fitRegion(homeCamera, { x: 10, y: 10, width: 0, height: 0 }).z,
    maxZoom,
  );
  assert.deepEqual(
    fitRegion(homeCamera, { x: 0, y: 0, width, height }),
    homeCamera,
  );
});
test("heatmap keeps unassigned last and row IDs span every activity band", () => {
  const rows = docs.map((d, i) => ({ ...d, pushed: i === 0 ? 0 : d.pushed }));
  const points = rows.map(({ id }) => ({
    id,
    group: id < 2 ? 0 : -1,
    topic: id < 2 ? "solver" : "Unassigned",
  }));
  const { lines } = heatmap(rows, points, new Date("2025-02-01"));
  assert.deepEqual(
    lines.map((r) => r.id),
    [0, -1],
  );
  assert.deepEqual(lines[0].cells.flat(), [1, 0]);
});

test("Galaxy fits only selected cluster members, including singletons", () => {
  const points = [
    { id: 1, x: 0.21, y: 0.35 },
    { id: 2, x: 0.28, y: 0.42 },
    { id: 3, x: 1, y: 1 },
  ];
  const camera = fitCluster(points, [1, 2]);
  assert.ok(camera.z > 1);
  const { width, height, padding, maxZoom } = exploration.galaxy;
  for (const p of points.slice(0, 2)) {
    const { cx, cy } = galaxyPosition(p, camera);
    assert.ok(cx >= padding - 1e-8 && cx <= width - padding + 1e-8);
    assert.ok(cy >= padding - 1e-8 && cy <= height - padding + 1e-8);
  }
  assert.equal(fitCluster(points, [3]).z, maxZoom);
  assert.deepEqual(fitCluster(points, []), homeCamera);
});

test("switching Galaxy groups keeps the full legend even for group zero and Unassigned", () => {
  const legend = legendScope(null, 0);
  const switched = legendScope({ ids: [0, 1], legend }, -1);
  assert.deepEqual(switched, {
    groupId: -1,
    band: undefined,
    parentIds: undefined,
  });
  assert.equal(
    legendFilters({ view: "Galaxy", selection: { ids: [2], legend: switched } })
      .selection,
    null,
  );
});
test("switching Galaxy groups retains the parent region, query and sidebar filters", () => {
  const region = { ids: [0, 1, 2, 3, 4] };
  const first = { ids: [0, 1], legend: legendScope(region, 0) };
  const next = { ids: [3, 4], legend: legendScope(first, 1) };
  const filters = {
    ...defaults,
    view: "Galaxy",
    selection: next,
    archived: "hide",
  };
  const search = index(docs);
  const ids = (f) => results(docs, search, f).map((r) => r.id);
  assert.deepEqual(ids(filters), [3, 4]);
  assert.deepEqual(ids(legendFilters(filters)), [0, 1, 3, 4]);
  assert.deepEqual(ids(legendFilters({ ...filters, query: "solver" })), [0, 1]);
});

test("all pickers toggle the current cluster without narrowing the options", () => {
  for (const groupId of [0, 1, -1]) {
    const selection = { ids: [1], legend: legendScope(null, groupId) };
    assert.equal(legendScope(selection, groupId), null);
    for (const view of ["Galaxy", "Clusters", "Heatmap"])
      assert.equal(legendFilters({ view, selection }).selection, null);
    for (const view of [null, "Graph"])
      assert.equal(legendFilters({ view, selection }).selection, selection);
  }
});

test("Heatmap distinguishes a row from its first cell and keeps the parent scope", () => {
  const region = { ids: [1, 2, 3, 4] };
  const row = { ids: [1, 2], legend: legendScope(region, 0) };
  const cell = { ids: [1], legend: legendScope(row, 0, 0) };
  assert.equal(legendScope(cell, 0, 0), null);
  assert.deepEqual(legendScope(cell, 0), row.legend);
  assert.deepEqual(legendScope(cell, 0, 1).parentIds, region.ids);
  assert.deepEqual(legendScope(cell, -1, 0).parentIds, region.ids);
  const filters = {
    ...defaults,
    view: "Heatmap",
    selection: cell,
    archived: "hide",
  };
  const search = index(docs);
  assert.deepEqual(
    results(docs, search, filters).map((r) => r.id),
    [1],
  );
  assert.deepEqual(
    results(docs, search, legendFilters(filters)).map((r) => r.id),
    [1, 3, 4],
  );
  assert.equal(legendFilters({ ...filters, view: "Galaxy" }).selection, cell);
});

test("Heatmap columns include every matching cluster, unassigned and pending repos", () => {
  const rows = docs.map((d, i) => ({
    ...d,
    pushed:
      i === 5
        ? 0
        : i === 4
          ? Date.parse("2025-02-01")
          : Date.parse("2025-03-25"),
  }));
  const points = [0, 1, -1].map((group, id) => ({
    id,
    group,
    topic: String(group),
  }));
  const { columns, lines } = heatmap(rows, points, new Date("2025-04-01"));
  assert.deepEqual(columns[0], [0, 1, 2, 3]);
  assert.deepEqual(columns[1], [4]);
  assert.deepEqual(columns[2], []);
  assert.deepEqual(columns.at(-1), [5]);
  columns.forEach((ids, i) =>
    assert.deepEqual(
      [...ids].sort(),
      lines.flatMap((row) => row.cells[i]).sort(),
    ),
  );
});
test("Heatmap switches between columns, rows and cells within the original filters", () => {
  const region = { ids: [0, 1, 2, 3] };
  const column = { ids: [0, 2], legend: legendScope(region, null, 0) };
  const filters = {
    ...defaults,
    view: "Heatmap",
    selection: column,
    archived: "hide",
  };
  const search = index(docs);
  assert.deepEqual(
    results(docs, search, filters).map((d) => d.id),
    [0],
  );
  assert.deepEqual(
    results(docs, search, legendFilters(filters)).map((d) => d.id),
    [0, 1, 3],
  );
  assert.equal(legendScope(column, null, 0), null);
  for (const [id, band] of [
    [null, 1],
    [0, 0],
    [0, undefined],
    [-1, 0],
  ]) {
    const next = { ids: [1], legend: legendScope(column, id, band) };
    assert.deepEqual(next.legend.parentIds, region.ids);
    assert.deepEqual(legendScope(next, null, 0), column.legend);
  }
});

test("graph selection pins the live center and ranks neighbors after recentering", () => {
  const rows = [docs[3], docs[2], docs[1], docs[0]];
  const order = (id, sort) =>
    graphRows(rows, neighborhood(rows, vectors, id), sort);
  assert.deepEqual(
    order(1, "center").map((r) => r.id),
    [1, 0, 3, 2],
  );
  assert.equal(order(1, "center")[1].centerScore, 0.8);
  assert.deepEqual(
    order(3, "center").map((r) => r.id),
    [3, 1, 0, 2],
  );
  assert.deepEqual(
    order(1, "stars").map((r) => r.id),
    [1, 3, 2, 0],
  );
  assert.equal(order(1, "center")[0].centerScore, undefined);
});

test("cluster views share filtered memberships and preserve full-library scores", () => {
  const points = [
    { id: 0, group: -1, topic: "Unassigned", similarity: null },
    {
      id: 1,
      group: 7,
      topic: "Solvers",
      similarity: 0.9,
      representative: "user/repo1",
      coverage: 0.75,
    },
    { id: 2, group: 7, topic: "Solvers", similarity: 0.8 },
  ];
  // The third indexed repo is filtered out. The fourth has no vector yet.
  const rows = [docs[0], docs[1], docs[3]];
  const galaxy = clusterView(rows, points, "Galaxy");
  const cards = clusterView(rows, points, "Clusters");
  const { heat } = clusterView(rows, points, "Heatmap");
  assert.deepEqual(galaxy.points, points.slice(0, 2));
  assert.deepEqual(galaxy.groups, cards.groups);
  assert.deepEqual(
    cards.groups.map((g) => g.id),
    [7, -1],
  );
  const group = cards.groups[0];
  assert.deepEqual(group.ids, [1]);
  assert.deepEqual(group.scores, { 1: 0.9 });
  assert.equal(group.coverage, 0.75);
  assert.equal(group.representative, "user/repo1");
  assert.deepEqual(heat.lines.find((r) => r.id === 7).cluster, group);
  assert.deepEqual(heat.lines.find((r) => r.id === -2).cells.flat(), [3]);
  assert.equal(heat.lines.at(-1).cluster, undefined);
});
