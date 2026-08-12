// AI Core wrapper. Every entry point degrades to a deterministic fallback so
// the app stays demoable when AI Core is unbound — that lets you verify SAP
// connectivity on its own, which is the first thing that goes wrong.
const { parseModelJson } = require('./json');

const MODEL = process.env.AI_MODEL || 'gpt-5';
const ENABLED = String(process.env.AI_ENABLED || 'true').toLowerCase() !== 'false';

let degradedReason = ENABLED ? null : 'AI_ENABLED=false';

function isDegraded() {
  return Boolean(degradedReason);
}

function clientWithTemplate(template) {
  const { OrchestrationClient } = require('@sap-ai-sdk/orchestration');
  return new OrchestrationClient({
    promptTemplating: {
      model: { name: MODEL },
      prompt: { template }
    }
  });
}

async function callModel(template, placeholderValues) {
  if (isDegraded()) throw new Error(degradedReason);
  try {
    const client = clientWithTemplate(template);
    const response = await client.chatCompletion({ placeholderValues });
    return response.getContent();
  } catch (error) {
    // One failure is enough — no binding now means no binding in 10 seconds.
    degradedReason = error.message;
    throw error;
  }
}

// --- intent extraction ------------------------------------------------------

// Parameters only. The model never produces OData; sap-client owns the query.
const UNDERSTAND_TEMPLATE = [
  {
    role: 'system',
    content: [
      'You extract query parameters for an SAP purchase requisition assistant.',
      'Return JSON only. Never invent document numbers, plants or values.',
      'Allowed intent values: READ_PR, LIST_PR, GENERAL.',
      'READ_PR means the user named one specific requisition number.',
      'LIST_PR means the user wants several, optionally narrowed by plant.',
      'GENERAL is anything else.',
      'Unknown values must be null.',
      'JSON shape: {"intent":"...","prNumber":null,"plant":null}'
    ].join(' ')
  },
  { role: 'user', content: '{{?message}}' }
];

// Good enough to keep the app usable without AI Core.
function understandFallback(message) {
  const text = String(message);
  const number = text.match(/\b(\d{6,12})\b/);
  const plant = text.match(/\bplant\s+(\w{4})\b/i);

  if (number) {
    return { intent: 'READ_PR', prNumber: number[1], plant: null };
  }
  if (plant || /\b(list|show|recent|all|open)\b/i.test(text)) {
    return { intent: 'LIST_PR', prNumber: null, plant: plant ? plant[1] : null };
  }
  return { intent: 'GENERAL', prNumber: null, plant: null };
}

async function understand(message) {
  try {
    const parsed = parseModelJson(await callModel(UNDERSTAND_TEMPLATE, { message }));
    return {
      intent: String(parsed.intent || 'GENERAL').toUpperCase(),
      prNumber: parsed.prNumber ? String(parsed.prNumber) : null,
      plant: parsed.plant ? String(parsed.plant) : null
    };
  } catch {
    return understandFallback(message);
  }
}

// --- narration --------------------------------------------------------------

const EXPLAIN_TEMPLATE = [
  {
    role: 'system',
    content: [
      'You are an SAP procurement copilot.',
      'Answer only from the SAP data supplied below.',
      'If the data does not support a conclusion, say what is missing.',
      'Be concise and business friendly. Do not fabricate values.'
    ].join(' ')
  },
  {
    role: 'user',
    content: 'Question: {{?question}}\n\nSAP data:\n{{?sapData}}'
  }
];

// Without a model, show the rows rather than pretending to summarise them.
function explainFallback(rows) {
  const header =
    `${rows.length} row${rows.length === 1 ? '' : 's'} returned ` +
    '(AI narration unavailable, showing raw SAP data):';
  return `${header}\n\n${JSON.stringify(rows, null, 2)}`;
}

async function explain(question, rows) {
  try {
    const sapData = JSON.stringify(rows).slice(0, 24000);
    return await callModel(EXPLAIN_TEMPLATE, { question, sapData });
  } catch {
    return explainFallback(rows);
  }
}

module.exports = { understand, explain, isDegraded, degradedReason: () => degradedReason };
