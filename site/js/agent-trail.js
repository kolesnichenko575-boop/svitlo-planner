// Shows what the agents did, step by step, read from the runtime's own trace. Nothing here
// is written by a model: each line is a real hand-off or a real site action that ran.
import { t } from "./i18n.js";

const WRITES = new Set(["set_battery", "set_devices", "set_outages", "use_published_schedule", "calibrate_from_outage"]);
const nameOf = (agent) => t("agentNames")[agent] ?? agent;

/** The agent a span ran inside, from the trace's parent links. */
export function agentOf(spans, span) {
  for (let s = spans.get(span?.parent), n = 0; s && n < 50; s = spans.get(s.parent), n++) if (s.kind === "agent") return s.agent;
  return null;
}

/** One trace event as {kind, text}, or null when a visitor needs no line for it. */
export function trailLine(ev, spans) {
  if (ev.phase === "start" && ev.kind === "agent") {
    const from = agentOf(spans, ev);
    return from ? { kind: "handoff", text: t("trailAsked", nameOf(from), nameOf(ev.agent)) } : null;
  }
  if (ev.phase === "end" && ev.kind === "tool" && String(ev.tool).startsWith("website_")) {
    const who = nameOf(agentOf(spans, ev)), action = ev.tool.slice("website_".length);
    let refused = false;
    try { const r = JSON.parse(ev.resultPreview); refused = r?.status !== "succeeded" || r?.result?.ok === false; }
    catch { refused = /"ok":false|"status":"(failed|cancelled|unknown)"/.test(ev.resultPreview ?? ""); } // the preview is cut at 240 characters
    if (ev.status !== "ok" || refused) return { kind: "failed", text: t("trailFailed", who, action) };
    const wrote = WRITES.has(action);
    return { kind: wrote ? "write" : "read", text: t("trailRan", who, action, wrote) };
  }
  return null;
}

/** Fill the page's list while the agents work. A new question starts a new list. */
export function watchTrail(engine, box = document.querySelector("#agent-trail"), list = document.querySelector("#agent-trail-list")) {
  const trace = engine?.trace;
  if (!trace?.addEventListener || !box || !list) return () => {};
  const listener = (e) => {
    const ev = e.detail;
    if (ev.phase === "start" && ev.kind === "run") { list.replaceChildren(); return; }
    const line = trailLine(ev, trace.spans);
    if (!line) return;
    const li = document.createElement("li");
    li.className = line.kind;
    li.textContent = line.text;
    list.append(li);
    box.hidden = false;
  };
  trace.addEventListener("event", listener);
  return () => trace.removeEventListener("event", listener);
}
