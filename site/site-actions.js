// Registers Svitlo Planner's operations with the agent runtime. Each wraps a method of
// the page object, so the assistant and the page's own forms share one set of rules.
// Every change here is reversible on the page, so none needs a confirmation dialog.
import { App } from "./js/app.js";
import { estimateAction } from "./js/estimate.js";

const WINDOW = {
  type: "object", additionalProperties: false, required: ["day", "start", "end"],
  properties: {
    day: { type: "integer", enum: [0, 1], description: "0 for today, 1 for tomorrow (Kyiv time)." },
    start: { type: "string", description: "When the power goes off, 24-hour HH:MM." },
    end: { type: "string", description: "When the power comes back, HH:MM. An end before the start runs past midnight." },
  },
};

class SiteActions {
  static registerActions(actions) {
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
      execute: (args) => App.page.setOutages(args.windows, args.group),
    });
    actions.register({
      name: "use_published_schedule",
      description: "Odesa only: fill today's and tomorrow's outages from DTEK's published schedule for one group (queue), such as 3.1. website_get_plan shows under publishedSchedule whether a schedule is loaded, its groups and DTEK's update time. Possible outages count as outages unless includeMaybe is false. If it returns ok false (no schedule for today, unknown group), ask the visitor for the times from their power company's post and use website_set_outages.",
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
    actions.register(estimateAction());
  }
}

export const registerActions = SiteActions.registerActions;
