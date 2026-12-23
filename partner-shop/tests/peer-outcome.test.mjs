import test from "node:test";
import assert from "node:assert/strict";
import { peerOutcome } from "../js/demo.js";

test("a partner that is down is not reported as declined", () => {
  assert.equal(peerOutcome("The user declined to send this request to x. Continue without it.").kind, "declined");
  assert.equal(peerOutcome("Error from tool 'recalldesk_recall_desk': 404").kind, "failed");
  assert.equal(peerOutcome("Skipped RecallDesk: budget").kind, "failed");
  assert.equal(peerOutcome(undefined).kind, "failed");
  assert.deepEqual(peerOutcome("1024 Wh at 130 W runs about 6.4 h"), { kind: "ok", text: "1024 Wh at 130 W runs about 6.4 h" });
});
