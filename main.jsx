import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Star,
  RefreshCw,
  ChevronDown,
  Search,
  Sparkles,
  SlidersHorizontal,
  ArrowUpDown,
  GitCommitHorizontal,
  ArrowUpRight,
  X,
  Activity,
  CodeXml,
} from "lucide-react";
import "./style.css";

const defaults = {
  query: "",
  hide: [],
  languages: [],
  months: 0,
  sort: "auto",
  semantic: true,
  limit: 30,
};
const colors = {
  Python: "#549cda",
  TypeScript: "#4288da",
  JavaScript: "#f6da57",
  Rust: "#efa77b",
  Go: "#27c4d6",
  Shell: "#80d67a",
  Ruby: "#ef5961",
  Java: "#e79053",
  "C++": "#ed649a",
  HTML: "#fa7657",
  Vue: "#44c596",
};
const dot = (name) => <i style={{ background: colors[name] || "#aa95eb" }} />;
const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});
function age(time) {
  if (!time) return "Unknown";
  const days = Math.floor((Date.now() - time) / 86400000);
  if (days <= 0) return "today";
  const [n, unit] =
    days >= 365
      ? [Math.floor(days / 365), "year"]
      : days >= 31
        ? [Math.floor(days / 30), "month"]
        : [days, "day"];
  return n + " " + unit + (n > 1 ? "s" : "") + " ago";
}
function Repo({ r }) {
  const [owner, name] = r.name.split("/");
  return (
    <article>
      <img loading="lazy" src={r.avatar + "&s=88"} alt="" />
      <div>
        <a
          href={"https://github.com/" + r.name}
          target="_blank"
          rel="noreferrer"
        >
          <span>{owner} / </span>
          {name}
          <ArrowUpRight size={16} />
        </a>
        {r.archived && <em>Archived</em>}
        {r.disabled && <em>Disabled</em>}
        {r.fork && <em>Fork</em>}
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
            Pushed {age(r.pushed)}
          </span>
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
    <aside>
      <div className="row">
        <strong>
          <SlidersHorizontal />
          Filters
        </strong>
        <button
          className="link"
          onClick={() => set({ months: 0, hide: [], languages: [] })}
        >
          Reset
        </button>
      </div>
      <section>
        <h3>
          <Activity />
          Repository health
        </h3>
        {["archived", "disabled", "fork"].map((k) => (
          <label key={k}>
            {check("hide", k)}Hide {k === "fork" ? "forks" : k}
          </label>
        ))}
        <label className="date">
          Last push
          <select
            value={f.months}
            onChange={(e) => set({ months: +e.target.value })}
          >
            {[
              "Any time",
              "Past month",
              "Past 3 months",
              "Past 6 months",
              "Past year",
              "Past 2 years",
              "Past 3 years",
              "Past 5 years",
            ].map((s, i) => (
              <option key={s} value={[0, 1, 3, 6, 12, 24, 36, 60][i]}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h3>
          <CodeXml />
          Languages
        </h3>
        {languages.slice(0, more ? undefined : 6).map(([name, count]) => (
          <label key={name}>
            {check("languages", name)}
            {dot(name)}
            {name}
            <small>{count}</small>
          </label>
        ))}
        {languages.length > 6 && (
          <button className="link" onClick={() => expand(!more)}>
            {more ? "Show less" : "Show all " + languages.length}
            <ChevronDown />
          </button>
        )}
      </section>
    </aside>
  );
}
function App() {
  const [user, change] = useState(localStorage.user || "skadio");
  const [sync, reload] = useState(0);
  const [f, update] = useState(defaults);
  const [state, receive] = useState({});
  const [mobile, toggle] = useState(false);
  const worker = useRef(),
    dialog = useRef();
  const set = (patch) => update((prev) => ({ ...prev, limit: 30, ...patch }));
  useEffect(() => {
    receive({});
    const w = new Worker(new URL("./engine/worker.js", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.onmessage = ({ data }) => receive((prev) => ({ ...prev, ...data }));
    w.onerror = () =>
      receive({ error: "Search worker failed to start. Try reloading." });
    w.postMessage({ user, refresh: sync > 0 });
    return () => w.terminate();
  }, [user, sync]);
  useEffect(() => {
    if (state.total == null) return;
    const timer = setTimeout(
      () => worker.current.postMessage({ ...f, query: f.query.trim() }),
      100,
    );
    return () => clearTimeout(timer);
  }, [state.total, state.ready, state.indexed, f]);
  function submit(e) {
    e.preventDefault();
    const value = e.target.username.value.toLowerCase();
    if (value !== user) {
      localStorage.user = value;
      change(value);
      reload(0);
      update(defaults);
    }
    dialog.current.close();
  }
  return (
    <>
      <header>
        <nav>
          <strong className="brand">
            <Star />
            MyStars
          </strong>
          <button
            className="sync"
            onClick={() => reload(sync + 1)}
            title={
              state.time
                ? "Last synced " + new Date(state.time).toLocaleString()
                : "Refresh stars"
            }
          >
            <RefreshCw />
            Sync
          </button>
          <button
            className="account"
            onClick={() => dialog.current.showModal()}
          >
            <img src={"https://github.com/" + user + ".png?size=64"} alt="" />
            {user}
            <ChevronDown />
          </button>
        </nav>
      </header>
      <dialog ref={dialog}>
        <form onSubmit={submit}>
          <h2>Switch library</h2>
          <label>
            Public GitHub username
            <input
              name="username"
              required
              maxLength={39}
              pattern="[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*"
              defaultValue={user}
              key={user}
            />
          </label>
          <div className="row">
            <button type="button" onClick={() => dialog.current.close()}>
              Cancel
            </button>
            <button className="primary">Load stars</button>
          </div>
        </form>
      </dialog>
      <main className={mobile ? "open" : ""}>
        <Filters f={f} set={set} languages={state.languages || []} />
        <div className="library">
          <h1>
            Starred repositories{" "}
            {state.total != null && <b>{state.total.toLocaleString()}</b>}
          </h1>
          <div className="search">
            <Search />
            <input
              aria-label="Search repositories"
              placeholder="Search by name, topic, or what you want to build…"
              value={f.query}
              onChange={(e) => set({ query: e.target.value })}
            />
            {f.query && (
              <button
                aria-label="Clear search"
                onClick={() => set({ query: "" })}
              >
                <X />
              </button>
            )}
            <button
              aria-label="Semantic search"
              aria-pressed={f.semantic}
              onClick={() => set({ semantic: !f.semantic })}
            >
              <Sparkles />
              <span>Semantic</span>
              <u />
            </button>
          </div>
          <div className="row tools">
            <button className="mobile" onClick={() => toggle(!mobile)}>
              <SlidersHorizontal />
              Filters
            </button>
            <small role="status">
              {state.count != null && state.count !== state.total
                ? state.count + " results · "
                : ""}
              {!f.semantic ? "Keyword search" : state.status}
            </small>
            <div className="sort">
              <ArrowUpDown />
              <select
                aria-label="Sort repositories"
                value={f.sort}
                onChange={(e) => set({ sort: e.target.value })}
              >
                <option value="auto">
                  {f.query ? "Best match" : "Recently starred"}
                </option>
                <option value="stars">Most stars</option>
                <option value="pushed">Last pushed</option>
              </select>
            </div>
          </div>
          {state.warning && <p>{state.warning}</p>}
          {state.error ? (
            <section role="alert">
              {state.error}{" "}
              <button onClick={() => dialog.current.showModal()}>
                Change username
              </button>
            </section>
          ) : !state.items ? (
            <section>{state.loading || "Loading public stars…"}</section>
          ) : state.items.length === 0 ? (
            <section>
              {state.total ? "No matching repositories." : "No public stars."}
              <button
                onClick={() =>
                  state.total ? update(defaults) : dialog.current.showModal()
                }
              >
                {state.total ? "Clear search and filters" : "Switch library"}
              </button>
            </section>
          ) : (
            state.items.map((r) => <Repo key={r.id} r={r} />)
          )}
          {state.count > f.limit && (
            <button onClick={() => set({ limit: f.limit + 30 })}>
              Load more
            </button>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
