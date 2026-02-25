import test from "node:test";
import assert from "node:assert/strict";

import { drawPosterText } from "./typography.js";

function createMockContext() {
  const drawCalls = [];

  return {
    drawCalls,
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    font: "",
    strokeStyle: "",
    lineWidth: 0,
    globalAlpha: 1,
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fillText(text) {
      drawCalls.push(String(text));
    },
  };
}

test("drawPosterText does not render coordinate text", () => {
  const ctx = createMockContext();
  drawPosterText(
    ctx,
    1000,
    1400,
    { text: "#111111" },
    { lat: 38.3485, lon: -122.6919 },
    "50/50 Club",
    "As of 2026-02-24",
    "",
    true,
  );

  const hasCoordinates = ctx.drawCalls.some((text) => text.includes("°"));
  assert.equal(hasCoordinates, false);
});

