import test from "node:test";
import assert from "node:assert/strict";

import { createProjector } from "./projection.js";

test("createProjector maps south edge into custom viewport bottom", () => {
  const bounds = {
    south: 0,
    west: 0,
    north: 10,
    east: 10,
  };

  const viewport = {
    x: 0,
    y: 0,
    width: 1000,
    height: 800,
  };

  const projector = createProjector(bounds, 1000, 1200, viewport);
  const southPoint = projector({ lat: 0, lon: 5 });

  assert.equal(Math.round(southPoint.y), 800);
});

