import React, { useState } from "react";
import { trends as cfg } from "./engine/config.js";
import "./trends.css";

function Choice({ label, items, value, onChange }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {items.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
}
export function DateNotice({ data }) {
  if (!data?.missing) return null;
  return (
    <p className="dateNote">
      {data.missing} without a star date. {cfg.missingDates}
    </p>
  );
}
function Evolution({ data, active, choose, share }) {
  const [hover, peek] = useState(null);
  const { labels, columns, lines, layers } = data;
  const peak = Math.max(...columns.map((c) => c.length));
  const selected = hover ?? active;
  const stride = Math.ceil(labels.length / 7);
  return (
    <>
      <div className="trendPlot">
        <div
          className="trendCanvas"
          style={{ minWidth: Math.max(460, columns.length * 19) }}
        >
          <div className="timeBars">
            {columns.map((c, i) => {
              const key = "period-" + labels[i],
                name = labels[i] + " · " + c.length + " stars";
              return (
                <button
                  key={key}
                  title={name}
                  aria-label={name}
                  aria-pressed={active === key}
                  disabled={!c.length}
                  onClick={() => choose(labels[i], c, key)}
                >
                  <i style={{ height: (c.length / peak) * 100 + "%" }} />
                  {i % stride === 0 && <small>{labels[i]}</small>}
                </button>
              );
            })}
          </div>
          <svg
            viewBox="0 0 1000 200"
            role="group"
            aria-label="Starred repositories by topic over time"
            preserveAspectRatio="none"
            onPointerLeave={() => peek(null)}
          >
            {lines.map((line, i) => (
              <path
                key={line.id}
                d={layers[i]}
                fill={line.color}
                opacity={
                  String(selected).startsWith("topic-") && selected !== line.id
                    ? 0.28
                    : 0.96
                }
                onPointerEnter={() => peek(line.id)}
                onClick={() => choose(line.name, line.ids, line.id)}
              >
                <title>{line.name + " · " + line.count + " stars"}</title>
              </path>
            ))}
          </svg>
        </div>
      </div>
      <small className="trendHint">
        {lines.find((l) => l.id === hover)?.name ??
          (share
            ? "Ribbon width shows the share of each period."
            : "Ribbon width shows stars per period.")}{" "}
        Select a bar for a period or a ribbon for a topic.
      </small>
      <div className="topicKeys">
        {lines.map((l) => (
          <button
            key={l.id}
            title={l.clusters.join(", ") || l.name}
            style={{ "--topic": l.color }}
            aria-pressed={active === l.id}
            onPointerEnter={() => peek(l.id)}
            onPointerLeave={() => peek(null)}
            onClick={() => choose(l.name, l.ids, l.id)}
          >
            {l.name} <b>{l.count}</b>
          </button>
        ))}
      </div>
    </>
  );
}
function Emerging({ data, days, active, choose }) {
  return (
    <>
      <p className="trendHint">
        Previous {days} days · {data.previous} stars &nbsp; / &nbsp; Latest{" "}
        {days} days · {data.recent} stars. Change is in percentage points of all
        dated stars in each window.
      </p>
      <div className="trendTable">
        <table>
          <thead>
            <tr>
              <th>Topic</th>
              <th>Previous</th>
              <th>Latest</th>
              <th>Share change</th>
              <th>Pattern</th>
            </tr>
          </thead>
          <tbody>
            {data.changes.map((l) => {
              const key = "change-" + days + "-" + l.id;
              return (
                <tr key={key}>
                  <th scope="row">
                    <button
                      style={{ "--topic": l.color }}
                      aria-pressed={active === key}
                      onClick={() =>
                        choose(l.name + " · both windows", l.ids, key)
                      }
                    >
                      {l.name}
                    </button>
                  </th>
                  <td>{l.previous}</td>
                  <td>{l.current}</td>
                  <td
                    className={l.delta > 0 ? "gain" : l.delta < 0 ? "loss" : ""}
                  >
                    {l.delta == null
                      ? "—"
                      : (l.delta > 0 ? "+" : "") + l.delta.toFixed(1) + " pp"}
                  </td>
                  <td>{l.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!data.changes.length && <p>No assigned topics in these windows.</p>}
    </>
  );
}
function Lifecycle({ data, active, choose }) {
  const peak = data.max;
  return (
    <>
      <small className="trendHint">
        Brighter blocks mean more stars. Gaps mark periods without stars. Select
        any block to inspect it.
      </small>
      <div className="trendTable">
        <table>
          <thead>
            <tr>
              <th>Topic</th>
              <th>First → last</th>
              <th>
                Activity · {data.labels[0]} → {data.labels.at(-1)}
              </th>
              <th>Active months</th>
              <th>Peak month</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line) => (
              <tr key={line.id}>
                <th scope="row">
                  <button
                    style={{ "--topic": line.color }}
                    aria-pressed={active === line.id}
                    onClick={() => choose(line.name, line.ids, line.id)}
                  >
                    {line.name} · {line.count}
                  </button>
                </th>
                <td>
                  {line.first} → {line.last}
                </td>
                <td>
                  <div className="lifeTrack">
                    {line.cells.map((cell, i) => {
                      const key = line.id + "-" + data.labels[i],
                        name = line.name + " · " + data.labels[i];
                      return (
                        <button
                          key={key}
                          disabled={!cell.length}
                          title={name + " · " + cell.length}
                          aria-label={name + " · " + cell.length}
                          aria-pressed={active === key}
                          style={{
                            background: cell.length ? line.color : undefined,
                            opacity: cell.length
                              ? 0.35 + 0.65 * Math.sqrt(cell.length / peak)
                              : 1,
                          }}
                          onClick={() => choose(name, cell, key)}
                        />
                      );
                    })}
                  </div>
                </td>
                <td>{line.months}</td>
                <td>
                  {line.peak} · {line.peakCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Trends({ data, f, set, pick, indexed }) {
  const mode = f.trendView,
    active = f.selection?.legend?.groupId;
  function choose(name, ids, key) {
    pick(name, ids, null, undefined, key);
  }
  return (
    <div className="trends">
      <div className="chartBar">
        <div>
          {cfg.views.map((v) => (
            <button
              key={v}
              aria-pressed={mode === v}
              onClick={() => set({ trendView: v })}
            >
              {v}
            </button>
          ))}
        </div>
        <div>
          {mode === "Emerging" ? (
            <Choice
              label="Comparison window"
              items={cfg.windows.map((n) => [n, n + " days"])}
              value={f.trendDays}
              onChange={(trendDays) => set({ trendDays })}
            />
          ) : (
            <>
              <Choice
                label="Starring history"
                items={cfg.ranges}
                value={f.trendMonths}
                onChange={(trendMonths) => set({ trendMonths })}
              />
              <Choice
                label="Group stars by"
                items={cfg.intervals}
                value={f.trendStep}
                onChange={(trendStep) => set({ trendStep })}
              />
              {mode === "Evolution" && (
                <button
                  aria-pressed={f.trendShare}
                  onClick={() => set({ trendShare: !f.trendShare })}
                >
                  Share %
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <DateNotice data={data} />
      {!data ? (
        <small>Preparing history…</small>
      ) : !data.labels ? (
        <small>No dated stars in this selection.</small>
      ) : (
        <>
          {data.lines.some((l) => l.id === "topic-pending") && (
            <small>Topic indexing in progress · {indexed || 0} indexed</small>
          )}
          {mode === "Emerging" ? (
            <Emerging
              data={data}
              days={f.trendDays}
              active={active}
              choose={choose}
            />
          ) : !data.count ? (
            <p>No stars in this period. Try a longer range.</p>
          ) : (
            <>
              <small className="trendHint">
                {data.count} stars ·{" "}
                {data.lines.filter((l) => l.clusters.length).length} topics ·{" "}
                {data.labels[0]} → {data.labels.at(-1)} · UTC
              </small>
              {mode === "Evolution" ? (
                data.layers && (
                  <Evolution
                    data={data}
                    active={active}
                    choose={choose}
                    share={f.trendShare}
                  />
                )
              ) : (
                <Lifecycle data={data} active={active} choose={choose} />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
