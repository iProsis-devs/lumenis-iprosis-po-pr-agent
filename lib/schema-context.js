// Condensed OData schema for AI prompts. Fetched once from $metadata and
// cached; the model uses this as a glossary only — it never builds OData.
const sap = require('./sap-client');
const { propertiesFromMetadata } = require('./probe');
const { FIELDS } = require('./fields');

// Fallback when SAP is unreachable (mock mode / probe failure). Mirrors the
// live Z_AI_CORE_PUR_SRV EntityType confirmed via /api/probe on 2026-08-12.
const STATIC_PROPERTIES = [
  { name: 'RequisitionNumber', type: 'String', meaning: 'purchase requisition number' },
  { name: 'RequisitionItem', type: 'String', meaning: 'item line number' },
  { name: 'DocumentType', type: 'String', meaning: 'document type (e.g. NB)' },
  { name: 'CreatedBy', type: 'String', meaning: 'SAP user who created the PR' },
  { name: 'Requester', type: 'String', meaning: 'requester' },
  { name: 'PurchasingGroup', type: 'String', meaning: 'purchasing group' },
  { name: 'RequisitionDate', type: 'DateTime', meaning: 'requisition date' },
  { name: 'Material', type: 'String', meaning: 'material number' },
  { name: 'ShortText', type: 'String', meaning: 'item short text / description' },
  { name: 'Quantity', type: 'Decimal', meaning: 'requested quantity' },
  { name: 'Unit', type: 'String', meaning: 'unit of measure' },
  { name: 'Plant', type: 'String', meaning: 'plant' },
  { name: 'MineOnly', type: 'Boolean', meaning: 'flag for own requisitions only' }
];

const MEANINGS = Object.fromEntries(
  STATIC_PROPERTIES.map((p) => [p.name, p.meaning])
);

let cache = null;
let loading = null;

function enrich(properties) {
  return properties.map((p) => ({
    name: p.name,
    type: p.type,
    meaning: MEANINGS[p.name] || null
  }));
}

function buildCatalog(properties, source) {
  const props = enrich(properties);
  const lines = props.map((p) => {
    const meaning = p.meaning ? ` — ${p.meaning}` : '';
    return `- ${p.name} (${p.type})${meaning}`;
  });

  const filterHints = [
    `PR number filter uses property ${FIELDS.prNumber}`,
    `Plant filter uses property ${FIELDS.plant}`
  ];

  const text = [
    `OData service: ${sap.SERVICE_PATH}`,
    `Entity set: ${sap.ENTITY_SET}`,
    `Schema source: ${source}`,
    'Entity properties:',
    ...lines,
    'Query filters the backend may apply (model must not invent OData):',
    ...filterHints.map((h) => `- ${h}`)
  ].join('\n');

  return {
    servicePath: sap.SERVICE_PATH,
    entitySet: sap.ENTITY_SET,
    source,
    properties: props,
    text
  };
}

function staticCatalog(reason = 'static') {
  return buildCatalog(
    STATIC_PROPERTIES.map(({ name, type }) => ({ name, type })),
    reason
  );
}

async function fetchLiveCatalog() {
  if (sap.MODE === 'mock') return staticCatalog('static-mock');

  const xml = await sap.rawGet(`${sap.SERVICE_PATH}/$metadata`, 'application/xml');
  const parsed = propertiesFromMetadata(xml, sap.ENTITY_SET);
  if (!parsed.properties.length) {
    throw new Error('Metadata contained no properties.');
  }
  return buildCatalog(parsed.properties, 'live-$metadata');
}

async function getSchemaContext({ force = false } = {}) {
  if (cache && !force) return cache;
  if (loading && !force) return loading;

  loading = (async () => {
    try {
      cache = await fetchLiveCatalog();
    } catch (error) {
      console.warn('[schema] metadata fetch failed, using static catalog:', error.message);
      cache = staticCatalog(`static-fallback:${error.message}`);
    } finally {
      loading = null;
    }
    return cache;
  })();

  return loading;
}

function peekSchemaContext() {
  return cache;
}

module.exports = {
  getSchemaContext,
  peekSchemaContext,
  staticCatalog,
  STATIC_PROPERTIES
};
