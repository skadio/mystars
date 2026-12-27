import { storage } from "./config.js";
export function snapshot(libraries, minilm) {
  const json = JSON.stringify(
    { database: storage.database, libraries, minilm },
    (_, value) => (ArrayBuffer.isView(value) ? Array.from(value) : value),
  );
  return new Blob([json], { type: "application/json" });
}
