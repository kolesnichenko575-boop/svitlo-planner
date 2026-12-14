// The "How long will it last?" numbers on the page come from plain code, not a model.
import test from "node:test";
import assert from "node:assert/strict";
import { PRODUCTS, runtime, SVITLO_URL } from "../js/catalog.js";

const p1000 = PRODUCTS.find((p) => p.id === "pc-1000");
test("runtime = capacity x 0.9 usable x 0.9 efficiency / load", () => {
  const r = runtime(p1000, 150, 4);
  assert.equal(r.ok, true);
  assert.equal(r.hours, 5.5); // 1024*0.81/150 = 5.53
  assert.equal(r.coversOutage, true);
});
test("load above max output is refused, not stretched", () => {
  const r = runtime(PRODUCTS[0], 700, 4);
  assert.deepEqual([r.ok, r.reason, r.maxOutputW], [false, "too-much", 600]);
});
test("short station says so", () => {
  assert.equal(runtime(PRODUCTS[0], 200, 4).coversOutage, false); // 512*0.81/200 = 2.1 h
});
test("Svitlo link is the real address", () => assert.match(SVITLO_URL, /^https:\/\/kolesnichenko575-boop\.github\.io\/svitlo-planner\/$/));
