require('dotenv').config();

// Answers the one thing we cannot guess: what Z_AI_CORE_PUR_SRV actually calls
// its properties. Prints the EntityType property names plus one sample row, so
// lib/fields.js can be corrected from evidence instead of assumption.
const sap = require('../lib/sap-client');

const SERVICE_PATH = sap.SERVICE_PATH;
const ENTITY_SET = sap.ENTITY_SET;

async function rawGet(pathname, accept) {
  if (sap.MODE === 'direct') {
    const base = process.env.SAP_BASE_URL;
    if (!base) throw new Error('SAP_MODE=direct requires SAP_BASE_URL.');
    const headers = { accept };
    if (process.env.SAP_USER) {
      const creds = `${process.env.SAP_USER}:${process.env.SAP_PASSWORD || ''}`;
      headers.authorization = `Basic ${Buffer.from(creds).toString('base64')}`;
    }
    const res = await fetch(base.replace(/\/$/, '') + pathname, { headers });
    const body = await res.text();
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}\n${body.slice(0, 600)}`);
    return body;
  }

  if (sap.MODE === 'destination') {
    const { executeHttpRequest } = require('@sap-cloud-sdk/http-client');
    const res = await executeHttpRequest(
      { destinationName: process.env.SAP_DESTINATION || 'ECD_HTTPS' },
      { method: 'GET', url: pathname, headers: { accept } }
    );
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  }

  throw new Error(
    `SAP_MODE=${sap.MODE} does not reach a real system. Set SAP_MODE=direct or destination in .env.`
  );
}

// Pull property names straight out of the $metadata EntityType.
function propertiesFromMetadata(xml, entitySet) {
  const typeName = entitySet.replace(/Set$/, '');
  const block = new RegExp(
    `<EntityType[^>]*Name="([^"]*${typeName}[^"]*)"[^>]*>([\\s\\S]*?)</EntityType>`,
    'i'
  ).exec(xml);

  const scope = block ? block[2] : xml;
  const props = [...scope.matchAll(/<Property\s+Name="([^"]+)"[^>]*Type="([^"]+)"/g)].map(
    (m) => ({ name: m[1], type: m[2].replace('Edm.', '') })
  );
  return { entityType: block ? block[1] : '(not matched — showing all properties)', props };
}

(async () => {
  console.log(`Probing ${SERVICE_PATH}/${ENTITY_SET} via SAP_MODE=${sap.MODE}\n`);

  try {
    const xml = await rawGet(`${SERVICE_PATH}/$metadata`, 'application/xml');
    const { entityType, props } = propertiesFromMetadata(xml, ENTITY_SET);
    console.log(`EntityType: ${entityType}`);
    console.log(`${props.length} properties:`);
    for (const p of props) console.log(`  ${p.name.padEnd(40)} ${p.type}`);
  } catch (error) {
    console.error('$metadata failed:', error.message);
  }

  console.log('\n--- one sample row ---');
  try {
    const rows = await sap.queryPurchaseRequisitions({ top: 1 });
    console.log(JSON.stringify(rows, null, 2));
    if (rows[0]) {
      console.log('\nCopy the real names into lib/fields.js. Keys present:');
      console.log(Object.keys(rows[0]).filter((k) => !k.startsWith('__')).join(', '));
    }
  } catch (error) {
    console.error('sample row failed:', error.message);
  }
})();
