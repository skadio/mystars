import { centroid, cosine } from "./communities.js";
import { trends as cfg, exploration } from "./config.js";
import { cutoff } from "./search.js";

// One vote per Leiden cluster. Never move an individual repository between clusters.
export function broadTopics(labels, points) {
  const groups = [...labels].sort(([a], [b]) => a - b);
  const result = new Map();
  if (!groups.length) return result;
  const vectors = groups.map(([, g]) => g.center);
  const k = Math.min(
    cfg.maxTopics,
    Math.ceil(Math.sqrt(groups.length * 2)),
    groups.length,
  );
  // Favor well-supported seeds so tiny, isolated clusters don't dominate.
  const sizes = new Map();
  for (const { group } of points) sizes.set(group, (sizes.get(group) || 0) + 1);
  const weights = groups.map(([id]) => sizes.get(id) || 1);
  const centers = [vectors[weights.indexOf(Math.max(...weights))]];
  const nearest = vectors.map(() => -Infinity);
  while (centers.length < k) {
    vectors.forEach(
      (v, i) => (nearest[i] = Math.max(nearest[i], cosine(v, centers.at(-1)))),
    );
    const scores = nearest.map((s, i) => weights[i] * Math.max(0, 1 - s) ** 2);
    const best = Math.max(...scores);
    if (best < 1e-12) break;
    centers.push(vectors[scores.indexOf(best)]);
  }
  const assignment = vectors.map(() => -1);
  for (let step = 0; step < cfg.iterations; step++) {
    let moved = false;
    vectors.forEach((v, i) => {
      const scores = centers.map((c) => cosine(c, v));
      const best = scores.indexOf(Math.max(...scores));
      if (assignment[i] !== best) moved = true;
      assignment[i] = best;
    });
    if (!moved) break;
    centers.forEach((_, j) => {
      const members = vectors.filter((_, i) => assignment[i] === j);
      if (members.length) centers[j] = centroid(members);
    });
  }
  const used = new Set();
  centers.forEach((center, j) => {
    const children = groups.filter((_, i) => assignment[i] === j);
    if (!children.length) return;
    const terms = new Map();
    for (const [, g] of children) {
      g.terms.forEach((word, i) =>
        terms.set(
          word,
          (terms.get(word) || 0) + cosine(center, g.center) / (1 + i),
        ),
      );
    }
    const ranked = [...terms.keys()].sort(
      (a, b) => terms.get(b) - terms.get(a),
    );
    const first = ranked[0],
      second = ranked.find((w) => !w.includes(first) && !first.includes(w));
    let name =
      [first, second].filter(Boolean).join(" · ") || children[0][1].name;
    if (used.has(name)) name += " · " + (j + 1);
    used.add(name);
    const topic = {
      id: "topic-" + j,
      name,
      color: exploration.palette[j % exploration.palette.length],
      clusters: children.map(([, g]) => g.name),
    };
    for (const [id] of children) result.set(id, topic);
  });
  return result;
}

const month = (t) => {
  const d = new Date(t);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
};
const period = (m, step) => Math.floor(m / step) * step;
function label(m, step) {
  const year = Math.floor(m / 12);
  if (step === 12) return String(year);
  return step === 3
    ? "Q" + (1 + (m % 12) / 3) + " " + year
    : year + "-" + String((m % 12) + 1).padStart(2, "0");
}
const ids = (rows) => rows.map((r) => r.id);
const fallback = {
  id: "topic-other",
  name: exploration.outliers,
  color: "#9294a8",
  clusters: [],
};
const pending = { ...fallback, id: "topic-pending", name: "Unclustered" };
function lifecycle(rows) {
  const counts = new Map();
  for (const r of rows) {
    const m = month(r.starredAt);
    counts.set(m, (counts.get(m) || 0) + 1);
  }
  const peak = [...counts].sort((a, b) => b[1] - a[1])[0];
  return {
    first: label(month(rows[0].starredAt), 1),
    last: label(month(rows.at(-1).starredAt), 1),
    months: counts.size,
    peak: label(peak[0], 1),
    peakCount: peak[1],
  };
}
function momentum(rows, start, mid, previousTotal, currentTotal) {
  const before = rows.filter((r) => r.starredAt >= start && r.starredAt < mid);
  const after = rows.filter((r) => r.starredAt >= mid);
  const previous = before.length,
    current = after.length;
  const delta =
    previousTotal && currentTotal
      ? 100 * (current / currentTotal - previous / previousTotal)
      : null;
  let status = "Steady";
  if (Math.max(previous, current) < cfg.minEvidence) status = "Low activity";
  else if (!previous)
    status = rows[0].starredAt < start ? "Rediscovered" : "Emerging";
  else if (!current) status = "Fading";
  else if (delta >= cfg.minShareChange) status = "Growing";
  else if (delta <= -cfg.minShareChange) status = "Fading";
  return { previous, current, delta, status, ids: ids([...before, ...after]) };
}

export function timeline(rows, points, topics, options, now = new Date()) {
  const years = options.view === "Heatmap";
  const step = years ? 12 : options.trendStep;
  const dated = rows
    .filter((r) => r.starredAt > 0 && r.starredAt <= +now)
    .sort((a, b) => a.starredAt - b.starredAt);
  const missing = rows.length - dated.length;
  if (!dated.length) return { missing, lines: [] };
  const byId = new Map(
    points.map((p) => [p.id, topics.get(p.group) ?? fallback]),
  );
  const mid = +now - options.trendDays * 86400000,
    start = 2 * mid - now;
  const recent = dated.filter((r) => r.starredAt >= mid).length,
    previous = dated.filter(
      (r) => r.starredAt >= start && r.starredAt < mid,
    ).length;
  const since =
    years || !options.trendMonths
      ? dated[0].starredAt
      : cutoff(options.trendMonths, now);
  const first = period(month(since), step);
  const labels = Array.from(
    { length: 1 + (period(month(now), step) - first) / step },
    (_, i) => label(first + i * step, step),
  );
  const columns = labels.map(() => []);
  const buckets = new Map();
  for (const r of dated) {
    const topic = byId.get(r.id) ?? pending;
    if (!buckets.has(topic.id))
      buckets.set(topic.id, { ...topic, all: [], cells: labels.map(() => []) });
    const group = buckets.get(topic.id);
    group.all.push(r);
    if (r.starredAt < since) continue;
    const i = (period(month(r.starredAt), step) - first) / step;
    group.cells[i].push(r.id);
    columns[i].push(r.id);
  }
  const lines = [],
    changes = [];
  for (const { all, ...topic } of buckets.values()) {
    const change = momentum(all, start, mid, previous, recent);
    if (change.ids.length && topic.clusters.length)
      changes.push({ ...topic, ...change });
    const visible = all.filter((r) => r.starredAt >= since);
    if (visible.length)
      lines.push({
        ...topic,
        count: visible.length,
        ids: ids(visible),
        ...lifecycle(visible),
      });
  }
  lines.sort(
    (a, b) =>
      Number(!a.clusters.length) - Number(!b.clusters.length) ||
      b.count - a.count,
  );
  changes.sort(
    (a, b) => (b.delta ?? 0) - (a.delta ?? 0) || b.current - a.current,
  );
  return {
    labels,
    columns,
    lines,
    missing,
    changes,
    previous,
    recent,
    count: columns.flat().length,
    max: Math.max(1, ...lines.flatMap((l) => l.cells.map((c) => c.length))),
  };
}

// Center each stack and share the same smooth boundaries between adjacent ribbons.
export function streamLayers({ lines, columns }, share) {
  const totals = columns.map((c) => c.length);
  const peak = Math.max(1, ...totals);
  const scale = totals.map((n) => (share ? 1 / Math.max(1, n) : 1 / peak));
  const offset = totals.map((n, i) => (1 - n * scale[i]) / 2);
  const dx = 1000 / columns.length;
  function trace(values, reverse) {
    const data = values.map((v, i) => [(i + 0.5) * dx, 200 * v]);
    if (reverse) data.reverse();
    let path = (reverse ? "L1000 " : "M0 ") + data[0][1] + "L" + data[0];
    for (let i = 1; i < data.length; i++) {
      const x = (data[i - 1][0] + data[i][0]) / 2;
      path +=
        "C" +
        x +
        "," +
        data[i - 1][1] +
        " " +
        x +
        "," +
        data[i][1] +
        " " +
        data[i];
    }
    return path + "L" + (reverse ? 0 : 1000) + " " + data.at(-1)[1];
  }
  return lines.map((line) => {
    const top = trace(offset, false);
    line.cells.forEach((c, i) => (offset[i] += c.length * scale[i]));
    return top + trace(offset, true) + "Z";
  });
}
