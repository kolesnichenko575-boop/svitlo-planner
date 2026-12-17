import test from "node:test";
import assert from "node:assert/strict";

test("an outage cut by the 24-hour view says when it really ends", async () => {
  const { simulate, validateBattery } = await import("../js/planner-core.js");
  const battery = validateBattery({ capacityWh: 5120, socPercent: 100, minSocPercent: 20, measuredLoadW: 622, useMeasured: true }).battery;
  const p = simulate({ battery, devices: [], outages: [{ startMin: 1440 + 480, endMin: 1440 + 720 }], nowMin: 600 });
  assert.equal(p.outages[0].to, "10:00");
  assert.equal(p.outages[0].clipped, true);
  assert.equal(p.outages[0].scheduledTo, "12:00");
});
