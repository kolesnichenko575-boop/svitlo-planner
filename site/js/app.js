// Page object for Svitlo Planner. The page's own forms and the agent's site actions
// both call these methods, so they share one set of rules and one state.
import { validateBattery, validateDevice, validateOutages, simulate, calibrate, toMinutes, toClock, shiftWindows, daysBetween } from "./planner-core.js";
import { t, initLang, setLang, lang, applyStatic, deviceName, trReason } from "./i18n.js";
import { SCHEDULE_URL, validateSchedules, groupsIn, windowsForGroup } from "./schedules.js";
import { parseWindowsForGroup, rowsToWindows, pickerTime } from "./manual-entry.js";

const TZ = "Europe/Kyiv";
const STORE = "svitlo.state.v1";

/** Today's date and the minutes since midnight in Kyiv, read from the clock each time. */
function kyivNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((p) => [p.type, p.value]));
  return { isoDate: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday, nowMin: Number(parts.hour) * 60 + Number(parts.minute), clock: `${parts.hour}:${parts.minute}` };
}

export class App {
  static page = null;

  constructor({ storage = null, today = () => kyivNow().isoDate } = {}) {
    this.today = today;
    this.windowsDate = today(); // the Kyiv date that "today" in this.windows means
    this.staleDate = ""; // set when every saved outage is in the past
    this.version = 0;
    this.storage = storage;
    // Defaults: the author's own home in Odesa (Felicity Solar 5.12 kWh LiFePO4, 6 kW hybrid inverter, DTEK group 3.2).
    // His usual day: about 4 hours without power and 2.5–3 kWh taken from the battery (owner's figures),
    // so the example starts from that measured load instead of a guessed device list.
    const owner = calibrate({ capacityWh: 5120, startPercent: 100, endPercent: 46, hours: 4, efficiency: 0.9 });
    this.battery = validateBattery({ capacityWh: 5120, socPercent: 100, minSocPercent: 20, chargePowerW: 1600, idleW: 50, measuredLoadW: owner.loadW, useMeasured: true }).battery;
    this.lastCalibration = { from: "18:00", to: "22:00", startPercent: 100, endPercent: 46, ...owner, source: "owner" };
    this.devices = [
      { name: "Wi-Fi router", watts: 15, hoursPerDay: 24 },
      { name: "Fridge", watts: 150, hoursPerDay: 8 },
      { name: "Laptop", watts: 60, hoursPerDay: 6 },
      { name: "LED lights", watts: 40, hoursPerDay: 5 },
      { name: "Phone chargers", watts: 20, hoursPerDay: 4 },
      { name: "Gas boiler pump", watts: 80, hoursPerDay: 12 },
      { name: "Electric kettle", watts: 2000, hoursPerDay: 0.3 },
      { name: "Washing machine", watts: 2000, hoursPerDay: 1 },
    ];
    this.windows = [{ day: 0, start: "18:00", end: "22:00" }, { day: 1, start: "08:00", end: "12:00" }];
    this.group = "3.2";
    this.outageSource = "example"; // "example" until the visitor or the assistant sets the times
    this.schedules = null;
    this.published = { status: "not_loaded", reason: "" };
    this.editorVersion = -1;
    this.isExample = true; // true until the visitor saves anything of their own
    this.restore();
  }

  /** Read what the visitor saved on this device. Anything broken is ignored. */
  restore() {
    let raw = null;
    try { raw = this.storage?.getItem(STORE); } catch { return; }
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      this.isExample = false;
      const b = validateBattery(d.battery ?? {}); if (b.ok) this.battery = b.battery;
      if (Array.isArray(d.devices) && d.devices.every((x) => validateDevice(x).ok)) this.devices = d.devices.map((x) => validateDevice(x).device);
      if (Array.isArray(d.windows) && validateOutages(d.windows).ok) this.windows = d.windows;
      if (typeof d.group === "string") this.group = d.group.slice(0, 10);
      if (d.lastCalibration) this.lastCalibration = d.lastCalibration;
      if (["example", "manual", "published", "post", "assistant"].includes(d.outageSource)) this.outageSource = d.outageSource;
      // Older saves have no windowsDate; the time of the save is the best guess.
      const savedOn = typeof d.windowsDate === "string" ? d.windowsDate : (d.savedAt ? kyivNow(new Date(d.savedAt)).isoDate : "");
      if (/^\d{4}-\d{2}-\d{2}$/.test(savedOn)) this.windowsDate = savedOn;
      if (typeof d.staleDate === "string" && !this.windows.length) this.staleDate = d.staleDate.slice(0, 10);
      this.rollDay();
      if (typeof d.outageSetAt === "string") this.outageSetAt = d.outageSetAt.slice(0, 20);
    } catch { /* keep defaults */ }
  }

  /**
   * Midnight passed since the times were set: yesterday's "tomorrow" becomes today.
   * The example has no real date, so it stays as it is.
   */
  rollDay() {
    const now = this.today(), passed = daysBetween(this.windowsDate, now);
    if (passed <= 0) return false;
    if (this.outageSource !== "example" && this.windows.length) {
      const old = this.windowsDate;
      this.windows = shiftWindows(this.windows, passed);
      if (!this.windows.length) this.staleDate = old;
      this.version++;
    }
    this.windowsDate = now;
    return true;
  }

  /** Save on this device, so the plan opens with no internet. Nothing leaves the browser. */
  persist() {
    try {
      this.storage?.setItem(STORE, JSON.stringify({ battery: this.battery, devices: this.devices, windows: this.windows, group: this.group, outageSource: this.outageSource, outageSetAt: this.outageSetAt, windowsDate: this.windowsDate, staleDate: this.staleDate, lastCalibration: this.lastCalibration, savedAt: new Date().toISOString() }));
    } catch { /* storage full or off */ }
  }

  changed() { this.version++; this.isExample = false; this.persist(); this.render(); }

  /** A copy of everything an agent action can change. */
  snapshot() {
    return JSON.parse(JSON.stringify({ battery: this.battery, devices: this.devices, windows: this.windows, group: this.group, outageSource: this.outageSource, outageSetAt: this.outageSetAt, windowsDate: this.windowsDate, staleDate: this.staleDate, lastCalibration: this.lastCalibration }));
  }

  /** A new question to the assistant: its changes get an Undo of their own. */
  newTurn() { this.turn = (this.turn ?? 0) + 1; }

  /**
   * Called by page code after an assistant change: keep the copy and show the Undo button.
   * One answer can change several things. Undo takes back all of them, unless the visitor
   * changed something by hand in between.
   */
  offerUndo(before, actionName = "") {
    const same = this.undo && this.undo.turn === this.turn && this.version === this.undo.after + 1;
    this.undo = { before: same ? this.undo.before : before, actionName, turn: this.turn, after: this.version };
    this.showUndo(true);
  }

  /** Put back the planner as it was before the assistant's last change. */
  undoLast() {
    if (!this.undo) return false;
    Object.assign(this, this.undo.before);
    this.undo = null;
    this.showUndo(false);
    this.editorVersion = -1; this.deviceVersion = -1; this.changed();
    return true;
  }

  /** Two Undo bars: one by the verdict, one by the chat, so it is always in view. */
  showUndo(on) {
    if (typeof document === "undefined") return;
    for (const id of ["undo-bar", "chat-undo-bar"]) { const u = document.getElementById(id); if (u) u.hidden = !on; }
  }

  /** Forget what this visitor saved and show the author's example again. */
  resetToExample() {
    try { this.storage?.removeItem(STORE); } catch { /* ignore */ }
    const fresh = new App({ storage: null });
    for (const k of ["battery", "lastCalibration", "devices", "windows", "group", "outageSource", "outageSetAt", "windowsDate", "staleDate"]) this[k] = fresh[k];
    this.isExample = true; this.version++; this.render();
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
    this.rollDay();
    const now = kyivNow();
    return {
      version: this.version,
      today: { date: now.isoDate, weekday: now.weekday, timeKyiv: now.clock },
      battery: { ...this.battery },
      lastCalibration: this.lastCalibration,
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
    this.battery = r.battery; this.changed();
    return { ok: true, battery: { ...this.battery }, version: this.version };
  }

  /** Replace the device list. */
  setDevices(list) {
    if (!Array.isArray(list) || list.length > 30) return { ok: false, field: "devices", reason: "Give a list of at most 30 devices." };
    const out = [];
    for (const d of list) { const r = validateDevice(d); if (!r.ok) return r; out.push(r.device); }
    this.devices = out;
    // The example plans with the author's measured load, which no device list can change.
    // Once the visitor saves their own devices, the plan must follow them. A load the
    // visitor measured at home stays: it already includes every device.
    if (this.battery.useMeasured && this.lastCalibration?.source === "owner") this.battery = { ...this.battery, useMeasured: false };
    this.changed();
    return { ok: true, devices: out, version: this.version, planUses: this.battery.useMeasured ? "measured load (devices do not change it)" : "device list" };
  }

  /** Replace the outage schedule for today (day 0) and tomorrow (day 1). */
  setOutages(windows, group = this.group, source = "manual") {
    const r = validateOutages(windows);
    if (!r.ok) return r;
    this.windows = windows.map((w) => ({ day: Number(w.day ?? 0), start: w.start, end: w.end }));
    this.group = String(group ?? "").slice(0, 10);
    this.outageSource = ["published", "post", "assistant"].includes(source) ? source : "manual";
    this.outageSetAt = kyivNow().clock + " " + kyivNow().isoDate;
    this.windowsDate = this.today(); this.staleDate = "";
    this.changed();
    return { ok: true, outageWindows: this.windows, version: this.version };
  }

  /**
   * Learn the real average load from one past outage: times and the charge before and after.
   * With use true (the default) the plan switches to that measured load.
   */
  calibrateFromOutage({ from, to, startPercent, endPercent, use = true }) {
    const a = toMinutes(from), b = toMinutes(to);
    if (a === null || b === null || a === b) return { ok: false, field: "from", reason: "Give the times like 18:00 and 22:00." };
    const hours = ((b - a + 1440) % 1440) / 60;
    const r = calibrate({ capacityWh: this.battery.capacityWh, startPercent, endPercent, hours, efficiency: this.battery.efficiency });
    if (!r.ok) return r;
    this.lastCalibration = { from: toClock(a), to: toClock(b), startPercent: Number(startPercent), endPercent: Number(endPercent), ...r, source: "visitor" };
    this.battery = validateBattery({ ...this.battery, measuredLoadW: r.loadW, useMeasured: use !== false }).battery;
    this.changed();
    return { ok: true, measuredLoadW: r.loadW, usedWh: r.usedWh, hours: r.hours, useMeasured: this.battery.useMeasured, version: this.version };
  }

  /** The plan from now until the same time tomorrow. */
  plan() {
    const { outages } = validateOutages(this.windows);
    const p = simulate({ battery: this.battery, devices: this.devices, outages, nowMin: kyivNow().nowMin, horizonMin: 1440 });
    // The chart and the agent get an hourly summary, plus the last quarter of each
    // outage, so the lowest charge in the text is also the lowest bar on the chart.
    return { ...p, timeline: p.timeline.filter((x, i, tl) => i % 4 === 0 || (!x.gridOn && (tl[i + 1]?.gridOn ?? true))) };
  }

  render() {
    if (typeof document !== "undefined") {
      const ex = document.getElementById("example-banner"); if (ex) ex.hidden = !this.isExample;
      const rb = document.getElementById("quick-example"); if (rb) rb.hidden = this.isExample;
    }
    if (typeof document === "undefined") return;
    const s = this.getState();
    const $ = (id) => document.getElementById(id);
    $("now").textContent = `${new Intl.DateTimeFormat(lang() === "uk" ? "uk-UA" : "en-GB", { timeZone: "Europe/Kyiv", weekday: "short", day: "numeric", month: "long" }).format(new Date())}, ${s.today.timeKyiv} ${t("kyivTime")}`;
    const fill = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
    fill("battery-capacity", s.battery.capacityWh);
    fill("battery-soc", s.battery.socPercent);
    fill("battery-reserve", s.battery.minSocPercent);
    fill("battery-charge", s.battery.chargePowerW);
    fill("battery-idle", s.battery.idleW);
    fill("paste-group", s.outageGroup || "");
    this.renderOutages(s);
    this.renderDevices(s);
    const p = s.plan;
    const dw = (o) => ({ ...o, dayWord: t(o.day) });
    $("plan-summary").innerHTML = p.outages.map((o) => `<li class="${o.lasts ? "ok" : "warn"}">${o.ongoing ? t("offNow") : `${t(o.day)} ${o.from}`}–${o.clipped ? o.scheduledTo : o.to}${o.clipped ? t("clippedNote", o.to) : ""}: ${o.lasts ? t("lastsLeft", o.chargeAtEndPercent) : t("runsOutAt", o.runsOutAt)}</li>`).join("") || `<li>${t("noOutagesAhead")}</li>`;
    if ($("plan-load")) $("plan-load").textContent = t("loadLine", p.essentialLoadW, p.loadSource === "measured" && s.lastCalibration?.source === "owner" ? "owner" : p.loadSource);
    {
      const eff = Math.round((s.battery.efficiency ?? 0.9) * 100);
      const L = s.plan.essentialLoadW;
      const rows = (s.plan.outages || []).map((o) => {
        const whNeed = Math.round(L * o.hours / ((s.battery.efficiency ?? 0.9)));
        const res = o.lasts ? t("lastsLeft", o.chargeAtEndPercent) : t("runsOutAt", o.runsOutAt);
        return `<tr><td>${o.day === "tomorrow" ? t("tomorrow") : t("today")} ${o.from}–${o.to}</td><td>${o.hours}</td><td>${o.chargeAtStartPercent} %</td><td>${whNeed}</td><td>${res}</td></tr>`;
      }).join("");
      const tb = $("calc-table");
      if (tb) tb.innerHTML = `<thead><tr><th>${t("calcOutage")}</th><th>${t("calcHours")}</th><th>${t("calcStart")}</th><th>${t("calcNeed")}</th><th>${t("calcResult")}</th></tr></thead><tbody>${rows}</tbody>`;
      const cn = $("calc-note");
      if (cn) cn.textContent = t("calcNote", s.battery.capacityWh, s.battery.minSocPercent, s.battery.chargePowerW, eff);
    }
    const advice = [];
    for (const o of p.outages) if (!o.lasts) advice.push(t("adviceReserve", dw(o), s.battery.minSocPercent));
    const longOn = p.gridOnWindows.filter((w) => windowMinutes(w) >= 60).slice(0, 2).map((w) => `${w.from}–${w.to}`);
    for (const d of s.devices.filter((x) => x.watts >= 1000)) advice.push(longOn.length ? t("adviceHeavy", deviceName(d.name), d.watts, longOn.join(t("or"))) : t("adviceHeavyNone", deviceName(d.name), d.watts));
    $("plan-advice").innerHTML = advice.map((a) => `<li>${escapeHtml(a)}</li>`).join("");
    $("plan-chart").innerHTML = p.timeline.map((x) => `<div class="bar ${x.gridOn ? "on" : "off"}" style="height:${Math.max(2, x.soc)}%" title="${x.t}: ${x.soc} %"></div>`).join("");
    if ($("axis-start") && p.timeline.length) {
      const tl = p.timeline;
      $("axis-start").textContent = `${t("now")} ${tl[0].t}`;
      $("axis-mid").textContent = tl[Math.floor(tl.length / 2)].t;
      $("axis-end").textContent = `${tl[tl.length - 1].t} ${t("tomorrowWord")}`;
    }
    if ($("verdict-line")) {
      const v = this.staleDate && !s.outageWindows.length ? { tone: "idle", line: t("vStale"), detail: t("vStaleDetail", this.staleDate) } : verdict(s.battery, p);
      $("verdict").className = `verdict ${v.tone}`;
      $("verdict-line").textContent = v.line;
      $("verdict-detail").textContent = v.detail;
      if ($("chat-verdict")) $("chat-verdict").textContent = v.line;
    }
    if ($("cal-result")) {
      const c = s.lastCalibration;
      $("cal-result").textContent = s.battery.useMeasured ? (c?.source === "owner" ? t("calOwner", c.loadW) : c ? t("calResult", c.loadW, c.usedWh, c.hours) : t("calUsing", s.battery.measuredLoadW)) : "";
    }
  }
}

function windowMinutes(w) {
  const a = toMinutes(w.from), b = toMinutes(w.to);
  return a === null || b === null ? 0 : ((b - a + 1440) % 1440 || 1440);
}

App.prototype.renderDevices = function renderDevices(s) {
  const list = document.getElementById("device-rows");
  if (!list || this.deviceVersion === s.version) return;
  this.deviceVersion = s.version;
  list.innerHTML = s.devices.map((d) => deviceRowHtml(d)).join("");
};

function deviceRowHtml(d = { name: "", watts: "", hoursPerDay: "" }) {
  return `<li class="device-row">
<input type="text" maxlength="40" aria-label="${t("devName")}" placeholder="${t("devName")}" data-f="name" value="${escapeHtml(deviceName(d.name))}">
<label><input type="number" min="1" max="10000" inputmode="numeric" data-f="watts" value="${d.watts}"> ${t("devWatts")}</label>
<label><input type="number" min="0.1" max="24" step="0.1" inputmode="decimal" data-f="hoursPerDay" value="${d.hoursPerDay}"> ${t("devHours")}</label>
<button type="button" class="remove" aria-label="${t("removeDevice")}">✕</button></li>`;
}

App.prototype.renderOutages = function renderOutages(s) {
  const $ = (id) => document.getElementById(id);
  const pub = s.publishedSchedule;
  const pick = $("group-picker");
  if (pick) {
    // A file with no schedule for today cannot help today, so do not offer a button that only fails.
    pick.hidden = !(pub.available && pub.dates.includes(s.today.date));
    if (!pick.hidden) {
      const sel = $("group-select");
      const want = s.outageGroup || sel.value;
      sel.innerHTML = `<option value="">${t("chooseGroup")}</option>` + pub.groups.map((g) => `<option${g === want ? " selected" : ""}>${g}</option>`).join("");
      $("published-note").textContent = pub.sample ? t("sampleNote").trim() : t("dtekUpdate", pub.updatedByProvider);
    }
  }
  const src = this.isExample || s.outageSource === "example" ? t("srcExample")
    : s.outageSource === "published" ? t("fromPublished", s.outageGroup)
    : s.outageSource === "post" ? t("srcPost", s.outageGroup, this.outageSetAt)
    : s.outageSource === "assistant" ? t("srcAssistant", this.outageSetAt)
    : t("byHand");
  $("outage-source").textContent = src;
  const cs = $("chart-source"); if (cs) cs.textContent = `${t("chartSourcePrefix")} ${src}`;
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
  const outs = plan.outages.map((o) => ({ ...o, dayWord: t(o.day) }));
  const charge = t("vCharge", battery.socPercent);
  if (!outs.length) return { tone: "idle", line: t("vNone"), detail: t("vNoneDetail", charge) };
  const next = t(outs[0].ongoing ? "vNow" : "vNext", outs[0]);
  const short = outs.find((o) => !o.lasts);
  if (short) return { tone: "bad", line: t("vBad", short), detail: t("vBadDetail", next, short) };
  const low = Math.min(...outs.map((o) => o.chargeAtEndPercent ?? 100));
  return { tone: "good", line: t("vGood", outs.length), detail: t("vGoodDetail", next, low, charge) };
}

function rowHtml(w = { day: 0, start: "", end: "" }) {
  return `<li class="outage-row">
<select aria-label="${t("dayAria")}" data-f="day"><option value="0"${w.day ? "" : " selected"}>${t("Today")}</option><option value="1"${w.day ? " selected" : ""}>${t("Tomorrow")}</option></select>
<input type="time" step="1800" aria-label="${t("offAria")}" data-f="start" value="${pickerTime(w.start)}">
<span aria-hidden="true">–</span>
<input type="time" step="1800" aria-label="${t("onAria")}" data-f="end" value="${pickerTime(w.end)}">
<button type="button" class="remove" aria-label="${t("removeAria")}">✕</button></li>`;
}

function readRows() {
  return [...document.querySelectorAll("#outage-rows .outage-row")].map((li) => Object.fromEntries([...li.querySelectorAll("[data-f]")].map((el) => [el.dataset.f, el.value])));
}

function escapeHtml(x) { return String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

let pageStorage = null;
try { pageStorage = typeof document !== "undefined" ? globalThis.localStorage : null; } catch { pageStorage = null; }
App.page = new App({ storage: pageStorage });

if (typeof document !== "undefined") {
  initLang();
  applyStatic();
  const langBtn = document.getElementById("lang-toggle");
  const showLangBtn = () => { if (langBtn) langBtn.textContent = t("langButton"); };
  showLangBtn();
  langBtn?.addEventListener("click", () => {
    setLang(lang() === "uk" ? "en" : "uk");
    applyStatic(); showLangBtn();
    App.page.editorVersion = -1; App.page.deviceVersion = -1;
    App.page.render(); showOffline();
  });
  const offline = document.getElementById("offline-status");
  const showOffline = () => { if (offline) offline.textContent = navigator.onLine === false ? t("offlineNow") : (navigator.serviceWorker?.controller ? t("offlineReady") : ""); };
  window.addEventListener("online", showOffline); window.addEventListener("offline", showOffline);
  if ("serviceWorker" in navigator && globalThis.isSecureContext) {
    navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready).then(showOffline).catch(() => {});
    navigator.serviceWorker.addEventListener?.("controllerchange", showOffline);
  }
  showOffline();
  const form = document.getElementById("battery-form");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = App.page.setBattery({ capacityWh: form.capacityWh.value, socPercent: form.socPercent.value, minSocPercent: form.minSocPercent.value, chargePowerW: form.chargePowerW.value, idleW: form.idleW.value });
    document.getElementById("battery-error").textContent = r.ok ? "" : trReason(r.reason);
  });
  const rows = document.getElementById("outage-rows");
  const err = document.getElementById("outage-error");
  const say = (text, ok) => { err.textContent = text; err.classList.toggle("done", ok); };
  const saveRows = () => {
    const r = rowsToWindows(readRows());
    if (!r.ok) { say(trReason(r.reason), false); return; }
    const set = App.page.setOutages(r.windows, App.page.group);
    say(set.ok ? "" : trReason(set.reason), set.ok);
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
    const groupBox = document.getElementById("paste-group");
    const r = parseWindowsForGroup(text, groupBox?.value || App.page.group);
    if (!r.ok) { say(r.field === "text" ? t("pasteNone") : trReason(r.reason), false); return; }
    const found = r.windows;
    // A pasted post replaces the author's example completely: the example's other day is not
    // the visitor's, and the line under the chart would wrongly say it came from the post.
    const fromExample = App.page.isExample || App.page.outageSource === "example";
    const keep = fromExample ? [] : App.page.windows.filter((w) => w.day !== day);
    const set = App.page.setOutages([...keep, ...found.map((w) => ({ ...w, day }))], r.group || App.page.group, "post");
    say(set.ok ? t("pasteSet", found.length, day) + (r.groups.length > 1 ? t("pasteGroups", r.groups) : "") : trReason(set.reason), set.ok);
  });
  document.getElementById("group-use")?.addEventListener("click", () => {
    const group = document.getElementById("group-select").value;
    const r = App.page.usePublishedSchedule(group);
    say(r.ok ? "" : trReason(r.reason), r.ok);
  });
  const cal = document.getElementById("cal-form");
  cal?.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = App.page.calibrateFromOutage({ from: cal.from.value, to: cal.to.value, startPercent: cal.startPercent.value, endPercent: cal.endPercent.value });
    if (!r.ok) document.getElementById("cal-result").textContent = trReason(r.reason);
  });
  document.getElementById("cal-off")?.addEventListener("click", () => App.page.setBattery({ useMeasured: false }));
  const devRows = document.getElementById("device-rows");
  const devErr = document.getElementById("device-error");
  document.getElementById("add-device")?.addEventListener("click", () => {
    devRows.insertAdjacentHTML("beforeend", deviceRowHtml());
    devRows.lastElementChild.querySelector('[data-f="name"]').focus();
  });
  devRows?.addEventListener("click", (e) => { if (e.target.closest(".remove")) e.target.closest(".device-row").remove(); });
  document.getElementById("save-devices")?.addEventListener("click", () => {
    const list = [...devRows.querySelectorAll(".device-row")].map((li) => Object.fromEntries([...li.querySelectorAll("[data-f]")].map((el) => [el.dataset.f, el.value])))
      .filter((d) => d.name.trim() || d.watts);
    const r = App.page.setDevices(list);
    devErr.textContent = r.ok ? t(App.page.battery.useMeasured ? "devicesSavedMeasured" : "devicesSaved", App.page.battery.measuredLoadW) : trReason(r.reason);
  });
  document.getElementById("paste-sample")?.addEventListener("click", () => {
    document.getElementById("paste-text").value = t("samplePost");
    document.getElementById("paste-group").value = "3.2";
    document.getElementById("paste-apply").focus();
  });
  document.getElementById("quick-paste")?.addEventListener("click", () => {
    const box = document.getElementById("paste-box"); if (box) box.open = true;
    document.getElementById("outages")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("paste-text")?.focus(), 300);
  });
  for (const id of ["undo-btn", "chat-undo-btn"]) document.getElementById(id)?.addEventListener("click", () => App.page.undoLast());
  document.getElementById("quick-example")?.addEventListener("click", () => App.page.resetToExample());
  App.page.render();
  App.page.loadSchedules();
  // A page left open keeps up with the clock: a new quarter hour, or a new day.
  let quarter = Math.floor(kyivNow().nowMin / 15);
  setInterval(() => {
    const q = Math.floor(kyivNow().nowMin / 15);
    if (q !== quarter) { quarter = q; App.page.render(); }
  }, 30000);
}
