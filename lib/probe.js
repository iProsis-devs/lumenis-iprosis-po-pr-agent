// Answers the one thing we cannot guess: what Z_AI_CORE_PUR_SRV actually calls
// its properties. Shared by the CLI (tools/probe.js) and GET /api/probe, since
// for an OnPremise destination the only place this can run is inside CF.
const sap = require('./sap-client');
const { FIELDS } = require('./fields');
const { withoutSapMetadata } = require('./json');

// Pull property names straight out of the $metadata EntityType.
function propertiesFromMetadata(xml, entitySet) {
  const typeName = entitySet.replace(/Set$/, '');
  const block = new RegExp(
    `<EntityType[^>]*Name="([^"]*${typeName}[^"]*)"[^>]*>([\\s\\S]*?)</EntityType>`,
    'i'
  ).exec(xml);

  const scope = block ? block[2] : xml;
  const properties = [...scope.matchAll(/<Property\s+Name="([^"]+)"[^>]*Type="([^"]+)"/g)].map(
    (m) => ({ name: m[1], type: m[2].replace('Edm.', '') })
  );

  return {
    entityType: block ? block[1] : null,
    matched: Boolean(block),
    properties
  };
}

// Which of our guessed field names actually exist on the entity?
function checkGuesses(propertyNames) {
  const present = new Set(propertyNames);
  return Object.entries(FIELDS).map(([logical, actual]) => ({
    logical,
    guessed: actual,
    ok: present.has(actual)
  }));
}

async function probe() {
  const result = {
    mode: sap.MODE,
    destination: sap.DESTINATION,
    servicePath: sap.SERVICE_PATH,
    entitySet: sap.ENTITY_SET,
    metadata: null,
    sampleRow: null,
    sampleKeys: null,
    guesses: null,
    errors: {}
  };

  try {
    const xml = await sap.rawGet(`${sap.SERVICE_PATH}/$metadata`, 'application/xml');
    result.metadata = propertiesFromMetadata(xml, sap.ENTITY_SET);
  } catch (error) {
    result.errors.metadata = error.message;
  }

  try {
    const rows = await sap.queryPurchaseRequisitions({ top: 1 });
    if (rows[0]) {
      result.sampleRow = withoutSapMetadata(rows[0]);
      result.sampleKeys = Object.keys(result.sampleRow);
    } else {
      result.errors.sampleRow = 'Query succeeded but returned no rows.';
    }
  } catch (error) {
    result.errors.sampleRow = error.message;
  }

  // Prefer the sample row's keys — they are what the service really returns.
  const names = result.sampleKeys || result.metadata?.properties.map((p) => p.name);
  if (names && names.length) result.guesses = checkGuesses(names);

  return result;
}

module.exports = { probe, propertiesFromMetadata, checkGuesses };
