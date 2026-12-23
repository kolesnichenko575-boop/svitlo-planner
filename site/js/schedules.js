// Published outage schedules (DTEK Odesa, "DTEK-OEM") for Svitlo Planner.
// Pure logic, no DOM and no network: the page, the agent actions, the update script
// and the tests all use these functions.
//
// The site never reads DTEK's pages: DTEK's robots.txt does not allow automated readers
// (and it sends no CORS headers). The page can read a same-origin data/odesa-schedules.json
// when one is published; the file in this repository is example data for the tests, so on a
// real day the visitor pastes the power company's post instead.
//
// schedules.json:
// {
//   "version": 1, "region": "odesa", "source": "...", "sample": false,
//   "updatedByProvider": "13.12.2026 09:10", "fetchedAt": "2026-12-13T07:15:00Z",
//   "days": [{ "date": "2026-12-13",
//              "groups": { "3.1": [{ "start": "08:00", "end": "11:30", "kind": "off" }] } }]
// }
// kind is "off" (scheduled outage) or "maybe" (possible outage).

export const SCHEDULE_URL = "data/odesa-schedules.json";
export const TZ = "Europe/Kyiv";
const MAX_DAYS = 7;
const MAX_GROUPS = 40;
const GROUP_RE = /^\d{1,2}\.\d{1,2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

// DTEK's hour statuses: which half-hours are off ("off") or possibly off ("maybe").
const HALVES = {
  yes: [null, null],
  no: ["off", "off"], first: ["off", null], second: [null, "off"],
  maybe: ["maybe", "maybe"], mfirst: ["maybe", null], msecond: [null, "maybe"],
};

/** "GPV3.1" or "3.1" to "3.1"; null when it is not a group name. */
export function normalizeGroup(name) {
  const m = /^(?:GPV)?\s*(\d{1,2}\.\d{1,2})$/i.exec(String(name ?? "").trim());
  return m ? m[1] : null;
}

/** A Unix timestamp to its calendar date in Kyiv, "YYYY-MM-DD". */
export function kyivDate(seconds) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(seconds * 1000)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const clock = (half) => `${String(Math.floor(half / 2)).padStart(2, "0")}:${half % 2 ? "30" : "00"}`;

/** One group's hour map {"1": "yes", "9": "no", ...} to merged windows. Hour "1" is 00:00–01:00. */
export function hoursToWindows(hours) {
  const slots = new Array(48).fill(null);
  for (let h = 1; h <= 24; h++) {
    const status = String(hours?.[String(h)] ?? "yes");
    const pair = HALVES[status] ?? ["maybe", "maybe"]; // an unknown status is treated as a possible outage
    slots[(h - 1) * 2] = pair[0];
    slots[(h - 1) * 2 + 1] = pair[1];
  }
  const out = [];
  for (let i = 0; i < 48;) {
    if (!slots[i]) { i++; continue; }
    let j = i;
    while (j < 48 && slots[j] === slots[i]) j++;
    out.push({ start: clock(i), end: j === 48 ? "24:00" : clock(j), kind: slots[i] });
    i = j;
  }
  return out;
}

/** DTEK's inline DisconSchedule.fact object to schedules.json. */
export function dtekFactToSchedules(fact, { fetchedAt = new Date().toISOString(), source = "DTEK Odesa Electric Grids, published schedule" } = {}) {
  const data = fact && typeof fact === "object" ? fact.data : null;
  if (!data || typeof data !== "object") return { ok: false, reason: "DTEK data has no days." };
  const days = [];
  for (const key of Object.keys(data).sort()) {
    const stamp = Number(key);
    if (!Number.isFinite(stamp) || stamp <= 0) continue;
    const groups = {};
    for (const [name, hours] of Object.entries(data[key] ?? {})) {
      const g = normalizeGroup(name);
      if (g) groups[g] = hoursToWindows(hours);
    }
    if (Object.keys(groups).length) days.push({ date: kyivDate(stamp), groups });
  }
  if (!days.length) return { ok: false, reason: "DTEK data has no groups." };
  return validateSchedules({
    version: 1, region: "odesa", source, sample: false,
    updatedByProvider: String(fact.update ?? "").slice(0, 40), fetchedAt, days,
  });
}

/** Check schedules.json before anything uses it. Returns {ok:true, schedules} or {ok:false, reason}. */
export function validateSchedules(s) {
  const bad = (reason) => ({ ok: false, reason });
  if (!s || typeof s !== "object" || s.version !== 1) return bad("Schedule file is missing or has an unknown version.");
  if (!Array.isArray(s.days) || !s.days.length || s.days.length > MAX_DAYS) return bad("Schedule file must list 1 to 7 days.");
  const days = [];
  for (const d of s.days) {
    if (!DATE_RE.test(String(d?.date))) return bad(`Bad date ${d?.date}.`);
    const entries = Object.entries(d.groups ?? {});
    if (!entries.length || entries.length > MAX_GROUPS) return bad(`Day ${d.date} must have 1 to ${MAX_GROUPS} groups.`);
    const groups = {};
    for (const [g, list] of entries) {
      if (!GROUP_RE.test(g)) return bad(`Bad group name ${g}.`);
      if (!Array.isArray(list) || list.length > 48) return bad(`Group ${g} on ${d.date} has a bad window list.`);
      groups[g] = [];
      for (const w of list) {
        if (!TIME_RE.test(String(w?.start)) || !TIME_RE.test(String(w?.end)) || !(w.kind === "off" || w.kind === "maybe")) return bad(`Group ${g} on ${d.date} has a bad window.`);
        if (w.start >= w.end) return bad(`Group ${g} on ${d.date}: window ${w.start}–${w.end} has no length.`);
        groups[g].push({ start: w.start, end: w.end, kind: w.kind });
      }
    }
    days.push({ date: d.date, groups });
  }
  return {
    ok: true,
    schedules: {
      version: 1, region: String(s.region ?? "odesa").slice(0, 20), source: String(s.source ?? "").slice(0, 120),
      sample: s.sample === true, updatedByProvider: String(s.updatedByProvider ?? "").slice(0, 40),
      fetchedAt: String(s.fetchedAt ?? "").slice(0, 40), days,
    },
  };
}

/** Every group named in the file, sorted 1.1, 1.2, ... 6.2. */
export function groupsIn(schedules) {
  const set = new Set(schedules.days.flatMap((d) => Object.keys(d.groups)));
  const num = (g) => g.split(".").map(Number);
  return [...set].sort((a, b) => num(a)[0] - num(b)[0] || num(a)[1] - num(b)[1]);
}

/** The day after an ISO date. */
export function nextDate(iso) {
  const t = new Date(`${iso}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

/**
 * Today's and tomorrow's windows for one group, in the planner's format
 * [{day: 0|1, start, end}]. Possible outages count by default: planning for the worse
 * case is safer. Returns {ok:false, reason} when the file has no schedule for today.
 */
export function windowsForGroup(schedules, group, todayIso, { includeMaybe = true } = {}) {
  const g = normalizeGroup(group);
  if (!g) return { ok: false, field: "group", reason: `"${group}" is not a group name like 3.1.` };
  const today = schedules.days.find((d) => d.date === todayIso);
  if (!today) return { ok: false, field: "date", reason: `The published schedule has no data for ${todayIso}. Enter today's outage times by hand.` };
  if (!today.groups[g]) return { ok: false, field: "group", reason: `Group ${g} is not in the published schedule. Groups: ${groupsIn(schedules).join(", ")}.` };
  const tomorrow = schedules.days.find((d) => d.date === nextDate(todayIso));
  const pick = (list, day) => (list ?? []).filter((w) => includeMaybe || w.kind === "off").map((w) => ({ day, start: w.start, end: w.end, kind: w.kind }));
  const windows = [...pick(today.groups[g], 0), ...pick(tomorrow?.groups[g], 1)];
  return { ok: true, group: g, windows, tomorrowPublished: Boolean(tomorrow?.groups[g]) };
}

/** Pull the JSON value assigned to `DisconSchedule.<name>` out of DTEK's page HTML. */
export function extractInlineJson(html, name) {
  const marker = `DisconSchedule.${name}`;
  const at = String(html).indexOf(marker);
  if (at < 0) return null;
  const open = html.indexOf("{", html.indexOf("=", at + marker.length));
  if (open < 0) return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = open; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      try { return JSON.parse(html.slice(open, i + 1)); } catch { return null; }
    }
  }
  return null;
}
