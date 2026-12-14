import { catalog, runtime, USABLE, EFFICIENCY } from "./catalog.js?v=2";
const c = catalog();
document.getElementById("svitlo-link").href = c.svitloPlannerUrl;
const load = document.getElementById("load-w"), outage = document.getElementById("outage-h");

function lastsCell(p) {
  const r = runtime(p, load.value, outage.value);
  if (!r.ok && r.reason === "too-much") return `<span class="bad">Can't run ${Number(load.value)} W (max ${r.maxOutputW} W)</span>`;
  if (!r.ok) return "Enter watts above";
  const h = `about ${r.hours} h`;
  if (r.coversOutage === null) return h;
  return r.coversOutage ? `<span class="good">${h} ✓ covers ${Number(outage.value)} h</span>`
    : `<span class="bad">${h} ✗ short of ${Number(outage.value)} h</span>`;
}

function render() {
  document.querySelector("#catalog tbody").innerHTML = c.products.map((p) =>
    `<tr><td data-label="Station">${p.name}</td><td data-label="Capacity">${p.capacityWh} Wh</td><td data-label="Max output">${p.maxOutputW} W</td><td data-label="Weight">${p.weightKg} kg</td><td data-label="Price">${p.priceUah.toLocaleString("uk-UA")} ₴</td><td data-label="Lasts">${lastsCell(p)}</td></tr>`).join("");
  document.getElementById("lasts-note").textContent =
    `How it's worked out: hours = capacity × ${USABLE * 100}% usable × ${EFFICIENCY * 100}% inverter efficiency ÷ your watts. ` +
    `A steady load is assumed; a fridge or pump that starts with a surge needs extra max output. Estimates, not a guarantee.`;
}
for (const el of [load, outage]) el.addEventListener("input", render);
document.getElementById("lasts-btn").addEventListener("click", render);
render();
