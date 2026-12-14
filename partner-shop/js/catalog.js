// Power Corner is a demo shop for the Svitlo Planner contest entry: made-up products and
// prices, no orders. Its assistant asks Svitlo Planner's assistant how long a station lasts.
export const SVITLO_URL = "https://svitlo-planner.example/"; // replaced with the real address at hosting time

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
