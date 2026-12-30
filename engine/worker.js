import { legendFilters } from "./galaxy.js";
import { loadLibrary, needsIndex } from "./library.js";
import { snapshot } from "./snapshot.js";
import { storage, ui, messages } from "./config.js";
import Dexie from "dexie";
import { stars } from "./github";
import { index, results, resultsWithCounts, searchable } from "./search";
import { embed, embedLabels, reusable, vectorFormat } from "./model";
const db = new Dexie(storage.database);
db.version(1).stores({ libraries: "user", minilm: "id" });
let deferred = false,
  started = false,
  temporary = false;
let rows = [],
  search,
  ready = false,
  revision = 0;
const vectors = new Map();
const send = (data) => postMessage(data);
async function prepare() {
  try {
    const pending = [];
    for (let start = 0; start < rows.length; start += ui.cacheBatch) {
      const batch = rows.slice(start, start + ui.cacheBatch);
      const cached = temporary
        ? []
        : await db.minilm.bulkGet(batch.map((r) => r.id)).catch(() => []);
      batch.forEach((r, i) => {
        if (reusable(cached[i], searchable(r)))
          vectors.set(r.id, cached[i].vector);
        else pending.push(r);
      });
    }
    ready = vectors.size > 0;
    send({
      ready,
      indexed: vectors.size,
      status: pending.length ? messages.modelLoading : messages.ready,
    });
    for (const r of pending) {
      const text = searchable(r),
        vector = await embed(text);
      vectors.set(r.id, vector);
      if (!temporary)
        try {
          await db.minilm.put({
            id: r.id,
            text,
            vector,
            format: vectorFormat(),
          });
        } catch {
          temporary = true;
          send({ warning: messages.temporary, temporary: true });
        }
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
    send({ ready, indexed: vectors.size, status: messages.fallback });
  }
}
async function openLibrary(user, refresh) {
  const library = await loadLibrary(db.libraries, user, refresh, () =>
    stars(user, (n) => send({ loading: messages.imported(n) })),
  );
  temporary = !!library.temporary;
  rows = library.data.filter((r) => !r.disabled); // Older caches include disabled repos.
  search = index(rows);
  send({
    total: rows.length,
    warning: library.warning,
    temporary,
    time: library.time,
  });
}
let lastQuery, lastVector;
const phraseVectors = new Map();
let atlasData,
  broad,
  labeling,
  map = [],
  nextLayout = 0,
  lastPairs;
async function linked(items, data) {
  const { view, focus, overlap } = data;
  if (!view) return {};
  const { atlas, layout, semanticLabels, heatmap, neighborhood, overlaps } =
    await import("./explore.js");

  if (view === "Graph" || view === "Similar") {
    if (
      focus != null &&
      !vectors.has(focus) &&
      items.some((r) => r.id === focus)
    )
      return {};
    return { graph: neighborhood(items, vectors, focus) };
  }
  if (view === "Overlap") {
    const key = [vectors.size, overlap, ...items.map((r) => r.id)].join(":");
    if (lastPairs?.key !== key)
      lastPairs = { key, value: overlaps(items, vectors, overlap) };
    return { overlaps: lastPairs.value };
  }
  // Always project the whole library so filtering never changes coordinates.
  if (
    vectors.size &&
    (vectors.size >= nextLayout ||
      (vectors.size === rows.length && map.length !== rows.length))
  ) {
    atlasData = atlas(rows, vectors, false);
    broad = null;
    map = atlasData.map;
    labeling =
      vectors.size === rows.length
        ? semanticLabels(atlasData, embedLabels, phraseVectors).then(
            () => true,
            () => false,
          )
        : null;
    nextLayout = Math.max(ui.progressEvery, map.length * 2);
  }
  const semantic = await labeling;
  if (view === "Trends" || (view === "Heatmap" && data.heatYears)) {
    const { broadTopics, timeline, streamLayers } = await import("./trends.js");
    if (atlasData) broad ??= broadTopics(atlasData.labels, map);
    const history = timeline(items, map, broad ?? new Map(), data);
    if (view === "Heatmap") return { heat: history, years: true };
    if (history.lines.length && data.trendView === "Evolution")
      history.layers = streamLayers(history, data.trendShare);
    return { history };
  }
  if (view === "Galaxy" && map.length && map[0].x == null) layout(map, vectors);

  const ids = new Set(items.map((r) => r.id));
  const points = map.filter((p) => ids.has(p.id));
  const groups = new Map();
  for (const p of points) {
    if (!groups.has(p.group))
      groups.set(p.group, {
        id: p.group,
        name: p.topic,
        terms: p.terms,
        cohesion: p.cohesion,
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
    const heat = heatmap(items, map);
    for (const line of heat.lines)
      if (line.id >= 0) line.cluster = groups.get(line.id);
    return { heat, semantic };
  }
  return {
    points,
    semantic,
    groups: [...groups.values()].sort(
      (a, b) =>
        Number(a.id < 0) - Number(b.id < 0) || b.ids.length - a.ids.length,
    ),
  };
}
onmessage = async ({ data }) => {
  try {
    if (data.download) {
      try {
        const [libraries, minilm] = await db.transaction(
          "r",
          db.libraries,
          db.minilm,
          () => Promise.all([db.libraries.toArray(), db.minilm.toArray()]),
        );
        send({ file: snapshot(libraries, minilm) });
      } catch {
        send({ downloadFailed: true });
      }
      return;
    }
    if (data.clear) {
      db.on("blocked", () => send({ blocked: true }));
      await db.delete();
      send({ cleared: true });
      return;
    }
    if (data.user) {
      deferred = data.defer;
      return await openLibrary(data.user, data.refresh);
    }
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
    const graphSelected =
      data.view === "Graph" && data.selection?.graphSort != null;
    const order = graphSelected ? data.selection.graphSort : data.sort;
    const { items, languages, health } = resultsWithCounts(
      rows,
      search,
      graphSelected ? { ...data, sort: order } : data,
      vectors,
      vector,
    );
    let visual = {};
    let displayed = items;
    try {
      const scope = legendFilters(data);
      const context =
        scope === data ? items : results(rows, search, scope, vectors, vector);
      visual = await linked(context, data);
      if (graphSelected && visual.graph) {
        const { graphRows } = await import("./explore.js");
        displayed = graphRows(items, visual.graph, order);
      }
    } catch {
      visual = { failed: true };
    }
    if (current === revision) {
      send({
        view: data.view,
        visual,
        items: displayed.slice(0, data.limit).map((r) => ({
          ...r,
          centroid: data.selection?.cluster?.scores[r.id],
        })),
        count: items.length,
        languages,
        health,
        indexedIds: displayed
          .slice(0, data.limit)
          .filter((r) => vectors.has(r.id))
          .map((r) => r.id),
      });
      if (!started && rows.length && needsIndex(data, deferred)) {
        started = true;
        prepare();
      }
    }
  } catch (e) {
    send({ error: e.message });
  }
};
