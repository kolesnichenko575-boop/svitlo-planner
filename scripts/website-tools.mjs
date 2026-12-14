// Prints the website_* toolbox agents with the description and parameters of each site
// action, so that verifiers reading the published network see what each action does.
// Usage: node scripts/website-tools.mjs site/site-actions.js
import path from "node:path";
import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(path.resolve(process.argv[2])).href);
const list = [];
mod.registerActions({ register: (a) => list.push(a) });
const strip = (s) => JSON.parse(JSON.stringify(s, (k, v) => (k === "exclusiveMinimum" || k === "pattern" ? undefined : v)));
const out = list.map((a) => ({
  name: `website_${a.name}`,
  toolbox: `website_${a.name}`,
  function: { description: `${a.effect === "read" ? "Reads only. " : "Changes the planner on the visitor's page only. "}${a.description}`, parameters: strip(a.inputSchema) },
}));
console.log(JSON.stringify(out, null, 4));
