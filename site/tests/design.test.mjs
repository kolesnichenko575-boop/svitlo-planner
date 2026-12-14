// Phone design: the one-line answer at the top, the limits block, and the lazy assistant.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { verdict } from "../js/app.js";

const battery = { socPercent: 80 };
const out = (o) => ({ day: "today", from: "08:00", to: "12:00", lasts: true, chargeAtEndPercent: 40, runsOutAt: null, maxSteadyLoadW: 120, ...o });

test("verdict: no outages, a lasting battery, and a short one", () => {
  assert.equal(verdict(battery, { outages: [] }).tone, "idle");
  const good = verdict(battery, { outages: [out(), out({ from: "18:00", to: "20:00", chargeAtEndPercent: 55 })] });
  assert.equal(good.tone, "good");
  assert.match(good.line, /all 2 outages/);
  assert.match(good.detail, /Lowest charge 40 %/);
  const bad = verdict(battery, { outages: [out(), out({ from: "18:00", to: "22:00", lasts: false, runsOutAt: "20:15" })] });
  assert.equal(bad.tone, "bad");
  assert.match(bad.line, /runs out today at 20:15/);
  assert.match(bad.detail, /under 120 W/);
});

for (const dir of ["..", "../../partner-shop"]) {
  test(`${dir}: page has the limits block and loads the assistant only on request`, async () => {
    const base = new URL(`${dir}/`, import.meta.url);
    const html = await readFile(new URL("index.html", base), "utf8");
    const site = await readFile(new URL("site.js", base), "utf8");
    assert.match(html, /id="limits"/);
    assert.match(html, /id="assistant-open"/);
    assert.match(html, /name="viewport"/);
    assert.match(site, /addEventListener\("click"/);
  });
}
