import { exploration as cfg } from "./config.js";
import { centroid, cosine } from "./communities.js";

const stop = new Set(
  "the and for from into this with that are your repository github project tools open source using based library framework more you all code data for by how can used has one their like which its build built out than any other about have will not make only also support over new way".split(
    " ",
  ),
);

function phrases(doc, excluded) {
  const terms = new Set();
  const useful = (w) => w.length > 2 && !excluded.has(w) && !stop.has(w);
  for (const topic of doc.topics) {
    const words = topic.toLowerCase().split(/[-_.]+/);
    if (
      words.length <= 3 &&
      words.every((w) => !excluded.has(w)) &&
      words.some(useful)
    )
      terms.add(words.join(" "));
  }
  const words =
    doc.description.toLowerCase().match(/[a-z][a-z0-9]*|[.,;:!?]/g) || [];
  words.forEach((w, i) => {
    if (!useful(w)) return;
    terms.add(w);
    for (let n = 2; n <= 3 && i + n <= words.length; n++) {
      const phrase = words.slice(i, i + n);
      if (phrase.some((t) => !useful(t))) break;
      terms.add(phrase.join(" "));
    }
  });
  return terms;
}

export function topics(docs, points, groups) {
  const excluded = new Set([
    ...cfg.genericTerms,
    ...docs.map((d) => d.language?.toLowerCase()),
  ]);
  const terms = docs.map((d) => phrases(d, excluded));
  const total = new Map(),
    members = new Map();
  terms.forEach((list, i) => {
    for (const t of list) total.set(t, (total.get(t) || 0) + 1);
    const id = groups[i];
    if (id < 0) return;
    if (!members.has(id)) members.set(id, []);
    members.get(id).push(i);
  });
  const labels = new Map();
  // Primary groups get first choice of shared labels, even if a pair has lower repo IDs.
  for (const [id, ids] of [...members].sort(([a], [b]) => a - b)) {
    const center = centroid(ids.map((i) => points[i]));
    const counts = new Map();
    for (const i of ids)
      for (const term of terms[i])
        counts.set(term, (counts.get(term) || 0) + 1);
    const candidates = [];
    for (const [term, count] of counts) {
      const coverage = count / ids.length;
      if (count < 2 || coverage < cfg.labelCoverage) continue;
      const rarity =
        Math.log((docs.length + 1) / (total.get(term) + 1)) /
        Math.log(docs.length + 1);
      const base = cfg.coverageWeight * coverage + cfg.rarityWeight * rarity;
      candidates.push({ term, coverage, base });
    }
    candidates.sort((a, b) => b.base - a.base || b.term.length - a.term.length);
    const scores = ids.map((i) => cosine(points[i], center));
    const best = ids[scores.indexOf(Math.max(...scores))];
    labels.set(id, {
      center,
      candidates: candidates.slice(0, cfg.labelCandidates),
      cohesion: scores.reduce((a, b) => a + b, 0) / ids.length,
      representative: docs[best].name,
    });
  }
  return labels;
}

export function nameTopics(labels, embeddings = new Map()) {
  const used = new Set();
  for (const [id, label] of labels) {
    const ranked = label.candidates
      .map((c) => {
        const vector = embeddings.get(c.term);
        const relevance = vector
          ? Math.max(0, cosine(vector, label.center))
          : 0;
        return { ...c, score: c.base + cfg.semanticWeight * relevance };
      })
      .sort((a, b) => b.score - a.score);
    const chosen = [];
    for (const candidate of ranked) {
      if (
        chosen.some(
          (t) =>
            t.term.includes(candidate.term) || candidate.term.includes(t.term),
        )
      )
        continue;
      chosen.push(candidate);
      if (chosen.length === 4) break;
    }
    label.terms = chosen.map((c) => c.term);
    label.name =
      label.terms.slice(0, 2).join(" · ") || "Near " + label.representative;
    if (used.has(label.name)) label.name += " · " + (id + 1);
    used.add(label.name);
    label.coverage = chosen[0]?.coverage;
  }
}
