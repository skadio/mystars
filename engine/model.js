let extractor;
async function load() {
  const url =
    "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js";
  const { pipeline, env } = await import(/* @vite-ignore */ url);
  env.allowLocalModels = false;
  env.backends.onnx.wasm.numThreads = 1;
  return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
    quantized: true,
  });
}
export async function embed(text) {
  extractor ??= load();
  const output = await (
    await extractor
  )(text, { pooling: "mean", normalize: true });
  return output.data;
}
