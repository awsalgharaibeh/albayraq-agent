# Data source statement

Albayraq uses only **openly published data** and **synthetic data written by the team**.
No real personal data is collected, stored or processed, and no real keys are in the code.

## 1. Openly published data

| Source | Used for | How |
|---|---|---|
| Mouser Search API (official) | live unit price, stock, product page, datasheet link | queried at quote time with the team's own key, stored in environment settings |
| open.er-api.com | USD → JOD exchange rate | public endpoint, no key |
| Public product pages of Mikroelektron and Waslleh | search links per part; live price when the site allows automated access (currently blocked, so not used) | public search URLs only, no login, no bypassing of bot protection |
| Public search pages of Temu, Alibaba, Amazon | search links per part | links only; prices shown are labelled estimates |
| Public manufacturer datasheets and module listings | typical electrical ratings and dimensions in the parts catalog (`src/lib/robotics.ts`, `agent/specs.ts`, `agent/mechanical.ts`) | figures typed by the team from public documents; labelled as typical values |
| Team-curated price catalog | reference JOD price per part, used for labelled estimates | set by the team from public listings; shown as "estimate" everywhere it is used |

## 2. Synthetic data made by the team

`agent/scenarios.json`: 15 customer requests in Jordanian Arabic and 9 unseen/edge inputs, all
written by the team. They contain no names, phone numbers, addresses or any other personal details.

## 3. Personal data

- The app has no accounts, sign-up or contact fields.
- A request is free text about a robot; the interface asks for the robot and budget only.
- Runs are kept in server memory for the session and disappear on restart; nothing is sold or shared.
- No real personal data was used to build, test or demonstrate the system, so no consent forms were needed.

## 4. Keys and secrets

API keys (`GEMINI_API_KEY`, `MOUSER_API_KEY`) are read from environment variables only.
`.env.example` contains empty placeholders. `.env` is git-ignored.
