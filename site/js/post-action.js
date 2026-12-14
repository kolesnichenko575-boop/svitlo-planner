// Reading a schedule post: a stateless action shared by the page and by other agent sites.
import { parseWindowsForGroup, groupsInText } from "./manual-entry.js";

export function readSchedulePost(args) {
  const text = String(args?.text ?? "").slice(0, 6000);
  if (!text.trim()) return { ok: false, field: "text", reason: "Give the text of the schedule post." };
  const r = parseWindowsForGroup(text, args?.group);
  return r.ok ? { ...r, note: "Times are as written in the post, in Kyiv time. 24:00 means midnight." } : { ...r, groups: r.groups ?? groupsInText(text) };
}

export function readPostAction() {
  return {
    name: "read_schedule_post",
    description: "Read outage times out of the text of a power company's schedule post (Ukrainian, Russian or English), such as a DTEK Telegram post that lists many groups. With a group such as 3.2, returns only that group's windows; without one, lists the groups found. Changes nothing and stores nothing.",
    effect: "read",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["text"],
      properties: {
        text: { type: "string", maxLength: 6000, description: "The post text exactly as the visitor pasted it." },
        group: { type: "string", maxLength: 4, description: "The outage group or queue, such as 3.2, if known." },
      },
    },
    execute: readSchedulePost,
  };
}
