import test from "node:test";
import assert from "node:assert/strict";
import { stars, validUser } from "./github.js";
import { index, results, resultsWithCounts, cutoff } from "./search.js";
import { ranking, model, github, legacyModel } from "./config.js";
import { vectorFormat, reusable } from "./model.js";
const rows = ["ocr", "old", "archived", "fork"].map((name, id) => ({
  id,
  name,
  description: "",
  topics: [],
  language: "Go",
  pushed: id === 1 ? 1 : Date.now(),
  [name]: true,
}));
const search = index(rows);
const filters = {
  months: 12,
  languages: [],
  archived: "hide",
  fork: "hide",
  sort: "auto",
  query: "",
};
test("health filters apply before semantic ranking", () => {
  const vectors = new Map(rows.map((r) => [r.id, [1, 0]]));
  assert.deepEqual(
    results(
      rows,
      search,
      { ...filters, query: "scan documents" },
      vectors,
      [1, 0],
    ),
    [rows[0]],
  );
});
test("keywords and language", () => {
  assert.deepEqual(results(rows, search, { ...filters, query: "oc" }), [
    rows[0],
  ]);
  assert.deepEqual(
    results(rows, search, { ...filters, languages: ["Rust"] }),
    [],
  );
});
test("month end", () =>
  assert.equal(cutoff(1, new Date("2024-03-31")), Date.parse("2024-02-29")));
test("paged import skips private, disabled and duplicate repositories", async () => {
  const page = Array.from({ length: github.pageSize }, (_, id) => ({
    id,
    owner: {},
  }));
  const pages = [
    page,
    [page[0], { private: true }, { id: -1, disabled: true, owner: {} }],
  ];
  assert.equal(
    (
      await stars(
        "example-user",
        () => {},
        async () => Response.json(pages.shift()),
      )
    ).length,
    github.pageSize,
  );
});

test("semantic-only matches include the configured boundary", () => {
  const vectors = new Map([
    [0, [ranking.minSimilarity]],
    [1, [ranking.minSimilarity - 0.01]],
  ]);
  assert.deepEqual(
    results(
      rows,
      search,
      { ...filters, months: 0, query: "unrelated" },
      vectors,
      [1],
    ),
    [rows[0]],
  );
});
test("changed input or encoder invalidates a cached vector", () => {
  const entry = { text: "ocr", format: vectorFormat() };
  assert.ok(reusable(entry, "ocr"));
  assert.ok(!reusable(entry, "pdf"));
  assert.ok(
    !reusable(
      { ...entry, format: vectorFormat({ ...model, name: "another-model" }) },
      "ocr",
    ),
  );
});

test("untagged vectors belong to the original encoder only", () => {
  assert.equal(
    reusable({ text: "ocr" }, "ocr"),
    vectorFormat() === vectorFormat(legacyModel),
  );
});

test("modes isolate semantic and literal matches and apply slider values", () => {
  const docs = [
    { ...rows[0], name: "ocr" },
    { ...rows[0], id: 1, name: "reader" },
  ];
  const terms = index(docs),
    vectors = new Map([
      [0, [0.1]],
      [1, [0.7]],
    ]);
  const find = (mode, settings = {}) =>
    results(
      docs,
      terms,
      { ...filters, query: "ocr", mode, ...settings },
      vectors,
      [1],
    ).map((r) => r.id);
  assert.deepEqual(find("keyword"), [0]);
  assert.deepEqual(find("semantic"), [1]);
  assert.deepEqual(find("semantic", { minSimilarity: 0.8 }), []);
  assert.deepEqual(find("hybrid", { keywordWeight: 0.1 }), [1, 0]);
  assert.deepEqual(find("hybrid", { keywordWeight: 0.9 }), [0, 1]);
  assert.deepEqual(find("hybrid", { minSimilarity: 0.8 }), [0]);
  assert.deepEqual(
    results(
      docs,
      terms,
      { ...filters, query: "ocr", mode: "semantic" },
      vectors,
    ),
    [],
  );
});
test("GitHub requests use validated public usernames and omit credentials", async () => {
  assert.equal(validUser("bad/name"), false);
  assert.equal(validUser("ab?cd"), false);
  await stars(
    "public-user",
    () => {},
    async (url, options) => {
      assert.equal(new URL(url).origin, github.api);
      assert.equal(options.credentials, "omit");
      return Response.json([]);
    },
  );
});

test("empty usernames cannot start a public import", async () => {
  let requested = false;
  await assert.rejects(
    stars(
      "",
      () => {},
      async () => {
        requested = true;
      },
    ),
  );
  assert.equal(requested, false);
  assert.equal(validUser(undefined), false);
});

test("only archived and only forks can be combined", () => {
  const data = [
    ...rows,
    { id: 7, name: "both", archived: true, fork: true, pushed: 1 },
  ];
  const ids = (archived, fork) =>
    results(data, index(data), { ...filters, months: 0, archived, fork })
      .map((r) => r.id)
      .sort();
  assert.deepEqual(ids("only", "all"), [2, 7]);
  assert.deepEqual(ids("all", "only"), [3, 7]);
  assert.deepEqual(ids("only", "only"), [7]);
  assert.deepEqual(ids("hide", "only"), [3]);
});

test("language counts follow search, health and selection before pagination", () => {
  const data = [
    ...rows,
    { ...rows[0], id: 4, language: "Rust" },
    { ...rows[0], id: 5, language: "Rust" },
  ];
  const lookup = index(data);
  const options = { ...filters, languages: ["Go"], limit: 1 };
  const run = (patch) =>
    resultsWithCounts(data, lookup, { ...options, ...patch });
  assert.deepEqual(run({}).languages, [
    ["Rust", 2],
    ["Go", 1],
  ]);
  assert.deepEqual(run({}).items, [rows[0]]);
  assert.deepEqual(run({ selection: { ids: [4] } }), {
    items: [],
    health: {
      archived: { all: 0, hide: 0, only: 0 },
      fork: { all: 0, hide: 0, only: 0 },
    },
    languages: [
      ["Rust", 1],
      ["Go", 0],
    ],
  });
  assert.deepEqual(run({ query: "old", months: 0 }).languages, [["Go", 1]]);
  assert.deepEqual(run({ query: "missing" }).languages, [["Go", 0]]);
  assert.deepEqual(
    run({ languages: ["Go", "Rust"] }).items,
    data.filter((r) => r.name === "ocr"),
  );
});

test("each health count predicts the corresponding filtered result size", () => {
  const data = [
    ...rows,
    { ...rows[0], id: 4, archived: true, fork: true },
    { ...rows[0], id: 5, language: "Rust" },
  ];
  const lookup = index(data);
  for (const archived of ["all", "hide", "only"])
    for (const fork of ["all", "hide", "only"]) {
      const options = {
        ...filters,
        archived,
        fork,
        languages: ["Go"],
        limit: 1,
      };
      const { health, items } = resultsWithCounts(data, lookup, options);
      assert.deepEqual(items, results(data, lookup, options));
      for (const key of ["archived", "fork"])
        for (const mode of ["all", "hide", "only"])
          assert.equal(
            health[key][mode],
            results(data, lookup, { ...options, [key]: mode }).length,
          );
    }
});
