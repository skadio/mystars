import { Trends, DateNotice } from "./Trends";
import React, { useRef, useState } from "react";
import { Scan, Move, Plus, Minus, Maximize2, ArrowLeft, X } from "lucide-react";
import { exploration as cfg, github } from "./engine/config";
import {
  fitCluster,
  galaxyPosition,
  fitRegion,
  homeCamera,
} from "./engine/galaxy.js";
import "./explore.css";

const color = (i) => (i < 0 ? "#9698a6" : cfg.palette[i % cfg.palette.length]);

const short = (s, n = 19) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const repoName = (r) => r.name.split("/").pop();
function activate(fn) {
  return {
    role: "button",
    tabIndex: 0,
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    },
  };
}

export function Scope({ selection, depth, undo, clear, count }) {
  if (!selection) return null;
  const { cluster } = selection;
  return (
    <div className="scope">
      <button onClick={undo} title="Undo last selection">
        <ArrowLeft />
        Back
      </button>
      <span>
        {selection.name} · {count} matches
        {cluster && (
          <small>
            Full cluster · cohesion {cluster.cohesion.toFixed(2)} · closest repo{" "}
            {cluster.representative}
            {cluster.coverage != null &&
              " · leading term in " +
                Math.round(cluster.coverage * 100) +
                "% of members"}
          </small>
        )}
      </span>
      {depth > 1 && (
        <button onClick={clear}>
          Clear selection
          <X />
        </button>
      )}
    </div>
  );
}
function Groups({ groups, pick, compact = false, active }) {
  return (
    <div className={compact ? "legend" : "groupCards"}>
      {groups.map((g) => (
        <button
          key={g.id}
          aria-pressed={active === g.id}
          title={(active === g.id ? "Deselect " : "Select ") + g.name}
          style={{ "--tone": color(g.id) }}
          onClick={() => pick(g)}
        >
          <i />
          <span>
            {g.name}
            {!compact &&
              (g.id < 0 ? (
                <small>No strong community match</small>
              ) : (
                <>
                  <small>
                    Cohesion {g.cohesion.toFixed(2)} · {g.representative}
                  </small>
                  {g.terms.length > 2 && (
                    <small>{g.terms.slice(2).join(" · ")}</small>
                  )}
                </>
              ))}
          </span>
          <strong>{g.ids.length}</strong>
        </button>
      ))}
    </div>
  );
}

const { width: W, height: H, maxZoom } = cfg.galaxy;
function Galaxy({ points, active, groups, pick, graph, camera, setCamera }) {
  const svg = useRef(),
    drag = useRef();
  const [brush, changeTool] = useState(false),
    [box, draw] = useState(null),
    [hover, peek] = useState(null);
  const { x, y, z } = camera;
  function local(e) {
    const p = svg.current.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    return p.matrixTransform(svg.current.getScreenCTM().inverse());
  }
  function zoom(factor) {
    const scale = Math.max(1, Math.min(maxZoom, z * factor));
    setCamera({
      z: scale,
      x: Math.max(
        W * (1 - scale),
        Math.min(0, W / 2 + ((x - W / 2) * scale) / z),
      ),
      y: Math.max(
        H * (1 - scale),
        Math.min(0, H / 2 + ((y - H / 2) * scale) / z),
      ),
    });
  }
  const visible =
    active == null ? points : points.filter((p) => p.group === active);
  const dots = visible.map((p) => ({
    ...p,
    ...galaxyPosition(p, camera),
  }));
  function selectCluster(group) {
    peek(null);
    changeTool(false);
    pick(
      group.name,
      group.ids,
      group.id >= 0 ? group : null,
      fitCluster(points, group.ids),
      group.id,
    );
  }
  function down(e) {
    if (e.button !== 0 || (!brush && e.target.closest("circle"))) return;
    svg.current.setPointerCapture(e.pointerId);
    drag.current = { start: local(e), x, y };
  }
  function move(e) {
    if (!drag.current) return;
    const { start, x, y } = drag.current,
      p = local(e);
    if (brush)
      draw({
        x: Math.min(start.x, p.x),
        y: Math.min(start.y, p.y),
        width: Math.abs(start.x - p.x),
        height: Math.abs(start.y - p.y),
      });
    else
      setCamera({
        z,
        x: Math.max(W * (1 - z), Math.min(0, x + p.x - start.x)),
        y: Math.max(H * (1 - z), Math.min(0, y + p.y - start.y)),
      });
  }
  function finish() {
    if (box) {
      const ids = dots
        .filter(
          (d) =>
            d.cx >= box.x &&
            d.cx <= box.x + box.width &&
            d.cy >= box.y &&
            d.cy <= box.y + box.height,
        )
        .map((d) => d.id);
      if (ids.length) {
        pick("Galaxy region", ids, null, fitRegion(camera, box));
        peek(null);
        changeTool(false);
      }
    }
    drag.current = null;
    draw(null);
  }
  return (
    <>
      <div className="chartBar">
        <small>
          {visible.length} mapped · {groups.filter((g) => g.id >= 0).length}{" "}
          clusters
        </small>
        <div>
          <button aria-pressed={!brush} onClick={() => changeTool(false)}>
            <Move />
            Pan
          </button>
          <button aria-pressed={brush} onClick={() => changeTool(true)}>
            <Scan />
            Select area
          </button>
          <button
            aria-label="Zoom out"
            disabled={z <= 1}
            onClick={() => zoom(1 / 1.5)}
          >
            <Minus />
          </button>
          <button
            aria-label="Zoom in"
            disabled={z >= maxZoom}
            onClick={() => zoom(1.5)}
          >
            <Plus />
          </button>
          <button aria-label="Fit galaxy" onClick={() => setCamera(homeCamera)}>
            <Maximize2 />
          </button>
        </div>
      </div>
      <svg
        className={"sky " + (brush ? "brush" : "")}
        ref={svg}
        viewBox={["0", "0", W, H].join(" ")}
        aria-label="Semantic Galaxy"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={() => {
          drag.current = null;
          draw(null);
        }}
        onPointerLeave={() => peek(null)}
      >
        {dots.map((d) => (
          <circle
            key={d.id}
            cx={d.cx}
            cy={d.cy}
            r={hover?.id === d.id ? 8 : Math.min(7, 3 + z)}
            fill={color(d.group)}
            aria-label={d.name}
            onPointerEnter={() => peek(d)}
            onFocus={() => peek(d)}
            {...activate(() => {
              if (!brush) graph(d.id);
            })}
          >
            <title>
              {d.name} · {d.topic}
            </title>
          </circle>
        ))}
        {box && (
          <rect
            {...box}
            fill="#ae94ff33"
            stroke="#d3c4ff"
            pointerEvents="none"
          />
        )}
      </svg>
      <small className="caption">
        {brush
          ? "Drag a rectangle to zoom in and filter all tabs."
          : hover
            ? hover.name + " · " + hover.topic
            : "Select a star to explore its neighbors. Select a cluster to zoom in. Select it again to zoom out."}
      </small>
      <Groups groups={groups} pick={selectCluster} active={active} compact />
    </>
  );
}

function Heatmap({ heat, pick, active, years }) {
  const ranges = years ? heat.labels : cfg.bands.map(([, name]) => name);
  const band = (i) => (years ? "year-" + ranges[i] : i);
  const column = active?.groupId == null ? active?.band : undefined;
  return (
    <>
      <div className="matrix">
        <table>
          <thead>
            <tr>
              <th>{years ? "Trend / year starred" : "Cluster / last push"}</th>
              {ranges.map((range, i) => {
                const ids = heat.columns[i];
                const selected = column === band(i);
                const label =
                  (years ? "Year starred · " : "Last push · ") + range;
                return (
                  <th key={range} scope="col">
                    <button
                      aria-pressed={selected}
                      aria-label={label + " · " + ids.length}
                      title={
                        (selected ? "Deselect " : "Select ") +
                        label +
                        " · " +
                        ids.length
                      }
                      disabled={!ids.length && !selected}
                      onClick={() =>
                        pick(label, ids, null, homeCamera, null, band(i))
                      }
                    >
                      {range}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {heat.lines.map((row) => {
              const selected =
                active?.groupId === row.id && active.band == null;
              return (
                <tr
                  key={row.id}
                  className={selected ? "selectedRow" : undefined}
                >
                  <th scope="row">
                    <button
                      aria-pressed={selected}
                      title={
                        (selected ? "Deselect " : "Select all matches in ") +
                        row.name
                      }
                      onClick={() =>
                        pick(
                          row.name,
                          row.cells.flat(),
                          row.cluster,
                          homeCamera,
                          row.id,
                        )
                      }
                    >
                      <span>{row.name}</span> <small>{row.count}</small>
                    </button>
                  </th>
                  {row.cells.map((ids, i) => {
                    const label = row.name + " · " + ranges[i];
                    return (
                      <td
                        key={i}
                        className={
                          column === band(i) ? "selectedColumn" : undefined
                        }
                      >
                        <button
                          title={label + " · " + ids.length}
                          aria-label={label + " · " + ids.length}
                          aria-pressed={
                            active?.groupId === row.id &&
                            active.band === band(i)
                          }
                          disabled={!ids.length}
                          style={{
                            background: ids.length
                              ? "rgba(129,92,235," +
                                (0.18 +
                                  0.74 * Math.sqrt(ids.length / heat.max)) +
                                ")"
                              : undefined,
                          }}
                          onClick={() =>
                            pick(
                              label,
                              ids,
                              row.cluster,
                              homeCamera,
                              row.id,
                              band(i),
                            )
                          }
                        >
                          {ids.length || "·"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Graph({ graph: g, focus, pick }) {
  const { nodes, edges, center } = g;
  const coords = nodes.map((_, i) => {
    const a = (i * Math.PI * 2) / nodes.length - Math.PI / 2;
    return { x: 390 + 258 * Math.cos(a), y: 210 + 155 * Math.sin(a) };
  });
  return (
    <>
      <div className="chartBar">
        <strong>{center.name}</strong>
        <button
          disabled={!nodes.length}
          onClick={() =>
            pick(
              "Neighbors of " + center.name,
              nodes.map((n) => n.id),
            )
          }
        >
          Select neighbors
        </button>
      </div>
      {nodes.length ? (
        <>
          <div className="graphScroll">
            <svg
              className="network"
              viewBox="0 0 780 420"
              aria-label="Repository similarity graph"
            >
              {edges.map(({ i, j, score }) => (
                <line
                  key={i + "-" + j}
                  x1={coords[i].x}
                  y1={coords[i].y}
                  x2={coords[j].x}
                  y2={coords[j].y}
                  stroke="#67ded882"
                  strokeDasharray="4 6"
                >
                  <title>{score.toFixed(3)}</title>
                </line>
              ))}
              {coords.map(({ x, y }, i) => (
                <line
                  key={i}
                  x1="390"
                  y1="210"
                  x2={x}
                  y2={y}
                  stroke="#ad94ff"
                  strokeOpacity={0.35 + nodes[i].score * 0.55}
                  strokeWidth={Math.max(1, nodes[i].score * 4)}
                />
              ))}
              <g transform="translate(390 210)">
                <rect
                  x="-92"
                  y="-22"
                  width="184"
                  height="44"
                  rx="22"
                  fill="#b79cff"
                />
                <text y="5" fill="#160f2b">
                  {short(repoName(center))}
                </text>
              </g>
              {nodes.map((n, i) => (
                <g
                  key={n.id}
                  transform={`translate(${coords[i].x} ${coords[i].y})`}
                  {...activate(() => focus(n.id))}
                >
                  <title>{n.name}</title>
                  <rect x="-84" y="-26" width="168" height="52" rx="12" />
                  <text y="-3">{short(repoName(n), 17)}</text>
                  <text y="15" fill="#70dfcf">
                    {n.score.toFixed(3)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <small>
            Select a node to recenter. Solid edges show cosine similarity to the
            center. Dashed edges connect neighbors scoring at least {cfg.edge}{" "}
            with each other.
          </small>
        </>
      ) : (
        <p>No other indexed repositories in this selection.</p>
      )}
    </>
  );
}

function Reference({ r }) {
  return (
    <div>
      <a href={github.web + "/" + r.name} target="_blank" rel="noreferrer">
        {r.name}
      </a>
      <small>
        {r.language} · ★ {r.stars.toLocaleString()} ·{" "}
        {r.archived
          ? "Archived"
          : r.pushed
            ? new Date(r.pushed).toLocaleDateString()
            : "No push date"}
      </small>
    </div>
  );
}
function Matches({ visual, view, pick, focus, f, set }) {
  const pairs = view === "Overlap";
  const list = pairs ? visual.overlaps?.pairs : visual.graph?.nodes;
  return (
    <>
      {pairs ? (
        <>
          <label className="pairLimit">
            Minimum cosine{" "}
            <input
              type="range"
              min="0.35"
              max="1"
              step=".01"
              value={f.overlap}
              onChange={(e) => set({ overlap: e.target.valueAsNumber })}
            />
            <output>{f.overlap.toFixed(2)}</output>
          </label>
          <small>
            {visual.overlaps?.total ?? 0} potential overlaps · Showing up to{" "}
            {cfg.maxPairs} strongest matches. Similar descriptions can indicate
            alternatives, forks or repeated metadata.
          </small>
        </>
      ) : (
        <div className="chartBar">
          <strong>Similar to {visual.graph.center.name}</strong>
          <button onClick={() => focus(visual.graph.center.id)}>
            Open graph
          </button>
        </div>
      )}
      {!list?.length && <p>No matching pairs among indexed repositories.</p>}
      {list?.map((n) => {
        const a = pairs ? n.a : visual.graph.center,
          b = pairs ? n.b : n;
        return (
          <div className="pair" key={a.id + "-" + b.id}>
            <b>{n.score.toFixed(3)}</b>
            {pairs && <Reference r={a} />}
            <Reference r={b} />
            <button
              onClick={() =>
                pick("Compare " + repoName(a) + " + " + repoName(b), [
                  a.id,
                  b.id,
                ])
              }
            >
              Compare
            </button>
          </div>
        );
      })}
    </>
  );
}
export function Explore({
  view,
  change,
  visual = {},
  f,
  set,
  pick,
  camera,
  setCamera,
  count,
  indexed,
}) {
  const focus = (id) => {
    set({ focus: id });
    change("Graph");
  };
  let content;
  if (visual.failed)
    content = <p>Could not calculate this view. Try a smaller library.</p>;
  else if (view === "Trends")
    content = (
      <Trends
        f={f}
        set={set}
        data={visual.history}
        indexed={indexed}
        pick={pick}
      />
    );
  else if (view === "Heatmap")
    content = (
      <>
        <div className="chartBar">
          <div>
            <button
              aria-pressed={!f.heatYears}
              onClick={() => set({ heatYears: false })}
            >
              Cluster / last push
            </button>
            <button
              aria-pressed={f.heatYears}
              onClick={() => set({ heatYears: true })}
            >
              Trend / year starred
            </button>
          </div>
        </div>
        {!visual.heat || Boolean(visual.years) !== f.heatYears ? (
          <small>Preparing heatmap…</small>
        ) : (
          <>
            <DateNotice data={visual.heat} />
            {visual.heat.lines.length ? (
              <Heatmap
                heat={visual.heat}
                years={f.heatYears}
                pick={pick}
                active={f.selection?.legend}
              />
            ) : (
              <small>No matching repositories for this view.</small>
            )}
          </>
        )}
      </>
    );
  else if (!count && !visual.groups?.length)
    content = <p>No repositories in this view.</p>;
  else if (view === "Galaxy" && visual.points?.length)
    content = (
      <Galaxy
        active={f.selection?.legend?.groupId}
        {...visual}
        graph={focus}
        {...{ pick, camera, setCamera }}
      />
    );
  else if (view === "Clusters" && visual.groups?.length)
    content = (
      <>
        <small>
          {visual.semantic
            ? "Labels use meaning, coverage and distinctiveness."
            : visual.semantic === false
              ? "Model unavailable. Labels use coverage and distinctiveness."
              : "Indexing in progress. Clusters may change."}{" "}
          Select a cluster to filter the list below. Select it again to clear.
        </small>
        <Groups
          groups={visual.groups}
          active={f.selection?.legend?.groupId}
          pick={(g) =>
            pick(g.name, g.ids, g.id >= 0 ? g : null, homeCamera, g.id)
          }
        />
      </>
    );
  else if (view === "Graph" && visual.graph)
    content = <Graph graph={visual.graph} focus={focus} pick={pick} />;
  else if (
    (view === "Overlap" && visual.overlaps) ||
    (view === "Similar" && visual.graph)
  )
    content = <Matches {...{ visual, view, pick, focus, f, set }} />;
  else
    content = (
      <p role="status">
        {indexed
          ? "Preparing this view for indexed matches…"
          : "Waiting for local embeddings."}
      </p>
    );
  return <div className="explorer">{content}</div>;
}
