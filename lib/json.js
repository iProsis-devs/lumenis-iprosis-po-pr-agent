// Lifted from the tutorial (section 7.1) unchanged in spirit: models wrap JSON
// in prose or fences often enough that raw JSON.parse is not usable directly.
function parseModelJson(text) {
  if (!text) throw new Error('AI response was empty.');

  const cleaned = String(text)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');

  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  const candidate =
    first >= 0 && last > first ? cleaned.slice(first, last + 1) : cleaned;

  return JSON.parse(candidate);
}

// Strips __metadata / __deferred noise so we neither pay tokens for it nor
// tempt the model into treating SAP internals as business facts.
function withoutSapMetadata(value) {
  if (Array.isArray(value)) return value.map(withoutSapMetadata);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !key.startsWith('__'))
      .map(([key, item]) => [key, withoutSapMetadata(item)])
  );
}

module.exports = { parseModelJson, withoutSapMetadata };
