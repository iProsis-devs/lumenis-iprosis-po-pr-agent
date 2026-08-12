# lumenis-iprosis-po-pr-agent

Chat over SAP purchase requisitions. Read-only spike: ask a question, the app
queries `Z_AI_CORE_PUR_SRV/PurchaseRequisitionSet` through the `ECD_HTTPS`
destination, and SAP AI Core narrates the rows.

`iProsis_SAP_AI_Core_PO_PR_Agent_Tutorial.pdf` is the architecture guide for the
full system (CAP + UI5 + PR creation) and documents what the spike implements
today. Regenerate it with `python tools/generate-tutorial-pdf.py` (needs
ReportLab in a venv). This spike implements only its first read slice — see
**Status** below.

## Run it

```bash
npm install
cp .env.example .env
npm start          # http://localhost:4004
```

Defaults to `SAP_MODE=mock`, so it runs with no BTP connectivity at all. The
header shows a **MOCK DATA** flag whenever the rows are canned.

Try: `show PR 0010000007` · `list recent PRs for plant ITE1`

Hebrew is supported — use the language switcher in the UI or ask in Hebrew
(e.g. `הצג בקשת רכש 10003745`). The AI responds in the detected language.

## Connecting to real SAP — you must deploy

`ECD_HTTPS` is `ProxyType=OnPremise` pointing at the Cloud Connector virtual
host `sapdev:443`. Both facts rule out running against real data locally: the
Connectivity proxy exists only inside Cloud Foundry, and the virtual host
resolves nowhere else. **See [DEPLOY.md](DEPLOY.md)** — `cf push`, then open
the public route (HTTP Basic Auth).

| Mode | Reaches SAP how | Works locally? |
| --- | --- | --- |
| `mock` | not at all | yes — the default |
| `direct` | straight to `SAP_BASE_URL` with basic auth | only with network line of sight; **not** for `ECD_HTTPS` |
| `destination` | BTP resolves `ECD_HTTPS`, tunnels via Cloud Connector | no — CF only |

## Field names come from live metadata

`Z_AI_CORE_PUR_SRV` property names are taken from `$metadata` (confirmed via
probe). `lib/fields.js` maps logical names → real properties
(`RequisitionNumber`, `Plant`, `ShortText`, …).

On startup the app also caches a condensed field catalog from `$metadata` and
injects it into the AI prompts as **context only** — the model still never
writes OData; `sap-client.js` owns both query shapes.

Once deployed, re-check anytime:

```bash
curl -s -u user:pass https://<route>/api/probe | jq '.guesses'
```

All guesses should show `"ok": true`. Override a single field with
`F_PR_NUMBER=…` etc. if needed.

## Layout

```
server.js          Express: /api/status, /api/probe, POST /api/ask
manifest.yml       cf push target — binds ai-dest, ai-conn, ai-core
lib/sap-client.js  the only file that talks to SAP — owns the URL and both query shapes
lib/fields.js      logical name -> real Z-service property (from $metadata)
lib/schema-context.js  cached $metadata catalog injected into AI prompts
lib/i18n.js        English + Hebrew UI and server messages
lib/ai-client.js   AI Core understand() + explain(), each with a working fallback
lib/probe.js       reads $metadata + a sample row; used by CLI and /api/probe
lib/json.js        model-JSON parsing, __metadata stripping
public/index.html  chat page, no framework
tools/probe.js     CLI wrapper around lib/probe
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
