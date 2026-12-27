// Public build settings. Never put credentials here.
export const github = {
  api: "https://api.github.com",
  avatars: "https://avatars.githubusercontent.com/",
  web: "https://github.com",
  pageSize: 100,
  order: "created",
  direction: "desc",
  maxUsername: 39,
  usernamePattern: "[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*",
  unknownLanguage: "Other",
};
export const project = {
  repository: github.web + "/skadio/starlens",
  website: "https://skadio.github.io/",
  licensePath: "/blob/main/LICENSE",
};
const database = "starlensdb";
export const storage = {
  database,
  userKey: database + ".user",
  refreshHours: 24,
};
// Fixed identity for pre-config records. Change model below, not this migration.
export const legacyModel = {
  name: "Xenova/all-MiniLM-L6-v2",
  task: "feature-extraction",
  quantized: true,
  pooling: "mean",
  normalize: true,
};
export const model = {
  ...legacyModel,
  revision: "751bff37182d3f1213fa05d7196b954e230abad9",
  name: "Xenova/all-MiniLM-L6-v2",
  threads: 1,
  allowLocalModels: false,
};
export const ranking = {
  fields: ["name", "description", "language", "topics"],
  prefix: true,
  boost: { name: 3, topics: 2 },
  minSimilarity: 0.25,
  keywordWeight: 0.45,
};
export const ui = {
  title: "StarLens",
  debounceMs: 100,
  progressEvery: 10,
  cacheBatch: 64,
  deferIndexMedia: "(pointer: coarse), (max-width: 840px)",
  languageLimit: 6,
  repoAvatar: 88,
  userAvatar: 64,
  fallbackColor: "#aa95eb",
  locale: "en",
  starDecimals: 1,
  periods: [
    [0, "Any time"],
    [1, "Past month"],
    [3, "Past 3 months"],
    [6, "Past 6 months"],
    [12, "Past year"],
    [24, "Past 2 years"],
    [36, "Past 3 years"],
    [60, "Past 5 years"],
  ],
  health: { archived: "Archived", fork: "Fork" },
  healthModes: { all: "All", hide: "Hide", only: "Only" },
};
export const exploration = {
  genericTerms:
    "python python2 python3 pytorch torch tensorflow keras jax numpy pandas scipy scikit sklearn jupyter notebook notebooks javascript typescript java rust golang ruby swift kotlin scala shell bash cpp csharp html css react node nodejs django flask linux windows macos hacktoberfest awesome api package tool libraries projects simple easy written implementation fast high performance building free use".split(
      " ",
    ),
  initialGroups: 16,
  maxClusterSize: 30,
  iterations: 14,
  neighbors: 14,
  epochs: 150,
  links: 8,
  edge: 0.55,
  maxPairs: 40,
  overlap: 0.72,
  bands: [
    [1, "≤1 mo"],
    [3, "1–3 mo"],
    [6, "3–6 mo"],
    [12, "6–12 mo"],
    [24, "1–2 yr"],
    [60, "2–5 yr"],
    [0, "5+ yr / unknown"],
  ],
  palette: [
    "#b798ff",
    "#55dec9",
    "#ffaa77",
    "#7cb9ff",
    "#ff88b7",
    "#c2d978",
    "#6ce0ff",
    "#f4d078",
    "#e296ff",
    "#89e1a4",
    "#ff8374",
    "#8b9eff",
    "#e5bd99",
    "#72c0ac",
    "#d4c4ff",
    "#cae978",
  ],
};
export const defaults = {
  selection: null,
  focus: null,
  overlap: exploration.overlap,
  query: "",
  archived: "all",
  fork: "all",
  languages: [],
  months: 0,
  sort: "auto",
  mode: "hybrid",
  minSimilarity: ranking.minSimilarity,
  keywordWeight: ranking.keywordWeight,
  limit: 30,
};
export const colors = {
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

export const messages = {
  missing: "GitHub user not found.",
  limited: "GitHub request limit reached. Try again later.",
  unavailable: "GitHub is unavailable. Try again.",
  cached: "Showing cached stars.",
  imported: (n) => "Imported " + n + " stars…",
  modelLoading: "Loading local model…",
  ready: "Semantic search ready",
  fallback: "Model unavailable. Choose Hybrid or Keyword for keyword results.",
  indexing: (done, total) => "Indexing " + done + " / " + total,
  temporary:
    "Browser storage unavailable. This library is available for this session only.",
  memoryOnly:
    "The browser couldn’t save the username. You can still browse this library.",
  interrupted:
    "Search stopped. The last results are still visible. Reload to reopen your saved library.",
  workerError: "Search worker failed to start. Try reloading.",
};
export const labels = {
  subtitle: "Search your GitHub stars",
  welcome: "Find that repo you starred.",
  intro:
    "Search your public GitHub stars by name or describe what you want to build.",
  hint: "Browse without a login or token. Your username is remembered in this browser.",
  start: "Explore my stars",
  placeholderUser: "GitHub username",
  unknown: "Unknown",
  today: "today",
  year: "year",
  month: "month",
  day: "day",
  ago: " ago",
  less: "Show less",
  all: "Show all ",
  synced: "Last synced ",
  refresh: "Refresh stars",
  keyword: "Keyword search",
  best: "Best match",
  recent: "Recently starred",
  loading: "Loading public stars…",
  none: "No matching repositories.",
  empty: "No public stars.",
  clear: "Clear search and filters",
  switchLibrary: "Switch library",
  filters: "Filters",
  reset: "Reset",
  forks: "Forks",
  similar: "Find similar",
  openGraph: "Open graph",
  repository: "StarLens on GitHub",
  license: "Apache 2.0",
  website: "skadio.github.io",
  runtime:
    "Runs " +
    (model.quantized ? "quantized " : "") +
    model.name.split("/").at(-1) +
    " locally through Transformers.js and ONNX Runtime Web using WebAssembly.",
  privacyNote:
    "No sign-in, passwords or tokens. StarLens stores no GitHub credentials and keeps your search text on your device.",
  lastPush: "Last push",
  languages: "Languages",
  sync: "Sync",
  username: "Public GitHub username",
  cancel: "Cancel",
  load: "Load stars",
  modes: { hybrid: "Hybrid", semantic: "Semantic", keyword: "Keyword" },
  advanced: "Advanced search",
  threshold: "Similarity threshold",
  weight: "Keyword weight",
  thresholdHint:
    "Higher values require a closer semantic match. In Hybrid, keyword hits still qualify.",
  weightHint: "Higher values favor literal terms in Hybrid.",
  waiting: "Waiting for local embeddings…",
  privacy:
    "Public stars and vectors are cached in this browser. Shared device? Clear the local library when finished.",
  download: "Download local database",
  downloading: "Preparing download…",
  downloadNote:
    "JSON includes all cached usernames, public stars and saved vectors.",
  downloadError: "Could not export the database. Try again.",
  clearData: "Clear local libraries",
  confirmClear:
    "Remove libraries and vectors in " +
    storage.database +
    " from this browser? This leaves your GitHub stars unchanged.",
  clearing: "Clearing local libraries…",
  clearFailed: "Close other StarLens tabs and try again.",
  popular: "Most stars",
  pushed: "Last pushed",
  change: "Change username",
  more: "Load more",
  push: "Pushed",
  search: "Search repositories",
  placeholder: "Search by name, topic, or what you want to build…",
  clearSearch: "Clear search",

  sort: "Sort repositories",
};
