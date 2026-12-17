// Power Corner's keyless demo: read the catalog, ask Svitlo Planner (after the consent
// card) how long the Power Corner 1000 runs a router and a fridge, ask RecallDesk (another
// team's site, after its own consent card) for official CPSC recalls of power stations,
// then answer.
import { runDemo as run, SVITLO_PEER, DEMO_NOTE } from "./demo.js?v=4";

export const QUESTION = "Will the Power Corner 1000 keep a router and a fridge (about 130 W) going through a 4-hour outage?";

export const SHOP = {
  when: (tools) => tools.includes("website_get_catalog"),
  steps: [
    () => ({ tool: "website_get_catalog", args: {} }),
    () => ({ tool: "svitlo_planner_svitlo_planner", args: { request: "How long does 1024 Wh run 130 W? Outage 4 h." } }),
    () => ({ tool: "recalldesk_recall_desk", args: { request: "Search CPSC recalls for portable power stations. Titles and dates only." } }),
    ({ results }) => {
      const said = (x) => { const r = typeof x === "string" ? x : JSON.stringify(x ?? ""); return r && !/^(The user declined|Skipped|Error from)/.test(r) ? r.trim() : ""; };
      const svitlo = said(results[1]), recall = said(results[2]);
      const runtime = svitlo ? `Svitlo Planner, on its own site, answered: "${svitlo}"` : "You chose not to ask Svitlo Planner, so I have no runtime to give.";
      const safety = recall ? `RecallDesk, another team's site, checked the official US recall list (CPSC): "${recall}"` : "You chose not to ask RecallDesk, so I did not check official recalls.";
      return { text: `${runtime}\n\nThe Power Corner 1000 has 1024 Wh and gives up to 1200 W, so 130 W is well within its limit.\n\n${safety}\n\nThis is a demo shop; nothing can be ordered.\n\n${DEMO_NOTE}` };
    },
  ],
};

/** RecallDesk's part, when it runs as the partner: its real CPSC lookup, shared through its action bridge. */
export const RECALL_PEER = {
  when: (tools) => tools.includes("website_search_cpsc_recalls"),
  steps: [
    () => ({ tool: "website_search_cpsc_recalls", args: { query: "power station", limit: 3 } }),
    ({ results }) => {
      const r = results[0] || {};
      if (!r.ok) return { text: `The CPSC lookup is not available right now${r.reason ? `: ${r.reason}` : ""}.` };
      if (!r.records?.length) return { text: "CPSC lists no recall notices with \"power station\" in the title." };
      return { text: `CPSC lists ${r.records.length} recent notice(s) with "power station" in the title: ${r.records.map((x) => `${x.title} (${x.recallDate})`).join("; ")}. Check the brand and model you buy against cpsc.gov/Recalls.` };
    },
  ],
};

export function runDemo(engine) { return run(engine, [SHOP, SVITLO_PEER, RECALL_PEER], QUESTION); }
