# StarLens

[Open StarLens](https://skadio.github.io/starlens/) · [Build and deployment](https://github.com/skadio/starlens/actions/workflows/pages.yml)

Find a GitHub repository you starred even when you forget its name. Try **extract text from scanned documents**, hide archived repositories, and set **Last push** to **Past year**.

## Use it

1. Enter your public GitHub username and choose **Explore my stars**. Use the username menu to switch libraries. No password or token is required.
2. Search immediately by keyword. As the local model indexes repositories, results also reflect the meaning of your query. Open **Hybrid** beside the search box to adjust advanced settings.
3. Filter by language, archive status, forks or last push. StarLens automatically excludes disabled repositories from all tabs and counts. Sort by relevance, star count or recent code activity.
4. Use **Sync** to refresh. Opening a library older than 24 hours also triggers a refresh.

A last push is a proxy for code activity. A stable library can go years without one.

## Repository health filters

Set **Archived** and **Forks** independently to All, Hide or Only. Choose Only for both to find archived forks. Reset restores both to All.

Star counts are read-only. Manage your stars directly on GitHub, then use **Sync** to refresh the library.

## Explore your stars

All six tabs share the query, filters and selected repositories. The panel icon beside Search hides or restores the filters without changing them. Try **Heatmap**, select a cluster and activity range, then switch to **Search** to read the matching descriptions. **Back** restores the previous selection. Clear the selection to return to all matches. Selections last until you reload or change accounts.

| View | What to try |
| --- | --- |
| Galaxy | Zoom, pan or use **Select area** to draw a rectangle. Click a point in pan mode to open its graph. |
| Clusters | Pick a group automatically named from distinctive repository metadata. |
| Graph | Click a neighbor to recenter the graph or select the neighborhood to inspect it in Search. |
| Heatmap | Select a cluster and time since the last push. Repositories awaiting clustering appear under Unclustered. |
| Overlap | Adjust the minimum similarity and choose **Compare** to see a pair in Search. |

Use **Find similar** directly on a search result. It looks within current matches, so broaden the query if you only have one result.

## Advanced search

| Mode | Matching | Controls |
| --- | --- | --- |
| Hybrid (default) | Literal hits plus qualifying vector matches | Similarity threshold and keyword weight |
| Semantic | Only indexed repositories at or above the cosine threshold | Similarity threshold |
| Keyword | MiniSearch only, including prefixes | None |

Both sliders run from 0 to 1 in steps of 0.01. Try raising the threshold from 0.25 to 0.45 to narrow broad semantic matches. In Hybrid, keyword hits still qualify. Increasing the keyword weight above 0.45 favors literal matches. **Reset** restores the defaults. Changes apply immediately to the current library and reset on reload or switching accounts.

Keyword mode skips query embedding. Background repository indexing continues so switching back to Hybrid or Semantic is fast. Semantic results are partial while indexing runs. If the model is unavailable, choose Keyword or Hybrid.

## Privacy and storage

- StarLens reads public stars without a GitHub login, password, OAuth grant or API token. It has no analytics or application server. Queries stay in worker and UI memory.
- GitHub Pages serves the app, Transformers.js and ONNX WebAssembly. GitHub receives public username and avatar requests. Hugging Face and its delivery providers serve a pinned model revision. These services receive normal network metadata such as IP addresses. Avatar requests may reflect which results are visible.
- The selected username is stored under `mystarsdb.user` in localStorage. The IndexedDB database `mystarsdb` contains public library snapshots and vectors. Other projects on the same origin share the browser storage boundary. Avoid sensitive search text on shared devices.
- Open the username menu and choose **Clear local libraries** to remove the selected username and all libraries and vectors in `mystarsdb`. This leaves GitHub unchanged and does not clear cached runtime or model files. Close other tabs first. Earlier versions used `mystars` and a generic `user` key. The new version starts fresh and leaves those entries untouched to avoid deleting another project's data. Remove old entries individually in browser developer tools if you recognize them.
- Anonymous [GitHub API limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) apply per IP. Shared networks can exhaust the quota. Large libraries need time, bandwidth and device storage on the first visit.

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

### Opening a library

The first visit loads only the static interface. Until a username is submitted, the app starts no worker and requests no avatars, stars, model files or inference runtime. After a successful library load it remembers the selected username in localStorage. Returning visitors go straight to their library. Clearing local libraries restores the welcome screen. The worker checks the user's snapshot in IndexedDB. **Sync** forces a fresh import. Otherwise the worker fetches stars only when opening a missing or expired library.

```mermaid
flowchart TD
    Open[Open library or click Sync] --> Check{Missing, older than 24 hours or forced?}
    Check -->|Yes| Fetch[Fetch all pages of public stars]
    Check -->|No| Cached[Read previous snapshot]
    Fetch -->|Success| Save[Save new snapshot]
    Fetch -->|Failed with prior snapshot| Cached
    Fetch -->|Failed without snapshot| Error[Show import error]
    Save --> Index[Rebuild keyword index]
    Cached --> Index
    Index --> Compare{For each repo, do text and vector format match?}
    Compare -->|Yes| Reuse[Load saved vector]
    Compare -->|No| Embed[Embed text and save vector]
    Reuse --> Memory[In-memory vector map]
    Embed --> Memory
```

[The importer](engine/github.js) requests public stars from `GET /users/{username}/starred` newest first, deduplicates by repository ID and stops after a page with fewer than 100 entries. For 945 stars, that takes 10 requests. GitHub limits anonymous requests by IP.

| Fields | How the app uses them |
| --- | --- |
| Full owner/repo name, description, primary language, topics | Keyword index and one embedding per repository |
| Repository ID | Deduplication and vector lookup |
| Last push, archived, fork | Activity and status filters |
| Star count, avatar URL | Popularity sorting and display |

The worker joins the four searchable fields with spaces. For example, a repository might produce `example/reader Extract text from scanned documents Python ocr pdf`. Sparse descriptions and missing topics limit what the model can infer. The app never downloads repository READMEs, source files or issues.

### Local embeddings and storage

[The encoder](engine/model.js) loads Transformers.js 4.3.2 and the quantized [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) model on demand. ONNX Runtime Web runs inference on the CPU using one WebAssembly thread. MiniLM tokenizes the text, produces token embeddings, averages them and normalizes the result to unit length. Each repository gets one 384-dimensional Float32 vector.

| Location | Contents | Lifetime |
| --- | --- | --- |
| localStorage | Selected username | Across visits |
| IndexedDB → `mystarsdb` → `libraries` | Snapshot and fetch time keyed by username | Across visits |
| IndexedDB → `mystarsdb` → `minilm` | Input text, vector and encoder format keyed by repository ID | Across visits, shared by libraries on this origin |
| Worker memory | Keyword index, active vectors and last query vector | Until reload, Sync or account switch |

Each vector uses 384 × 4 = 1,536 bytes. For 945 repositories that's roughly 1.38 MiB before metadata, model files and database overhead. Browser caches may retain downloaded model files separately. To inspect the vectors in Chrome or Edge, open **Developer Tools → Application → IndexedDB → mystarsdb → minilm**. Another browser profile, device or origin builds its own index. Clearing site data removes the local library.

### From a query to ranked results

Try **extract text from scanned documents**. After a 100 ms pause, React sends the trimmed query and filters to the worker. The worker ignores superseded requests and returns the first 30 matches plus the total count.

```mermaid
flowchart TD
    Q[Query] --> Mode{Search mode}
    Mode -->|Keyword or Hybrid| K[MiniSearch keyword scores]
    Mode -->|Semantic or Hybrid| V[Embed query or reuse last vector]
    F[Health and language filters] --> E[Eligible repositories]
    E --> C[Exact cosine scan]
    V --> C
    C --> H[Apply threshold and selected ranking mode]
    K --> H
    H --> R[Keep eligible matches and sort]
    E --> R
    R --> UI[Show results]
```

**Keywords.** [MiniSearch](https://github.com/lucaong/minisearch/) builds an inverted index from terms to repositories. It uses BM25+ with prefix matching and OR across terms. For example, `postgr` can match `postgresql`. Names get a 3× boost and topics 2×. Description and language keep their default weight. Each hit's score is divided by the highest keyword score across the whole library, before filters.

**Semantic matching.** The same encoder embeds repositories and queries. Changing only a filter reuses the last query vector. Because both vectors have unit length, their dot product equals cosine similarity. [The search engine](engine/search.js) compares the query directly with every eligible indexed vector. This is an exact scan, with no approximate nearest-neighbor index. Even 945 vectors require only 362,880 component products.

**Hybrid ranking.** With Semantic on, a repository qualifies if it matches a keyword or its cosine similarity reaches **0.25**. Higher similarity means closer vectors. The cutoff is a tunable heuristic. A match with a vector receives this score:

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
| Name, description, language or topics change | Re-embed the changed text on sync |
| Star count, push date or archive state changes | Update metadata and keep the vector |
| Unstar a repository | Remove it from results on sync. Its stored vector remains available for reuse |
| Close the tab midway | Each completed vector is saved individually. Reopening resumes outstanding work |

### How the views are linked

```mermaid
flowchart LR
  A[Library] --> B[Query, filters and selected IDs]
  B --> C[Ranked search results]
  B --> D[Heatmap]
  B --> E[Graph and overlap]
  A --> F[Local embeddings]
  F --> E
  F --> G[UMAP and spherical k-means]
  G --> D
  G --> H[Visible points and groups]
  B --> H
  D & E & H -->|Select IDs| B
```

The worker loads engine/explore.js on demand. It projects the indexed library into two dimensions with UMAP and clusters the original vectors with spherical k-means (up to 16 groups). Cluster labels skip programming languages and common framework names from exploration.genericTerms. Heatmap rows use the same cluster IDs as Galaxy and Clusters. Filters hide points without moving the others. Positions and groups can change as indexing progresses. Map proximity is approximate.

The graph uses cosine similarity on the original vectors to find up to eight neighbors. Extra links connect neighbors scoring at least 0.55. Overlap checks each unordered pair of indexed matches once per scan, counts scores at or above the cutoff (default 0.72) and shows the top 40. Halving the number of matches roughly quarters the pair comparisons. Similar descriptions suggest alternatives but cannot establish duplicate functionality.

These calculations run in the browser using the existing cache. No additional service receives queries, selections or vectors. Explore defaults live in engine/config.js.

### Configuration

Edit [engine/config.js](engine/config.js) and rebuild to change the defaults. Both React and the worker import this module. Its contents are public, so keep credentials out of it.

| Setting | Default and effect |
| --- | --- |
| `github.pageSize` | 100 repositories per request. There is no default account |
| `storage.database`, `storage.refreshHours` | `mystarsdb` and 24 hours. Renaming the database starts a separate cache |
| `model.revision`, `model.name` | Pinned Hugging Face revision and MiniLM encoder. Update both together. Edit `model.name` and leave `legacyModel` intact for old cache entries |
| `ranking.fields`, `ranking.boost`, `ranking.prefix` | Searchable fields, keyword weights and prefix behavior |
| `ranking.minSimilarity` | Raise 0.25 to admit fewer semantic-only matches |
| `ranking.keywordWeight` | Raise 0.45 to favor literal terms in hybrid ranking |
| `defaults`, `ui`, `colors`, `labels`, `messages` | Initial filters, page size, timing, activity presets, colors and interface text |

Changing ranking weights reuses saved embeddings. Changing the model name, revision, task, quantization, pooling or normalization invalidates incompatible vectors. Keep normalization enabled for cosine scoring. Older records without a format tag are treated as the original MiniLM configuration.

## Deployment

[Pages](.github/workflows/pages.yml) runs tests and builds on pull requests and pushes to `main`. Successful pushes to `main` publish only `dist/` to GitHub Pages. To deploy a fork, select **Settings → Pages → Source → GitHub Actions** and run the Pages workflow on `main`. Relative asset URLs support repository subpaths.

## Contributing

Keep UI work separate from search logic. Add a regression test for behavior changes and include a reproduction or screenshot in the pull request. See [AGENTS.md](AGENTS.md) for checks and project conventions.

Licensed under [Apache 2.0](LICENSE).
