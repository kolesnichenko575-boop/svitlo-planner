// Power Corner's one website action: read the catalog. Nothing on this demo page changes.
import { catalog } from "./js/catalog.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_catalog",
      description: "Read the shop's power stations: capacity in Wh, the most power each can give at once (maxOutputW), weight and price in UAH, plus the demo notice and the link to Svitlo Planner. Call it first in each turn that needs any product fact.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => catalog(),
    });
  }
}

export const registerActions = SiteActions.registerActions;
