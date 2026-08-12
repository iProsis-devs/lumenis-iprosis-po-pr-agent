// AI Core wrapper. Every entry point degrades to a deterministic fallback so
// the app stays demoable when AI Core is unbound — that lets you verify SAP
// connectivity on its own, which is the first thing that goes wrong.
const { parseModelJson } = require('./json');
const { normalizeLang, t } = require('./i18n');
const { getSchemaContext, staticCatalog } = require('./schema-context');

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

async function schemaText() {
  try {
    return (await getSchemaContext()).text;
  } catch {
    return staticCatalog('static-prompt-fallback').text;
  }
}

// --- intent extraction ------------------------------------------------------

function understandTemplate(lang) {
  const languageHint =
    normalizeLang(lang) === 'he'
      ? 'The user may write in Hebrew. Understand Hebrew terms such as בקשת רכש, מפעל, הצג, רשימה.'
      : 'The user may write in English.';
  return [
    {
      role: 'system',
      content: [
        'You extract query parameters for an SAP purchase requisition assistant.',
        languageHint,
        'Use the SAP field catalog below only to recognise what the user means.',
        'Return JSON only. Never invent document numbers, plants or values.',
        'Never write OData URLs, $filter expressions, or property paths.',
        'Allowed intent values: READ_PR, LIST_PR, GENERAL.',
        'READ_PR means the user named one specific requisition number.',
        'LIST_PR means the user wants several, optionally narrowed by plant.',
        'GENERAL is anything else.',
        'Unknown values must be null.',
        'JSON shape: {"intent":"...","prNumber":null,"plant":null}',
        '',
        'SAP field catalog:',
        '{{?schema}}'
      ].join('\n')
    },
    { role: 'user', content: '{{?message}}' }
  ];
}

// Good enough to keep the app usable without AI Core.
function understandFallback(message) {
  const text = String(message);
  const number = text.match(/\b(\d{6,12})\b/);
  const plant =
    text.match(/\bplant\s+(\w{4})\b/i) ||
    text.match(/(?:מפעל|מ\"?פ)\s*(\w{4})/i);

  if (number) {
    return { intent: 'READ_PR', prNumber: number[1], plant: null };
  }
  if (
    plant ||
    /\b(list|show|recent|all|open)\b/i.test(text) ||
    /(?:הצג|הראה|רשימ|אחרונ|כל|פתוח)/i.test(text)
  ) {
    return { intent: 'LIST_PR', prNumber: null, plant: plant ? plant[1] : null };
  }
  return { intent: 'GENERAL', prNumber: null, plant: null };
}

async function understand(message, lang = 'en') {
  try {
    const parsed = parseModelJson(
      await callModel(understandTemplate(lang), {
        message,
        schema: await schemaText()
      })
    );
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

function explainTemplate(lang) {
  const replyLanguage =
    normalizeLang(lang) === 'he'
      ? 'Reply in Hebrew. Use clear business Hebrew.'
      : 'Reply in English.';
  return [
    {
      role: 'system',
      content: [
        'You are an SAP procurement copilot.',
        replyLanguage,
        'Answer only from the SAP data supplied below.',
        'Use the field catalog to interpret property names (e.g. ShortText is description).',
        'If the data does not support a conclusion, say what is missing.',
        'Be concise and business friendly. Do not fabricate values.',
        'Never invent OData queries or claim fields that are not in the data.',
        '',
        'SAP field catalog:',
        '{{?schema}}'
      ].join('\n')
    },
    {
      role: 'user',
      content: 'Question: {{?question}}\n\nSAP data:\n{{?sapData}}'
    }
  ];
}

function explainFallback(rows, lang = 'en') {
  const header = t(lang, 'explainFallback', { count: rows.length });
  return `${header}\n\n${JSON.stringify(rows, null, 2)}`;
}

async function explain(question, rows, lang = 'en') {
  try {
    const sapData = JSON.stringify(rows).slice(0, 24000);
    return await callModel(explainTemplate(lang), {
      question,
      sapData,
      schema: await schemaText()
    });
  } catch {
    return explainFallback(rows, lang);
  }
}

module.exports = { understand, explain, isDegraded, degradedReason: () => degradedReason };
