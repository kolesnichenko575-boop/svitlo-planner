import test from "node:test";
import assert from "node:assert/strict";
import { toMinutes, validateOutages, validateBattery, validateDevice, simulate } from "../js/planner-core.js";

const battery = validateBattery({ capacityWh: 5120, socPercent: 100, minSocPercent: 10, chargePowerW: 2000 }).battery;
const dev = (name, watts, hoursPerDay) => validateDevice({ name, watts, hoursPerDay }).device;

test("time parsing", () => {
  assert.equal(toMinutes("08:30"), 510);
  assert.equal(toMinutes("24:00"), 1440);
  assert.equal(toMinutes("25:00"), null);
});

test("outages merge and wrap midnight", () => {
  const r = validateOutages([{ start: "22:00", end: "02:00" }, { start: "08:00", end: "12:00" }, { start: "11:00", end: "13:00" }]);
  assert.ok(r.ok);
  assert.deepEqual(r.outages, [{ startMin: 480, endMin: 780 }, { startMin: 1320, endMin: 1560 }]);
});

test("refuses bad input without throwing", () => {
  assert.equal(validateBattery({ capacityWh: 0 }).ok, false);
  assert.equal(validateDevice({ name: "", watts: 5 }).field, "name");
  assert.equal(validateOutages([{ start: "8", end: "9" }]).ok, false);
});

test("a small load lasts a 4-hour outage", () => {
  const { outages } = validateOutages([{ start: "08:00", end: "12:00" }]);
  const plan = simulate({ battery, devices: [dev("Router", 15, 24), dev("Fridge", 150, 8)], outages, nowMin: 0 });
  assert.equal(plan.outages[0].lasts, true);
  assert.equal(plan.essentialLoadW, 65);
});

test("a big load runs out and gets advice; heavy devices go to grid windows", () => {
  const { outages } = validateOutages([{ start: "08:00", end: "20:00" }]);
  const plan = simulate({ battery: { ...battery, socPercent: 50 }, devices: [dev("Heater", 900, 24), dev("Kettle", 2000, 0.5)], outages, nowMin: 420 });
  assert.equal(plan.outages[0].lasts, false);
  assert.match(plan.advice[0], /reserve at/);
  assert.match(plan.advice[1], /Kettle/);
  assert.deepEqual(plan.heavyDevices, ["Kettle"]);
});
