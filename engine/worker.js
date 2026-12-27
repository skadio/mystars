import { storage, ui, messages } from "./config.js";
import Dexie from "dexie";
import { stars } from "./github";
import { index, results, searchable } from "./search";
import { embed, reusable, vectorFormat } from "./model";
const db = new Dexie(storage.database);
db.version(1).stores({ libraries: "user", minilm: "id" });
let rows = [],
  search,
  ready = false,
  revision = 0;
const vectors = new Map();
const send = (data) => postMessage(data);
async function prepare() {
  try {
    const cached = await db.minilm.bulkGet(rows.map((r) => r.id));
    const pending = [];
    rows.forEach((r, i) => {
      if (reusable(cached[i], searchable(r)))
        vectors.set(r.id, cached[i].vector);
      else pending.push(r);
    });
    send({
      status: pending.length ? messages.modelLoading : messages.ready,
    });
    for (const r of pending) {
      const text = searchable(r),
        vector = await embed(text);
      vectors.set(r.id, vector);
      await db.minilm.put({ id: r.id, text, vector, format: vectorFormat() });
      if (vectors.size % ui.progressEvery === 0) {
        ready = true;
        send({
          ready,
          indexed: vectors.size,
          status: messages.indexing(vectors.size, rows.length),
        });
      }
    }
    ready = true;
    send({ status: messages.ready, ready, indexed: rows.length });
  } catch {
    ready = false;
    send({ ready, status: messages.fallback });
  }
}
async function openLibrary(user, refresh) {
  let library = await db.libraries.get(user);
  if (
    refresh ||
    !library ||
    Date.now() - library.time > storage.refreshHours * 3600000
  ) {
    try {
      const data = await stars(user, (n) =>
        send({ loading: messages.imported(n) }),
      );
      library = { user, time: Date.now(), data };
      await db.libraries.put(library);
    } catch (e) {
      if (!library) throw e;
      send({ warning: e.message + " " + messages.cached });
    }
  }
  rows = library.data;
  search = index(rows);
  const counts = new Map();
  for (const r of rows)
    counts.set(r.language, (counts.get(r.language) || 0) + 1);
  send({
    total: rows.length,
    languages: [...counts].sort((a, b) => b[1] - a[1]),
    time: library.time,
  });
  if (rows.length) prepare();
}
let lastQuery, lastVector;
onmessage = async ({ data }) => {
  try {
    if (data.clear) {
      db.on("blocked", () => send({ blocked: true }));
      await db.delete();
      send({ cleared: true });
      return;
    }
    if (data.user) return await openLibrary(data.user, data.refresh);
    const current = ++revision;
    let vector;
    if (ready && data.mode !== "keyword" && data.query) {
      try {
        vector =
          lastQuery === data.query ? lastVector : await embed(data.query);
        lastQuery = data.query;
        lastVector = vector;
      } catch {
        send({
          status: messages.fallback,
          ready: false,
        });
        ready = false;
      }
    }
    if (current !== revision) return;
    const items = results(rows, search, data, vectors, vector);
    send({ items: items.slice(0, data.limit), count: items.length });
  } catch (e) {
    send({ error: e.message });
  }
};
