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
  ArrowUpRight,
  X,
  Activity,
  CodeXml,
} from "lucide-react";
import "./style.css";
import { Explore, Scope } from "./Explore";
import { validUser } from "./engine/github.js";

import {
  ui,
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
function Repo({ r, related, indexed }) {
  const [owner, name] = r.name.split("/");
  return (
    <article>
      <img
        crossOrigin="anonymous"
        loading="lazy"
        src={r.avatar + "&s=" + ui.repoAvatar}
        alt=""
      />
      <div>
        <a href={github.web + "/" + r.name} target="_blank" rel="noreferrer">
          <span>{owner} / </span>
          {name}
          <ArrowUpRight size={16} />
        </a>
        {Object.entries(ui.health).map(
          ([key, label]) => r[key] && <em key={key}>{label}</em>,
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
          {indexed && (
            <button className="link related" onClick={() => related(r.id)}>
              Find similar
            </button>
          )}
        </footer>
      </div>
    </article>
  );
}
function Filters({ f, set, languages }) {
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
    <aside id="filters">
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
      <section>
        <h3>
          <Activity />
          {labels.health}
        </h3>
        {Object.entries(ui.health).map(([key, label]) => (
          <label className="date" key={key}>
            {key === "fork" ? "Forks" : label}
            <select
              value={f[key]}
              onChange={(e) => set({ [key]: e.target.value })}
            >
              {Object.entries(ui.healthModes).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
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
          .slice(0, more ? undefined : ui.languageLimit)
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
function Welcome({ submit }) {
  return (
    <main className="welcome">
      <div className="intro">
        <strong className="brand">
          <Star />
          {ui.title}
        </strong>
        <h1>{labels.welcome}</h1>
        <p>{labels.intro}</p>
        <form onSubmit={submit}>
          <Username />
          <button>{labels.start}</button>
        </form>
        <small>{labels.hint}</small>
      </div>
    </main>
  );
}
const homeCamera = { x: 0, y: 0, z: 1 };
function App() {
  const [tab, show] = useState("Search");

  const [similar, showSimilar] = useState(false);
  const [history, remember] = useState([]);
  const [camera, setCamera] = useState(homeCamera);
  const view = tab === "Search" ? (similar ? "Similar" : null) : tab;
  function select(next) {
    remember(next);
    set({ selection: next.at(-1) || null, focus: null });
    showSimilar(false);
    setCamera(homeCamera);
  }
  function pick(name, ids) {
    select([...history, { name, ids }]);
    if (view === "Overlap" || view === "Similar") show("Search");
  }
  function related(id) {
    set({ focus: id });
    showSimilar(true);
    show("Search");
    window.scrollTo({ top: 0, behavior: "instant" });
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

  const [user, change] = useState(() =>
    validUser(localStorage[storage.userKey])
      ? localStorage[storage.userKey]
      : "",
  );
  const [sync, reload] = useState(0);
  const [f, update] = useState(defaults);
  const [state, receive] = useState({});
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
      if (data.cleared) {
        clear(false);
        return;
      }
      if (data.total != null) localStorage.setItem(storage.userKey, user);
      receive((prev) => ({ ...prev, ...data }));
    };
    w.onerror = () => receive({ error: messages.workerError });
    w.postMessage(clearing ? { clear: true } : { user, refresh: sync > 0 });
    return () => w.terminate();
  }, [user, sync, clearing]);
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
    localStorage.removeItem(storage.userKey);
    dialog.current.close();
    expand(false);
    toggle(window.innerWidth > 840);
    change("");
    reload(0);
    resetContext();
    clear(true);
  }
  function submit(e) {
    e.preventDefault();
    const value = e.target.username.value.toLowerCase();
    if (value !== user) {
      receive({});
      change(value);
      reload(0);
      resetContext();
    }
    dialog.current?.close();
  }
  const count = state.count ?? state.total;
  if (clearing)
    return (
      <main className="welcome" role="status">
        {state.blocked || state.error ? labels.clearFailed : labels.clearing}
      </main>
    );
  if (!user) return <Welcome submit={submit} />;
  return (
    <>
      <header>
        <nav>
          <strong className="brand">
            <Star />
            {ui.title}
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
      <dialog ref={dialog}>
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
        <p className="privacy">{labels.privacy}</p>
        {!clearing && (
          <button className="link" onClick={clearData}>
            {labels.clearData}
          </button>
        )}
      </dialog>
      <main className={filtersOpen ? "open" : "wide"}>
        {filtersOpen && (
          <Filters f={f} set={set} languages={state.languages || []} />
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
              "Graph",
              "Heatmap",
              "Overlap",
            ].map((name) => (
              <button
                key={name}
                aria-pressed={tab === name}
                onClick={() => show(name)}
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
              value={f.sort}
              onChange={(e) => set({ sort: e.target.value })}
            >
              <option value="auto">
                {f.query ? labels.best : labels.recent}
              </option>
              <option value="stars">{labels.popular}</option>
              <option value="pushed">{labels.pushed}</option>
            </select>
          </div>
        </div>
        <div className="library">
          <Scope
            history={history}
            undo={() => select(history.slice(0, -1))}
            clear={() => select([])}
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
              {...{ view, f, set, pick, camera, setCamera }}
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
                key={r.id}
                r={r}
                indexed={state.indexedIds?.includes(r.id)}
                related={related}
              />
            ))
          )}
          {state.count > f.limit && (
            <button onClick={() => set({ limit: f.limit + defaults.limit })}>
              {labels.more}
            </button>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
