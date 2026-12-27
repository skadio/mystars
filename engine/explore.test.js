import assert from "node:assert/strict";
import test from "node:test";
import {
  atlas,
  cluster,
  partition,
  heatmap,
  neighborhood,
  overlaps,
} from "./explore.js";
import { results, index } from "./search.js";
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
  const layout = atlas(docs, vectors);
  assert.deepEqual(layout, atlas([...docs].reverse(), vectors));
  assert.equal(layout.length, docs.length);
  for (const point of layout)
    for (const value of [point.x, point.y]) assert.ok(value >= 0 && value <= 1);
  assert.equal(layout[0].topic, "solver");
});
test("partial and duplicate libraries have usable clusters", () => {
  assert.deepEqual(atlas(docs, new Map()), []);
  assert.equal(atlas(docs, new Map([[3, [0, 1]]]))[0].x, 0.5);
  assert.deepEqual(
    partition(
      [
        [0, 1],
        [0, 1],
      ],
      2,
    ),
    [0, 0],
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
  assert.deepEqual(atlas(data, vectors)[0].terms, ["solver"]);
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
    for (const group of new Set(groups)) {
      assert.ok(Number.isInteger(group));
      assert.ok(groups.filter((g) => g === group).length <= limit);
    }
  }
});
