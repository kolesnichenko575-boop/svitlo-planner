// Runs the real agent runtime and the real page actions with a scripted model, so the
// front agent and its three specialists are checked without calling an LLM provider.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { registerActions } from "../site-actions.js";
import { App } from "../js/app.js";

const NETWORK = "svitlo_planner";
const BASE = "http://localhost:8080";
const CALL_BUDGET = 16000;
const SPECIALISTS = ["svitlo_schedule_agent", "svitlo_energy_agent", "svitlo_day_plan_agent"];

const config = JSON.parse(await readFile(new URL(`../${NETWORK}.network.json`, import.meta.url), "utf8"));
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
const network = new AgentNetwork(config, NETWORK);
const registry = new ActionRegistry();
await registerActions({ register: registry.register.bind(registry, { base: BASE, network: NETWORK }) });

const context = (llm) => ({
  network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: new URL(BASE).host,
  trace: new TraceBus(), isTop: true, frontMan: network.findFrontMan(), history: [], llm,
  confirmWebsiteActions: async () => true,
});

const toolsOf = async (agent) => {
  const table = await buildToolTable(context(new ScriptedModel([])), network.getAgentSpec(agent), [], null);
  return [...table.toolByName.keys()].sort();
};

test("the network is valid and has a front agent with three specialists", async () => {
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(network.findFrontMan(), "svitlo_planner_assistant");
  const front = await toolsOf("svitlo_planner_assistant");
  for (const s of SPECIALISTS) assert.ok(front.includes(s), `front agent cannot call ${s}`);
  assert.ok(front.includes("website_get_plan") && front.includes("website_estimate_outage"));
  assert.ok(!front.includes("website_set_outages"), "writes belong to the specialists");
  assert.ok((await toolsOf("svitlo_schedule_agent")).includes("website_use_published_schedule"));
  assert.ok((await toolsOf("svitlo_energy_agent")).includes("website_set_devices"));
  assert.ok(!(await toolsOf("svitlo_day_plan_agent")).some((t) => t.startsWith("website_set")), "the day planner only reads");
});

test("a pasted post goes through the schedule specialist and changes the page", async (t) => {
  const model = new ScriptedModel([
    { tool: "svitlo_schedule_agent", arguments: { request: "Group 3.1, today: 07:00-10:30 and 19:00-22:00. Save these outages." } },
    { tool: "website_set_outages", arguments: { group: "3.1", windows: [{ day: 0, start: "07:00", end: "10:30" }, { day: 0, start: "19:00", end: "22:00" }] } },
    { text: "Saved today 07:00-10:30 and 19:00-22:00 for group 3.1, typed by the visitor." },
    { text: "Done: your two outages today are saved." },
  ]);
  const result = await runAgent(context(model), network.findFrontMan(), "Черга 3.1: 07:00–10:30, 19:00–22:00", null, []);
  assert.match(result.text, /saved/);
  assert.deepEqual(App.page.getState().outageWindows, [{ day: 0, start: "07:00", end: "10:30" }, { day: 0, start: "19:00", end: "22:00" }]);
  assert.equal(App.page.getState().outageGroup, "3.1");
  // The specialist saw only its own tools.
  assert.ok(model.toolNames(1).includes("website_set_outages"));
  assert.ok(!model.toolNames(1).includes("svitlo_energy_agent"));
  for (const [i, call] of model.calls.entries()) {
    const size = call.messages[0].content.length + JSON.stringify(call.tools).length;
    t.diagnostic(`call ${i}: ${size} characters`);
    assert.ok(size <= CALL_BUDGET, `call ${i} sends ${size} characters`);
  }
});

test("the energy specialist's refusal comes back without changing the page", async () => {
  const before = App.page.getState().battery;
  const model = new ScriptedModel([
    { tool: "svitlo_energy_agent", arguments: { request: "Battery is -5 Wh." } },
    { tool: "website_set_battery", arguments: { capacityWh: -5 } },
    { text: "Nothing saved: the capacity must be positive." },
    { text: "Please check the battery size." },
  ]);
  await runAgent(context(model), network.findFrontMan(), "My battery is -5 Wh", null, []);
  assert.deepEqual(App.page.getState().battery, before);
});

test("the day planner reads the plan", async () => {
  const model = new ScriptedModel([
    { tool: "svitlo_day_plan_agent", arguments: { request: "Plan the next 24 hours." } },
    { tool: "website_get_plan", arguments: {} },
    { text: "07:00-10:30 outage, battery 80 % to 75 %." },
    { text: "Here is your plan." },
  ]);
  await runAgent(context(model), network.findFrontMan(), "Plan my day", null, []);
  const read = model.toolResults(2)[0];
  assert.equal(read.status, "succeeded");
  assert.ok(Array.isArray(read.result.plan.outages));
});
