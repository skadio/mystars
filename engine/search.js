import { ranking, exploration } from "./config.js";
import MiniSearch from "minisearch";
export function searchable(r) {
  const topics = r.topics
    .filter(
      (t) =>
        !exploration.genericTerms.includes(t.toLowerCase()) &&
        t.toLowerCase() !== r.language?.toLowerCase(),
    )
    .map((t) => t.replaceAll("-", " "));
  return [r.description.trim(), ...topics, r.name.split("/").at(-1)]
    .filter(Boolean)
    .join(". ");
}
export function index(rows) {
  const search = new MiniSearch({
    fields: ranking.fields,
  });
  search.addAll(rows);
  return search;
}
export function cutoff(months, now = new Date()) {
  if (!months) return 0;
  const d = new Date(now),
    day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() - months, 1);
  const end = new Date(d);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  d.setUTCDate(Math.min(day, end.getUTCDate()));
  return +d;
}
const statusMatches = (mode, flag) =>
  mode === "only" ? !!flag : mode !== "hide" || !flag;
export function results(rows, search, filters, vectors, queryVector) {
  const {
    query,
    months,
    languages,
    archived,
    fork,
    sort,
    mode = "hybrid",
    minSimilarity = ranking.minSimilarity,
    keywordWeight = ranking.keywordWeight,
  } = filters;
  const since = cutoff(months);
  const selection = filters.selection && new Set(filters.selection.ids);
  let matches = rows.filter(
    (r) =>
      (!selection || selection.has(r.id)) &&
      statusMatches(archived, r.archived) &&
      statusMatches(fork, r.fork) &&
      r.pushed >= since &&
      (!languages.length || languages.includes(r.language)),
  );
  const scores = new Map();
  if (query) {
    const hits =
      mode === "semantic"
        ? []
        : search.search(query, {
            prefix: ranking.prefix,
            boost: ranking.boost,
          });
    for (const hit of hits) scores.set(hit.id, hit.score / hits[0].score);
    if (mode !== "keyword" && queryVector) {
      for (const r of matches) {
        const vector = vectors.get(r.id);
        if (!vector) continue;
        const similarity = vector.reduce(
          (sum, x, i) => sum + x * queryVector[i],
          0,
        );
        if (similarity >= minSimilarity || scores.has(r.id))
          scores.set(
            r.id,
            similarity + keywordWeight * (scores.get(r.id) || 0),
          );
      }
    }
    matches = matches.filter((r) => scores.has(r.id));
  }
  if (sort === "centroid" && filters.selection?.cluster) {
    const { scores } = filters.selection.cluster;
    matches.sort((a, b) => scores[b.id] - scores[a.id] || a.id - b.id);
  } else if (sort === "stars" || sort === "pushed")
    matches.sort((a, b) => b[sort] - a[sort]);
  else if (query && sort === "auto")
    matches.sort((a, b) => scores.get(b.id) - scores.get(a.id));
  return matches;
}

export function resultsWithCounts(rows, search, filters, vectors, queryVector) {
  // Each facet counts matches with the other filters applied, excluding itself.
  const matches = results(
    rows,
    search,
    { ...filters, languages: [], archived: "all", fork: "all" },
    vectors,
    queryVector,
  );
  const counts = new Map(filters.languages.map((name) => [name, 0]));
  const archived = { all: 0, hide: 0, only: 0 };
  const fork = { all: 0, hide: 0, only: 0 };
  function tally(group, flag) {
    group.all++;
    group[flag ? "only" : "hide"]++;
  }
  const items = matches.filter((r) => {
    const a = statusMatches(filters.archived, r.archived);
    const f = statusMatches(filters.fork, r.fork);
    const l =
      !filters.languages.length || filters.languages.includes(r.language);
    if (l && f) tally(archived, r.archived);
    if (l && a) tally(fork, r.fork);
    if (a && f) counts.set(r.language, (counts.get(r.language) || 0) + 1);
    return a && f && l;
  });
  const languages = [...counts].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  return { items, languages, health: { archived, fork } };
}
