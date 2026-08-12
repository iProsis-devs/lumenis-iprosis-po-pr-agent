# Deploying to Cloud Foundry

## Why this has to run in CF

`ECD_HTTPS` is configured as:

```
ProxyType       OnPremise
Authentication  BasicAuthentication
URL             http://sapdev:443
```

`ProxyType=OnPremise` means every request is routed through the BTP
Connectivity proxy and out via Cloud Connector. That proxy exists only inside
the Cloud Foundry runtime, and `sapdev` is a Cloud Connector *virtual* host
that resolves nowhere else. So:

- **`SAP_MODE=destination` cannot work on a laptop** — no connectivity proxy.
- **`SAP_MODE=direct` cannot work either** — the virtual host does not resolve,
  and the real host behind it is only exposed through the tunnel.

A destination service key does not change this; it lets you *read the
destination config* locally, not *reach the system*. Deploy first, then probe
from inside.

## Target

Org `lumaicore`, space `aispace` (`cf target`). The manifest binds three
services that already exist there:

| Service | Offering | Why |
| --- | --- | --- |
| `ai-dest` | destination | resolves `ECD_HTTPS` |
| `ai-conn` | connectivity | the on-premise proxy — mandatory here |
| `ai-core` | aicore (extended) | discovered automatically by the SAP AI SDK |

## Push

```bash
cf target -o lumaicore -s aispace
cf push                       # reads manifest.yml
cf logs iprosis-pr-agent --recent
```

The manifest deploys with **no public route** (`no-route: true`,
`health-check-type: process`). The app reads SAP procurement data and has no
authentication of its own yet, so it should not sit on an open URL. Reach it
through an SSH tunnel:

```bash
cf ssh iprosis-pr-agent -N -L 4004:localhost:8080
# then open http://localhost:4004
```

Leave that running in one terminal; it forwards your local 4004 to the app's
port 8080 inside the container.

## First thing to do after pushing: probe

The field names in `lib/fields.js` are guesses. Confirm them against the real
service:

```bash
curl -s localhost:4004/api/probe | jq          # through the tunnel
```

or in the container:

```bash
cf ssh iprosis-pr-agent -c "cd /home/vcap/app && node tools/probe.js"
```

The response lists the `$metadata` properties, one sample row, and a
`guesses` array marking each guessed name `ok: true|false`. Correct
`lib/fields.js` from that, `cf push` again, and the queries will filter
correctly.

You can also override a single field without editing code — set e.g.
`F_PR_NUMBER` in the manifest `env:` block. The full list of overrides is in
`lib/fields.js`.

## Expected failure modes

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Could not find destination ECD_HTTPS` | `ai-dest` not bound, or destination lives in a different subaccount | `cf services`, re-`cf push` |
| Timeout / `502` on every SAP call | Cloud Connector down, or `sapdev:443` not in its access control | check Cloud Connector status and exposed resources |
| `403` from SAP | the destination's technical user lacks the service authorization | Basis: authorize `Z_AI_CORE_PUR_SRV` for that user |
| `404` on the entity set | service not activated in `/IWFND/MAINT_SERVICE` | activate it |
| `400` mentioning a property | wrong guess in `lib/fields.js` | run the probe, correct the field |
| Answers arrive but are raw JSON tables | AI Core unreachable; the app degraded on purpose | check `/api/status` → `aiReason` |

`/api/status` reports the mode and whether AI Core degraded, which separates
"SAP is broken" from "AI Core is broken" — they fail independently.

## If you do want a public route

Only with the token gate on:

```bash
cf unset-env iprosis-pr-agent APP_TOKEN     # then set a real one
cf set-env   iprosis-pr-agent APP_TOKEN "$(openssl rand -hex 24)"
cf map-route iprosis-pr-agent cfapps.eu10-004.hana.ondemand.com \
    --hostname iprosis-pr-agent
cf restart   iprosis-pr-agent
```

Open the UI as `https://<route>/?token=<APP_TOKEN>`; the page forwards it as a
bearer header. Also set `health-check-type: port` in the manifest once a route
exists.

This is a stopgap, not a security model — a shared secret in a URL. The real
answer is the tutorial's XSUAA + AppRouter setup with the `ProcurementUser`
role, which is the next slice.

## Cleanup

```bash
cf delete iprosis-pr-agent -f
```
