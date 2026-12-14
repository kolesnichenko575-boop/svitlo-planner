// Learning the real load from a past outage, saving on the device, and the two languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calibrate, validateBattery, simulate } from "../js/planner-core.js";
import { App, verdict } from "../js/app.js";
import { pickLang, setLang, t, DICTS } from "../js/i18n.js";

test("calibrate: 95 → 61 % of 5.12 kWh in 4 h is about 392 W", () => {
  const r = calibrate({ capacityWh: 5120, startPercent: 95, endPercent: 61, hours: 4, efficiency: 0.9 });
  assert.equal(r.ok, true);
  assert.equal(r.usedWh, 1741);
  assert.equal(r.loadW, 392);
  assert.equal(calibrate({ capacityWh: 5120, startPercent: 40, endPercent: 60, hours: 4 }).ok, false);
  assert.equal(calibrate({ capacityWh: 5120, startPercent: 90, endPercent: 60, hours: 0 }).ok, false);
});

test("measured load replaces the device list, and inverter self-use counts", () => {
  const outages = [{ startMin: 600, endMin: 840 }];
  const devices = [{ name: "Router", watts: 20, hoursPerDay: 24 }];
  const base = simulate({ battery: validateBattery({ capacityWh: 1000, socPercent: 100, minSocPercent: 0 }).battery, devices, outages, nowMin: 540, horizonMin: 600 });
  const idle = simulate({ battery: validateBattery({ capacityWh: 1000, socPercent: 100, minSocPercent: 0, idleW: 50 }).battery, devices, outages, nowMin: 540, horizonMin: 600 });
  assert.equal(base.essentialLoadW, 20);
  assert.equal(idle.essentialLoadW, 70);
  const measured = simulate({ battery: validateBattery({ capacityWh: 1000, socPercent: 100, minSocPercent: 0, measuredLoadW: 400, useMeasured: true }).battery, devices, outages, nowMin: 540, horizonMin: 600 });
  assert.equal(measured.essentialLoadW, 400);
  assert.equal(measured.loadSource, "measured");
  assert.equal(measured.outages[0].lasts, false);
});

test("page calibrates from an outage that crossed midnight and saves on the device", () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const page = new App({ storage });
  const r = page.calibrateFromOutage({ from: "22:00", to: "02:00", startPercent: 95, endPercent: 61 });
  assert.equal(r.ok, true);
  assert.equal(r.hours, 4);
  assert.equal(page.getState().plan.loadSource, "measured");
  const again = new App({ storage });
  assert.equal(again.getState().battery.measuredLoadW, r.measuredLoadW);
  assert.equal(again.getState().battery.useMeasured, true);
  assert.equal(again.setBattery({ useMeasured: false }).ok, true);
  assert.equal(again.getState().plan.loadSource, "devices");
  storage.setItem("svitlo.state.v1", "{broken");
  assert.equal(new App({ storage }).getState().battery.capacityWh, 5120);
});

test("Ukrainian for Ukrainian and Russian browsers, English otherwise; both dictionaries have every key", () => {
  assert.equal(pickLang(null, ["uk-UA"]), "uk");
  assert.equal(pickLang(null, ["ru"]), "uk");
  assert.equal(pickLang(null, ["en-US"]), "en");
  assert.equal(pickLang("en", ["uk"]), "en");
  assert.deepEqual(Object.keys(DICTS.uk).sort(), Object.keys(DICTS.en).sort());
  setLang("uk");
  const v = verdict({ socPercent: 80 }, { outages: [{ day: "today", from: "18:00", to: "22:00", lasts: false, runsOutAt: "20:15", maxSteadyLoadW: 120 }] });
  assert.match(v.line, /сяде сьогодні о 20:15/);
  assert.match(t("pasteSet", 2, 1), /завтра/);
  setLang("en");
});

test("example flag: fresh page is the author's example; a change clears it; reset brings it back", async () => {
  const { App } = await import("../js/app.js");
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const app = new App({ storage });
  assert.equal(app.isExample, true);
  app.setOutages([{ day: 0, start: "10:00", end: "12:00" }]);
  assert.equal(app.isExample, false);
  assert.equal(new App({ storage }).isExample, false);
  app.resetToExample();
  assert.equal(app.isExample, true);
  assert.equal(mem.size, 0);
  assert.equal(app.windows[0].start, "18:00");
});

test("an assistant write is undone by page code, not by a prompt rule", async () => {
  const { registerActions } = await import("../site-actions.js");
  const { App: A } = await import("../js/app.js");
  A.page = new A({ storage: null });
  const list = {}; registerActions({ register: (a) => { list[a.name] = a; } });
  assert.match(list.set_battery.description, /undo/);
  assert.doesNotMatch(list.get_plan.description, /undo/);
  await list.set_battery.execute({ socPercent: 30 });
  assert.equal(A.page.battery.socPercent, 30);
  assert.ok(A.page.undo);
  assert.equal(A.page.undoLast(), true);
  assert.equal(A.page.battery.socPercent, 100);
  assert.equal(A.page.undoLast(), false);
});
