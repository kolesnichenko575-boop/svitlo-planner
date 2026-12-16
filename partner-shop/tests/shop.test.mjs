// Runs the real runtime with a scripted model: the shop's assistant reads its catalog and
// is offered Svitlo Planner as a partner tool. No LLM provider is called.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { registerActions } from "../site-actions.js";

const NETWORK = "power_corner", BASE = "http://localhost:8081";
const config = JSON.parse(await readFile(new URL(`../${NETWORK}.network.json`, import.meta.url), "utf8"));
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
const network = new AgentNetwork(config, NETWORK);
const registry = new ActionRegistry();
await registerActions({ register: registry.register.bind(registry, { base: BASE, network: NETWORK }) });

test("network is valid and calls only Svitlo Planner and RecallDesk, after consent", () => {
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.deepEqual(manifest.allowed_peers, ["https://kolesnichenko575-boop.github.io", "https://webinstudio-plugins.github.io"]);
  assert.equal(manifest.peer_policy.mode, "closed");
});

test("assistant reads the catalog and is offered the Svitlo Planner partner", async () => {
  const model = new ScriptedModel([{ tool: "website_get_catalog", arguments: {} }, { text: "The 1000 has 1024 Wh." }]);
  const ctx = { network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: "localhost:8081", trace: new TraceBus(), isTop: true,
    frontMan: network.findFrontMan(), history: [], llm: model, confirmWebsiteActions: async () => true };
  const r = await runAgent(ctx, ctx.frontMan, "How big is the 1000?", null, []);
  assert.match(r.text, /1024/);
  assert.ok(model.toolNames(0).includes("svitlo_planner_svitlo_planner"));
  assert.ok(model.toolNames(0).includes("recalldesk_recall_desk"));
  const read = model.toolResults(1)[0];
  assert.equal(read.status, "succeeded");
  assert.equal(read.result.demo, true);
  assert.equal(read.result.products.length, 4);
});
