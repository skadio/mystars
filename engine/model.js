import { model, legacyModel } from "./config.js";
let extractor;
async function load() {
  const { pipeline, env } = await import("@huggingface/transformers");
  const { wasm, mjs } = await import("./runtime.js");
  env.backends.onnx.wasm.wasmPaths = { wasm, mjs };
  env.allowLocalModels = model.allowLocalModels;
  env.backends.onnx.wasm.numThreads = model.threads;
  return pipeline(model.task, model.name, {
    dtype: model.quantized ? "q8" : "fp32",
    device: "wasm",
    revision: model.revision,
  });
}
export async function embed(text) {
  extractor ??= load();
  const output = await (
    await extractor
  )(text, { pooling: model.pooling, normalize: model.normalize });
  return output.data;
}

export async function embedLabels(batch) {
  extractor ??= load();
  const { data } = await (
    await extractor
  )(batch, { pooling: model.pooling, normalize: model.normalize });
  const size = data.length / batch.length;
  return batch.map((_, i) => data.slice(i * size, (i + 1) * size));
}
export function vectorFormat({
  name,
  task,
  quantized,
  pooling,
  normalize,
  revision,
} = model) {
  return JSON.stringify([name, task, quantized, pooling, normalize, revision]);
}
// Records written before format tracking used this exact encoder.
const legacyFormat = vectorFormat(legacyModel);
const format = vectorFormat();
export function reusable(entry, text) {
  return entry?.text === text && (entry.format ?? legacyFormat) === format;
}
