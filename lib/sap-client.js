// The only file that talks to SAP. Everything about the endpoint — the URL,
// the query shapes, the escaping — lives here, so the model never sees OData
// and slice 2 can swap this for CAP/CPI without touching anything else.
const { FIELDS, describeFieldGuess } = require('./fields');

const MODE = (process.env.SAP_MODE || 'mock').toLowerCase();
const SERVICE_PATH =
  process.env.SAP_SERVICE_PATH || '/sap/opu/odata/sap/Z_AI_CORE_PUR_SRV';
const ENTITY_SET = process.env.SAP_ENTITY_SET || 'PurchaseRequisitionSet';
const DESTINATION = process.env.SAP_DESTINATION || 'ECD_HTTPS';
const LIST_TOP = Number(process.env.LIST_TOP || 25);

if (String(process.env.SAP_INSECURE_TLS).toLowerCase() === 'true') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  console.warn('[sap] TLS verification DISABLED (SAP_INSECURE_TLS=true).');
}

function escapeODataLiteral(value) {
  return String(value).replace(/'/g, "''");
}

// SAP PR numbers are usually CHAR10 with leading zeros. Users often omit them.
function normalizePrNumber(value) {
  if (value == null || value === '') return value;
  const raw = String(value).trim();
  if (!/^\d+$/.test(raw)) return raw;
  return raw.padStart(10, '0');
}

// Two shapes, both built here. Callers pass parameters, never fragments.
function buildQuery({ prNumber, plant, top }) {
  const filters = [];
  if (prNumber) {
    filters.push(
      `${FIELDS.prNumber} eq '${escapeODataLiteral(normalizePrNumber(prNumber))}'`
    );
  }
  if (plant) {
    filters.push(`${FIELDS.plant} eq '${escapeODataLiteral(plant)}'`);
  }

  // Built by hand, not with URLSearchParams: that would emit %24filter and
  // encode spaces as '+', and SAP Gateway is unreliable with both.
  const params = [];
  if (filters.length) params.push(`$filter=${encodeURIComponent(filters.join(' and '))}`);
  if (!prNumber) params.push(`$top=${encodeURIComponent(String(top || LIST_TOP))}`);
  params.push('$format=json');
  if (process.env.SAP_CLIENT) {
    params.push(`sap-client=${encodeURIComponent(process.env.SAP_CLIENT)}`);
  }

  return `${SERVICE_PATH}/${ENTITY_SET}?${params.join('&')}`;
}

// OData V2 collections arrive as {d:{results:[...]}}; a single entity as {d:{...}}.
function rowsFrom(payload) {
  const d = payload && payload.d;
  if (!d) return [];
  if (Array.isArray(d.results)) return d.results;
  if (Array.isArray(d)) return d;
  return [d];
}

const MOCK_ROWS = [
  {
    RequisitionNumber: '0010000007',
    RequisitionItem: '00010',
    DocumentType: 'NB',
    CreatedBy: 'DLEVIN',
    Requester: '',
    PurchasingGroup: 'EU1',
    RequisitionDate: '2026-08-03',
    Material: '0642-510-01',
    ShortText: 'SPECTRA, INTEGRATEDLASER SYSTEM',
    Quantity: '1.000',
    Unit: 'EA',
    Plant: 'ITE1',
    MineOnly: false
  },
  {
    RequisitionNumber: '0010000008',
    RequisitionItem: '00010',
    DocumentType: 'NB',
    CreatedBy: 'DLEVIN',
    Requester: '',
    PurchasingGroup: 'EU1',
    RequisitionDate: '2026-08-05',
    Material: '0642-520-01',
    ShortText: 'Docking stations',
    Quantity: '20.000',
    Unit: 'EA',
    Plant: 'ITE1',
    MineOnly: false
  },
  {
    RequisitionNumber: '0010000099',
    RequisitionItem: '00010',
    DocumentType: 'NB',
    CreatedBy: 'JSMITH',
    Requester: '',
    PurchasingGroup: 'EU2',
    RequisitionDate: '2026-08-11',
    Material: 'CAL-ANNUAL',
    ShortText: 'Calibration service, annual',
    Quantity: '1.000',
    Unit: 'AU',
    Plant: '2000',
    MineOnly: false
  }
];

async function fetchMock({ prNumber, plant }) {
  let rows = MOCK_ROWS;
  if (prNumber) {
    const needle = String(prNumber).replace(/^0+/, '') || '0';
    rows = rows.filter((r) => {
      const value = String(r.RequisitionNumber || '').replace(/^0+/, '') || '0';
      return value === needle || r.RequisitionNumber === prNumber;
    });
  }
  if (plant) rows = rows.filter((r) => r.Plant === plant);
  return rows;
}

// Deployed path: BTP resolves the destination and, because ECD_HTTPS is
// ProxyType=OnPremise, tunnels through Connectivity + Cloud Connector. Only
// works inside CF — the connectivity proxy is not reachable from a laptop.
async function getViaDestination(pathname, accept) {
  const { executeHttpRequest } = require('@sap-cloud-sdk/http-client');
  const response = await executeHttpRequest(
    { destinationName: DESTINATION },
    { method: 'GET', url: pathname, headers: { accept } }
  );
  return typeof response.data === 'string'
    ? response.data
    : JSON.stringify(response.data);
}

// Laptop path: talk to the gateway ourselves. Needs network line of sight to
// the SAP host, so it is no use against a Cloud Connector virtual host.
async function getDirect(pathname, accept) {
  const base = process.env.SAP_BASE_URL;
  if (!base) throw new Error('SAP_MODE=direct requires SAP_BASE_URL.');

  const headers = { accept };
  if (process.env.SAP_USER) {
    const creds = `${process.env.SAP_USER}:${process.env.SAP_PASSWORD || ''}`;
    headers.authorization = `Basic ${Buffer.from(creds).toString('base64')}`;
  }

  const response = await fetch(base.replace(/\/$/, '') + pathname, { headers });
  const body = await response.text();

  if (!response.ok) {
    throw new Error(
      `SAP returned ${response.status} ${response.statusText}. ${body.slice(0, 400)}`
    );
  }
  return body;
}

// Single network entry point, shared by the query path and the probe.
async function rawGet(pathname, accept = 'application/json') {
  if (MODE === 'direct') return getDirect(pathname, accept);
  if (MODE === 'destination') return getViaDestination(pathname, accept);
  throw new Error(
    `SAP_MODE=${MODE} does not reach a real system. Use direct or destination.`
  );
}

async function queryPurchaseRequisitions({ prNumber, plant, top } = {}) {
  const path = buildQuery({ prNumber, plant, top });

  try {
    if (MODE === 'mock') return await fetchMock({ prNumber, plant });

    const body = await rawGet(path, 'application/json');
    try {
      return rowsFrom(JSON.parse(body));
    } catch {
      // An HTML login page here means the gateway rejected the credentials.
      throw new Error(
        `SAP returned non-JSON (${body.slice(0, 200)}). Check credentials and ` +
          `that ${SERVICE_PATH} is activated.`
      );
    }
  } catch (error) {
    // A 400 on a filtered read is almost always a wrong property name.
    if (prNumber && /400|property|not found|invalid/i.test(error.message)) {
      throw new Error(`${error.message}\n\n${describeFieldGuess('prNumber')}`);
    }
    throw error;
  }
}

module.exports = {
  queryPurchaseRequisitions,
  buildQuery,
  escapeODataLiteral,
  normalizePrNumber,
  rowsFrom,
  rawGet,
  MODE,
  SERVICE_PATH,
  ENTITY_SET,
  DESTINATION
};
