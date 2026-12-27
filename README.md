# MyStars

[Open MyStars](https://skadio.github.io/mystars/) · [Build and deployment](https://github.com/skadio/mystars/actions/workflows/pages.yml)

Find a GitHub repository you starred even when you forget its name. Try **extract text from scanned documents**, hide archived repositories, and set **Last push** to **Past year**.

## Use it

1. Select **skadio** in the header and enter any public GitHub username. No password or token is required.
2. Search immediately by keyword. As the local model indexes repositories, results also reflect the meaning of your query. Turn off **Semantic** to compare keyword matches.
3. Filter by language, archive status, disabled status, forks or last push. Sort by relevance, star count or recent code activity.
4. Use **Sync** to refresh. Opening a library older than 24 hours also triggers a refresh.

A last push is a proxy for code activity. A stable library can go years without one.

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
pnpm exec vite preview --base=/mystars/
```

## How it works

The React interface in [main.jsx](main.jsx) sends the username and search options to a [Web Worker](engine/worker.js). The worker returns progress, language counts, and a page of ranked repositories. All indexing and ranking run in the browser.

- [Import](engine/github.js) reads public stars in pages of 100, newest first, and deduplicates by repository ID. GitHub limits anonymous requests by IP. A failed refresh preserves the previous snapshot when available.
- [Indexing](engine/model.js) embeds names, descriptions, languages and topics with quantized MiniLM. The worker reuses vectors when the indexed text is unchanged. It does not fetch repository READMEs.
- [Ranking](engine/search.js) combines MiniSearch prefix matches with cosine similarity. Names and topics get extra keyword weight. For indexed repositories, the score is similarity plus 0.45 times the normalized keyword score. A semantic-only match needs at least 0.25 similarity. Filters always apply, including when a query matches strongly.
- **Storage** uses IndexedDB for libraries and embeddings, and localStorage for the selected username. Switching users preserves earlier libraries on the device. Clear site data to remove them.

GitHub receives public profile, star and avatar requests. The browser downloads Transformers.js from jsDelivr and model files from [Hugging Face](https://huggingface.co/Xenova/all-MiniLM-L6-v2). The first download and indexing can take several minutes. If the model fails to load, keyword search still works. Queries stay on the device. No application server, paid inference API or hosted vector database is required.

## Deployment

[Pages](.github/workflows/pages.yml) runs tests and builds on pull requests and pushes to `main`. Successful pushes to `main` publish only `dist/` to GitHub Pages. To deploy a fork, select **Settings → Pages → Source → GitHub Actions** and run the Pages workflow on `main`. Relative asset URLs support repository subpaths.

## Contributing

Keep UI work separate from search logic. Add a regression test for behavior changes and include a reproduction or screenshot in the pull request. See [AGENTS.md](AGENTS.md) for checks and project conventions.

Licensed under [Apache 2.0](LICENSE).
