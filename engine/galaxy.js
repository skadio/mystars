import { exploration } from "./config.js";
const { width, height, maxZoom, padding } = exploration.galaxy;
export const homeCamera = { x: 0, y: 0, z: 1 };

// The selection is in SVG screen coordinates, including any previous pan and zoom.
export function fitRegion(camera, box) {
  const factor = Math.min(
    (width - 2 * padding) / box.width,
    (height - 2 * padding) / box.height,
  );
  const z = Math.min(maxZoom, Math.max(camera.z, camera.z * factor));
  const offset = (size, center, start) =>
    Math.max(
      size * (1 - z),
      Math.min(0, size / 2 - ((center - start) * z) / camera.z),
    );
  return {
    z,
    x: offset(width, box.x + box.width / 2, camera.x),
    y: offset(height, box.y + box.height / 2, camera.y),
  };
}
