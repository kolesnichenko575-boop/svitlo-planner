#!/usr/bin/env node
// Reads DTEK Odesa's published outage schedule and writes site/data/odesa-schedules.json.
// Meant to run on a schedule in a GitHub Action (see .github/workflows/odesa-schedules.yml),
// so the page reads the file from its own origin and never calls DTEK from the browser.
//
// Usage:
//   node scripts/fetch-dtek-odesa.mjs                 fetch DTEK and write the file
//   node scripts/fetch-dtek-odesa.mjs --from page.html parse a saved page instead
//   node scripts/fetch-dtek-odesa.mjs --sample         write example data for today and tomorrow
//
// On any failure it exits with code 1 and leaves the old file as it was, so the site keeps
// the last good schedule (and the page still works with times entered by hand).
import { readFile, writeFile, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { dtekFactToSchedules, extractInlineJson, validateSchedules, kyivDate, nextDate } from "../site/js/schedules.js";

const PAGE_URL = "https://www.dtek-oem.com.ua/ua/shutdowns";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "site", "data", "odesa-schedules.json");

async function fetchPage() {
  const res = await fetch(PAGE_URL, {
    headers: {
      "User-Agent": "svitlo-planner-schedule-sync (+https://github.com/; one request per run)",
      "Accept": "text/html", "Accept-Language": "uk-UA,uk;q=0.9",
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`DTEK answered HTTP ${res.status}`);
  return res.text();
}

function sample() {
  const today = kyivDate(Date.now() / 1000);
  const groups = (shift) => Object.fromEntries(["1.1", "1.2", "2.1", "2.2", "3.1", "3.2", "4.1", "4.2", "5.1", "5.2", "6.1", "6.2"].map((g, i) => {
    const h = (i * 2 + shift) % 24, pad = (n) => String(n % 24).padStart(2, "0");
    return [g, [{ start: `${pad(h)}:00`, end: `${pad(h + 3)}:30`, kind: "off" }, { start: `${pad(h + 12)}:00`, end: `${pad(h + 14)}:00`, kind: "maybe" }]
      .filter((w) => w.start < w.end)];
  }));
  return validateSchedules({
    version: 1, region: "odesa", source: "Example data for testing, not a real DTEK schedule", sample: true,
    updatedByProvider: "example", fetchedAt: new Date().toISOString(),
    days: [{ date: today, groups: groups(0) }, { date: nextDate(today), groups: groups(1) }],
  });
}

async function main() {
  const args = process.argv.slice(2);
  let result;
  if (args[0] === "--sample") result = sample();
  else {
    const html = args[0] === "--from" ? await readFile(args[1], "utf8") : await fetchPage();
    const fact = extractInlineJson(html, "fact");
    if (!fact) throw new Error("DisconSchedule.fact was not found on the page; DTEK may have changed it.");
    result = dtekFactToSchedules(fact);
  }
  if (!result.ok) throw new Error(result.reason);
  // Skip the write when only fetchedAt would change, so the Action commits real changes only.
  const strip = (x) => JSON.stringify({ ...x, fetchedAt: "" });
  const old = await readFile(OUT, "utf8").then(JSON.parse).catch(() => null);
  if (old && strip(old) === strip(result.schedules)) { console.log("OK: schedule unchanged."); return; }
  const tmp = `${OUT}.tmp`;
  await writeFile(tmp, `${JSON.stringify(result.schedules, null, 1)}\n`);
  await rename(tmp, OUT);
  const s = result.schedules;
  console.log(`OK: ${s.days.length} day(s), ${Object.keys(s.days[0].groups).length} groups, DTEK update ${s.updatedByProvider || "-"}`);
}

main().catch((e) => { console.error(`FAILED: ${e.message}`); process.exit(1); });
