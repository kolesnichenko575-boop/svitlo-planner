// Svitlo Planner's keyless demo: the main agent reads the plan, hands the battery change
// to its energy agent, which changes the page through a real site action (the Undo bar
// appears), then the main agent reads the plan again and answers with the page's own
// numbers. Only the agents' words are scripted.
import { runDemo as run } from "./demo.js?v=3";
import { App, verdict } from "./app.js";
import { lang, t } from "./i18n.js";

const uk = () => lang() === "uk";
export const question = () => uk() ? "Батарея зараз 80 %. Чи вистачить її на сьогоднішні відключення?" : "My battery is at 80 % now. Will it last today's outages?";
const note = () => uk()
  ? "_Демо: мої слова тут заздалегідь написані, щоб побачити роботу без ключа ШІ. Виклики агентів, зміна на сторінці (її можна скасувати) і всі цифри справжні, їх рахує код сторінки. Додайте свій ключ у налаштуваннях моделі для вільної розмови._"
  : "_Demo mode: my words here are a fixed script, so you can see the flow without an AI key. The agent hand-off, the change on the page (you can undo it) and every number are real, worked out by the page's code. Add your own key in AI model settings for a free conversation._";

const FRONT = {
  when: (tools) => tools.includes("svitlo_energy_agent") && !tools.includes("website_set_battery"),
  steps: [
    () => ({ tool: "website_get_plan", args: {} }),
    () => ({ tool: "svitlo_energy_agent", args: { request: "The visitor says the battery is at 80 % now. Set the charge to 80 %." } }),
    () => ({ tool: "website_get_plan", args: {} }),
    () => {
      const s = App.page.getState(), v = verdict(s.battery, s.plan);
      const lines = s.plan.outages.map((o) => `- ${t(o.day)} ${o.from}–${o.to}: ${o.lasts ? (uk() ? `вистачить, лишиться ${o.chargeAtEndPercent} %` : `lasts, ${o.chargeAtEndPercent} % left`) : (uk() ? `сяде о ${o.runsOutAt}` : `runs out at ${o.runsOutAt}`)}`);
      return { text: `${uk() ? "Поставив заряд 80 %." : "I set the charge to 80 %."} ${v.line} ${v.detail}\n${lines.join("\n")}\n\n${note()}` };
    },
  ],
};
const ENERGY = {
  when: (tools) => tools.includes("website_set_battery"),
  steps: [
    () => ({ tool: "website_set_battery", args: { socPercent: 80 } }),
    ({ results }) => ({ text: results[0]?.ok ? "Battery charge set to 80 %." : `Not changed: ${results[0]?.reason ?? "unknown"}` }),
  ],
};

export function runDemo(engine) { return run(engine, [ENERGY, FRONT], question()); }
