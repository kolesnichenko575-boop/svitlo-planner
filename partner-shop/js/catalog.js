// Power Corner is a demo shop for the Svitlo Planner contest entry: made-up products and
// prices, no orders. Its assistant asks Svitlo Planner's assistant how long a station lasts.
export const SVITLO_URL = "https://kolesnichenko575-boop.github.io/svitlo-planner/";

export const PRODUCTS = [
  { id: "pc-500", name: "Power Corner 500", capacityWh: 512, maxOutputW: 600, weightKg: 6.4, priceUah: 11900, chemistry: "LiFePO4" },
  { id: "pc-1000", name: "Power Corner 1000", capacityWh: 1024, maxOutputW: 1200, weightKg: 11.5, priceUah: 21900, chemistry: "LiFePO4" },
  { id: "pc-2000", name: "Power Corner 2000", capacityWh: 2048, maxOutputW: 2200, weightKg: 22, priceUah: 38900, chemistry: "LiFePO4" },
  { id: "pc-home-5", name: "Power Corner Home 5", capacityWh: 5120, maxOutputW: 3600, weightKg: 48, priceUah: 74900, chemistry: "LiFePO4" },
];

/** The catalog as the page shows it, with the demo notice and the link to Svitlo Planner. */
export function catalog() {
  return {
    demo: true,
    notice: "Demo shop: made-up products and prices. Nothing can be ordered here.",
    currency: "UAH",
    products: PRODUCTS.map((p) => ({ ...p })),
    svitloPlannerUrl: SVITLO_URL,
  };
}

/** Assumptions behind every runtime on this page (no AI, no key): LiFePO4 usable share and inverter efficiency. */
export const USABLE = 0.9, EFFICIENCY = 0.9;

/**
 * How long a station runs a steady load, worked out in plain code.
 * hours = capacity Wh x usable x efficiency / load W. If the load is above the station's
 * max output, the station can't run it at all.
 */
export function runtime(product, loadW, outageHours = 0) {
  const load = Number(loadW);
  if (!(load > 0)) return { ok: false, reason: "no-load" };
  if (load > product.maxOutputW) return { ok: false, reason: "too-much", maxOutputW: product.maxOutputW };
  const usableWh = product.capacityWh * USABLE * EFFICIENCY;
  const hours = usableWh / load;
  const out = Number(outageHours) > 0 ? Number(outageHours) : 0;
  return { ok: true, hours: Math.round(hours * 10) / 10, usableWh: Math.round(usableWh),
    coversOutage: out ? hours >= out : null, spareHours: out ? Math.round((hours - out) * 10) / 10 : null };
}
