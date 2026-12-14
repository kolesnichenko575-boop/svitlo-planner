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

// A group label in a post: "Черга 3.2", "3.2 черга", "Група 3.2", "підчерга 3.2", "Group 3.2", "GPV3.2", or a bare "3.2:".
const GROUP = /(?:черг[аиі]?|підчерг[аиі]?|груп[аиі]?|group|queue|gpv|очередь|подочередь)\s*№?\s*([1-6])[.,]([12])\b|\b([1-6])[.,]([12])\s*(?:черг|підчерг|груп|group|queue|очеред)|(?:^|\n)\s*[^\d\n]{0,6}([1-6])[.,]([12])\s*[:)–—-]/giu;

function labelsIn(line) {
  const found = [];
  for (const m of line.matchAll(GROUP)) {
    const a = m[1] ?? m[3] ?? m[5], b = m[2] ?? m[4] ?? m[6];
    found.push(`${a}.${b}`);
  }
  // A line that is only a group number, as in posts that list "3.2" and then its times below.
  const bare = /^[^\d\p{L}]{0,6}([1-6])[.,]([12])[^\d\p{L}]{0,3}$/u.exec(line.trim());
  if (!found.length && bare) found.push(`${bare[1]}.${bare[2]}`);
  return found;
}

/** Every outage group named in a pasted post, such as ["3.1", "3.2"]. */
export function groupsInText(text) {
  const set = new Set();
  for (const line of String(text ?? "").split(/\r?\n/)) for (const g of labelsIn(line)) set.add(g);
  return [...set].sort();
}

/**
 * Read one group's outage windows from a post that may list many groups.
 * A line that names a group starts that group's part; times on it and on the lines
 * after it belong to that group until another group is named. A post that names no
 * group at all is read whole. Returns {ok, windows, groups, group} or {ok:false, reason}.
 */
export function parseWindowsForGroup(text, group) {
  const groups = groupsInText(text);
  if (!groups.length) {
    const windows = parseWindowsText(text);
    return windows.length ? { ok: true, windows, groups, group: null } : { ok: false, field: "text", reason: "No times found. Write them like 08:00–11:30, 18:00–22:00.", groups };
  }
  const want = String(group ?? "").trim().replace(",", ".");
  if (!want) return { ok: false, field: "group", reason: `The post lists several groups (${groups.join(", ")}). Say which one is yours.`, groups };
  if (!groups.includes(want)) return { ok: false, field: "group", reason: `Group ${want} is not in this post. It lists: ${groups.join(", ")}.`, groups };
  const mine = [];
  let current = [];
  for (const line of String(text).split(/\r?\n/)) {
    const named = labelsIn(line);
    if (named.length) current = named;
    if (current.includes(want)) mine.push(line.replace(GROUP, " "));
  }
  const windows = parseWindowsText(mine.join("\n"));
  if (!windows.length) return { ok: false, field: "text", reason: `Group ${want} is named, but no times were found for it.`, groups };
  return { ok: true, windows, groups, group: want };
}
