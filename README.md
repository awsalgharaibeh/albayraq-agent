# Albayraq · البيرق

**An AI agent that turns a robot request into a complete, checked quote, and waits for a human to approve it.**

🔗 **Try it:** https://albayraq-robotics-studio-0v67.onrender.com
*(Free hosting: if nobody used it for a while, the first visit can take up to a minute to load.)*

> **بالعربي:** صاحب محل إلكترونيات بيكتب طلب الزبون بالعامية، مثلاً "بدي روبوت متبع خط بأقل من 60 دينار".
> الوكيل بيختار القطع على قد الميزانية، بيقارن الأسعار، بيفحص إنها بتشتغل مع بعض وبيصلّح المشاكل لحاله،
> وبيجهّز التوصيل والكود والهيكل. **بعدين بيوقف وبيستنى موافقة صاحب المحل** قبل ما يصدّر أي ملف.

---

## Who is it for?

- **Shop owners** (main user): get a quote for a customer in minutes, add your assembly fee and margin, and print it.
- **People building their own robot** (students, hobbyists, parents, schools): get the parts, a plain explanation of each one, and a step-by-step build guide. A shop can share a link so its customers design their robot and send the list back on WhatsApp.

## Try it in 2 minutes (nothing to install)

1. Open the link above. Keep **صاحب محل** (shop owner) selected.
2. Paste a request from the table below and press **جهّز العرض**.
3. Watch the agent's steps appear live, then explore the tabs: parts, checks, wiring, code, 3-D design.
4. Press **موافقة على العرض** (approve). Only now can you download the files.

| | Paste this | What you should see |
|---|---|---|
| ⭐ **Start here** | `بدي روبوت متبع خط بأقل من 60 دينار` | A line-following robot, 8 parts, just under 60 JD. The checks show the agent protecting the motors and the sensor on its own. After approval, the last agent step says *Quote package built and verified*. |
| 2 | `روبوت بيبعد عن الحيطان لمشروع تخرج` | No budget given, so the agent **asks** first. Answer `45`. |
| 3 | `بدي سيارة بتتحكم فيها من التلفون، ميزانيتي 40` | Adds Bluetooth and **swaps** the battery because the first one couldn't power the board. |
| 4 | `I need a robot that waters my plants, budget 70 JD` | A type it has never seen: it builds a mobile robot **with a water pump**. |
| 5 | `بدي لابتوب للجامعة بـ 500 دينار` | Politely refused (that's not a robot), and it asks which robot you need instead. |
| 6 | Switch to **بدي أبني روبوت**, then: `هدية لابني عمره 10 سنين، سيارة بيتحكم فيها من التلفون ب 40 دينار` | The agent understands *age 10, first build*: every part is explained simply, and the **Build guide** tab shows difficulty, time, tools, steps and safety notes. |

More test requests (15 in Jordanian Arabic + 9 unusual ones) are in [`agent/scenarios.json`](agent/scenarios.json).

## What you get

- **Parts list** with prices, store links and a clear *live price* or *estimate* label on each part
- **Compatibility checks** (voltage, current, signal levels, pins, budget) and the fixes the agent made
- **Wiring** as a picture of the real parts with numbered wires, plus an engineering schematic
- **Starter code** for the board, with the libraries to install and how to upload it
- **3-D printable chassis** (STL) and an image of the expected robot
- **Build guide** adapted to the builder's experience
- **Printable quote** for the customer, and everything in one ZIP file that the agent re-checks after export

## How the agent works

1. **Understands** the request in Jordanian Arabic or English (rules + Gemini). If the budget or robot type is missing, it asks.
2. **Plans** the robot's systems and splits the budget.
3. **Searches** stores for every part (Mouser API for live price and stock, an exchange-rate API for USD → JOD).
4. **Fits the budget** by swapping the least important parts first.
5. **Checks and fixes** compatibility one problem at a time, then checks again.
6. **Designs** the wiring, code, chassis and build guide.
7. ✋ **Stops for human approval.** The owner can edit, approve or reject. Nothing is exported before approval.
8. **Exports and verifies**: builds the files, then opens each one again to make sure it is correct.

The AI model only helps *understand* requests. Prices, numbers and check results come from fixed rules, so the same request always gives the same, checkable answer.

## Run it on your computer

You need **Node.js 22 or newer** ([download](https://nodejs.org)). No database, no keys required.

```bash
git clone https://github.com/awsalgharaibeh/albayraq-agent.git
cd albayraq-agent
npm install --legacy-peer-deps
npm run dev
```

Then open http://localhost:3000.

**Test everything with one command** (no browser, keys or internet needed):

```bash
LIVE_STORE_SEARCH=off npm run test:agent
```

It runs all the test requests from start to finish and prints a pass/fail line for each.

### Optional keys

Copy `.env.example` to `.env` and fill in what you have. Without keys everything still works.

| Key | Adds | Without it |
|---|---|---|
| `GEMINI_API_KEY` | AI understanding of unusual requests | The Arabic rules handle the request |
| `MOUSER_API_KEY` | Live prices and stock from Mouser | Prices are labelled estimates |

Keys live in `.env` or in the hosting settings, **never in the code**.

### If the internet or a service fails

Nothing breaks. Every outside call has a time limit and a fallback, and the quote says which prices are live and which are estimates. For a fully offline demo, run locally with `LIVE_STORE_SEARCH=off`.

## Project map

| Folder / file | What's inside |
|---|---|
| `agent/` | The agent: understanding, store search, checks and fixes, wiring, code, chassis, build guide, export and verification |
| `src/` | The website (React, Arabic first) |
| `server.ts` | The server and its API |
| `scripts/test-scenarios.ts` | The automatic tests |
| `docs/` | Technical description and data statement |

<details>
<summary><b>For developers: API and file details</b></summary>

| Method | Path | |
|---|---|---|
| POST | `/api/v1/agent/runs` `{ "message": "...", "mode": "shop" \| "maker" }` | start a run (`?stream=1` streams each step) |
| POST | `/api/v1/agent/runs/:id/answer` `{ "message": "45" }` | answer the agent's question |
| PATCH | `/api/v1/agent/runs/:id/items` `{ "edits": [...] }` | owner edits (quantity, store, swap, remove) |
| PATCH | `/api/v1/agent/runs/:id/shop` · `/profile` | customer quote details · builder profile |
| POST | `/api/v1/agent/runs/:id/approve` · `/reject` | **human approval point** |
| GET | `/api/v1/agent/runs/:id/export/:kind` | downloads (`403` until approved) |
| GET | `/api/v1/tools/store-search?model=L298N` | run the store search on one part |
| GET | `/api/v1/tools/llm-check` · `/mouser-check` | check that the keys work (keys are never shown) |

| File | Role |
|---|---|
| `agent/orchestrator.ts` | The agent loop, Gemini intake, budget fitting, fix loop, trace, approval |
| `agent/understand.ts` | Jordanian-Arabic understanding: robot type, budget, extras, scope |
| `agent/stores.ts` | Store search: Mouser API, exchange-rate API, local stores |
| `agent/engine.ts`, `agent/specs.ts` | Compatibility checks with fixes, pins, wiring |
| `agent/codegen.ts`, `agent/libraries.ts` | Starter code and library install steps |
| `agent/wiringview.ts`, `agent/pictorial.ts` | Wiring steps, schematic, and the picture of real parts |
| `agent/mechanical.ts`, `agent/geometry.ts`, `agent/render.ts` | Chassis, STL, 3-D model and robot image |
| `agent/buildguide.ts` | Builder profile and build guide |
| `agent/exporter.ts` | Export (CSV, SVG, code, STL, report, ZIP) and verification |

Production build: `npm run build && NODE_ENV=production npm start`.

</details>

## Documents

- [Technical description](docs/TECHNICAL.md) ([PDF, 2 pages](docs/TECHNICAL.pdf)): architecture, tools, AI model choice, approval point, what was and wasn't built, monthly cost
- [Data source statement](docs/DATA.md): open and synthetic data only, no real personal data
