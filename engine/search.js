import MiniSearch from "minisearch";
export function searchable(r) {
  return [r.name, r.description, r.language, ...r.topics].join(" ");
}
export function index(rows) {
  const search = new MiniSearch({
    fields: ["name", "description", "language", "topics"],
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
export function results(rows, search, filters, vectors, queryVector) {
  const { query, months, languages, hide, sort } = filters;
  const since = cutoff(months);
  let matches = rows.filter(
    (r) =>
      !hide.some((key) => r[key]) &&
      r.pushed >= since &&
      (!languages.length || languages.includes(r.language)),
  );
  const scores = new Map();
  if (query) {
    const hits = search.search(query, {
      prefix: true,
      boost: { name: 3, topics: 2 },
    });
    for (const hit of hits) scores.set(hit.id, hit.score / hits[0].score);
    if (queryVector) {
      for (const r of matches) {
        const vector = vectors.get(r.id);
        if (!vector) continue;
        const similarity = vector.reduce(
          (sum, x, i) => sum + x * queryVector[i],
          0,
        );
        if (similarity >= 0.25 || scores.has(r.id))
          scores.set(r.id, similarity + 0.45 * (scores.get(r.id) || 0));
      }
    }
    matches = matches.filter((r) => scores.has(r.id));
  }
  if (sort === "stars" || sort === "pushed")
    matches.sort((a, b) => b[sort] - a[sort]);
  else if (query && sort === "auto")
    matches.sort((a, b) => scores.get(b.id) - scores.get(a.id));
  return matches;
}
