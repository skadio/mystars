import test from "node:test";
import assert from "node:assert/strict";
import { stars } from "./github.js";
import { broadTopics, timeline, streamLayers } from "./trends.js";

test("sync reads star dates separately from push dates and skips unavailable repos", async () => {
  const repo = {
    id: 1,
    owner: {},
    full_name: "test/project",
    pushed_at: "2022-01-01",
  };
  const rows = await stars(
    "tester",
    () => {},
    async (_, opts) => {
      assert.equal(opts.headers.Accept, "application/vnd.github.star+json");
      return Response.json([
        { repo, starred_at: "2025-03-01" },
        { repo: { id: 2, private: true } },
        { repo: { id: 3, disabled: true } },
      ]);
    },
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].starredAt, Date.parse("2025-03-01"));
  assert.equal(rows[0].pushed, Date.parse("2022-01-01"));
});

test("broad topics preserve clusters and are independent of label order", () => {
  const labels = new Map(
    Array.from({ length: 8 }, (_, i) => [
      i,
      {
        center: i % 2 ? [1, 0] : [0, 1],
        terms: ["term" + i],
        name: "cluster" + i,
      },
    ]),
  );
  const points = Array.from({ length: 16 }, (_, id) => ({ id, group: id % 8 }));
  const original = structuredClone({ labels, points });
  const topics = broadTopics(labels, points);
  assert.equal(new Set(topics.values()).size, 2);
  assert.equal(topics.get(0), topics.get(2));
  assert.deepEqual(topics, broadTopics(new Map([...labels].reverse()), points));
  assert.deepEqual({ labels, points }, original);
});

const now = new Date("2026-01-01T00:00:00Z");
const run = (ages, opts = {}) =>
  timeline(
    ages.map((n, id) => ({
      id,
      starredAt: n === null ? 0 : +now - n * 86400000,
    })),
    ages.map((_, id) => ({ id, group: id % 2 })),
    new Map([[0, { id: "topic-0", clusters: ["A"] }]]),
    { trendStep: 1, trendMonths: 0, trendDays: 30, ...opts },
    now,
  );
test("year columns use UTC, include unresolved stars and omit unknown dates", () => {
  const data = run([0, 1, 366, null], { view: "Heatmap" });
  assert.deepEqual(data.labels, ["2024", "2025", "2026"]);
  assert.deepEqual(data.columns, [[2], [1], [0]]);
  assert.equal(data.missing, 1);
  assert.deepEqual(run([null]), { missing: 1, lines: [] });
});
test("lifecycle and stream handle gaps and zero totals", () => {
  const data = run([0, 1, 2, 3, 4, 5, 120]);
  assert.equal(data.lines[0].months, 3);
  assert.equal(data.lines[0].peak, "2025-12");
  assert.equal(data.lines[0].peakCount, 2);
  for (const share of [true, false])
    for (const path of streamLayers(data, share))
      assert.doesNotMatch(path, /NaN|Infinity/);
});
test("momentum compares adjacent windows and distinguishes returning interests", () => {
  const change = (ages) => run(ages).changes[0];
  assert.equal(change([1, 31, 2, 45, 30]).status, "Emerging");
  assert.equal(change([1, 31, 2, 45, 30, 2, 61]).status, "Rediscovered");
  assert.equal(change([1, 31, 2]).status, "Low activity");
  const growing = change([1, 31, 2, 45, 30, 1, 60]);
  assert.equal(growing.status, "Growing");
  assert.equal(growing.delta, 100 * (3 / 4 - 1 / 3));
  assert.equal(change([31, 2, 40, 3, 60]).status, "Fading");
});
