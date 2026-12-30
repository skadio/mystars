import { rememberUser, initialLibrary, shareLink } from "./engine/library.js";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Star,
  RefreshCw,
  ChevronDown,
  Search,
  Settings2,
  SlidersHorizontal,
  PanelLeft,
  ArrowUpDown,
  GitCommitHorizontal,
  X,
  CodeXml,
} from "lucide-react";
import { homeCamera, legendScope } from "./engine/galaxy.js";
import "./style.css";
import { Explore, Scope, RepositoryLink } from "./Explore";

import {
  ui,
  project,
  defaults,
  colors,
  github,
  storage,
  messages,
  labels,
} from "./engine/config.js";
document.title = ui.title + " · " + labels.subtitle;
const dot = (name) => (
  <i style={{ background: colors[name] || ui.fallbackColor }} />
);
const compact = new Intl.NumberFormat(ui.locale, {
  notation: "compact",
  maximumFractionDigits: ui.starDecimals,
});
function age(time) {
  if (!time) return labels.unknown;
  const days = Math.floor((Date.now() - time) / 86400000);
  if (days <= 0) return labels.today;
  const [n, unit] =
    days >= 365
      ? [Math.floor(days / 365), labels.year]
      : days >= 31
        ? [Math.floor(days / 30), labels.month]
        : [days, labels.day];
  return n + " " + unit + (n > 1 ? "s" : "") + labels.ago;
}
function Repo({ showDate, r, related, indexed, graph, center }) {
  return (
    <article
      className={graph && indexed ? "graphRepo" : undefined}
      data-center={center || undefined}
      onClick={
        graph && indexed
          ? (e) => {
              if (
                !e.target.closest("a,button") &&
                !window.getSelection()?.toString()
              )
                related(r.id, true);
            }
          : undefined
      }
    >
      <img
        crossOrigin="anonymous"
        loading="lazy"
        src={r.avatar + "&s=" + ui.repoAvatar}
        alt=""
      />
      <div>
        <RepositoryLink name={r.name} />
        {Object.entries(ui.health).map(
          ([key, label]) => r[key] && <em key={key}>{label}</em>,
        )}
        {r.centroid != null && (
          <small
            className="centroid"
            title="Cosine similarity between this repository and the full cluster’s normalized mean vector"
          >
            {labels.centroid} {r.centroid.toFixed(3)}
          </small>
        )}
        {graph && r.centerScore != null && (
          <small className="centroid">
            {labels.centerSimilarity} {r.centerScore.toFixed(3)}
          </small>
        )}
        {r.description && <p>{r.description}</p>}
        <footer>
          <span>
            {dot(r.language)}
            {r.language}
          </span>
          <span title={r.stars.toLocaleString()}>
            <Star size={15} />
            {compact.format(r.stars)}
          </span>
          <span title={new Date(r.pushed).toLocaleDateString()}>
            <GitCommitHorizontal size={17} />
            {labels.push} {age(r.pushed)}
          </span>
          {showDate && r.starredAt > 0 && (
            <span>
              Starred {new Date(r.starredAt).toISOString().slice(0, 10)}
            </span>
          )}
          <div className="related">
            <button
              className="link"
              disabled={!indexed}
              onClick={() => related(r.id)}
            >
              {labels.similar}
            </button>
            <button
              className="link"
              disabled={!indexed}
              onClick={() => related(r.id, true)}
            >
              {labels.openGraph}
            </button>
          </div>
        </footer>
      </div>
    </article>
  );
}
function Filters({ f, set, languages, health }) {
  const [more, expand] = useState(false);
  function check(key, value) {
    const list = f[key],
      checked = list.includes(value);
    return (
      <input
        type="checkbox"
        checked={checked}
        onChange={() =>
          set({
            [key]: checked ? list.filter((x) => x !== value) : [...list, value],
          })
        }
      />
    );
  }
  return (
    <aside id="filters" aria-label={labels.filters} tabIndex={0}>
      <div className="row">
        <strong>
          <SlidersHorizontal />
          {labels.filters}
        </strong>
        <button
          className="link"
          onClick={() =>
            set({
              months: 0,
              archived: defaults.archived,
              fork: defaults.fork,
              languages: [],
            })
          }
        >
          {labels.reset}
        </button>
      </div>
      <section className="healthFilters">
        {Object.entries(ui.health).map(([key, label]) => (
          <fieldset key={key}>
            <legend>{key === "fork" ? labels.forks : label}</legend>
            <div className="segments">
              {Object.entries(ui.healthModes).map(([value, text]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={key}
                    value={value}
                    checked={f[key] === value}
                    onChange={() => set({ [key]: value })}
                  />
                  <span>
                    {text}{" "}
                    {value === "only" && <b>{health?.[key][value] ?? "–"}</b>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <label className="date">
          {labels.lastPush}
          <select
            value={f.months}
            onChange={(e) => set({ months: +e.target.value })}
          >
            {ui.periods.map(([months, label]) => (
              <option key={months} value={months}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h3>
          <CodeXml />
          {labels.languages}
        </h3>
        {languages
          .filter(
            ([name], i) =>
              more || i < ui.languageLimit || f.languages.includes(name),
          )
          .map(([name, count]) => (
            <label key={name}>
              {check("languages", name)}
              {dot(name)}
              {name}
              <small>{count}</small>
            </label>
          ))}
        {languages.length > ui.languageLimit && (
          <button className="link" onClick={() => expand(!more)}>
            {more ? labels.less : labels.all + languages.length}
            <ChevronDown />
          </button>
        )}
      </section>
    </aside>
  );
}

function Advanced({ f, set }) {
  return (
    <section id="advanced" className="advanced" aria-label={labels.advanced}>
      <div className="row">
        <strong>{labels.advanced}</strong>
        <button
          className="link"
          onClick={() =>
            set({
              mode: defaults.mode,
              minSimilarity: defaults.minSimilarity,
              keywordWeight: defaults.keywordWeight,
            })
          }
        >
          {labels.reset}
        </button>
      </div>
      <div className="modes">
        {Object.entries(labels.modes).map(([mode, title]) => (
          <button
            key={mode}
            aria-pressed={f.mode === mode}
            onClick={() => set({ mode })}
          >
            {title}
          </button>
        ))}
      </div>
      <div className="sliders">
        {[
          [
            "minSimilarity",
            labels.threshold,
            labels.thresholdHint,
            f.mode === "keyword",
          ],
          [
            "keywordWeight",
            labels.weight,
            labels.weightHint,
            f.mode !== "hybrid",
          ],
        ].map(([key, title, hint, disabled]) => (
          <div key={key} className={disabled ? "inactive" : ""}>
            <label htmlFor={key}>
              {title}
              <output>{f[key].toFixed(2)}</output>
            </label>
            <input
              id={key}
              type="range"
              min="0"
              max="1"
              step="0.01"
              disabled={disabled}
              value={f[key]}
              aria-describedby={key + "Hint"}
              onChange={(e) => set({ [key]: e.target.valueAsNumber })}
            />
            <small id={key + "Hint"}>{hint}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function Username({ user = "" }) {
  return (
    <label className="username">
      {labels.username}
      <input
        name="username"
        required
        maxLength={github.maxUsername}
        pattern={github.usernamePattern}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={labels.placeholderUser}
        defaultValue={user}
        key={user}
      />
    </label>
  );
}
function Welcome({ submit, invalid }) {
  return (
    <main className="welcome">
      <div className="intro">
        <strong className="brand">
          <Star />
          {ui.title}
        </strong>
        <h1>{labels.welcome}</h1>
        <p>{labels.intro}</p>
        {invalid && <p role="alert">{labels.invalidLink}</p>}
        <form onSubmit={submit}>
          <Username />
          <button>{labels.start}</button>
        </form>
        <small>{labels.hint}</small>
      </div>
    </main>
  );
}

function App() {
  const [tab, show] = useState("Search");

  const [similar, showSimilar] = useState(false);
  const [history, remember] = useState([]);
  const [camera, setCamera] = useState(homeCamera);
  const view = tab === "Search" ? (similar ? "Similar" : null) : tab;
  function restore(index, stayHere = false) {
    const previous = history[index];
    remember(history.slice(0, index));
    set({
      selection: previous.selection,
      sort: previous.sort,
      focus: previous.focus,
    });
    if (!stayHere) {
      show(previous.tab);
      showSimilar(previous.similar);
    }
    setCamera(stayHere && !previous.selection ? homeCamera : previous.camera);
  }
  function pick(
    name,
    ids,
    cluster = null,
    nextCamera = homeCamera,
    groupId,
    band,
  ) {
    const { selection, sort, focus } = f;
    const isPicker = groupId != null || band != null;
    const legend = isPicker ? legendScope(selection, groupId, band) : null;
    if (isPicker && !legend) return restore(history.length - 1, true);
    if (!legend || !selection?.legend)
      remember([...history, { selection, sort, focus, tab, similar, camera }]);
    set({
      selection: { name, ids, cluster, legend },
      sort: cluster ? "centroid" : sort === "centroid" ? "auto" : sort,
      focus: null,
    });
    setCamera(nextCamera);
    showSimilar(false);
    if (["Overlap", "Similar"].includes(view)) show("Search");
  }
  function pickGraph({ center, nodes }, includeCenter) {
    if (includeCenter && f.selection?.graphScope)
      return restore(history.length - 1, true);
    const next = includeCenter ? center : nodes[0];
    if (!next) return;
    const { selection, sort, focus } = f;
    const ids = nodes.map((n) => n.id);
    if (includeCenter) ids.unshift(center.id);
    remember([...history, { selection, sort, focus, tab, similar, camera }]);
    set({
      selection: {
        name: (includeCenter ? "Graph of " : "Neighbors of ") + center.name,
        ids,
        graphScope: includeCenter,
        graphSort: "center",
      },
      sort: sort === "centroid" ? "auto" : sort,
      focus: next.id,
    });
  }
  function related(id, graph = false) {
    update((prev) => ({ ...prev, focus: id }));
    showSimilar(!graph);
    show(graph ? "Graph" : "Search");
  }
  function resetContext() {
    show("Search");

    remember([]);
    showSimilar(false);
    setCamera(homeCamera);
    update(defaults);
  }
  const [advanced, expand] = useState(false);
  const [clearing, clear] = useState(false);

  const [{ user, shared }, change] = useState(() =>
    initialLibrary(window.location.search),
  );
  const [copyStatus, setCopyStatus] = useState("");
  async function copyLink() {
    const link = shareLink(window.location.href, user);
    try {
      await navigator.clipboard.writeText(link);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("manual");
    }
  }
  function switchUser(value) {
    if (shared) {
      const url = new URL(window.location.href);
      url.searchParams.delete("username");
      window.history.replaceState(window.history.state, "", url);
    }
    change({ user: value, shared: false });
  }
  const [sync, reload] = useState(0);
  const [f, update] = useState(defaults);
  const [state, receive] = useState({});
  const resultsPane = useRef(null);
  const [filtersOpen, toggle] = useState(() => window.innerWidth > 840);
  const searchBox = useRef();
  useEffect(() => {
    if (!advanced) return;
    const close = (e) => {
      if (
        e.key === "Escape" ||
        (e.type === "pointerdown" && !searchBox.current?.contains(e.target))
      )
        expand(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [advanced]);
  useEffect(() => {
    function pageResults(e) {
      if (e.key !== "PageUp" && e.key !== "PageDown") return;
      const pane = resultsPane.current;
      if (
        !pane ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.target.isContentEditable ||
        e.target.closest(
          "dialog, select, textarea, input[type=range], input[type=number], aside:focus",
        )
      )
        return;
      e.preventDefault();
      pane.scrollBy(0, pane.clientHeight * (e.key === "PageDown" ? 0.9 : -0.9));
    }
    document.addEventListener("keydown", pageResults);
    return () => document.removeEventListener("keydown", pageResults);
  }, []);
  // Keep the sidebar position and preserve the current page on Load more.
  useEffect(() => {
    resultsPane.current?.scrollTo(0, 0);
  }, [
    user,
    tab,
    similar,
    f.focus,
    f.selection,
    f.query,
    f.archived,
    f.fork,
    f.languages,
    f.months,
    f.sort,
    f.mode,
    f.minSimilarity,
    f.keywordWeight,
  ]);
  const worker = useRef(),
    dialog = useRef();
  const set = (patch) =>
    update((prev) => ({ ...prev, limit: defaults.limit, ...patch }));
  useEffect(() => {
    receive({});
    if (!user && !clearing) return;
    const w = new Worker(new URL("./engine/worker.js", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.onmessage = ({ data }) => {
      if (data.file) {
        const link = document.createElement("a");
        const url = URL.createObjectURL(data.file);
        link.href = url;
        link.download = storage.database + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        receive((prev) => ({ ...prev, downloading: false }));
        return;
      }
      if (data.downloadFailed) {
        receive((prev) => ({
          ...prev,
          downloading: false,
          downloadFailed: true,
        }));
        return;
      }
      if (data.cleared) {
        clear(false);
        return;
      }
      if (data.total != null && !shared && !rememberUser(user))
        data.warning ??= messages.memoryOnly;
      receive((prev) =>
        data.error && prev.items
          ? { ...prev, warning: data.error }
          : { ...prev, ...data },
      );
    };
    w.onerror = () =>
      receive((prev) =>
        prev.items
          ? { ...prev, warning: messages.interrupted, downloading: false }
          : { error: messages.workerError },
      );
    w.postMessage(
      clearing
        ? { clear: true }
        : {
            user,
            refresh: sync > 0,
            defer: window.matchMedia(ui.deferIndexMedia).matches,
          },
    );
    return () => w.terminate();
  }, [user, shared, sync, clearing]);
  useEffect(() => {
    if (!user || clearing || state.total == null) return;
    const timer = setTimeout(
      () => worker.current.postMessage({ ...f, view, query: f.query.trim() }),
      ui.debounceMs,
    );
    return () => clearTimeout(timer);
  }, [state.total, state.ready, state.indexed, f, clearing, view, user]);
  function clearData() {
    if (!window.confirm(labels.confirmClear)) return;
    rememberUser("");
    dialog.current.close();
    expand(false);
    toggle(window.innerWidth > 840);
    switchUser("");
    reload(0);
    resetContext();
    clear(true);
  }
  function submit(e) {
    e.preventDefault();
    const value = e.target.username.value.toLowerCase();
    if (value !== user) {
      receive({});
      switchUser(value);
      reload(0);
      resetContext();
    }
    dialog.current?.close();
  }
  const count = state.count ?? state.total;
  const graphSelected = view === "Graph" && f.selection?.graphSort != null;
  if (clearing)
    return (
      <main className="welcome" role="status">
        {state.blocked || state.error ? labels.clearFailed : labels.clearing}
      </main>
    );
  if (!user) return <Welcome submit={submit} invalid={shared} />;
  return (
    <div className="workspace">
      <header>
        <nav>
          <strong className="brand">
            <Star />
            {ui.title}
            <a
              className="repoLink"
              href={project.repository}
              target="_blank"
              rel="noreferrer"
              aria-label={labels.repository}
              title={labels.repository}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.23.49-2.7-.95-2.7-.95-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.22 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
              </svg>
            </a>
          </strong>
          <div className="searchBox" ref={searchBox}>
            <div className="search">
              <Search />
              <input
                autoComplete="off"
                spellCheck={false}
                aria-label={labels.search}
                placeholder={labels.placeholder}
                value={f.query}
                onChange={(e) => set({ query: e.target.value })}
              />
              {f.query && (
                <button
                  aria-label={labels.clearSearch}
                  onClick={() => set({ query: "" })}
                >
                  <X />
                </button>
              )}
              <button
                className="settings"
                aria-label={labels.advanced}
                aria-expanded={advanced}
                aria-controls="advanced"
                onClick={() => {
                  expand(!advanced);
                }}
              >
                <Settings2 />
                {labels.modes[f.mode]}
                <ChevronDown />
              </button>
            </div>
            {advanced && <Advanced f={f} set={set} />}
          </div>
          <div className="accountTools">
            <button
              className="sync"
              onClick={() => reload(sync + 1)}
              title={
                state.time
                  ? labels.synced + new Date(state.time).toLocaleString()
                  : labels.refresh
              }
            >
              <RefreshCw />
              {labels.sync}
            </button>
            <button
              className="account"
              onClick={() => dialog.current.showModal()}
            >
              <img
                crossOrigin="anonymous"
                src={github.avatars + user + "?s=" + ui.userAvatar}
                alt=""
              />
              <span>{user}</span>
              <ChevronDown />
            </button>
          </div>
        </nav>
      </header>
      <dialog ref={dialog} onClose={() => setCopyStatus("")}>
        <form onSubmit={submit}>
          <h2>{labels.switchLibrary}</h2>
          <Username user={user} />
          <div className="row">
            <button type="button" onClick={() => dialog.current.close()}>
              {labels.cancel}
            </button>
            <button className="primary">{labels.load}</button>
          </div>
        </form>
        <button className="link" onClick={copyLink}>
          {labels.copyLink}
        </button>
        {copyStatus === "copied" && <span role="status"> {labels.copied}</span>}
        {copyStatus === "manual" && (
          <label className="username">
            {labels.manualCopy}
            <input
              readOnly
              onFocus={(e) => e.target.select()}
              value={shareLink(window.location.href, user)}
            />
          </label>
        )}
        <p className="privacy">{labels.privacy}</p>
        <button
          className="link"
          disabled={state.downloading || state.total == null || state.temporary}
          onClick={() => {
            receive((prev) => ({
              ...prev,
              downloading: true,
              downloadFailed: false,
            }));
            worker.current.postMessage({ download: true });
          }}
        >
          {state.downloading ? labels.downloading : labels.download}
        </button>
        {state.downloadFailed && <p role="alert">{labels.downloadError}</p>}
        <p className="privacy">{labels.sharedDevice}</p>
        {!clearing && (
          <button className="link" onClick={clearData}>
            {labels.clearData}
          </button>
        )}
      </dialog>
      <main className={filtersOpen ? "open" : "wide"}>
        {filtersOpen && (
          <Filters
            health={state.health}
            f={f}
            set={set}
            languages={state.languages || []}
          />
        )}
        <div className="topTabs">
          <button
            aria-controls="filters"
            aria-expanded={filtersOpen}
            title={filtersOpen ? "Hide filters" : "Show filters"}
            aria-label={filtersOpen ? "Hide filters" : "Show filters"}
            onClick={() => toggle(!filtersOpen)}
          >
            <PanelLeft />
          </button>
          <div className="tabLinks">
            {[
              "Search",
              "Galaxy",
              "Clusters",
              "Trends",
              "Graph",
              "Heatmap",
              "Overlap",
            ].map((name) => (
              <button
                key={name}
                aria-pressed={tab === name}
                onClick={() => {
                  showSimilar(false);
                  show(name);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          {state.total != null && (
            <b role="status">
              {count.toLocaleString()} {count === 1 ? "repo" : "repos"}
            </b>
          )}
          <div className="sort">
            <ArrowUpDown />
            <select
              aria-label={labels.sort}
              value={graphSelected ? f.selection.graphSort : f.sort}
              onChange={(e) =>
                set(
                  graphSelected
                    ? {
                        selection: {
                          ...f.selection,
                          graphSort: e.target.value,
                        },
                      }
                    : { sort: e.target.value },
                )
              }
            >
              {graphSelected && (
                <option value="center">{labels.centerSimilarity}</option>
              )}
              {f.selection?.cluster && (
                <option value="centroid">{labels.centroid}</option>
              )}
              <option value="auto">
                {f.query ? labels.best : labels.recent}
              </option>
              <option value="stars">{labels.popular}</option>
              <option value="pushed">{labels.pushed}</option>
            </select>
          </div>
        </div>
        <div
          className="library"
          ref={resultsPane}
          role="region"
          aria-label="Repository results"
          tabIndex={0}
        >
          <Scope
            selection={f.selection}
            depth={history.length}
            undo={() => restore(history.length - 1)}
            clear={() => restore(0)}
            count={state.count ?? 0}
          />
          {state.status === messages.fallback && (
            <small role="status">{state.status}</small>
          )}
          {view === "Similar" && (
            <button className="link" onClick={() => showSimilar(false)}>
              Close similar projects
              <X />
            </button>
          )}
          {view && state.items && (
            <Explore
              {...{ view, f, set, pick, pickGraph, camera, setCamera }}
              change={show}
              count={state.count}
              indexed={state.indexed}
              visual={view === state.view ? state.visual : undefined}
            />
          )}
          {state.warning && <p>{state.warning}</p>}
          {state.error ? (
            <section role="alert">
              {state.error}{" "}
              <button onClick={() => dialog.current.showModal()}>
                {labels.change}
              </button>
            </section>
          ) : !state.items ? (
            <section>{state.loading || labels.loading}</section>
          ) : f.mode === "semantic" &&
            f.query.trim() &&
            !state.ready &&
            state.total ? (
            <section>
              {state.status === messages.ready
                ? labels.waiting
                : state.status || labels.waiting}
            </section>
          ) : state.items.length === 0 ? (
            <section>
              {state.total ? labels.none : labels.empty}
              <button
                onClick={() =>
                  state.total ? resetContext() : dialog.current.showModal()
                }
              >
                {state.total ? labels.clear : labels.switchLibrary}
              </button>
            </section>
          ) : (
            state.items.map((r) => (
              <Repo
                showDate={
                  view === "Trends" || (view === "Heatmap" && f.heatYears)
                }
                key={r.id}
                r={r}
                indexed={
                  state.indexed == null || state.indexedIds?.includes(r.id)
                }
                related={related}
                graph={view === "Graph"}
                center={
                  view === "Graph" && state.visual?.graph?.center?.id === r.id
                }
              />
            ))
          )}
          {state.count > f.limit && (
            <button onClick={() => set({ limit: f.limit + defaults.limit })}>
              {labels.more}
            </button>
          )}
          <footer className="siteFooter">
            <div>
              <a href={project.website}>{labels.website}</a>
              <a href={project.repository}>{labels.repository}</a>
              <a href={project.repository + project.licensePath}>
                {labels.license}
              </a>
            </div>
            <small>
              {labels.runtime} {labels.privacyNote}
            </small>
          </footer>
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
