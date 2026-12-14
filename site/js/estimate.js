// A stateless what-if estimate, shared by the page and by other agent sites.
import { validateBattery } from "./planner-core.js";

export function estimateOutage(args) {
  const r = validateBattery({ capacityWh: args.capacityWh, socPercent: args.socPercent ?? 100, minSocPercent: args.minSocPercent ?? 10 });
  if (!r.ok) return r;
  const loadW = Number(args.loadW);
  if (!(loadW > 0 && loadW <= 50000)) return { ok: false, field: "loadW", reason: "Load must be 1–50000 W." };
  const b = r.battery;
  const usableWh = b.capacityWh * (b.socPercent - b.minSocPercent) / 100 * b.efficiency;
  const hours = Math.max(0, usableWh / loadW);
  const out = { ok: true, usableWh: Math.round(usableWh), runtimeHours: Math.round(hours * 10) / 10, assumptions: `inverter efficiency ${b.efficiency * 100} %, stops at the ${b.minSocPercent} % reserve` };
  if (args.outageHours) {
    out.lastsOutage = hours >= Number(args.outageHours);
    out.maxLoadForOutageW = Math.floor(usableWh / Number(args.outageHours));
  }
  return out;
}

/** The action definition, used by the page's actions and by the bridge. */
export function estimateAction() {
  return {
    name: "estimate_outage",
    description: "Estimate how long a battery runs a given load, without the visitor's page setup. Use it for quick what-if questions, such as 'how long would 300 W last on a full 5 kWh battery'. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["capacityWh", "loadW"],
      properties: {
        capacityWh: { type: "number", minimum: 1, maximum: 100000, description: "Battery capacity in watt-hours." },
        socPercent: { type: "number", minimum: 0, maximum: 100, description: "Charge now; 100 if not given." },
        minSocPercent: { type: "number", minimum: 0, maximum: 99, description: "Reserve; 10 if not given." },
        loadW: { type: "number", minimum: 1, maximum: 50000, description: "Steady load in watts." },
        outageHours: { type: "number", minimum: 0.25, maximum: 72, description: "Length of the outage, if known." },
      },
    },
    execute: estimateOutage,
  };
}
