// Power Corner's keyless demo: read the catalog, ask Svitlo Planner (after the consent
// card) how long the Power Corner 1000 runs a router and a fridge, then answer.
import { runDemo as run, SVITLO_PEER, DEMO_NOTE, peerOutcome } from "./demo.js?v=5";

export const QUESTION = "Will the Power Corner 1000 keep a router and a fridge (about 130 W) going through a 4-hour outage?";

export const SHOP = {
  when: (tools) => tools.includes("website_get_catalog"),
  steps: [
    () => ({ tool: "website_get_catalog", args: {} }),
    () => ({ tool: "svitlo_planner_svitlo_planner", args: { request: "How long does 1024 Wh run 130 W? Outage 4 h." } }),
    ({ results }) => {
      const svitlo = peerOutcome(results[1]);
      const runtime = svitlo.kind === "ok" ? `Svitlo Planner, on its own site, answered: "${svitlo.text}"`
        : svitlo.kind === "declined" ? "You chose not to ask Svitlo Planner, so I have no runtime to give."
        : "Svitlo Planner did not answer just now (its site may be offline), so I have no runtime to give. The table above works it out without it.";
      return { text: `${runtime}\n\nThe Power Corner 1000 has 1024 Wh and gives up to 1200 W, so 130 W is well within its limit.\n\nThis is a demo shop; nothing can be ordered.\n\n${DEMO_NOTE}` };
    },
  ],
};

export function runDemo(engine) { return run(engine, [SHOP, SVITLO_PEER], QUESTION); }
