# Albayraq · البيرق — robotics quoting agent for small shops

**Live:** https://albayraq-robotics-studio-0v67.onrender.com
*(free hosting: the first visit after a quiet period can take up to a minute to wake up)*

An electronics shop owner types a customer's request as heard, in Jordanian Arabic or English
(`بدي روبوت متبع خط بأقل من 60 دينار`). The agent plans the robot, picks parts inside the budget,
prices them, checks that they work together, swaps the ones that don't, draws the wiring, writes
starter code and designs a printable chassis. **It then stops and waits for the owner.** Only after
the owner approves does it export the quote package and verify it.

> صاحب المحل بيكتب طلب الزبون بالعامية، والوكيل بيجهز عرض سعر كامل ومفحوص، وبيوقف لموافقة صاحب المحل قبل أي تصدير.

---

## Try it first (2 minutes)

Open the live link, keep **صاحب محل** (shop owner) selected, paste a request, press **جهّز العرض**.
The agent's steps appear live while it works; the result opens on the quote.

| # | Request (paste as is) | What you should see |
|---|---|---|
| **1 — start here** | `بدي روبوت متبع خط بأقل من 60 دينار` | Line follower, 8 parts, just under 60 JD. Checks tab: PWM limited to protect 6 V motors, a 5 V→3.3 V divider for the ultrasonic echo. Approve → downloads unlock → "Agent steps" ends with *Quote package built and verified*. |
| 2 | `روبوت بيبعد عن الحيطان لمشروع تخرج` | No budget given → the agent **asks** instead of searching. Answer `45`. |
| 3 | `بدي سيارة بتتحكم فيها من التلفون، ميزانيتي 40` | Adds a Bluetooth module, **swaps** the 4×AA pack for a 2×18650 pack (the 5 V regulator would drop out), and if the total ends up slightly over 40 JD it flags it and offers a one-click fix instead of hiding it. |
| 4 | `I need a robot that waters my plants, budget 70 JD` | Unseen type → general mobile base **plus a pump** wired through a MOSFET, with a `pumpFor()` function in the code. |
| 5 | `بدي لابتوب للجامعة بـ 500 دينار` | Politely refused: not a robot. |
| 6 | Switch to **بدي أبني روبوت**, then `هدية لابني عمره 10 سنين، سيارة بيتحكم فيها من التلفون ب 40 دينار` | Build-it-myself mode: the agent reads *age 10, first build* from the text. Every part has a one-line explanation, the **Build guide** tab shows difficulty, time, tools, 8 steps and adult-supervision notes. |

After any quote, open **التوصيل** (Wiring): every module is drawn as it looks (Arduino, L298N, motors, battery…) with numbered, colour-coded wires pin to pin. Click a step to light up its wires.

All 15 Jordanian-Arabic test requests and 9 unseen/edge inputs are in
[`agent/scenarios.json`](agent/scenarios.json).

## Two kinds of user

| | Shop owner | Builds it themselves (student, hobbyist, parent, school) |
|---|---|---|
| Types | The customer's request | Their own idea, optionally "first time", "no soldering iron", a child's age |
| Gets | Quote with customer name, assembly fee, margin and validity, printable for the customer | Plain-language explanation of every part, shopping list by store, build guide with difficulty, time, tools and safety |
| Approval | The owner approves the quote | The builder approves the list |

The agent reads the builder's profile from the text (or the chips) and adapts: it estimates difficulty and time, flags parts that need soldering and tells someone without an iron to have the shop solder them, and adds supervision notes for young builders. Every package includes `BUILD_GUIDE.md`, and the verifier re-reads it.

**Shop link:** on the home page a shop owner enters the shop name and WhatsApp number and gets a customer link (`/?shop=…&phone=…`) and an `<iframe>` embed code. Customers who open it design their robot in "build it myself" mode and, after approving, send the list to the shop on WhatsApp in one tap.

## Run it locally

**Requirements:** Node.js 22 or newer, npm. No database. Keys are optional.

```bash
git clone https://github.com/awsalgharaibeh/albayraq-agent.git
cd albayraq-agent
npm install --legacy-peer-deps
cp .env.example .env          # optional: add GEMINI_API_KEY / MOUSER_API_KEY
npm run dev                   # → http://localhost:3000
```

Production build: `npm run build && NODE_ENV=production npm start`.

**Check everything in one command** (no browser, no keys, no internet needed):

```bash
LIVE_STORE_SEARCH=off npm run test:agent
```

It runs the 15 scenarios end to end (understand → plan → search → check/fix → approve →
export → verify) and the 9 unseen inputs, and prints a pass/fail line for each.

### Keys (optional)

| Variable | What it enables | Without it |
|---|---|---|
| `GEMINI_API_KEY` | LLM intake (`gemini-3.5-flash-lite`, auto-fallback to current Flash models) for requests the rules have never seen | Jordanian-Arabic rule engine only |
| `MOUSER_API_KEY` | Live price, stock and datasheet from the Mouser Search API | Local-store estimates with search links |
| `LIVE_STORE_SEARCH=off` | Skips local store websites (useful offline) | Tries them; they currently block bots |

Keys go in `.env` locally or in the host's environment settings — never in the code.

### If the internet or an API fails during a demo

Nothing breaks: every external call has a timeout and a fallback. Without the LLM the rules
handle the request; without Mouser the quote uses local estimates and says so. For a fully
offline demo run locally with `LIVE_STORE_SEARCH=off` and no keys.

## How it works

```
request ─► 1 understand (rules + Gemini) ─► missing budget/type? ─► ask the owner
          2 plan subsystems & split budget
          3 Tool 1: store & spec search  (Mouser API, FX rate API, local stores)
          4 fit budget with real prices
          5 check compatibility ─► auto-fix one problem at a time, re-check
          6 design: pins, wiring, starter code, printable chassis
          7 ■ STOP — owner approves / edits / rejects
          8 Tool 2: export quote package ─► re-open and verify every file
```

| Folder | |
|---|---|
| `agent/understand.ts` | Jordanian-Arabic intake: robot type, budget (digits, Arabic digits, spoken numbers), extra subsystems, scope |
| `agent/orchestrator.ts` | The agent loop, LLM intake, budget fitting, fix loop, trace, approval |
| `agent/stores.ts` | Tool 1: Mouser API, exchange-rate API, local store adapters |
| `agent/engine.ts`, `agent/specs.ts` | Compatibility checks with fixes, pin allocation, wiring |
| `agent/codegen.ts`, `agent/libraries.ts` | Starter firmware from the same pin map; board package and library install steps |
| `agent/wiringview.ts`, `agent/pictorial.ts` | Numbered wiring steps, schematic SVG, and the pictorial view with drawn modules |
| `agent/buildguide.ts` | Builder profile (experience, soldering iron, age) and the build guide |
| `agent/mechanical.ts`, `agent/geometry.ts`, `agent/render.ts` | Parametric chassis, STL, 3-D assembly and robot image |
| `agent/exporter.ts` | Tool 2: CSV, SVGs, code, STL, HTML report, build guide, ZIP + verification |
| `src/` | React web interface (Arabic first) |
| `server.ts` | Express API |

### API

| Method | Path | |
|---|---|---|
| POST | `/api/v1/agent/runs` `{ "message": "...", "mode": "shop" \| "maker" }` | start a run (`?stream=1` streams each step as NDJSON) |
| POST | `/api/v1/agent/runs/:id/answer` `{ "message": "45" }` | answer the agent's question |
| PATCH | `/api/v1/agent/runs/:id/items` `{ "edits": [...] }` | owner edits (quantity, store, swap, remove) |
| PATCH | `/api/v1/agent/runs/:id/shop` · `/profile` | customer name, fee, margin, validity · builder experience / soldering iron |
| POST | `/api/v1/agent/runs/:id/approve` · `/reject` | **human approval point** |
| GET | `/api/v1/agent/runs/:id/export/:kind` | downloads — `403` until approved |
| GET | `/api/v1/tools/store-search?model=L298N` | run Tool 1 on one part |
| GET | `/api/v1/tools/understand?q=...` | how the rules and the LLM read a request (no quote created) |
| GET | `/api/v1/tools/llm-check` · `/api/v1/tools/mouser-check` | are the keys working (keys are never shown) |

## Documents

- [Technical description](docs/TECHNICAL.md) ([PDF, 2 pages](docs/TECHNICAL.pdf)) — architecture, tools, LLM choice, approval point, what was and wasn't built, monthly cost.
- [Data source statement](docs/DATA.md)
