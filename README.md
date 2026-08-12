# lumenis-iprosis-po-pr-agent

Chat over SAP purchase requisitions. Read-only spike: ask a question, the app
queries `Z_AI_CORE_PUR_SRV/PurchaseRequisitionSet` through the `ECD_HTTPS`
destination, and SAP AI Core narrates the rows.

`iProsis_SAP_AI_Core_PO_PR_Agent_Tutorial.pdf` is the design reference for the
full system (CAP + UI5 + PR creation). This spike implements only its first
read slice — see **Status** below.

## Run it

```bash
npm install
cp .env.example .env
npm start          # http://localhost:4004
```

Defaults to `SAP_MODE=mock`, so it runs with no BTP connectivity at all. The
header shows a **MOCK DATA** flag whenever the rows are canned.

Try: `show PR 10003745` · `list recent PRs for plant 1000`

## Connecting to real SAP

Set `SAP_MODE` in `.env`:

| Mode | Reaches SAP how | Needs |
| --- | --- | --- |
| `mock` | not at all | nothing — the default |
| `direct` | straight to `SAP_BASE_URL` with basic auth | network line of sight to the gateway |
| `destination` | BTP resolves `ECD_HTTPS`, tunnels via Cloud Connector for an on-premise proxy type | `cds bind` / `VCAP_SERVICES` / a destination service key |

`direct` is the quickest way to see real data from a laptop; `destination` is
the deployed-like path.

## Field names are guesses until you probe

`Z_AI_CORE_PUR_SRV` is a custom service, so nobody outside your system knows
what it calls its properties. `lib/fields.js` currently holds **guesses**
(`PurchaseRequisition`, `Plant`, …) copied from SAP's standard API.

Once `SAP_MODE` reaches a real system:

```bash
npm run probe
```

It prints the `$metadata` EntityType properties and one sample row. Correct
`lib/fields.js` from that output — it is the only file that needs changing, and
you can also override any single field via `F_PR_NUMBER=…` etc. in `.env`.
A wrong `prNumber` guess surfaces as a 400 with a message pointing here.

## Layout

```
server.js          Express: GET /api/status, POST /api/ask
lib/sap-client.js  the only file that talks to SAP — owns the URL and both query shapes
lib/fields.js      logical name -> real Z-service property (correct via probe)
lib/ai-client.js   AI Core understand() + explain(), each with a working fallback
lib/json.js        model-JSON parsing, __metadata stripping
public/index.html  chat page, no framework
tools/probe.js     prints real property names from $metadata
```

## Design notes

**The model never writes OData.** It extracts parameters only —
`{intent, prNumber, plant}` — and `sap-client.js` builds the URL from a fixed
set of two shapes: fetch-by-number and list-with-optional-plant. Single quotes
in literals are doubled, so a value like `1' or '1' eq '1` becomes an inert
string rather than a filter. This follows the tutorial's guardrail principle:
model output is untrusted input.

**It degrades instead of failing.** No AI Core binding means `understand()`
falls back to a regex and `explain()` returns a formatted table. You can verify
SAP connectivity without AI Core working, and vice versa — which matters,
because these two integrations fail independently and usually one at a time.

**Empty results are reported by code**, not narrated by the model, so an absence
never gets described as a finding.

## Status

Done: read PR by number, list PRs by plant, chat UI, three transport modes.

Not built: PR creation and the whole write path, PO read, XSUAA roles,
AppRouter, UI5, MTA deployment. Those are in the tutorial and are the next
slice. Writes in particular need the `ProcurementWriter` role plus explicit
confirmation before any of this goes near a real system.

Not CAP: this spike is plain Express to keep it runnable in one step. The
SAP- and AI-touching modules are framework-agnostic, so moving to CAP means
wrapping them in a service handler, not rewriting them.
