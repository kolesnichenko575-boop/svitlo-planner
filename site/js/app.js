// Page object for Svitlo Planner. The page's own forms and the agent's site actions
// both call these methods, so they share one set of rules and one state.
import { validateBattery, validateDevice, validateOutages, simulate } from "./planner-core.js";
import { SCHEDULE_URL, validateSchedules, groupsIn, windowsForGroup } from "./schedules.js";
import { parseWindowsText, rowsToWindows, pickerTime } from "./manual-entry.js";

const TZ = "Europe/Kyiv";

/** Today's date and the minutes since midnight in Kyiv, read from the clock each time. */
function kyivNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((p) => [p.type, p.value]));
  return { isoDate: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday, nowMin: Number(parts.hour) * 60 + Number(parts.minute), clock: `${parts.hour}:${parts.minute}` };
}

export class App {
  static page = null;

  constructor() {
    this.version = 0;
    this.battery = validateBattery({ capacityWh: 5120, socPercent: 80, minSocPercent: 10, chargePowerW: 1500 }).battery;
    this.devices = [
      { name: "Wi-Fi router", watts: 15, hoursPerDay: 24 },
      { name: "Fridge", watts: 150, hoursPerDay: 8 },
      { name: "Laptop", watts: 60, hoursPerDay: 6 },
      { name: "Lights", watts: 40, hoursPerDay: 5 },
      { name: "Electric kettle", watts: 2000, hoursPerDay: 0.3 },
    ];
    this.windows = [{ day: 0, start: "08:00", end: "12:00" }, { day: 0, start: "18:00", end: "22:00" }, { day: 1, start: "04:00", end: "08:00" }];
    this.group = "";
    this.outageSource = "manual"; // "manual" or "published"
    this.schedules = null;
    this.published = { status: "not_loaded", reason: "" };
    this.editorVersion = -1;
  }

  /**
   * Read the published Odesa schedule (data/odesa-schedules.json, same origin).
   * The page works without it: a missing or broken file only hides the group picker.
   */
  async loadSchedules(fetchFn = globalThis.fetch?.bind(globalThis), url = SCHEDULE_URL) {
    try {
      if (!fetchFn) throw new Error("no fetch");
      const res = await fetchFn(url, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const r = validateSchedules(await res.json());
      if (!r.ok) throw new Error(r.reason);
      this.schedules = r.schedules;
      this.published = { status: "loaded", reason: "" };
    } catch (e) {
      this.schedules = null;
      this.published = { status: "unavailable", reason: String(e?.message ?? e).slice(0, 120) };
    }
    this.version++; this.render();
    return { ok: this.published.status === "loaded", ...this.publishedInfo() };
  }

  publishedInfo() {
    const s = this.schedules;
    if (!s) return { available: false, status: this.published.status, note: "No published schedule is loaded. Times can be entered by hand." };
    return {
      available: true, groups: groupsIn(s), dates: s.days.map((d) => d.date),
      updatedByProvider: s.updatedByProvider, fetchedAt: s.fetchedAt, sample: s.sample, source: s.source,
    };
  }

  /** Use the published schedule of one group for today and tomorrow. */
  usePublishedSchedule(group, { includeMaybe = true } = {}) {
    if (!this.schedules) return { ok: false, field: "group", reason: "No published schedule is loaded. Ask the visitor for their outage times instead." };
    const r = windowsForGroup(this.schedules, group, kyivNow().isoDate, { includeMaybe });
    if (!r.ok) return r;
    const set = this.setOutages(r.windows, r.group, "published");
    if (!set.ok) return set;
    return { ...set, group: r.group, tomorrowPublished: r.tomorrowPublished, updatedByProvider: this.schedules.updatedByProvider, sample: this.schedules.sample };
  }

  /** Plain JSON copy of everything the page shows, with today's date and time. */
  getState() {
    const now = kyivNow();
    return {
      version: this.version,
      today: { date: now.isoDate, weekday: now.weekday, timeKyiv: now.clock },
      battery: { ...this.battery },
      devices: this.devices.map((d) => ({ ...d })),
      outageGroup: this.group,
      outageSource: this.outageSource,
      outageWindows: this.windows.map((w) => ({ ...w })),
      publishedSchedule: this.publishedInfo(),
      plan: this.plan(),
    };
  }

  /** Change the battery setup. Refuses bad input without changing anything. */
  setBattery(input) {
    const r = validateBattery({ ...this.battery, ...input });
    if (!r.ok) return r;
    this.battery = r.battery; this.version++; this.render();
    return { ok: true, battery: { ...this.battery }, version: this.version };
  }

  /** Replace the device list. */
  setDevices(list) {
    if (!Array.isArray(list) || list.length > 30) return { ok: false, field: "devices", reason: "Give a list of at most 30 devices." };
    const out = [];
    for (const d of list) { const r = validateDevice(d); if (!r.ok) return r; out.push(r.device); }
    this.devices = out; this.version++; this.render();
    return { ok: true, devices: out, version: this.version };
  }

  /** Replace the outage schedule for today (day 0) and tomorrow (day 1). */
  setOutages(windows, group = this.group, source = "manual") {
    const r = validateOutages(windows);
    if (!r.ok) return r;
    this.windows = windows.map((w) => ({ day: Number(w.day ?? 0), start: w.start, end: w.end }));
    this.group = String(group ?? "").slice(0, 10);
    this.outageSource = source === "published" ? "published" : "manual";
    this.version++; this.render();
    return { ok: true, outageWindows: this.windows, version: this.version };
  }

  /** The plan from now until the same time tomorrow. */
  plan() {
    const { outages } = validateOutages(this.windows);
    const p = simulate({ battery: this.battery, devices: this.devices, outages, nowMin: kyivNow().nowMin, horizonMin: 1440 });
    // The timeline is for the chart; the agent gets an hourly summary.
    return { ...p, timeline: p.timeline.filter((_, i) => i % 4 === 0) };
  }

  render() {
    if (typeof document === "undefined") return;
    const s = this.getState();
    const $ = (id) => document.getElementById(id);
    $("now").textContent = `${s.today.weekday} ${s.today.date}, ${s.today.timeKyiv} Kyiv time`;
    $("battery-capacity").value = s.battery.capacityWh;
    $("battery-soc").value = s.battery.socPercent;
    $("battery-charge").value = s.battery.chargePowerW;
    $("device-list").innerHTML = s.devices.map((d) => `<li>${escapeHtml(d.name)} — ${d.watts} W, ${d.hoursPerDay} h/day</li>`).join("");
    this.renderOutages(s);
    const p = s.plan;
    $("plan-summary").innerHTML = p.outages.map((o) => `<li class="${o.lasts ? "ok" : "warn"}">${o.day} ${o.from}–${o.to}: ${o.lasts ? `lasts, ${o.chargeAtEndPercent} % left` : `runs out at ${o.runsOutAt}`}</li>`).join("") || "<li>No outages ahead in the next 24 hours.</li>";
    $("plan-advice").innerHTML = p.advice.map((a) => `<li>${escapeHtml(a)}</li>`).join("");
    $("plan-chart").innerHTML = p.timeline.map((x) => `<div class="bar ${x.gridOn ? "on" : "off"}" style="height:${Math.max(2, x.soc)}%" title="${x.t}: ${x.soc} %"></div>`).join("");
    if ($("axis-start") && p.timeline.length) {
      const tl = p.timeline;
      $("axis-start").textContent = `now ${tl[0].t}`;
      $("axis-mid").textContent = tl[Math.floor(tl.length / 2)].t;
      $("axis-end").textContent = `${tl[tl.length - 1].t} tomorrow`;
    }
    if ($("verdict-line")) {
      const v = verdict(s.battery, p);
      $("verdict").className = `verdict ${v.tone}`;
      $("verdict-line").textContent = v.line;
      $("verdict-detail").textContent = v.detail;
    }
  }
}

App.prototype.renderOutages = function renderOutages(s) {
  const $ = (id) => document.getElementById(id);
  const pub = s.publishedSchedule;
  const pick = $("group-picker");
  if (pick) {
    pick.hidden = !pub.available;
    if (pub.available) {
      const sel = $("group-select");
      const want = s.outageGroup || sel.value;
      sel.innerHTML = `<option value="">Choose your group</option>` + pub.groups.map((g) => `<option${g === want ? " selected" : ""}>${g}</option>`).join("");
      $("published-note").textContent = `${pub.sample ? "Example data, not a real schedule. " : ""}DTEK update: ${pub.updatedByProvider || "time not given"}.`;
    }
  }
  $("outage-source").textContent = s.outageSource === "published" ? `From the published schedule, group ${s.outageGroup}. You can still edit the times below.` : "Entered by hand.";
  // Rebuild the editor only when the change came from elsewhere, so typing is never interrupted.
  if (this.editorVersion === s.version) return;
  this.editorVersion = s.version;
  $("outage-rows").innerHTML = s.outageWindows.map((w) => rowHtml(w)).join("");
};

/**
 * The one-line answer at the top of the page: does the battery last, and what is next.
 * Pure, so tests can check it.
 */
export function verdict(battery, plan) {
  const outs = plan.outages;
  const charge = `Battery now ${battery.socPercent} %.`;
  if (!outs.length) return { tone: "idle", line: "No outages in the next 24 hours.", detail: `${charge} Add outage times below if your power company announced any.` };
  const first = outs[0];
  const next = `Next outage ${first.day} ${first.from}–${first.to}.`;
  const short = outs.find((o) => !o.lasts);
  if (short) return { tone: "bad", line: `Battery runs out ${short.day} at ${short.runsOutAt}.`, detail: `${next} Keep the essential load under ${short.maxSteadyLoadW} W to last until ${short.to}.` };
  const low = Math.min(...outs.map((o) => o.chargeAtEndPercent ?? 100));
  return { tone: "good", line: `Battery lasts through ${outs.length === 1 ? "the outage" : `all ${outs.length} outages`}.`, detail: `${next} Lowest charge ${low} %. ${charge}` };
}

function rowHtml(w = { day: 0, start: "", end: "" }) {
  return `<li class="outage-row">
<select aria-label="Day" data-f="day"><option value="0"${w.day ? "" : " selected"}>Today</option><option value="1"${w.day ? " selected" : ""}>Tomorrow</option></select>
<input type="time" step="1800" aria-label="Power off at" data-f="start" value="${pickerTime(w.start)}">
<span aria-hidden="true">–</span>
<input type="time" step="1800" aria-label="Power back at" data-f="end" value="${pickerTime(w.end)}">
<button type="button" class="remove" aria-label="Remove this outage">✕</button></li>`;
}

function readRows() {
  return [...document.querySelectorAll("#outage-rows .outage-row")].map((li) => Object.fromEntries([...li.querySelectorAll("[data-f]")].map((el) => [el.dataset.f, el.value])));
}

function escapeHtml(t) { return String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

App.page = new App();

if (typeof document !== "undefined") {
  const form = document.getElementById("battery-form");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = App.page.setBattery({ capacityWh: form.capacityWh.value, socPercent: form.socPercent.value, chargePowerW: form.chargePowerW.value });
    document.getElementById("battery-error").textContent = r.ok ? "" : r.reason;
  });
  const rows = document.getElementById("outage-rows");
  const err = document.getElementById("outage-error");
  const saveRows = () => {
    const r = rowsToWindows(readRows());
    if (!r.ok) { err.textContent = r.reason; return; }
    const set = App.page.setOutages(r.windows, App.page.group);
    err.textContent = set.ok ? "" : set.reason;
    if (set.ok) App.page.editorVersion = App.page.version;
  };
  rows?.addEventListener("change", saveRows);
  rows?.addEventListener("click", (e) => {
    if (!e.target.closest(".remove")) return;
    e.target.closest(".outage-row").remove();
    saveRows();
  });
  document.getElementById("add-outage")?.addEventListener("click", () => {
    rows.insertAdjacentHTML("beforeend", rowHtml());
    rows.lastElementChild.querySelector('[data-f="start"]').focus();
  });
  document.getElementById("paste-apply")?.addEventListener("click", () => {
    const text = document.getElementById("paste-text").value;
    const day = Number(document.getElementById("paste-day").value);
    const found = parseWindowsText(text);
    if (!found.length) { err.textContent = "No times found. Write them like 08:00–11:30, 18:00–22:00."; return; }
    const keep = App.page.windows.filter((w) => w.day !== day);
    const set = App.page.setOutages([...keep, ...found.map((w) => ({ ...w, day }))], App.page.group);
    err.textContent = set.ok ? `Set ${found.length} outage${found.length > 1 ? "s" : ""} for ${day ? "tomorrow" : "today"}. Check them below.` : set.reason;
  });
  document.getElementById("group-use")?.addEventListener("click", () => {
    const group = document.getElementById("group-select").value;
    const r = App.page.usePublishedSchedule(group);
    err.textContent = r.ok ? "" : r.reason;
  });
  App.page.render();
  App.page.loadSchedules();
}
