import test from "node:test";
import assert from "node:assert/strict";
import {
  loadLibrary,
  needsIndex,
  rememberedUser,
  rememberUser,
} from "./library.js";
const offline = async () => {
  throw Error("offline");
};
const cached = { user: "tester", data: [{ id: 1 }], time: Date.now() };
test("fresh snapshots open without a request, failed sync keeps the last snapshot", async () => {
  const table = { get: async () => cached };
  assert.equal(await loadLibrary(table, "tester", false, offline), cached);
  const library = await loadLibrary(table, "tester", true, offline);
  assert.deepEqual(library.data, cached.data);
  assert.match(library.warning, /offline/);
});
test("failed storage reads and writes preserve an imported library in memory", async () => {
  const data = Array.from({ length: 927 }, (_, id) => ({ id }));
  const library = await loadLibrary(
    { get: offline, put: offline },
    "tester",
    false,
    async () => data,
  );
  assert.equal(library.data.length, 927);
  assert.equal(library.temporary, true);
});
test("denied local storage does not stop rendering", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw Error("denied");
    },
  });
  try {
    assert.equal(rememberedUser(), "");
    assert.equal(rememberUser("tester"), false);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  }
});
test("deferred indexing starts on semantic demand, never on an empty mobile search", () => {
  const f = { query: "", mode: "hybrid" };
  assert.equal(needsIndex(f, true), false);
  assert.equal(needsIndex(f, false), true);
  assert.equal(
    needsIndex({ ...f, query: "stars", mode: "keyword" }, true),
    false,
  );
  assert.equal(needsIndex({ ...f, query: "stars" }, true), true);
  assert.equal(needsIndex({ ...f, view: "Graph" }, true), true);
});
