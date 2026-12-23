// Svitlo Planner's keyless demo. The visitor pastes an outage post and gives the battery
// charge. The main agent hands the post to the schedule agent, which reads it and sets the
// times, and the charge to the energy agent. The page changes through real site actions
// (the Undo bar appears), and the answer uses the page's own numbers. Only the agents'
// words are scripted. The post is made up: a 7-hour outage that starts in about an hour,
// so the plan visibly changes at any time of day.
import { runDemo as run } from "./demo.js?v=5";
import { App, verdict } from "./app.js";
import { toClock, toMinutes } from "./planner-core.js";
import { lang, t } from "./i18n.js";

const uk = () => lang() === "uk";
const GROUP = "3.2", HOURS = 7;

/** The sample outage: from the next half hour that is at least an hour away. */
export function sampleOutage(clock) {
  const start = Math.ceil((toMinutes(clock) + 60) / 30) * 30;
  return { day: start >= 1440 ? 1 : 0, start: toClock(start), end: toClock(start + HOURS * 60) };
}
export const samplePost = (o) => `${uk() ? "Черга" : "Group"} ${GROUP}: ${o.start}–${o.end}`;
export const question = (o) => uk()
  ? `Батарея зараз 80 %. Обленерго щойно написало: «${samplePost(o)}» (${o.day ? "завтра" : "сьогодні"}). Чи вистачить батареї?`
  : `My battery is at 80 % now. The power company just posted "${samplePost(o)}" (${o.day ? "tomorrow" : "today"}). Will it last?`;
const note = () => uk()
  ? "Демо: пост вигаданий, а мої слова заздалегідь написані. Виклики агентів, зміна на сторінці (її можна скасувати) і всі цифри справжні. Додайте свій ключ ШІ для вільної розмови."
  : "Demo: the post is made up and my words are scripted. The agent hand-offs, the change on the page (you can undo it) and every number are real. Add your own AI key for a free conversation.";

export function scripts(o) {
  const FRONT = {
    when: (tools) => tools.includes("svitlo_energy_agent") && !tools.includes("website_set_battery"),
    steps: [
      () => ({ tool: "svitlo_schedule_agent", args: { request: `Group ${GROUP}, ${o.day ? "tomorrow" : "today"}. The visitor pasted this post: ${samplePost(o)}` } }),
      () => ({ tool: "svitlo_energy_agent", args: { request: "The visitor says the battery is at 80 % now. Set the charge to 80 %." } }),
      () => ({ tool: "website_get_plan", args: {} }),
      () => {
        const s = App.page.getState(), v = verdict(s.battery, s.plan);
        return { text: `**${v.line}** ${v.detail}\n\n${uk() ? `Я прочитав пост (черга ${GROUP}) і поставив заряд 80 %.` : `I read the post for group ${GROUP} and set the charge to 80 %.`}\n\n${note()}` };
      },
    ],
  };
  const SCHEDULE = {
    when: (tools) => tools.includes("website_set_outages"),
    steps: [
      () => ({ tool: "website_read_schedule_post", args: { text: samplePost(o), group: GROUP } }),
      ({ results }) => ({ tool: "website_set_outages", args: { group: GROUP, windows: (results[0]?.windows ?? []).map((w) => ({ day: o.day, start: w.start, end: w.end })) } }),
      ({ results }) => ({ text: results[1]?.ok ? `Saved for group ${GROUP}: ${o.start}–${o.end}.` : `Not changed: ${results[1]?.reason ?? "unknown"}` }),
    ],
  };
  const ENERGY = {
    when: (tools) => tools.includes("website_set_battery"),
    steps: [
      () => ({ tool: "website_set_battery", args: { socPercent: 80 } }),
      ({ results }) => ({ text: results[0]?.ok ? "Battery charge set to 80 %." : `Not changed: ${results[0]?.reason ?? "unknown"}` }),
    ],
  };
  return [ENERGY, SCHEDULE, FRONT];
}

export function runDemo(engine) {
  const o = sampleOutage(App.page.getState().today.timeKyiv);
  return run(engine, scripts(o), question(o));
}
