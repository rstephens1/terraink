import test from "node:test";
import assert from "node:assert/strict";

import {
  filterRowsByDate,
  groupRowsByPlace,
  computeBoundsFromPlaces,
  computeCenterFromPlaces,
} from "./index.js";

const SAMPLE_ROWS = [
  {
    date: "2024-01-01",
    place_name: "Alpha",
    place_id: "a",
    lat: 38.11,
    lon: -122.51,
  },
  {
    date: "2024-02-01",
    place_name: "Alpha",
    place_id: "a",
    lat: 38.11,
    lon: -122.51,
  },
  {
    date: "2024-02-15",
    place_name: "Bravo",
    place_id: "b",
    lat: 38.31,
    lon: -122.71,
  },
];

test("filterRowsByDate uses inclusive as-of semantics", () => {
  const rows = filterRowsByDate(SAMPLE_ROWS, "2024-02-01");
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map((row) => row.date),
    ["2024-01-01", "2024-02-01"],
  );
});

test("groupRowsByPlace aggregates visits and date range", () => {
  const grouped = groupRowsByPlace(SAMPLE_ROWS);
  assert.equal(grouped.length, 2);

  const alpha = grouped.find((item) => item.place_id === "a");
  assert.ok(alpha);
  assert.equal(alpha.visits, 2);
  assert.equal(alpha.first_date, "2024-01-01");
  assert.equal(alpha.last_date, "2024-02-01");
});

test("computeBoundsFromPlaces pads bounds and includes all points", () => {
  const grouped = groupRowsByPlace(SAMPLE_ROWS);
  const bounds = computeBoundsFromPlaces(grouped, 0.2);

  assert.ok(bounds.south < 38.11);
  assert.ok(bounds.north > 38.31);
  assert.ok(bounds.west < -122.71);
  assert.ok(bounds.east > -122.51);
});

test("computeCenterFromPlaces returns average center", () => {
  const grouped = groupRowsByPlace(SAMPLE_ROWS);
  const center = computeCenterFromPlaces(grouped);

  assert.equal(Number(center.lat.toFixed(4)), 38.21);
  assert.equal(Number(center.lon.toFixed(4)), -122.61);
});

