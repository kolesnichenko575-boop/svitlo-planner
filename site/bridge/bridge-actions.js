// The actions Svitlo Planner shares with other agent sites through its action bridge.
// Only the stateless estimate is shared: it holds no visitor data, so every site may call it.
// It imports no page module: the bridge frame has no page.
import { estimateAction } from "../js/estimate.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static registerActions(actions) {
    actions.register({ ...estimateAction(), availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE });
  }
}

export const registerActions = BridgeActions.registerActions;
