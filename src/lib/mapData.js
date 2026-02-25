const EMPTY = {
  roads: [],
  waterPolygons: [],
  parkPolygons: [],
  buildingPolygons: [],
};

export function hasRenderableFeatures(mapData) {
  if (!mapData || typeof mapData !== "object") {
    return false;
  }

  return (
    Array.isArray(mapData.roads) && mapData.roads.length > 0 ||
    Array.isArray(mapData.waterPolygons) && mapData.waterPolygons.length > 0 ||
    Array.isArray(mapData.parkPolygons) && mapData.parkPolygons.length > 0 ||
    Array.isArray(mapData.buildingPolygons) && mapData.buildingPolygons.length > 0
  );
}

export function splitBounds(bounds, rows = 2, cols = 2) {
  const totalRows = Math.max(1, Math.round(rows));
  const totalCols = Math.max(1, Math.round(cols));
  const latSpan = bounds.north - bounds.south;
  const lonSpan = bounds.east - bounds.west;
  const latStep = latSpan / totalRows;
  const lonStep = lonSpan / totalCols;

  const tiles = [];
  for (let row = 0; row < totalRows; row += 1) {
    for (let col = 0; col < totalCols; col += 1) {
      const south = bounds.south + latStep * row;
      const north = row === totalRows - 1 ? bounds.north : south + latStep;
      const west = bounds.west + lonStep * col;
      const east = col === totalCols - 1 ? bounds.east : west + lonStep;

      tiles.push({ south, west, north, east });
    }
  }

  return tiles;
}

export function mergeMapDataCollections(collections) {
  if (!Array.isArray(collections) || collections.length === 0) {
    return { ...EMPTY };
  }

  return collections.reduce(
    (acc, item) => {
      if (!item || typeof item !== "object") {
        return acc;
      }

      if (Array.isArray(item.roads)) {
        acc.roads.push(...item.roads);
      }
      if (Array.isArray(item.waterPolygons)) {
        acc.waterPolygons.push(...item.waterPolygons);
      }
      if (Array.isArray(item.parkPolygons)) {
        acc.parkPolygons.push(...item.parkPolygons);
      }
      if (Array.isArray(item.buildingPolygons)) {
        acc.buildingPolygons.push(...item.buildingPolygons);
      }

      return acc;
    },
    { ...EMPTY },
  );
}

