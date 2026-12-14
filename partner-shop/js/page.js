import { catalog } from "./catalog.js";
const c = catalog();
document.getElementById("svitlo-link").href = c.svitloPlannerUrl;
document.querySelector("#catalog tbody").innerHTML = c.products.map((p) =>
  `<tr><td data-label="Station">${p.name}</td><td data-label="Capacity">${p.capacityWh} Wh</td><td data-label="Max output">${p.maxOutputW} W</td><td data-label="Weight">${p.weightKg} kg</td><td data-label="Price">${p.priceUah.toLocaleString("uk-UA")} ₴</td></tr>`).join("");
