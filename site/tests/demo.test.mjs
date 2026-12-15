// The keyless demo's script, run through the real runtime and the real page actions.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { registerActions } from "../site-actions.js";
import { turn, SVITLO_PEER } from "../js/demo.js";

const NETWORK = "svitlo_planner", BASE = "http://localhost:8080";
const config = JSON.parse(await readFile(new URL(`../${NETWORK}.network.json`, import.meta.url), "utf8"));
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
const network = new AgentNetwork(config, NETWORK);
const registry = new ActionRegistry();
await registerActions({ register: registry.register.bind(registry, { base: BASE, network: NETWORK }) });
const llm = { chat: async ({ messages, tools }) => turn(messages, (tools || []).map((t) => t.function.name), [SVITLO_PEER]) };

test("as a partner, Svitlo answers the shop's question with its real estimate", async () => {
  const ctx = { network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: "localhost:8080", trace: new TraceBus(), isTop: true,
    frontMan: network.findFrontMan(), history: [], llm, confirmWebsiteActions: async () => true };
  const r = await runAgent(ctx, ctx.frontMan, "How long does 1024 Wh run 130 W? Outage 4 h.", null, []);
  const text = JSON.stringify(r);
  console.log(text.slice(0, 400));
  assert.match(text, /runs about \d/);
});
