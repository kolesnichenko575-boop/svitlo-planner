// The actions Svitlo Planner shares with other agent sites through its action bridge.
// Only stateless actions are shared: they hold no visitor data, so every site may call them.
// It imports no page module: the bridge frame has no page.
import { estimateAction } from "../js/estimate.js";
import { readPostAction } from "../js/post-action.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static registerActions(actions) {
    actions.register({ ...estimateAction(), availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE });
    actions.register({ ...readPostAction(), availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE });
  }
}

export const registerActions = BridgeActions.registerActions;
