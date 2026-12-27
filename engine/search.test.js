import test from "node:test";
import assert from "node:assert/strict";
import { stars } from "./github.js";
import { index, results, cutoff } from "./search.js";
const rows = ["ocr", "old", "archived", "disabled", "fork"].map((name, id) => ({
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
  hide: ["archived", "disabled", "fork"],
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
test("paged import skips private and duplicate repositories", async () => {
  const page = Array.from({ length: 100 }, (_, id) => ({ id, owner: {} }));
  const pages = [page, [page[0], { private: true }]];
  assert.equal(
    (
      await stars(
        "skadio",
        () => {},
        async () => Response.json(pages.shift()),
      )
    ).length,
    100,
  );
});
