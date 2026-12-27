import test from "node:test";
import assert from "node:assert/strict";
import { snapshot } from "./snapshot.js";
import { storage } from "./config.js";

test("database download preserves all libraries and exports typed vectors as arrays", async () => {
  const libraries = ["a", "b"].map((user) => ({
    user,
    time: 123,
    data: [{ id: 7 }],
  }));
  const record = {
    id: 7,
    text: "example",
    format: "v1",
    vector: new Float32Array([0.5, -0.25]),
  };
  const file = snapshot(libraries, [record]);
  assert.equal(file.type, "application/json");
  assert.deepEqual(JSON.parse(await file.text()), {
    database: storage.database,
    libraries,
    minilm: [{ ...record, vector: [0.5, -0.25] }],
  });
});
