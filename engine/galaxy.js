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

export function galaxyPosition(point, camera) {
  return {
    cx: (22 + point.x * (width - 44)) * camera.z + camera.x,
    cy: (20 + point.y * (height - 40)) * camera.z + camera.y,
  };
}

// Measure in the full map so a previous zoom cannot hide a distant member.
export function fitCluster(points, ids) {
  const members = new Set(ids);
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const point of points) {
    if (!members.has(point.id)) continue;
    const { cx, cy } = galaxyPosition(point, homeCamera);
    left = Math.min(left, cx);
    right = Math.max(right, cx);
    top = Math.min(top, cy);
    bottom = Math.max(bottom, cy);
  }
  if (left === Infinity) return homeCamera;
  return fitRegion(homeCamera, {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  });
}

// Cluster and heatmap pickers switch within the parent selection. A repeat click clears the pick.
export function legendScope(selection, groupId, band) {
  const active = selection?.legend;
  if (active && active.groupId === groupId && active.band === band) return null;
  return {
    groupId,
    band,
    parentIds: selection?.legend ? selection.legend.parentIds : selection?.ids,
  };
}

export function legendFilters(filters) {
  if (
    !filters.selection?.legend ||
    !["Galaxy", "Clusters", "Heatmap", "Trends"].includes(filters.view) ||
    ((filters.selection.legend.band != null ||
      typeof filters.selection.legend.groupId === "string") &&
      !["Heatmap", "Trends"].includes(filters.view))
  )
    return filters;
  const ids = filters.selection.legend.parentIds;
  return { ...filters, selection: ids ? { ids } : null };
}
