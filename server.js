require('dotenv').config();

const path = require('node:path');
const express = require('express');
const sap = require('./lib/sap-client');
const ai = require('./lib/ai-client');
const { withoutSapMetadata } = require('./lib/json');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Stopgap auth for the spike. The manifest deploys with no public route, so
// normally there is nothing to guard. Set APP_TOKEN before mapping a route —
// this app reads SAP procurement data and has no XSUAA yet.
const APP_TOKEN = process.env.APP_TOKEN;
app.use('/api', (req, res, next) => {
  if (!APP_TOKEN) return next();
  const supplied =
    (req.get('authorization') || '').replace(/^Bearer\s+/i, '') || req.query.token;
  if (supplied === APP_TOKEN) return next();
  res.status(401).json({ error: 'Unauthorized. Supply the APP_TOKEN.' });
});

// What mode are we actually in? Surfaced in the UI so nobody demos mock data
// believing it came from SAP.
app.get('/api/status', (req, res) => {
  res.json({
    sapMode: sap.MODE,
    servicePath: sap.SERVICE_PATH,
    entitySet: sap.ENTITY_SET,
    aiDegraded: ai.isDegraded(),
    aiReason: ai.degradedReason()
  });
});

// The only way to learn the real Z-service property names: an OnPremise
// destination is unreachable from a laptop, so the probe has to run in here.
app.get('/api/probe', async (req, res) => {
  try {
    res.json(await require('./lib/probe').probe());
  } catch (error) {
    console.error('[probe]', error);
    res.status(502).json({ error: error.message });
  }
});

app.post('/api/ask', async (req, res) => {
  const message = String((req.body && req.body.message) || '').trim();
  if (!message) return res.status(400).json({ error: 'A message is required.' });

  try {
    const { intent, prNumber, plant } = await ai.understand(message);

    if (intent === 'GENERAL') {
      return res.json({
        intent,
        text: [
          'I can look up purchase requisitions. Try "show PR 10003745"',
          'or "list recent PRs for plant 1000".'
        ].join(' ')
      });
    }

    const rows = withoutSapMetadata(
      await sap.queryPurchaseRequisitions({ prNumber, plant })
    );

    // Say nothing was found rather than letting the model narrate an absence.
    if (!rows.length) {
      const scope = prNumber
        ? `purchase requisition ${prNumber}`
        : plant
          ? `plant ${plant}`
          : 'that query';
      return res.json({ intent, prNumber, plant, count: 0, rows: [], text: `No data returned for ${scope}.` });
    }

    const text = await ai.explain(message, rows);
    res.json({ intent, prNumber, plant, count: rows.length, rows, text });
  } catch (error) {
    console.error('[ask]', error);
    res.status(502).json({ error: error.message });
  }
});

const port = Number(process.env.PORT || 4004);
app.listen(port, () => {
  console.log(`iProsis PR agent (spike) on http://localhost:${port}`);
  console.log(`SAP_MODE=${sap.MODE}  ${sap.SERVICE_PATH}/${sap.ENTITY_SET}`);
  if (ai.isDegraded()) console.log(`AI degraded: ${ai.degradedReason()}`);
});
