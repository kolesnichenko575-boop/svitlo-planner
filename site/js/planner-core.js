// Pure planning logic for Svitlo Planner: no DOM, no clock. The page and the agent
// actions both call these functions, so they follow one set of rules.

export const STEP_MIN = 15;
export const HEAVY_WATTS = 1000;

/** "HH:MM" (or "24:00") to minutes after midnight, or null when malformed. */
export function toMinutes(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(text ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min !== 0)) return null;
  return h * 60 + min;
}

/** Minutes (may exceed a day) to "HH:MM", wrapping past midnight. */
export function toClock(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Check a battery setup. Returns {ok, reason, field} or {ok: true, battery}. */
export function validateBattery(b) {
  const battery = {
    capacityWh: Number(b?.capacityWh),
    socPercent: Number(b?.socPercent ?? 100),
    minSocPercent: Number(b?.minSocPercent ?? 10),
    chargePowerW: Number(b?.chargePowerW ?? 1000),
    efficiency: Number(b?.efficiency ?? 0.9),
  };
  const bad = (field, reason) => ({ ok: false, field, reason });
  if (!(battery.capacityWh > 0 && battery.capacityWh <= 100000)) return bad("capacityWh", "Battery capacity must be between 1 and 100000 Wh.");
  if (!(battery.socPercent >= 0 && battery.socPercent <= 100)) return bad("socPercent", "Charge level must be 0–100 %.");
  if (!(battery.minSocPercent >= 0 && battery.minSocPercent < 100)) return bad("minSocPercent", "Reserve must be 0–99 %.");
  if (!(battery.chargePowerW >= 0 && battery.chargePowerW <= 50000)) return bad("chargePowerW", "Charging power must be 0–50000 W.");
  if (!(battery.efficiency > 0.5 && battery.efficiency <= 1)) return bad("efficiency", "Efficiency must be between 0.5 and 1.");
  return { ok: true, battery };
}

/** Check one device. Returns {ok:false,...} or {ok:true, device}. */
export function validateDevice(d) {
  const device = {
    name: String(d?.name ?? "").trim().slice(0, 40),
    watts: Number(d?.watts),
    hoursPerDay: Number(d?.hoursPerDay ?? 24),
  };
  if (!device.name) return { ok: false, field: "name", reason: "Give the device a name." };
  if (!(device.watts > 0 && device.watts <= 10000)) return { ok: false, field: "watts", reason: `${device.name}: power must be 1–10000 W.` };
  if (!(device.hoursPerDay > 0 && device.hoursPerDay <= 24)) return { ok: false, field: "hoursPerDay", reason: `${device.name}: hours per day must be above 0 and at most 24.` };
  return { ok: true, device };
}

/** Average draw of a device over the day, in watts. */
export function averageWatts(device) {
  return device.watts * Math.min(device.hoursPerDay, 24) / 24;
}

/**
 * Check outage windows for one or more days.
 * windows: [{day: 0|1, start: "HH:MM", end: "HH:MM"}] where day 0 is today.
 * Returns {ok:false,...} or {ok:true, outages:[{startMin,endMin}]} sorted, merged.
 */
export function validateOutages(windows) {
  if (!Array.isArray(windows)) return { ok: false, field: "windows", reason: "Outages must be a list." };
  if (windows.length > 24) return { ok: false, field: "windows", reason: "At most 24 outage windows." };
  const list = [];
  for (const w of windows) {
    const day = Number(w?.day ?? 0);
    const s = toMinutes(w?.start), e = toMinutes(w?.end);
    if (!(day === 0 || day === 1)) return { ok: false, field: "day", reason: "Day must be 0 (today) or 1 (tomorrow)." };
    if (s === null || e === null) return { ok: false, field: "start", reason: `Times must look like 08:00, got ${w?.start}–${w?.end}.` };
    if (e === s) return { ok: false, field: "end", reason: `Outage ${w.start}–${w.end} has no length.` };
    // An end before the start runs past midnight.
    const startMin = day * 1440 + s;
    const endMin = day * 1440 + (e > s ? e : e + 1440);
    list.push({ startMin, endMin });
  }
  list.sort((a, b) => a.startMin - b.startMin);
  const merged = [];
  for (const o of list) {
    const last = merged[merged.length - 1];
    if (last && o.startMin <= last.endMin) last.endMin = Math.max(last.endMin, o.endMin);
    else merged.push({ ...o });
  }
  return { ok: true, outages: merged };
}

/**
 * Simulate the battery from nowMin for horizonMin minutes.
 * Grid on: the battery charges at chargePowerW (home runs from the grid).
 * Grid off: the essential load (all devices below HEAVY_WATTS) drains it.
 * Returns a plan with each outage's result, warnings and advice.
 */
export function simulate({ battery, devices, outages, nowMin: rawNow, horizonMin = 1440 }) {
  // Step on the quarter hour, so every reported time is a round one.
  const nowMin = Math.floor(rawNow / STEP_MIN) * STEP_MIN;
  const usable = battery.capacityWh;
  const reserveWh = usable * battery.minSocPercent / 100;
  let wh = usable * battery.socPercent / 100;
  const essential = devices.filter((d) => d.watts < HEAVY_WATTS);
  const heavy = devices.filter((d) => d.watts >= HEAVY_WATTS);
  const loadW = essential.reduce((sum, d) => sum + averageWatts(d), 0);
  const end = nowMin + horizonMin;
  const isOut = (t) => outages.some((o) => t >= o.startMin && t < o.endMin);
  const timeline = [];
  const results = outages
    .filter((o) => o.endMin > nowMin && o.startMin < end)
    .map((o) => ({ startMin: Math.max(o.startMin, nowMin), endMin: Math.min(o.endMin, end), socStart: null, socEnd: null, runsOutMin: null }));
  for (let t = nowMin; t < end; t += STEP_MIN) {
    const h = STEP_MIN / 60;
    const r = results.find((x) => t >= x.startMin && t < x.endMin);
    if (r && r.socStart === null) r.socStart = Math.round(wh / usable * 100);
    if (isOut(t)) {
      wh -= loadW * h / battery.efficiency;
      if (wh <= reserveWh) {
        if (r && r.runsOutMin === null) r.runsOutMin = t + STEP_MIN;
        wh = reserveWh;
      }
    } else {
      wh = Math.min(usable, wh + battery.chargePowerW * h * battery.efficiency);
    }
    if (r) r.socEnd = Math.round(wh / usable * 100);
    timeline.push({ t: toClock(t), dayOffset: Math.floor(t / 1440), soc: Math.round(wh / usable * 100), gridOn: !isOut(t) });
  }
  const outageReport = results.map((r) => {
    const hours = (r.endMin - r.startMin) / 60;
    const startWh = usable * (r.socStart ?? 0) / 100;
    // Largest steady essential load that would last this whole outage.
    const maxLoadW = Math.max(0, Math.floor((startWh - reserveWh) * battery.efficiency / hours));
    return {
      day: Math.floor(r.startMin / 1440) === 0 ? "today" : "tomorrow",
      from: toClock(r.startMin), to: toClock(r.endMin), hours: Math.round(hours * 100) / 100,
      chargeAtStartPercent: r.socStart, chargeAtEndPercent: r.socEnd,
      lasts: r.runsOutMin === null,
      runsOutAt: r.runsOutMin === null ? null : toClock(r.runsOutMin),
      maxSteadyLoadW: maxLoadW,
    };
  });
  // Grid-on windows long enough for heavy appliances.
  const onWindows = [];
  let cur = null;
  for (let t = nowMin; t < end; t += STEP_MIN) {
    if (!isOut(t)) { if (!cur) cur = { startMin: t, endMin: t }; cur.endMin = t + STEP_MIN; }
    else if (cur) { onWindows.push(cur); cur = null; }
  }
  if (cur) onWindows.push(cur);
  const advice = [];
  for (const o of outageReport) {
    if (!o.lasts) advice.push(`The battery reaches the ${battery.minSocPercent} % reserve at ${o.runsOutAt} ${o.day}. Keep the essential load under ${o.maxSteadyLoadW} W to last until ${o.to}.`);
  }
  const longOn = onWindows.filter((w) => w.endMin - w.startMin >= 60);
  for (const d of heavy) {
    advice.push(longOn.length
      ? `Run ${d.name} (${d.watts} W) while the power is on: ${longOn.slice(0, 2).map((w) => `${toClock(w.startMin)}–${toClock(w.endMin)}`).join(" or ")}.`
      : `${d.name} (${d.watts} W) has no grid window of an hour or more in this period.`);
  }
  return {
    essentialLoadW: Math.round(loadW),
    heavyDevices: heavy.map((d) => d.name),
    outages: outageReport,
    gridOnWindows: onWindows.map((w) => ({ from: toClock(w.startMin), to: toClock(w.endMin) })),
    advice,
    timeline,
  };
}
