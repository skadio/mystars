# StarLens

[Open StarLens](https://skadio.github.io/starlens/) · [Build and deployment](https://github.com/skadio/starlens/actions/workflows/pages.yml)

Find a GitHub repository you starred even when you forget its name. Try **extract text from scanned documents**, hide archived repositories, and set **Last push** to **Past year**.

[Explore your stars](#explore-your-stars) · [Run locally](#run-locally) · [How it works](#how-it-works) · [Engine structure](#engine-structure)

## Use it

1. Enter your public GitHub username and choose **Explore my stars**. The example `skadio` is a placeholder. The field starts empty. Use the username menu to switch libraries. No password or token is required.
2. Search immediately by keyword. As the local model indexes repositories, results also reflect the meaning of your query. Open **Hybrid** beside the search box to adjust advanced settings.
3. Filter by language, archive status, forks or last push. StarLens automatically excludes disabled repositories from all tabs and counts. Sort by relevance, star count or recent code activity.
4. Use **Sync** to refresh. Opening a library older than 24 hours also triggers a refresh.

A last push is a proxy for code activity. A stable library can go years without one.

The GitHub icon beside the logo opens the source repository. The footer links to [the author](https://skadio.github.io/), [the source](https://github.com/skadio/starlens) and the [Apache 2.0 license](LICENSE).

## Share a public library

Open the username menu and choose **Copy share link**. For example, [open skadio’s public stars](https://skadio.github.io/starlens/?username=skadio). The link contains the active GitHub username only. Search text, filters, selections and the local database stay on your device.

A valid `?username=` link skips the welcome screen. StarLens uses the visitor’s own cache and the usual refresh rules. Opening, reloading or syncing the shared library leaves the remembered username unchanged. Open the base URL to return to your saved library. Explicitly switching to a different username removes the link parameter and saves that username after a successful load.

An empty, repeated or malformed username opens the welcome screen with a validation message. If clipboard access is blocked, copy the displayed URL manually.

## Repository health filters

Use the one-click pill controls to set **Archived** and **Forks** independently to All, Hide or Only. Choose Only for both to find archived forks. Reset restores both to All.

For **Archived** and **Forks**, the count beside **Only** shows how many repositories would match with the other filters unchanged. Language counts reflect the query, sidebar health filters and current selection across all matching repositories. Checking a language narrows the results while leaving counts for other languages visible so you can combine them.

Star counts are read-only. Manage your stars directly on GitHub, then use **Sync** to refresh the library.

## Explore your stars

**Page Up** and **Page Down** scroll the repository list. Focus the sidebar itself to page through filters.

All seven tabs share the query, filters and selected repositories. The panel icon beside Search hides or restores the filters without changing them. Try **Heatmap**, select a cluster and activity range, then switch to **Search** to read the matching descriptions. **Back** restores the previous tab, selection, sort and Galaxy view. After multiple selections, **Clear All Selections** returns to the view before the first selection. Both keep your query and sidebar filters. Selections last until you reload or change accounts.

| View | What to try |
| --- | --- |
| Search | Browse your stars in reverse chronological order or type a query. Switch among [Hybrid, Semantic and Keyword](#advanced-search) to change how results match. |
| Galaxy | Zoom, pan or use **Select area** to zoom to a rectangle and filter all tabs. Click a cluster below the map to fit its members in Galaxy. The highlighted cluster stays in the list alongside the other clusters. Choose another to switch directly or click the highlighted cluster again to zoom out. **Back** restores the map from before the first pick. Click a point in pan mode to open its graph. |
| Clusters | Each compact card shows the cluster name and matching repository count. Pick a card to filter repositories below the scrollable grid. Click another to switch, or click the highlighted card again to clear it. [How clusters get their names](#how-embeddings-and-clustering-work). |
| Trends | Follow broad topics over time in Evolution, compare recent interests in Emerging, or inspect first, peak and latest activity in Interest Lifecycle. |
| Graph | Click a neighbor to recenter. Click the center to select the visible graph across tabs. The center stays pinned first and neighbors default to **Center similarity**. Click another node to explore within the selection, or click the center again to restore the previous results. The linked title opens the center repository on GitHub. |
| Heatmap | Switch between **Cluster / last push** and **Trend / year starred**. Select a column header for a range across all matching rows, a row label for a whole cluster, or a cell for their intersection. The heatmap stays visible above the matching repositories. Click a different column, row or cell to switch, or click the highlighted selection again to clear it. The **5+ yr** column includes repositories with no recorded push date. Unassigned appears last in the cluster view. Repositories awaiting clustering appear under Unclustered. |
| Overlap | Adjust the minimum similarity and choose **Compare** to see a pair in Search. |

Use **Open graph** on an indexed result to center it, or click the body of a result in Graph. Repository titles still open GitHub. Use **Find similar** directly on a search result. Choosing a tab closes the similarity view. Similarity search looks within current matches, so broaden the query if you only have one result.

## Trends and starring history

**Sync once if your library predates Trends.** The normal public stars request now asks for `application/vnd.github.star+json`. Each entry pairs a repository with its `starred_at` date. StarLens saves that date locally as `starredAt`. This adds no requests per repository and the date is never embedded. Missing dates are flagged and excluded from time charts. Last push still measures project activity.

This is a history of **currently starred public repositories**. Removed stars are absent. Topics reflect today's repository metadata. A later sync can change the grouping, so these charts are a retrospective view of your current library.

### From clusters to broad topics

The worker groups whole Leiden clusters using spherical k-means on their existing embedding centroids. It starts with the largest cluster, then favors seeds with many members and a large squared cosine distance to the nearest seed. Each cluster gets one vote when updating centers. The topic count scales with the square root of twice the cluster count, capped at 14. Labels combine leading cluster terms, favoring high-ranked terms from clusters near the topic center.

The worker builds this grouping across the indexed library before applying search and sidebar filters. Changing the time range never reruns Leiden or splits clusters. Unassigned and pending repositories contribute to totals but do not receive emerging topic labels. Calculations run locally in `engine/trends.js` with settings in `engine/config.js`.

### Reading the charts

- **Evolution** starts with five years in calendar quarters. Change the range and bucket size to zoom in. Ribbon thickness represents star count or share of that period's stars. Select a ribbon for its topic or a bar for its period. Dates use UTC and edge periods can be partial.
- **Emerging** compares adjacent windows of the same length (90 days by default). Change is measured in percentage points of all dated stars in each window. If either window is empty, the share change is unavailable. Fewer than three stars in both windows means low activity. A topic appearing only in the latest window is emerging, or rediscovered if seen earlier. A topic disappearing is fading. Otherwise a gain or loss of at least two percentage points means growing or fading. Select a topic to inspect both windows.
- **Interest Lifecycle** shows first and latest stars, distinct active months and the busiest month within the range. Select a period to see the repositories behind it.
- **Heatmap → Trend / year starred** shows the full dated history. Select a topic, calendar year or cell to filter the list. Select it again to clear it. Switch to **Cluster / last push** to explore maintenance activity.

## Advanced search

| Mode | Matching | Controls |
| --- | --- | --- |
| Hybrid (default) | Literal hits plus qualifying vector matches | Similarity threshold and keyword weight |
| Semantic | Only indexed repositories at or above the cosine threshold | Similarity threshold |
| Keyword | MiniSearch only, including prefixes | None |

Both sliders run from 0 to 1 in steps of 0.01. Try raising the threshold from 0.25 to 0.45 to narrow broad semantic matches. In Hybrid, keyword hits still qualify. Increasing the keyword weight above 0.45 favors literal matches. **Reset** restores the defaults. Changes apply immediately to the current library and reset on reload or switching accounts.

The import counter tracks public repositories downloaded. StarLens shows the list before starting local inference. On narrow screens and devices with a coarse pointer, browsing and filtering alone do not start the model. A Hybrid or Semantic query, Find similar or a visualization starts indexing on demand. Keyword mode skips query embedding. Once started, background indexing continues. Semantic results are partial while indexing runs. If the model is unavailable, choose Keyword or Hybrid.

If the browser blocks storage, a successful import can still be browsed in memory. A warning indicates when the library cannot be saved for later visits.

## Privacy and storage

- StarLens reads public stars without a GitHub login, password, OAuth grant or API token. It has no analytics or application server. Queries stay in worker and UI memory.
- GitHub Pages serves the app, Transformers.js and ONNX WebAssembly. GitHub receives public username and avatar requests. Hugging Face and its delivery providers serve a pinned model revision. These services receive normal network metadata such as IP addresses. Avatar requests may reflect which results are visible.
- The remembered username is stored under `starlensdb.user` in localStorage. Shared usernames are visible in the URL and may appear in browser history and hosting logs. The IndexedDB database `starlensdb` contains public library snapshots and vectors, including libraries opened through shared links. Other projects on the same origin share the browser storage boundary. Avoid sensitive search text on shared devices.
- Open the username menu and choose **Clear local libraries** to remove the selected username and all libraries and vectors in `starlensdb`. This leaves GitHub unchanged and does not clear cached runtime or model files. Close other tabs first. The rename from `mystarsdb` starts a fresh cache and replaces the remembered username key `mystarsdb.user`. Enter your username once to rebuild the library. Old entries remain untouched. To reclaim space, delete only the old database and key you recognize in browser developer tools.
- Anonymous [GitHub API limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) apply per IP. Shared networks can exhaust the quota. Large libraries need time, bandwidth and device storage on the first visit.

### Download your local database

1. Load a library, then open the username menu next to **Sync**.
2. Choose **Download local database** to save **starlensdb.json**. The browser creates the file locally. You can open it in a JSON viewer or read it with a script.
3. Check the file before sharing it. It contains **all cached usernames** and both complete tables, including vectors for previously unstarred projects. Filters and selections do not restrict the export.

The file captures one consistent read of the database. During indexing it contains only vectors already saved. Download again later for any missing vectors. It excludes localStorage, query history, model files and in-memory visualizations. StarLens has no JSON import feature. **Clear local libraries** leaves downloaded files alone.

## Run locally

Use Node.js 24 and pnpm 11.25.0. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite. To check a production build under the same path as GitHub Pages, run

```sh
pnpm test
pnpm build
pnpm exec vite preview --base=/starlens/
```

## How it works

GitHub Pages serves the static app. Your browser fetches public stars, builds two search indexes and ranks results locally. The [React UI](main.jsx) handles input and rendering. A [Web Worker](engine/worker.js) handles network requests, storage, inference and ranking so you can browse while indexing runs.

```mermaid
flowchart TB
    Pages[GitHub Pages] -->|Static files| UI
    API[GitHub REST API] -->|Public stars| Worker
    Pages -->|Transformers.js and WASM| Model
    HF[Hugging Face] -->|Model files| Model
    subgraph Browser[Your browser]
        UI[React] -->|Username, query and filters| Worker[Web Worker]
        Worker -->|Progress and results| UI
        Worker <--> DB[(IndexedDB)]
        Worker <--> Words[MiniSearch in memory]
        Worker <--> Model[MiniLM via WebAssembly]
    end
```

GitHub receives requests for stars and avatars. Search text stays on your device. The browser downloads the model files for local inference. No hosted vector database, paid inference endpoint or server credentials are required.

### Engine Structure

[main.jsx](main.jsx) starts the worker and renders the repository list. [Explore.jsx](Explore.jsx) and [Trends.jsx](Trends.jsx) render the visualizations. The UI sends the worker a username or a request containing the query, filters, selection, sort and view. The worker returns matching repositories, counts and any data the view needs.

| File in [engine/](engine/) | Responsibility |
| --- | --- |
| [config.js](engine/config.js) | Shared defaults, model identity, search weights, clustering parameters and UI text. |
| [library.js](engine/library.js) | Resolve shared and remembered usernames, load or refresh a snapshot, and decide when to start indexing. |
| [worker.js](engine/worker.js) | Own the IndexedDB connection and in-memory indexes. Coordinate imports, ranking, views, progress and exports. Ignore superseded queries. |
| [github.js](engine/github.js) | Validate usernames, page through public stars, exclude private and disabled repos, and deduplicate by ID. |
| [search.js](engine/search.js) | Build embedding text and the MiniSearch index. Rank matches and calculate filter counts before pagination. |
| [model.js](engine/model.js) | Check vector compatibility and lazily load MiniLM to embed repos, queries and label candidates. |
| [runtime.js](engine/runtime.js) | Resolve the bundled ONNX Runtime JavaScript and WebAssembly URLs relative to the deployment. |
| [explore.js](engine/explore.js) | Combine clusters and labels, summarize memberships, project Galaxy coordinates, build the last-push heatmap, rank graph neighbors and find overlapping pairs. |
| [communities.js](engine/communities.js) | Compute cosine similarities and centroids, build mutual links, run both Leiden passes and remove weak matches. |
| [topics.js](engine/topics.js) | Extract supported phrases from metadata and rank them to name each cluster. |
| [galaxy.js](engine/galaxy.js) | Fit the map to a region or cluster and preserve the earlier selection when switching among chart options. |
| [trends.js](engine/trends.js) | Group cluster centroids into broad topics and compute the streamgraph, activity changes, lifecycles and year-starred heatmap. |
| [snapshot.js](engine/snapshot.js) | Serialize both stores as downloadable JSON, converting typed vectors to arrays. |
| [library.test.js](engine/library.test.js) | Check shared links, refresh rules, storage failures and deferred indexing. |
| [search.test.js](engine/search.test.js) | Check anonymous imports, vector reuse, search modes, filters and counts. |
| [explore.test.js](engine/explore.test.js) | Check cluster quality rules, labels, map positioning, selections, graph ordering, heatmaps and overlaps. |
| [trends.test.js](engine/trends.test.js) | Check star dates, topic grouping, time windows and gaps in activity. |
| [snapshot.test.js](engine/snapshot.test.js) | Check that exports preserve multiple libraries and typed vector values. |

#### First load and subsequent requests

```mermaid
flowchart TD
    UI["main.jsx → library.js<br/>Resolve username"] -->|No username| Welcome["Wait for user input"]
    UI -->|Shared or remembered| Worker["worker.js → library.js<br/>Read the cached snapshot"]
    Welcome -->|Submit| Worker
    Worker -->|Fresh| Index["search.js<br/>Build keyword index"]
    Worker -->|Missing, stale or Sync| API["github.js<br/>Fetch public stars"]
    API -->|New snapshot or cached fallback| Index
    API -->|Fetch failed and no snapshot| ErrorMsg["Show import error"]
    Index --> Ready["worker.js → main.jsx<br/>Report library size"]
    Ready --> Request["main.jsx → worker.js<br/>Request results"]
    Request -->|No query vector needed or available| Match["search.js<br/>Rank and count matches"]
    Request -->|Hybrid or Semantic query when ready| QueryVector["worker.js → model.js<br/>Reuse or embed the query"]
    QueryVector --> Match
    Match --> View["worker.js<br/>Prepare the selected view"]
    View --> Render["React renders results"]
    Render -->|Query, filter or tab change| Request
    View -->|After first eligible response| Cache["worker.js → model.js<br/>Check cached vectors"]
    Cache -->|Missing or stale| Embed["model.js → runtime.js<br/>Load MiniLM on demand and embed"]
    Cache -->|Reusable| Progress["worker.js<br/>Report indexing progress"]
    Embed --> Progress
    Progress -->|Refresh results| Request
```

The worker sends the first result page before starting background indexing. On mobile, indexing can wait for a query or view that needs embeddings. Visualizations load [explore.js](engine/explore.js) on demand. Graph and Overlap compare indexed matches directly. The other views share clusters from `communities.js` and labels from `topics.js`. Trends and the year-starred heatmap also load `trends.js`.

### Opening a library

Without a shared or saved username, the welcome screen waits for input before starting a worker or fetching avatars, stars or model files. A valid shared link takes precedence over a remembered username. Clearing local libraries restores the welcome screen.

The worker checks IndexedDB first. It requests stars on **Sync** or when the snapshot is missing or older than 24 hours. If the import fails, StarLens displays the prior snapshot with a warning. Without a snapshot, it reports the import error.

[The importer](engine/github.js) requests public stars from `GET /users/{username}/starred` newest first, deduplicates by repository ID and stops after a page with fewer than 100 entries. For 945 stars, that takes 10 requests. GitHub limits anonymous requests by IP.

| Fields | How the app uses them |
| --- | --- |
| Full owner/repo name, description, primary language, topics | Keyword index |
| Repository ID | Deduplication and vector lookup |
| Star date | Trends and the year-starred heatmap |
| Last push, archived, fork | Activity and status filters |
| Star count, avatar URL | Popularity sorting and display |

### How embeddings and clustering work

StarLens makes two separate decisions. **Which repositories belong together?** It looks for groups of repositories that are close neighbors in meaning. **What should each group be called?** It ranks phrases that members share. A label summarizes the group and may only describe some of its members.

```mermaid
flowchart TD
  A[Description, topics and short name] --> B[MiniLM in a browser worker]
  B --> C[Normalized 384-dimensional vectors]
  C --> D[Mutual nearest neighbors]
  D --> E[Leiden communities]
  E --> F[Check peer support and cohesion]
  F -->|Unassigned| N[Rebuild graph and rerun Leiden on remaining repos]
  N -->|Accepted| H
  N -->|Weak match| G[Unassigned]
  F -->|Accepted| H[Cluster centroid]
  H --> I[Sort members by cosine similarity]
  H --> J[Rank candidate phrases]
  K[Member topics and descriptions] --> J
  J --> L[Cluster label]
  C --> M[UMAP for Galaxy coordinates]
```

#### From metadata to a vector

[The text builder](engine/search.js) starts with the trimmed description, adds topic tags with hyphens converted to spaces, then appends the short repository name. It skips tags that match the primary language or a configured generic term. For example, consider this repository.

| Field | Example |
| --- | --- |
| Name | `example/reader` |
| Description | `Extract text from scanned documents` |
| Topics | `python`, `optical-character-recognition`, `pdf` |
| Language | `Python` |
| Text sent to MiniLM | `Extract text from scanned documents. optical character recognition. pdf. reader` |

The owner and language remain searchable by keyword. StarLens never downloads READMEs, source files or issues. A vague description and missing tags give the model little evidence about a project's purpose.

[The encoder](engine/model.js) runs the quantized [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) model through Transformers.js 4.3.2 and ONNX Runtime Web on one WebAssembly thread. It tokenizes the text, averages token embeddings and normalizes the result to unit length. Each repo gets one 384-dimensional Float32 vector. Semantic queries and candidate labels use the same encoder.

The worker caches repository vectors in [IndexedDB](#inside-starlensdb) and reuses them when the input text and encoder format match. Cluster assignments and phrase vectors stay in memory. Changing clustering thresholds alone requires no new repository embeddings.

#### Finding communities with Leiden

[The clustering code](engine/communities.js) compares every pair of indexed repositories. Because vectors have unit length, their dot product equals cosine similarity. A value near 1 means the vectors point in nearly the same direction. A score of 0.70 measures similarity. It does not predict the probability of group membership.

1. Keep up to 12 nearest neighbors per repository with cosine similarity of at least 0.40. Keep a link only when both repositories select each other. This limits the pull of broadly related projects.
2. Weight each link by squared similarity. For example, a similarity of 0.80 gives a weight of 0.64.
3. Run Leiden with seed 42 and resolution 1.15 to find densely connected communities. The graph determines the number of groups. For groups above 30 members, rerun Leiden on the group's own links. If a split stalls, double the resolution up to the configured limit. Groups that still exceed the cap remain unassigned.

Galaxy, Clusters and Heatmap share these communities. UMAP projects the original vectors into two dimensions for Galaxy. Two dots can appear close on screen and belong to different groups.

#### Checking outliers and sorting members

The **centroid** is the sum of member vectors normalized to unit length. StarLens uses it in two ways.

- **Membership check.** Each repo needs two mutual links inside its community or one link scoring at least 0.60. It also needs cosine similarity of at least 0.42 to the centroid of the *other* members. Leaving the repo out prevents it from boosting its own score. The worker removes weak matches and repeats until membership stabilizes.
- **Display order.** For the remaining members, StarLens computes similarity to the *full* centroid. The highest-scoring repo is the representative. **Cohesion** is the average of these scores. A first-pass cluster needs at least three members and cohesion of 0.58 or higher.

#### Finding smaller groups in a second pass

StarLens keeps the first pass intact and builds a fresh neighbor graph using only repos left over. A repo can now find a close partner that previously fell outside its top 12. Leiden runs once more with these settings.

| Parameter | First pass | Second pass |
| --- | ---: | ---: |
| Minimum members | 3 | 2 |
| Minimum cosine for a graph edge | 0.40 | 0.45 |
| Minimum cosine when a member has only one link | 0.60 | 0.55 |

A pair needs a mutual link with similarity of at least 0.55. Both passes use the same peer and cohesion checks and the same 30-member cap. The second pass appends new groups and gives the original groups priority when two labels match. It reuses the existing repository embeddings. Only new label phrases may need encoding.

Set `exploration.secondaryClustering.enabled` to `false` in [engine/config.js](engine/config.js) and rebuild to use only the first pass. With the same input vectors, changing second-pass settings leaves the original memberships and centroids intact.

**Unassigned** collects indexed repos without a qualifying community. They remain searchable and have no shared centroid. **Unclustered** in Heatmap means a repo is still awaiting a cluster assignment.

Selecting a cluster adds **Centroid similarity** to the sort menu and selects it by default. Filters narrow the list while preserving the full group's scores. Choose another sort at any time. **Back** restores the previous order. Groups can change as indexing progresses or the library changes.

#### Choosing a label

[The labeler](engine/topics.js) extracts phrases of up to three words from descriptions and topics, skipping common words, programming languages and generic frameworks. Each phrase counts once per repository. It must appear in at least two members and cover at least 20% of the group. In a 15-repo cluster, a phrase needs at least three supporters.

The worker shortlists up to eight phrases by weighted coverage and rarity. Once indexing finishes, it embeds those phrases locally and scores each one.

| Component | Weight | Meaning |
| --- | ---: | --- |
| Semantic relevance | 50% | Cosine similarity between phrase and centroid, floored at zero |
| Coverage | 30% | Fraction of members containing the phrase |
| Rarity | 20% | How distinctive the phrase is across the indexed library, calculated as `log((N + 1) / (df + 1)) / log(N + 1)`, where `N` counts repos and `df` counts repos containing the phrase |

StarLens skips phrases that contain or are contained in a higher-ranked choice. The first two surviving phrases form the title, such as **time series · forecasting**. The displayed coverage refers to the first phrase. If phrase embeddings are unavailable, coverage and rarity still work. If no phrase qualifies, the title is **Near owner/repo** using the representative repository.

### Inside starlensdb

[The worker](engine/worker.js) uses Dexie to manage IndexedDB schema version 1. Each browser profile and origin has its own database. The deployed site and a localhost preview therefore build separate caches. A visitor can download their own browser's copy. GitHub Pages serves no database file.

| Object store | Primary key | Contents of one record |
| --- | --- | --- |
| `libraries` | `user` (lowercase GitHub login) | `time` is the last successful fetch in Unix milliseconds. `data` is the array of public repos, newest star first. A successful sync replaces this record. |
| `minilm` | `id` (numeric GitHub repository ID) | `text` is the encoder input. `vector` is a normalized Float32Array. `format` records the encoder name, task, quantization, pooling, normalization and revision as a JSON string. |

Each entry in `libraries.data` has `id`, `name` (owner/repo), `avatar`, `description`, `topics`, `language`, `stars`, `starredAt` and `pushed` (Unix milliseconds or zero), `archived` and `fork`. There are no secondary indexes. To look up a repo's vector, match its ID to `minilm.id`. Two users who star the same repo share one vector in that browser. The worker reuses it only when the input text and encoder format match.

Each 384-component vector takes 1,536 bytes, or about 1.46 MiB for 1,000 repos before metadata and storage overhead. [The exporter](engine/snapshot.js) writes a top-level `database` name plus `libraries` and `minilm` arrays. It converts typed vectors to lists of decimal numbers, so JSON files can be considerably larger.

To inspect individual records in Chrome or Edge, open **Developer Tools → Application → IndexedDB → starlensdb** and select a store. MiniSearch, query vectors, cluster assignments, graph edges and map coordinates live in memory. Model downloads can be cached separately by the browser.

### From a query to ranked results

Try **extract text from scanned documents**. After a 100 ms pause, React sends the trimmed query and filters to the worker. The worker ignores superseded requests and returns the first 30 matches plus the total count.

```mermaid
flowchart TD
    Q[Query] --> Mode{Search mode}
    Mode -->|Keyword or Hybrid| K[MiniSearch keyword scores]
    Mode -->|Semantic or Hybrid| V[Embed query or reuse last vector]
    F[Selection and last push] --> E[Candidate repositories]
    E --> H
    E --> C[Exact cosine scan]
    V --> C
    C --> H[Apply threshold and selected ranking mode]
    K --> H
    H --> R[Rank matches]
    R --> Counts[Calculate counts and apply language, fork and archive filters]
    Counts --> UI[Show results]
```

**Keywords.** [MiniSearch](https://github.com/lucaong/minisearch/) builds an inverted index from terms to repositories. It uses BM25+ with prefix matching and OR across terms. For example, `postgr` can match `postgresql`. Names get a 3× boost and topics 2×. Description and language keep their default weight. Each hit's score is divided by the highest keyword score across the whole library, before filters.

**Semantic matching.** The same encoder embeds repositories and queries. Changing only a filter reuses the last query vector. Because both vectors have unit length, their dot product equals cosine similarity. [The search engine](engine/search.js) compares the query directly with every eligible indexed vector. This is an exact scan, with no approximate nearest-neighbor index. Even 945 vectors require only 362,880 component products.

**Hybrid ranking.** In Hybrid mode, a repository qualifies if it matches a keyword or its cosine similarity reaches the threshold, **0.25** by default. Higher similarity means closer vectors. When both the repository and the query have embeddings, the worker computes the score as follows.

```text
score = cosine_similarity + 0.45 × normalized_keyword_score
```

For example, a cosine of 0.60 and keyword score of 0.80 yield 0.96. A semantic-only hit at 0.70 scores 0.70. Scores can exceed 1 and do not represent probabilities. Keyword mode uses just keyword scores. Semantic mode requires a qualifying vector and ignores literal hits. Hybrid and Keyword retain keyword results during indexing or if the model fails. Progress updates refresh results as more vectors become available.

Health and language filters always apply. With no query, the default order is most recently starred. Sorting by stars or last push overrides relevance ordering.

### What happens when you star another repository?

Click **Sync** to see the change immediately, or reopen the library once its snapshot is older than 24 hours. An open tab does not poll GitHub. **Metadata refresh is full, embedding work is incremental.**

| Event | Result |
| --- | --- |
| Reopen a fresh library | Rebuild the in-memory keyword index from local data and reuse saved vectors |
| Star three new repos | On sync, fetch all pages and generate only three vectors if the others are unchanged and the new repos are uncached |
| Embedding input changes | Re-embed the changed text on sync |
| Star count, push date or archive state changes | Update metadata and keep the vector |
| Unstar a repository | Remove it from results on sync. Its stored vector remains available for reuse |
| Close the tab midway | Each completed vector is saved individually. Reopening resumes outstanding work |

### How the views are linked

```mermaid
flowchart LR
  A[Library] --> B[Query, filters and selected IDs]
  B --> C[Ranked search results]
  B --> D[Last-push heatmap]
  B --> E[Graph and overlap]
  A --> F[Local embeddings]
  F --> E
  F --> G[Reciprocal neighbors and Leiden]
  G --> D
  G --> H[Visible points and groups]
  G --> T[Broad topics]
  T --> J[Trends and year-starred heatmap]
  B --> J
  B --> H
  D & E & H & J -->|Select IDs| B
```

See [How embeddings and clustering work](#how-embeddings-and-clustering-work) for the shared groups, labels and centroid scores.

The graph uses cosine similarity on the original vectors to find up to eight neighbors. Extra links connect neighbors scoring at least 0.55. Overlap checks each unordered pair of indexed matches once per scan, counts scores at or above the cutoff (default 0.72) and shows the top 40. Halving the number of matches roughly quarters the pair comparisons. Similar descriptions suggest alternatives but cannot establish duplicate functionality.

These calculations run in the browser using the existing cache. No additional service receives queries, selections or vectors. Explore defaults live in engine/config.js.

### Configuration

Edit [engine/config.js](engine/config.js) and rebuild to change the defaults. Both React and the worker import this module. Its contents are public, so keep credentials out of it.

| Setting | Default and effect |
| --- | --- |
| `github.pageSize` | 100 repositories per request. There is no default account |
| `storage.database`, `storage.refreshHours` | `starlensdb` and 24 hours. Renaming the database starts a separate cache |
| `exploration.communityNeighbors`, `exploration.communityEdge` | Up to 12 mutual neighbors with similarity of at least 0.40 |
| `exploration.resolution`, `exploration.minClusterSize`, `exploration.maxClusterSize` | Leiden starts at 1.15 and retains first-pass groups of 3 to 30 members |
| `exploration.secondaryClustering` | Enabled by default for unassigned repos. Overrides `minClusterSize`, `communityEdge` and `strongLink` |
| `trends` | Topic cap, date ranges, intervals, comparison windows and activity thresholds |
| `project` | Website, source repository and license links |
| `model.revision`, `model.name` | Pinned Hugging Face revision and MiniLM encoder. Update both together. Edit `model.name` and leave `legacyModel` intact for old cache entries |
| `ranking.fields`, `ranking.boost`, `ranking.prefix` | Searchable fields, keyword weights and prefix behavior |
| `ranking.minSimilarity` | Raise 0.25 to admit fewer semantic-only matches |
| `ranking.keywordWeight` | Raise 0.45 to favor literal terms in hybrid ranking |
| `defaults`, `ui`, `colors`, `labels`, `messages` | Initial filters, page size, timing, activity presets, colors and interface text |

Changing ranking weights reuses saved embeddings. Changing the model name, revision, task, quantization, pooling or normalization invalidates incompatible vectors. Keep normalization enabled for cosine scoring. The original untagged vectors predate revision pinning. Their legacy format differs from the current one, so the worker regenerates them on demand.

## Deployment

[Pages](.github/workflows/pages.yml) runs tests and builds on pull requests and pushes to `main`. Successful pushes to `main` publish only `dist/` to GitHub Pages. To deploy a fork, select **Settings → Pages → Source → GitHub Actions** and run the Pages workflow on `main`. Relative asset URLs support repository subpaths.

## Contributing

Keep UI work separate from search logic. Add a regression test for behavior changes and include a reproduction or screenshot in the pull request. See [AGENTS.md](AGENTS.md) for checks and project conventions.

Licensed under [Apache 2.0](LICENSE).
