import wasmURL from "../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";
import moduleURL from "../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
export const wasm = new URL(wasmURL, import.meta.url).href;
export const mjs = new URL(moduleURL, import.meta.url).href;
