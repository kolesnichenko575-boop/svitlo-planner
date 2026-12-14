import test from "node:test";
import assert from "node:assert/strict";
import { hoursToWindows, dtekFactToSchedules, extractInlineJson, validateSchedules, windowsForGroup, groupsIn, normalizeGroup, kyivDate } from "../js/schedules.js";
import { parseWindowsText, rowsToWindows, normalizeTime } from "../js/manual-entry.js";
import { validateOutages } from "../js/planner-core.js";
import { App } from "../js/app.js";

// 2026-12-13 00:00 and 2026-12-14 00:00 in Kyiv (UTC+2), as DTEK keys its days.
const D13 = 1797112800, D14 = D13 + 86400;

test("day keys are Kyiv dates", () => {
  assert.equal(kyivDate(D13), "2026-12-13");
  assert.equal(kyivDate(D14), "2026-12-14");
});

test("hour statuses become half-hour windows", () => {
  assert.deepEqual(hoursToWindows({ 9: "no", 10: "no", 11: "first" }), [{ start: "08:00", end: "10:30", kind: "off" }]);
  assert.deepEqual(hoursToWindows({ 1: "second", 24: "msecond" }), [{ start: "00:30", end: "01:00", kind: "off" }, { start: "23:30", end: "24:00", kind: "maybe" }]);
  assert.deepEqual(hoursToWindows({}), []);
});

const fact = {
  today: D13, update: "13.12.2026 09:10",
  data: {
    [D13]: { "GPV3.1": { 9: "no", 10: "no", 11: "no", 19: "maybe", 20: "maybe" }, "GPV1.1": { 1: "no" }, "junk": { 1: "no" } },
    [D14]: { "GPV3.1": { 5: "no", 6: "no" }, "GPV1.1": {} },
  },
};

test("DTEK page to schedules.json", () => {
  const html = `<script>DisconSchedule.preset = {"x":1};\nDisconSchedule.fact = ${JSON.stringify(fact)};</script>`;
  const parsed = extractInlineJson(html, "fact");
  assert.deepEqual(parsed, JSON.parse(JSON.stringify(fact)));
  assert.equal(extractInlineJson("<html>nothing</html>", "fact"), null);
  const r = dtekFactToSchedules(parsed, { fetchedAt: "2026-12-13T07:15:00Z" });
  assert.equal(r.ok, true);
  assert.deepEqual(r.schedules.days.map((d) => d.date), ["2026-12-13", "2026-12-14"]);
  assert.deepEqual(groupsIn(r.schedules), ["1.1", "3.1"]);
  assert.equal(r.schedules.updatedByProvider, "13.12.2026 09:10");
  assert.deepEqual(r.schedules.days[0].groups["3.1"], [{ start: "08:00", end: "11:00", kind: "off" }, { start: "18:00", end: "20:00", kind: "maybe" }]);
});

test("a group's windows feed the planner", () => {
  const { schedules } = dtekFactToSchedules(fact);
  const r = windowsForGroup(schedules, "GPV3.1", "2026-12-13");
  assert.equal(r.ok, true);
  assert.equal(r.tomorrowPublished, true);
  assert.deepEqual(r.windows.map((w) => `${w.day} ${w.start}-${w.end}`), ["0 08:00-11:00", "0 18:00-20:00", "1 04:00-06:00"]);
  assert.equal(validateOutages(r.windows).ok, true);
  assert.equal(windowsForGroup(schedules, "3.1", "2026-12-13", { includeMaybe: false }).windows.length, 2);
  assert.match(windowsForGroup(schedules, "9.9", "2026-12-13").reason, /not in the published schedule/);
  assert.match(windowsForGroup(schedules, "3.1", "2026-12-20").reason, /by hand/);
  assert.equal(normalizeGroup("abc"), null);
});

test("bad schedule files are refused", () => {
  assert.equal(validateSchedules(null).ok, false);
  assert.equal(validateSchedules({ version: 1, days: [] }).ok, false);
  assert.equal(validateSchedules({ version: 1, days: [{ date: "2026-12-13", groups: { "3.1": [{ start: "11:00", end: "08:00", kind: "off" }] } }] }).ok, false);
  assert.equal(validateSchedules({ version: 1, days: [{ date: "2026-12-13", groups: { "<b>": [] } }] }).ok, false);
});

test("pasted posts become windows", () => {
  assert.deepEqual(parseWindowsText("Черга 3.1: 08:00–11:30, 18:00 - 22:00"), [{ start: "08:00", end: "11:30" }, { start: "18:00", end: "22:00" }]);
  assert.deepEqual(parseWindowsText("з 8 до 12 та з 20:30 до 24"), [{ start: "08:00", end: "12:00" }, { start: "20:30", end: "24:00" }]);
  assert.deepEqual(parseWindowsText("Графік на 13 грудня, черга 2.2: 06-09"), [{ start: "06:00", end: "09:00" }]);
  assert.deepEqual(parseWindowsText("світло є весь день"), []);
  assert.equal(normalizeTime("25"), null);
});

test("editor rows become windows", () => {
  assert.deepEqual(rowsToWindows([{ day: "0", start: "08:00", end: "11:30" }, { day: "1", start: "", end: "" }, { day: "1", start: "00:00", end: "00:00" }]).windows,
    [{ day: 0, start: "08:00", end: "11:30" }, { day: 1, start: "00:00", end: "24:00" }]);
  assert.equal(rowsToWindows([{ day: "0", start: "08:00", end: "" }]).ok, false);
});

test("page loads the published schedule, and keeps working without it", async () => {
  const page = new App();
  const { schedules } = dtekFactToSchedules(fact);
  const ok = await page.loadSchedules(async () => ({ ok: true, json: async () => schedules }));
  assert.equal(ok.available, true);
  assert.deepEqual(page.getState().publishedSchedule.groups, ["1.1", "3.1"]);
  const today = page.getState().today.date;
  if (JSON.stringify(schedules).includes(`"${today}"`)) {
    const r = page.usePublishedSchedule("3.1");
    assert.equal(r.ok, true);
    assert.equal(page.getState().outageSource, "published");
  } else {
    assert.match(page.usePublishedSchedule("3.1").reason, /by hand/);
  }
  const before = page.getState().outageWindows;
  const fail = await page.loadSchedules(async () => { throw new Error("offline"); });
  assert.equal(fail.available, false);
  assert.deepEqual(page.getState().outageWindows, before);
  assert.equal(page.usePublishedSchedule("3.1").ok, false);
  assert.equal(page.setOutages([{ day: 0, start: "10:00", end: "12:00" }]).ok, true);
  assert.equal(page.getState().outageSource, "manual");
});

test("a post with many groups gives only my group's times", async () => {
  const { parseWindowsForGroup, groupsInText } = await import("../js/manual-entry.js");
  const post = `⚡️ Графік відключень на 15.12 для Одеської області
Черга 3.1: 08:00-11:30, 18:00-21:30
Черга 3.2: 11:30-15:00, 21:30-24:00
4.1 черга – з 00:00 до 04:00`;
  assert.deepEqual(groupsInText(post), ["3.1", "3.2", "4.1"]);
  const r = parseWindowsForGroup(post, "3.2");
  assert.equal(r.ok, true);
  assert.deepEqual(r.windows, [{ start: "11:30", end: "15:00" }, { start: "21:30", end: "24:00" }]);
  assert.deepEqual(parseWindowsForGroup(post, "4.1").windows, [{ start: "00:00", end: "04:00" }]);
  assert.equal(parseWindowsForGroup(post, "").ok, false);
  assert.match(parseWindowsForGroup(post, "5.2").reason, /not in this post/);
  const multi = `3.2
з 07:00 до 10:30
з 14:00 до 17:30
3.1
з 10:30 до 14:00`;
  assert.deepEqual(parseWindowsForGroup(multi, "3.2").windows, [{ start: "07:00", end: "10:30" }, { start: "14:00", end: "17:30" }]);
  assert.deepEqual(parseWindowsForGroup("Світла не буде з 9 до 13", "3.2").windows, [{ start: "09:00", end: "13:00" }]);
});
