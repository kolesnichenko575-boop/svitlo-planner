// Found in the judge review of 22 December 2026: each test is a step a visitor takes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { App, verdict } from "../js/app.js";
import { shiftWindows, daysBetween, simulate, validateBattery, validateOutages, toMinutes } from "../js/planner-core.js";
import { DICTS, t } from "../js/i18n.js";
import { parseWindowsForGroup } from "../js/manual-entry.js";
import { sampleOutage, samplePost, scripts, question } from "../js/demo-script.js";
import { turn } from "../js/demo.js";
import { trailLine } from "../js/agent-trail.js";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { registerActions } from "../site-actions.js";

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test("saving devices changes the plan when it still uses the author's measured load", () => {
  const page = new App();
  assert.equal(page.getState().plan.loadSource, "measured");
  const r = page.setDevices([{ name: "Gaming PC", watts: 900, hoursPerDay: 24 }]);
  assert.equal(r.planUses, "device list");
  assert.equal(page.getState().plan.loadSource, "devices");
  assert.equal(page.getState().plan.essentialLoadW, 950); // with the inverter's own 50 W
});

test("a load the visitor measured at home stays, and the answer says so", () => {
  const page = new App();
  page.calibrateFromOutage({ from: "18:00", to: "22:00", startPercent: 90, endPercent: 60 });
  const r = page.setDevices([{ name: "Lamp", watts: 10, hoursPerDay: 24 }]);
  assert.match(r.planUses, /measured/);
  assert.equal(page.getState().plan.loadSource, "measured");
});

test("yesterday's 'tomorrow' becomes today; old times are dropped and the page says so", () => {
  const storage = store();
  const mon = new App({ storage, today: () => "2027-01-12" });
  mon.setOutages([{ day: 0, start: "22:00", end: "02:00" }, { day: 1, start: "03:00", end: "09:00" }], "3.2", "post");
  const tue = new App({ storage, today: () => "2027-01-13" });
  assert.deepEqual(tue.windows, [{ day: 0, start: "00:00", end: "02:00" }, { day: 0, start: "03:00", end: "09:00" }]);
  const wed = new App({ storage, today: () => "2027-01-14" });
  assert.deepEqual(wed.windows, []);
  assert.equal(wed.staleDate, "2027-01-12");
});

test("a page left open over midnight moves the times too; the example stays", () => {
  let day = "2027-01-12";
  const page = new App({ today: () => day });
  page.setOutages([{ day: 1, start: "08:00", end: "12:00" }], "3.2", "post");
  const example = new App({ today: () => day });
  day = "2027-01-13";
  assert.equal(page.getState().outageWindows[0].day, 0);
  assert.equal(example.getState().outageWindows.length, 2);
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.deepEqual(shiftWindows([{ day: 1, start: "08:00", end: "12:00" }], 5), []);
});

test("an outage that has begun is 'off now', not the next one", () => {
  const battery = validateBattery({ capacityWh: 5120, measuredLoadW: 622, useMeasured: true }).battery;
  const { outages } = validateOutages([{ day: 0, start: "18:00", end: "22:00" }]);
  const at = (c) => simulate({ battery, devices: [], outages, nowMin: toMinutes(c) });
  assert.equal(at("17:59").outages[0].ongoing, false);
  assert.equal(at("18:05").outages[0].ongoing, true);
  assert.match(verdict(battery, at("19:30")).detail, /^Power is off now, until 22:00\./);
  assert.match(verdict(battery, at("17:00")).detail, /^Next outage today 18:00–22:00\./);
});

test("the sample post in both languages reads as group 3.2", () => {
  for (const d of [DICTS.en, DICTS.uk]) {
    const r = parseWindowsForGroup(d.samplePost, "3.2");
    assert.deepEqual(r.windows, [{ start: "04:00", end: "08:00" }, { start: "14:00", end: "21:30" }]);
  }
});

test("demo: at any time of day the example home's battery runs short, so the plan visibly changes", () => {
  for (let m = 0; m < 1440; m += 15) {
    const clock = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const o = sampleOutage(clock);
    assert.deepEqual(parseWindowsForGroup(samplePost(o), "3.2").windows, [{ start: o.start, end: o.end }], clock);
    const { outages } = validateOutages([o]);
    const battery = { ...new App().battery, socPercent: 80 };
    const p = simulate({ battery, devices: [], outages, nowMin: m });
    assert.equal(p.outages.length, 1, clock);
    assert.equal(p.outages[0].hours, 7, clock);
    assert.equal(p.outages[0].lasts, false, clock);
  }
});

test("demo: two specialists really run, the page changes, Undo brings it back, and the trail shows it", async () => {
  const read = async (f) => JSON.parse(await readFile(new URL(`../${f}`, import.meta.url), "utf8"));
  const BASE = "http://localhost:8080", NETWORK = "svitlo_planner";
  const network = new AgentNetwork(await read(`${NETWORK}.network.json`), NETWORK);
  const registry = new ActionRegistry();
  await registerActions({ register: registry.register.bind(registry, { base: BASE, network: NETWORK }) });
  const o = sampleOutage(App.page.getState().today.timeKyiv), before = App.page.snapshot();
  const trace = new TraceBus(), lines = [];
  trace.addEventListener("event", (e) => { const l = trailLine(e.detail, trace.spans); if (l) lines.push(l.text); });
  const llm = { chat: async ({ messages, tools }) => turn(messages, (tools || []).map((x) => x.function.name), scripts(o)) };
  const ctx = { network, manifest: await read("agent-manifest.json"), actions: registry, baseOrigin: BASE, displayOrigin: "localhost:8080", trace, isTop: true,
    frontMan: network.findFrontMan(), history: [], llm, confirmWebsiteActions: async () => true };
  const r = await runAgent(ctx, ctx.frontMan, question(o), null, []);
  assert.match(r.text, /runs out/);
  assert.deepEqual(App.page.getState().outageWindows, [{ day: o.day, start: o.start, end: o.end }]);
  assert.equal(App.page.getState().battery.socPercent, 80);
  assert.deepEqual(lines, ["Assistant asked Schedule agent", "Schedule agent ran read_schedule_post", "Schedule agent ran set_outages and changed the page",
    "Assistant asked Energy agent", "Energy agent ran set_battery and changed the page", "Assistant ran get_plan"]);
  App.page.undoLast();
  assert.deepEqual(App.page.getState().outageWindows, before.windows);
  assert.equal(t("aDemo").length > 0, true);
});

test("Undo takes back every change of one answer, but not the visitor's own edit", () => {
  const page = new App();
  const assistant = (change) => { const before = page.snapshot(); change(); page.offerUndo(before); };
  page.newTurn();
  assistant(() => page.setOutages([{ day: 0, start: "10:00", end: "12:00" }], "3.2", "assistant"));
  assistant(() => page.setBattery({ socPercent: 50 }));
  page.undoLast();
  assert.equal(page.battery.socPercent, 100);
  assert.equal(page.windows.length, 2);
  assistant(() => page.setBattery({ socPercent: 50 }));
  page.setBattery({ minSocPercent: 30 }); // by hand
  assistant(() => page.setBattery({ socPercent: 40 }));
  page.undoLast();
  assert.equal(page.battery.socPercent, 50);
  assert.equal(page.battery.minSocPercent, 30);
});
