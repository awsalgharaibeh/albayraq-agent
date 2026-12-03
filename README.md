<div align="center">

# 🚀 [**OPEN THE LIVE WEBSITE →**](https://albayraq-robotics-studio.onrender.com)

### 👉 **[albayraq-robotics-studio.onrender.com](https://albayraq-robotics-studio.onrender.com)** 👈

[![Open the live app](https://img.shields.io/badge/%E2%96%B6%20OPEN%20THE%20LIVE%20APP-CLICK%20HERE-FF4D00?style=for-the-badge&logo=render&logoColor=white)](https://albayraq-robotics-studio.onrender.com)

<sub>Free-tier hosting may take a few seconds to wake on the first visit.</sub>

</div>

---

# Albayraq Robotics Blueprint Studio

Describe a robot in one sentence and get a complete, budget-aware build:
a bill of materials priced in **Jordanian Dinars (JOD)**, a pin-validated wiring
plan, starter firmware, a parametric 3D-printable chassis, and a cost roll-up.

## What it does

- **19 robot archetypes** — line follower, obstacle avoider, patio/field rover,
  robotic arm, balancing bot, quadcopter, **sumo robot**, **combat/fight robot**,
  maze solver, soccer robot, hexapod, quadruped, underwater ROV, vision tracker,
  delivery robot, fire fighter, solar bot, humanoid, and a custom prototype.
- **Budget-first planning** — choose a ceiling in JOD and the planner allocates
  that budget across the parts that matter for the selected robot type. It does
  not simply pick the cheapest part; it spends headroom on capability.
- **Four budget tiers** — Starter (<75 JD), Maker (75–160 JD), Advanced
  (160–350 JD), and Competition (350+ JD). Higher tiers unlock stronger
  controllers, sensors, drivetrains, armor, and weapon systems.
- **Owned-parts credit** — tick the parts already on your bench. They stay in the
  BOM but are excluded from the cash total, so the plan only asks you to buy
  what you actually need.
- **Cheapest-store pricing** — every part is compared across the stores you
  select and evaluated at the cheapest offer. Curated JOD estimates, with a
  direct lookup link per store.
- **Complete build artifacts** — specification, BOM, electrical schematic,
  firmware bundles, mechanical/STL output, cost report, and documentation.

## Budget model

| Tier | Ceiling | Part target | Typical unlocks |
| --- | --- | --- | --- |
| Starter | < 75 JD | Entry | Reliable controller, proven sensors, printed chassis |
| Maker | 75–160 JD | Balanced | ESP32/STM32, encoder feedback, radio telemetry |
| Advanced | 160–350 JD | Performance | Camera/LiDAR, metal chassis/armor, high-torque servos |
| Competition | 350+ JD | Competition | Edge AI, brushless drive/weapons, redundant power |

The chassis print is reserved from the same ceiling before parts are planned, so
the projected total stays inside the budget whenever the selected archetype can
be built at that level. If the ceiling is below the archetype's recommended
floor, the report says so instead of silently overshooting.


## The quoting agent (competition build)

The site is the agent: the home page takes the request and **/agent** shows the result. A shop owner types a customer request as heard,
in Jordanian Arabic or English (`بدي روبوت متبع خط بأقل من 60 دينار`), and the agent:

1. **Understands the goal.** Robot type, budget in JOD (digits, Arabic digits or spoken
   numbers like `ميه وخمسين`), phone/Bluetooth needs, parts the customer already owns.
   If the budget or type is missing it **stops and asks** instead of guessing.
   Gemini is used only to fill gaps when `GEMINI_API_KEY` is set; the rules always run.
2. **Plans subsystems and splits the budget** at local price levels.
3. **Tool 1: store & spec search.** Live lookups at Mikroelektron and Waslleh
   (WooCommerce / Shopify / schema.org adapters, 4.5 s timeout, 6 h cache), labelled
   estimates plus search links for Temu, Alibaba and Amazon. Prefers in-stock local offers.
4. **Checks & designs.** Driver voltage and current against battery and motors, motor
   over/under-voltage (caps PWM in the code), regulator dropout and 5 V load, logic levels
   (adds dividers), pin and ADC count, servo driver type, multirotor frame/prop/ESC/receiver
   rules, and budget. Failing parts are **swapped automatically**, one fix at a time, power first,
   and every swap is re-priced. Then it allocates pins, draws the wiring and writes starter code
   from the same pin map, and designs a **printable chassis** sized around the chosen parts
   (board hole patterns, motor brackets, wheel/caster height, battery bay, sensor mounts),
   with a 3-D preview of the whole robot and an STL file.
5. **Stops for the owner.** The approval screen shows every part, price, store link, live vs.
   estimate, total vs. budget and every check. The owner can change quantities, stores or parts,
   then approve or reject.
6. **Tool 2: quote & design exporter**, unlocked only after approval (`403` before): parts list
   with links (CSV), wiring schematic (SVG + CSV), starter code, chassis STL, cost report (HTML),
   or all as a ZIP.

Every step is logged in a trace (what was decided, based on what, which tool, what it returned).

```bash
npm run test:agent                           # 15 Jordanian-Arabic scenarios, end to end
LIVE_STORE_SEARCH=off npm run test:agent     # offline (estimates only)
```

Code: `agent/understand.ts` (Arabic intake), `agent/stores.ts` (Tool 1), `agent/engine.ts`
(compatibility + wiring), `agent/codegen.ts`, `agent/exporter.ts` (Tool 2),
`agent/mechanical.ts` + `agent/geometry.ts` (chassis and 3-D model), `agent/orchestrator.ts` (the loop), `agent/scenarios.json` (test set).
Diagnostic endpoint for the live store search: `/api/v1/tools/store-search?model=L298N`.

## Run locally

**Prerequisites:** Node.js 20+

```bash
npm install --legacy-peer-deps
npm run dev
```

The Express API and Vite frontend start together. Set `GEMINI_API_KEY` in
`.env.local` to enable AI-assisted specification text; the deterministic planner
works without it.

Useful scripts:

```bash
npm run lint     # TypeScript check
npm run build    # production build
npm run start    # run the built server
```

## Stack

React + Vite + TypeScript on the frontend, Express on the server, with a
deterministic robotics catalog and budget planner in `server.ts` and
`src/lib/robotics.ts`.
