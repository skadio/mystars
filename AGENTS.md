# Working on StarLens

These conventions apply to the entire repository.

## Boundaries

- Keep rendering and input state in main.jsx and Explore.jsx and styling in style.css and explore.css. Send plain messages to the worker. Keep network, storage, model inference, filtering and scoring out of React.
- Keep Leiden in engine/communities.js and phrase ranking in engine/topics.js. Keep projections, pair comparisons and heatmap aggregation in engine/explore.js. Apply shared filters and selections before limiting results for display.
- engine/worker.js owns the library lifecycle, Dexie tables and progress messages. Terminate the old worker on account changes. Discard stale query responses.
- Keep engine/search.js deterministic for fixed inputs and time. Test date boundaries with an explicit UTC date. Apply health and language filters before ranking.
- Keep GitHub access anonymous and public only. Never add credentials to the client. Preserve cached data on failed sync.
- If the model or embedding format changes, version the vector cache so incompatible vectors cannot mix. Preserve keyword fallback in Hybrid. Semantic must never substitute keyword matches. Keep Transformers.js and its matching ONNX WebAssembly assets in the locked build.
- Support static hosting under a subpath. Avoid root-relative asset paths, remote search services and server-only routes.

## Interaction and storage

- Search, Galaxy, Clusters, Graph, Heatmap, Overlap and Trends share the header query, sort, filtered count, selection history and collapsible filters. Keep search settings anchored to the header. Keep the project links, model description and privacy notice consistent with engine/config.js.
- Archived and Forks each use independent All, Hide and Only radio groups. Reset restores All. Exclude disabled repos from imports, cached results and counts.
- Keep Find similar and Open graph beside each other. In Graph, clicking a row centers its indexed repo. Preserve the title link and nested button behavior. Keep stars read-only.
- Galaxy, Clusters and Heatmap share stable group IDs. Run seeded Leiden on reciprocal neighbors in the original embedding space. Keep weak matches unassigned. Rank supported phrases with MiniLM and keep centroid sorting scoped to selected groups. Split oversized groups using exploration.maxClusterSize (30). Test duplicate vectors. Exclude generic languages and frameworks from labels. Keep cluster / last push and broad topic / year starred heatmaps separate. Aggregate whole clusters in engine/trends.js before filtering. Use starredAt for history and keep it out of embeddings. Test with injected timestamps and mocked requests only.
- Dexie version 1 in starlensdb stores libraries by user and minilm by numeric repo ID. Keep the remembered username in starlensdb.user. Leave legacy databases untouched. Plan a versioned migration before changing keys or indexes.
- Export both stores in one read-only transaction. Keep JSON generation in engine/snapshot.js and download handling in the UI. Test typed vectors and multiple accounts. Never export queries or browser settings. Explain the scope of exports and clearing in README.md.

## Change checklist

1. Use Node 24 and the pnpm version in package.json. Install with `pnpm install --frozen-lockfile`. Commit pnpm-lock.yaml with dependency changes.
2. Add focused Node tests alongside the engine. Mock paginated requests and use small fixed vectors. Unit tests must run without network access or model downloads.
3. Format changed source files with `pnpm exec prettier --write <files>`. Run `pnpm test` and `pnpm build`.
4. For UI or worker changes, run `pnpm exec vite preview --base=/starlens/`. Check username switching, filters, a query during indexing and cached reload. Verify narrow screens for layout changes.
5. Update README.md for user-visible changes. Keep generated dist/, node_modules/, local settings and secrets out of commits.

Pull requests build without deploying. Keep Pages write and OIDC permissions scoped to the main-branch deploy job. Pin external actions to full commit SHAs with a release comment.
