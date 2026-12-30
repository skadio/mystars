# Working on StarLens

## Architecture

- Keep rendering and interaction state in `main.jsx`, `Explore.jsx` and `Trends.jsx`, with styles in their CSS files. See [Engine Structure](README.md#engine-structure) for module responsibilities.
- Send plain messages to `engine/worker.js`. Keep imports from GitHub, IndexedDB access, inference, scoring and visualization calculations in the engine. Terminate the old worker on account changes and discard stale results.
- Preserve static hosting under a subpath. Use relative assets, keep Transformers.js and ONNX Runtime Web versions compatible and retain the worker import check in `vite.config.js`. A lazy chunk that imports the worker entry can reset its library.
- Put tunable defaults in `engine/config.js`. Keep GitHub access public, anonymous and read-only. Keep search text and vectors local. A shared `?username=` link must leave the remembered account unchanged.

## Data and indexing

- Dexie schema v1 in `starlensdb` keys `libraries` by username and `minilm` by numeric repo ID. The remembered username uses `starlensdb.user` in localStorage. Plan a versioned migration for key or index changes. Leave legacy databases untouched.
- Preserve cached results after a failed Sync and in-memory results after a failed write. Exclude disabled repositories even from older snapshots. Export both stores for all users in one read-only transaction. Exclude queries and browser settings.
- Return repository rows before embedding. Preserve deferred indexing on narrow screens and coarse pointers. Reuse vectors only when input text and encoder format match. Keep `legacyModel` fixed and update `vectorFormat` if the encoder changes. Hybrid can fall back to keywords. Semantic requires a vector match.

## Linked views

- Apply the query, filters and selection before pagination. Count each sidebar option with the other filters applied. Show health counts beside **Only**. Keep selected languages accessible at zero matches.
- Keep sibling choices available when selecting a cluster, time period or heatmap cell. A second click clears that choice. **Back** undoes one selection. **Clear All Selections** appears for nested selections. Switching tabs closes **Find similar**.
- In Graph, a neighbor or indexed repo row recenters. Clicking the center toggles selection of the entire visible graph. Pin the selected center first and default to **Center similarity**. Keep links and buttons independent of row clicks.
- Compute seeded Leiden communities on reciprocal neighbors in embedding space. Split oversized groups, run the second pass only on outliers and keep weak matches unassigned. Rank supported phrases with MiniLM. Keep centroid sorting scoped to selected clusters. Use UMAP for Galaxy coordinates.
- Build broad topics from whole clusters before filtering. Keep the two heatmap axes distinct. Cluster activity uses `pushed`. Trends and the yearly heatmap use `starredAt` in UTC. Exclude missing dates from history and keep timestamps out of embeddings.

## Change checklist

1. Use Node 24 and the pnpm version in `package.json`. Install with `pnpm install --frozen-lockfile`. Commit lockfile changes with dependency updates.
2. Add focused tests beside engine modules. Use mocked pages, fixed UTC dates and small vectors, including duplicates. Tests run offline without model downloads.
3. Format changed source files with `pnpm exec prettier --write <files>`. Run `pnpm test` and `pnpm build`.
4. For UI or worker changes, preview with `pnpm exec vite preview --base=/starlens/`. Use fixtures or cached data to check account switching, cached reload, searches during indexing and selections across tabs. Check narrow layouts and independent scrolling.
5. Update `README.md` for user-visible changes. Exclude generated files, local data and secrets from commits.

Pull requests build without deploying. Keep Pages write and OIDC permissions scoped to the main-branch deploy job. Pin external actions to full commit SHAs with a release comment.
