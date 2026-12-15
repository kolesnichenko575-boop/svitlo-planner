// Power Corner's keyless demo: read the catalog, ask Svitlo Planner (after the consent
// card) how long the Power Corner 1000 runs a router and a fridge, then answer.
import { runDemo as run, SVITLO_PEER, DEMO_NOTE } from "./demo.js?v=3";

export const QUESTION = "Will the Power Corner 1000 keep a router and a fridge (about 130 W) going through a 4-hour outage?";

export const SHOP = {
  when: (tools) => tools.includes("website_get_catalog"),
  steps: [
    () => ({ tool: "website_get_catalog", args: {} }),
    () => ({ tool: "svitlo_planner_svitlo_planner", args: { request: "How long does 1024 Wh run 130 W? Outage 4 h." } }),
    ({ results }) => {
      const reply = typeof results[1] === "string" ? results[1] : JSON.stringify(results[1] ?? "");
      if (!reply || /^(The user declined|Skipped|Error from)/.test(reply)) {
        return { text: `You chose not to ask Svitlo Planner, so I have no runtime to give. The Power Corner 1000 has 1024 Wh and gives up to 1200 W.\n\n${DEMO_NOTE}` };
      }
      return { text: `Svitlo Planner, on its own site, answered: "${reply.trim()}"\n\nThe Power Corner 1000 has 1024 Wh and gives up to 1200 W, so 130 W is well within its limit. This is a demo shop; nothing can be ordered.\n\n${DEMO_NOTE}` };
    },
  ],
};

export function runDemo(engine) { return run(engine, [SHOP, SVITLO_PEER], QUESTION); }
