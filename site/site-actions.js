// Registers Svitlo Planner's operations with the agent runtime. Each wraps a method of
// the page object, so the assistant and the page's own forms share one set of rules.
// Every change here touches only this page's own planner values. Instead of a dialog before
// each one, page code snapshots the planner first and shows an Undo button the visitor
// controls: a planted message can talk a model out of a rule, but not out of page code.
import { App } from "./js/app.js";
import { estimateAction } from "./js/estimate.js";
import { readPostAction } from "./js/post-action.js";

const WINDOW = {
  type: "object", additionalProperties: false, required: ["day", "start", "end"],
  properties: {
    day: { type: "integer", enum: [0, 1], description: "0 for today, 1 for tomorrow (Kyiv time)." },
    start: { type: "string", description: "When the power goes off, 24-hour HH:MM." },
    end: { type: "string", description: "When the power comes back, HH:MM. An end before the start runs past midnight." },
  },
};

const UNDO_NOTE = " The page shows the change at once, and the visitor can undo it with one tap.";

/** Snapshot before each write, and offer Undo after it. Page code, not a prompt rule. */
function withUndo(actions) {
  return {
    register(a) {
      if (a.effect !== "write") return actions.register(a);
      return actions.register({
        ...a,
        description: a.description + UNDO_NOTE,
        execute: async (args) => {
          const before = App.page.snapshot();
          const result = await a.execute(args);
          if (result?.ok !== false) App.page.offerUndo(before, a.name);
          return result;
        },
      });
    },
  };
}

class SiteActions {
  static registerActions(target) {
    const actions = withUndo(target);
    actions.register({
      name: "get_plan",
      description: "Read the visitor's battery, devices, outage schedule, today's date and Kyiv time, and the computed 24-hour plan: each outage with charge at start and end, whether the battery lasts, when it reaches the reserve, the largest steady load that would last, grid-on windows and advice. Call it first in each turn that needs any of these: the visitor can also change the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "set_battery",
      description: "Change the battery setup on the page, keeping fields that are not given. Call it only with numbers the visitor gave. Returns the new battery and version, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false,
        properties: {
          capacityWh: { type: "number", minimum: 1, maximum: 100000, description: "Battery capacity in watt-hours (5.12 kWh is 5120)." },
          socPercent: { type: "number", minimum: 0, maximum: 100, description: "Charge level now, in percent." },
          minSocPercent: { type: "number", minimum: 0, maximum: 99, description: "Reserve the battery should not go below, in percent." },
          chargePowerW: { type: "number", minimum: 0, maximum: 50000, description: "How fast the battery charges from the grid, in watts." },
          idleW: { type: "number", minimum: 0, maximum: 500, description: "The inverter's own draw while it runs the home from the battery, in watts (a 6 kW hybrid uses about 30–60 W)." },
          useMeasured: { type: "boolean", description: "true: plan with the load measured from a past outage; false: plan from the device list." },
        },
      },
      execute: (args) => App.page.setBattery(args),
    });
    actions.register({
      name: "set_devices",
      description: "Replace the whole device list on the page. First call website_get_plan and keep the devices the visitor did not ask to remove. Devices of 1000 W or more count as heavy: the plan moves them to grid-on windows. Returns the new list, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["devices"],
        properties: {
          devices: {
            type: "array", maxItems: 30,
            items: {
              type: "object", additionalProperties: false, required: ["name", "watts", "hoursPerDay"],
              properties: {
                name: { type: "string", minLength: 1, maxLength: 40 },
                watts: { type: "number", minimum: 1, maximum: 10000, description: "Power while running, in watts. Use the visitor's number, or a typical value you tell them you assumed." },
                hoursPerDay: { type: "number", minimum: 0.1, maximum: 24, description: "Hours it actually runs per day; 24 for always on. A fridge compressor runs about 8." },
              },
            },
          },
        },
      },
      execute: (args) => App.page.setDevices(args.devices),
    });
    actions.register({
      name: "set_outages",
      description: "Replace the outage schedule for today and tomorrow with the windows the visitor gave, typed or pasted from their power company's post or read from a picture they describe. Read every time range for their group, and ask which day it is for when the post does not say. Returns the new windows, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["windows"],
        properties: {
          group: { type: "string", maxLength: 10, description: "The visitor's outage group or queue, such as 3.2, if they gave it." },
          windows: { type: "array", maxItems: 24, items: WINDOW },
        },
      },
      execute: (args) => App.page.setOutages(args.windows, args.group, "assistant"),
    });
    actions.register({
      name: "use_published_schedule",
      description: "Odesa only: fill today's and tomorrow's outages from a published schedule file for one group (queue), such as 3.1, when one is loaded. website_get_plan shows under publishedSchedule whether a schedule is loaded, its groups and DTEK's update time. Possible outages count as outages unless includeMaybe is false. If it returns ok false (no schedule for today, unknown group), ask the visitor for the times from their power company's post and use website_set_outages.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["group"],
        properties: {
          group: { type: "string", description: "The visitor's group, such as 3.1." },
          includeMaybe: { type: "boolean", description: "Count possible outages too. Default true, the safer plan." },
        },
      },
      execute: (args) => App.page.usePublishedSchedule(args.group, { includeMaybe: args.includeMaybe !== false }),
    });
    actions.register({
      name: "calibrate_from_outage",
      description: "Learn the home's real average load from one outage that already happened: when the power went off and came back, and the battery charge at both moments. The measured load includes the inverter and every device, and the plan switches to it. Use only numbers the visitor gave. Returns the measured load, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["from", "to", "startPercent", "endPercent"],
        properties: {
          from: { type: "string", description: "When the power went off, HH:MM Kyiv time." },
          to: { type: "string", description: "When the power came back, HH:MM. May be after midnight." },
          startPercent: { type: "number", minimum: 0, maximum: 100, description: "Battery charge when the power went off." },
          endPercent: { type: "number", minimum: 0, maximum: 100, description: "Battery charge when the power came back." },
        },
      },
      execute: (args) => App.page.calibrateFromOutage(args),
    });
    // Shared with other sites through the bridge too (bridge/bridge-actions.js).
    actions.register({ ...readPostAction(), name: "read_schedule_post" });
    // Same stateless estimate the bridge shares with other sites.
    actions.register({ ...estimateAction(), name: "estimate_outage" });
  }
}

export const registerActions = SiteActions.registerActions;
