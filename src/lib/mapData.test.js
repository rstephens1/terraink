import test from "node:test";
import assert from "node:assert/strict";

import {
  hasRenderableFeatures,
  splitBounds,
  mergeMapDataCollections,
} from "./mapData.js";

test("hasRenderableFeatures returns false for empty layer payload", () => {
  assert.equal(
    hasRenderableFeatures({
      roads: [],
      waterPolygons: [],
      parkPolygons: [],
      buildingPolygons: [],
    }),
    false,
  );
});

test("hasRenderableFeatures returns true when any layer has geometry", () => {
  assert.equal(
    hasRenderableFeatures({
      roads: [{ highway: "primary", points: [{ lat: 1, lon: 1 }, { lat: 2, lon: 2 }] }],
      waterPolygons: [],
      parkPolygons: [],
      buildingPolygons: [],
    }),
    true,
  );
});

test("splitBounds creates 4 equal tiles for 2x2", () => {
  const bounds = { south: 10, west: 20, north: 14, east: 28 };
  const tiles = splitBounds(bounds, 2, 2);

  assert.equal(tiles.length, 4);
  assert.deepEqual(tiles[0], {
    south: 10,
    west: 20,
    north: 12,
    east: 24,
  });
  assert.deepEqual(tiles[3], {
    south: 12,
    west: 24,
    north: 14,
    east: 28,
  });
});

test("mergeMapDataCollections concatenates all geometry arrays", () => {
  const merged = mergeMapDataCollections([
    {
      roads: [{ id: "r1" }],
      waterPolygons: [{ id: "w1" }],
      parkPolygons: [],
      buildingPolygons: [],
    },
    {
      roads: [{ id: "r2" }],
      waterPolygons: [],
      parkPolygons: [{ id: "p1" }],
      buildingPolygons: [{ id: "b1" }],
    },
  ]);

  assert.equal(merged.roads.length, 2);
  assert.equal(merged.waterPolygons.length, 1);
  assert.equal(merged.parkPolygons.length, 1);
  assert.equal(merged.buildingPolygons.length, 1);
});

