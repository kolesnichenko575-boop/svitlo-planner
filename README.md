# Svitlo Planner

**Will my battery last through tonight's outage?** Svitlo Planner answers that for households in Ukraine living with scheduled power cuts. You enter (or paste) the outage times your power company published, your battery and what you keep switched on; the page shows, hour by hour, when the battery runs out, what to switch off and when to run the kettle, the washing machine or the heater.

It is an **open agentic website** built for the [Cognizant Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/): the planner itself is plain code that works with no AI key, and a small network of four agents (assistant, schedules, energy, day plan) runs in the visitor's browser on top of it, following the [open agentic web specification](https://github.com/cognizant-ai-labs/agentic-web).

Built in Odesa, where the author lives with these outages.

## Live site

https://kolesnichenko575-boop.github.io/svitlo-planner/

## Screenshots

| | |
|---|---|
| ![Power Corner asks Svitlo Planner, checked by code](docs/screenshots/1-power-corner-checked-by-code.jpg) | ![Red verdict: runs out at 23:00, keep under 526 W](docs/screenshots/2-svitlo-red-verdict-526W.jpg) |
| ![How this is calculated](docs/screenshots/3-svitlo-how-calculated.jpg) | ![Assistant in Ukrainian](docs/screenshots/4-svitlo-assistant-ukrainian.jpg) |
| ![Off-Grid Planner asks Svitlo Planner](docs/screenshots/5-offgrid-asks-svitlo.jpg) | ![On a phone with no internet](docs/screenshots/6-svitlo-phone-offline.jpg) |

## What is in this repository

| Folder | What it is |
|---|---|
| `site/` | Svitlo Planner: the page, the planner code, the agent network (`svitlo_planner.hocon` → `svitlo_planner.network.json`), `agent-manifest.json`, site actions and the action bridge that other sites can call |
| `partner-shop/` | Power Corner, a demo shop on a second origin whose assistant asks Svitlo Planner, after a consent card, how long a power station would last |
| `scripts/` | Helper scripts |

## Data and honesty

- Outage times come from what the visitor enters or pastes. The site does not scrape any power company: DTEK's robots.txt does not allow automated readers, so automatic reading is off.
- Battery runtime is an estimate from capacity, charge, usable depth and load. Real batteries and inverters differ.
- The site never switches anything at home and never sells anything.

## Tests

```
cd site && node --test tests/*.test.mjs
cd partner-shop && node --test tests/*.test.mjs
```

## License

MIT for this project's code. The browser runtime in `runtime/` is Cognizant AI Lab's nsdeploy runtime under Apache 2.0.
