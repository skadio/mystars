// Shared helpers must not pull worker startup into a lazy import. A second
// evaluation of the entry would replace onmessage with an empty library.
export default {
  worker: {
    format: "es",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "shared", test: /engine[\\/](config|search)\.js$/ }],
        },
      },
    },
    plugins: () => [
      {
        name: "check-worker-imports",
        generateBundle(_, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== "chunk") continue;
            for (const path of [...chunk.imports, ...chunk.dynamicImports]) {
              if (bundle[path]?.isEntry)
                this.error(chunk.fileName + " imports worker entry " + path);
            }
          }
        },
      },
    ],
  },
};
