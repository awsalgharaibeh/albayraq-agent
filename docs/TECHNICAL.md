# Albayraq — technical description

**Track:** Small & Medium Businesses · **Live:** https://albayraq-robotics-studio-0v67.onrender.com

## 1. Architecture

One Node.js service (Express API + React/Vite web app, TypeScript end to end), hosted on Render.
The agent is a server-side loop in `agent/`; every run keeps a trace of each decision, what it was
based on, which tool it called and what came back. Steps are streamed to the browser as they happen.
Two users share the same agent: a **shop owner** quoting a customer (main user, SMB track) and a
**builder** (student, hobbyist, parent) designing their own robot, often through a shop's link.

```
 owner's request (Jordanian Arabic / English)
   │
   ▼  1 UNDERSTAND   rules (dialect keywords, spoken numbers, currencies) + LLM intake
   │                 → robot type, budget JOD, extra subsystems, out-of-scope?
   │                 → missing budget or type: STOP and ask the owner
   ▼  2 PLAN         subsystems for the robot type, budget split by role weight
   ▼  3 SEARCH       Tool 1 per part: Mouser API (price, stock, datasheet), exchange-rate API,
   │                 local store websites; picks the cheapest in-stock option it can source
   ▼  4 FIT BUDGET   downgrades the least critical parts first; never trades a compatibility
   │                 failure for money; flags any remaining overage
   ▼  5 CHECK & FIX  voltage, current, logic level, regulator dropout, pins/ADC, servo driver
   │                 type, multirotor frame/prop/ESC rules, budget → swaps one part at a time,
   │                 re-prices it, re-checks (power first)
   ▼  6 DESIGN       pin allocation → wiring (schematic + pictorial) → starter code from the same
   │                 pin map → printable chassis + 3-D model → build guide adapted to the builder
   ▼  7 ■ HUMAN APPROVAL   owner sees parts, prices, links, total vs budget, every check;
   │                       can edit quantity/store/part (re-checked), approve or reject
   ▼  8 ACT & VERIFY  Tool 2 builds the quote package (CSV, SVG, code, STL, HTML report, ZIP),
                      then re-opens it and verifies counts, totals, CRCs, pins and geometry
```

## 2. Tools

| Tool | Type | What it returns |
|---|---|---|
| **Mouser Search API** | external, official, key-based | live unit price (USD), stock, product link, datasheet link |
| **Exchange-rate API** (open.er-api.com) | external, no key | current USD→JOD rate (falls back to the 0.709 peg) |
| **Local store adapters** (Mikroelektron, Waslleh) | external websites | live price/stock when the site allows; both currently block automated requests (Cloudflare), so the agent records the failure and uses a labelled local estimate with a search link |
| **Compatibility & design engine** | internal | pass/warn/fail checks with fixes, wiring, code, chassis |
| **Quote & design exporter** | internal action | the quote package, written only after approval, then verified |

Every external call has a timeout and a fallback, so a failing service never stops a quote; the
trace and the parts list say which prices are live and which are estimates.

## 3. LLM and why

**Model:** Google **Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`), used for request intake with a
strict JSON schema and temperature 0. If Google retires a model name, the agent falls back through a
short list of current Flash models and uses the first that answers (`GEMINI_MODEL` overrides it).

**Why:** it reads Jordanian Arabic and mixed Arabic/English well; it supports schema-constrained JSON,
so its output can only be one of our robot types and part roles; it is the fastest and cheapest current Gemini model, which suits a short classification step;
it has a free tier for the prototype. **The LLM never sets prices, numbers
or pass/fail results** — the deterministic engine does, so quotes are repeatable and checkable.
The LLM's job is understanding requests the rules have not seen (e.g. "a robot that feeds my cat
while I'm away" → delivery robot + servo; "a robot that waters my plants" → mobile base + pump), refusing out-of-scope requests, and filling a missing budget only
when the customer actually stated one. Without a key the rule engine still runs end to end.

## 4. Human approval point

After the checks and design, the run stops with status `awaiting_approval`. The owner sees the
full parts list, unit prices, store links, live/estimate labels, total vs. budget, every check and
warning, the wiring, the code and the 3-D chassis. The owner can change quantities, switch store
per part, swap or remove parts (all re-checked), then **Approve** or **Reject**. Export endpoints
return `403` until approval; rejection closes the quote with nothing exported. The agent never
orders, pays or contacts anyone.

## 5. What was built / not built

**Built and working:** Arabic-first web app with live agent steps; dialect intake (15 scenarios + 9
unseen inputs pass in `npm run test:agent`); budget planning across 20 robot types; Mouser + FX tools;
15+ compatibility checks with automatic fixes; pin-level wiring as a schematic and as a picture of the
real modules; starter firmware for Arduino, ESP32, Pico, STM32, Raspberry Pi and Betaflight with
library install steps; printable chassis (STL) with 3-D preview; build guide adapted to experience,
soldering iron and age; shop quote fields (customer, fee, margin, validity) and a customer link /
embed code that sends the builder's list to the shop on WhatsApp; approval gate; package export with
automatic verification of every file.

**Not built / limits:**
- Live prices from Jordanian stores: both sites block automated access, so local prices are
  estimates (labelled) with a search link per part. A shop's own price list import is the next step.
- Temu, Alibaba and Amazon have no public price API; they appear as labelled estimates with links.
- Part specs come from our curated catalog (115 modules), not parsed from datasheets.
- Chassis dimensions use typical module sizes; the owner should measure before printing.
- Runs are kept in memory (no database); a restart clears history. Shop settings live in the browser.
- Module drawings in the wiring picture are illustrations; pin labels follow each module's silkscreen.
- The Phase 1 plan named Next.js + FastAPI; we built one TypeScript service to ship faster and run in one place.

## 6. Monthly cost

| Item | Prototype | One small shop in production |
|---|---|---|
| Hosting (Render) | JD 0 (free tier, sleeps when idle) | ≈ JD 5 (always-on instance, USD 7) |
| Gemini 3.5 Flash-Lite | JD 0 (free tier) | under JD 1 for 1,000 quotes (≈ 700 input + 150 output tokens each; input USD 0.30 per M) |
| Mouser API, exchange-rate API | JD 0 | JD 0 (free, 1,000 Mouser calls/day) |
| **Total** | **JD 0** | **≈ JD 5–6 per month** |
