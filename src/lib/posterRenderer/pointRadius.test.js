import test from "node:test";
import assert from "node:assert/strict";

import { getPointRadius } from "./pointScale.js";

test("getPointRadius scales marker size by triple multiplier", () => {
  const visitsOne = getPointRadius(1);
  const visitsMany = getPointRadius(16);

  assert.ok(visitsOne >= 9);
  assert.ok(visitsMany > visitsOne);
  assert.ok(visitsMany <= 25.5);
});
