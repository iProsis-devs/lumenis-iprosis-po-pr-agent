require('dotenv').config();

const path = require('node:path');
const express = require('express');
const sap = require('./lib/sap-client');
const ai = require('./lib/ai-client');
const { withoutSapMetadata } = require('./lib/json');
const { resolveLanguage, t, uiStrings } = require('./lib/i18n');
const { getSchemaContext, peekSchemaContext } = require('./lib/schema-context');

const app = express();

// Stopgap auth for the spike. Set APP_USER + APP_PASSWORD before exposing a
// public route — this app reads SAP procurement data and has no XSUAA yet.
const APP_USER = process.env.APP_USER;
const APP_PASSWORD = process.env.APP_PASSWORD;
const AUTH_ENABLED = Boolean(APP_USER && APP_PASSWORD);

function sendUnauthorized(req, res) {
  const lang = resolveLanguage(req);
  const message = t(lang, 'authRequired');
  res.set('WWW-Authenticate', 'Basic realm="iProsis PR Agent"');
  if (req.path.startsWith('/api')) {
    return res.status(401).json({ error: message });
  }
  return res.status(401).send(message);
}

app.use((req, res, next) => {
  if (!AUTH_ENABLED) return next();

  const header = req.get('authorization') || '';
  if (!header.startsWith('Basic ')) return sendUnauthorized(req, res);

  const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
  const sep = decoded.indexOf(':');
  const user = sep >= 0 ? decoded.slice(0, sep) : decoded;
  const pass = sep >= 0 ? decoded.slice(sep + 1) : '';

  if (user === APP_USER && pass === APP_PASSWORD) return next();
  return sendUnauthorized(req, res);
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// What mode are we actually in? Surfaced in the UI so nobody demos mock data
// believing it came from SAP.
app.get('/api/status', (req, res) => {
  const lang = resolveLanguage(req);
  const schema = peekSchemaContext();
  res.json({
    lang,
    ui: uiStrings(lang),
    sapMode: sap.MODE,
    servicePath: sap.SERVICE_PATH,
    entitySet: sap.ENTITY_SET,
    schemaSource: schema ? schema.source : null,
    schemaPropertyCount: schema ? schema.properties.length : null,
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
  const lang = resolveLanguage(req, message);
  if (!message) {
    return res.status(400).json({ error: t(lang, 'messageRequired') });
  }

  try {
    const { intent, prNumber, plant } = await ai.understand(message, lang);

    if (intent === 'GENERAL') {
      return res.json({
        intent,
        lang,
        text: t(lang, 'generalHelp')
      });
    }

    const rows = withoutSapMetadata(
      await sap.queryPurchaseRequisitions({ prNumber, plant })
    );

    // Say nothing was found rather than letting the model narrate an absence.
    if (!rows.length) {
      const text = prNumber
        ? t(lang, 'noDataPr', { prNumber })
        : plant
          ? t(lang, 'noDataPlant', { plant })
          : t(lang, 'noDataQuery');
      return res.json({ intent, lang, prNumber, plant, count: 0, rows: [], text });
    }

    const text = await ai.explain(message, rows, lang);
    res.json({ intent, lang, prNumber, plant, count: rows.length, rows, text });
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

  // Warm the schema cache so the first /api/ask already has field context.
  getSchemaContext()
    .then((schema) => {
      console.log(
        `[schema] ${schema.source}: ${schema.properties.length} properties cached for prompts`
      );
    })
    .catch((error) => {
      console.warn('[schema] warmup failed:', error.message);
    });
});
