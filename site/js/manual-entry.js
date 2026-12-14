// Manual outage entry for Svitlo Planner: pure helpers, no DOM.
// DTEK often posts schedules as a picture or a Telegram post, so typing or pasting
// the times is the main way in, not a fallback.

/** "8", "08", "8:30", "08.30", "24" to "HH:MM"; null when it is not a time. */
export function normalizeTime(text) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(String(text ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2] ?? 0);
  if (min > 59 || h > 24 || (h === 24 && min)) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// A range: "08:00-11:30", "8–12", "з 08:00 до 11:30", "from 8 to 12", "c 8 по 12".
const RANGE = /(?:^|[^\d:.])(\d{1,2}(?:[:.]\d{2})?)\s*(?:-|–|—|до|по|to|till|until)\s*(\d{1,2}(?:[:.]\d{2})?)(?![\d:.])/giu;

/**
 * Pull outage windows out of pasted text, such as a Telegram post:
 * "Черга 3.1: 08:00–11:30, 18:00–22:00". Returns [{start, end}] in the order found.
 * Dates like 13.12 are skipped because they have no range dash between them.
 */
export function parseWindowsText(text) {
  const out = [];
  const seen = new Set();
  for (const m of String(text ?? "").replace(/\s+(?=[-–—])|(?<=[-–—])\s+/g, "").matchAll(RANGE)) {
    const start = normalizeTime(m[1]), end = normalizeTime(m[2]);
    if (!start || !end || start === end) continue;
    const key = `${start}-${end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ start, end });
  }
  return out.slice(0, 24);
}

/**
 * Turn the editor's rows into planner windows. A row from 00:00 to 00:00 means the
 * whole day (a phone time picker cannot show 24:00). Empty rows are skipped.
 * Returns {ok:true, windows} or {ok:false, row, reason}.
 */
export function rowsToWindows(rows) {
  const windows = [];
  for (const [i, r] of (rows ?? []).entries()) {
    if (!r?.start && !r?.end) continue;
    const start = normalizeTime(r.start), end0 = normalizeTime(r.end);
    if (!start || !end0) return { ok: false, row: i, reason: `Row ${i + 1}: pick both times.` };
    const end = start === "00:00" && end0 === "00:00" ? "24:00" : end0;
    if (start === end) return { ok: false, row: i, reason: `Row ${i + 1}: the outage has no length.` };
    windows.push({ day: Number(r.day) === 1 ? 1 : 0, start, end });
  }
  return { ok: true, windows };
}

/** For a phone time picker, which cannot show 24:00. */
export function pickerTime(t) { return t === "24:00" ? "00:00" : t; }
