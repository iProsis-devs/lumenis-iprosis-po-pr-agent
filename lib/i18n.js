const STRINGS = {
  en: {
    authRequired: 'Authentication required.',
    messageRequired: 'A message is required.',
    generalHelp:
      'I can look up purchase requisitions. Try "show PR 0010000007" or "list recent PRs for plant ITE1".',
    noDataPr: 'No data returned for purchase requisition {prNumber}.',
    noDataPlant: 'No data returned for plant {plant}.',
    noDataQuery: 'No data returned for that query.',
    explainFallback:
      '{count} row(s) returned (AI narration unavailable, showing raw SAP data):',
    title: 'iProsis Purchase Requisition Agent',
    subtitle: 'spike',
    welcome:
      'Ask about a purchase requisition — for example "show PR 0010000007" or "list recent PRs for plant ITE1".',
    placeholder: 'Ask about a purchase requisition…',
    send: 'Send',
    you: 'you',
    agent: 'agent',
    error: 'error',
    rowsFromSap: '{count} row(s) from SAP',
    checking: 'checking…',
    statusUnavailable: 'status unavailable',
    mockData: 'MOCK DATA',
    aiOffline: 'AI OFFLINE',
    langEn: 'English',
    langHe: 'עברית'
  },
  he: {
    authRequired: 'נדרשת הזדהות.',
    messageRequired: 'יש להזין הודעה.',
    generalHelp:
      'אפשר לחפש בקשות רכש. לדוגמה: "הצג בקשת רכש 0010000007" או "רשימת בקשות רכש אחרונות למפעל ITE1".',
    noDataPr: 'לא נמצאו נתונים עבור בקשת רכש {prNumber}.',
    noDataPlant: 'לא נמצאו נתונים עבור מפעל {plant}.',
    noDataQuery: 'לא נמצאו נתונים עבור השאילתה.',
    explainFallback:
      'הוחזרו {count} שורות (סיכום AI לא זמין, מוצגים נתוני SAP גולמיים):',
    title: 'סוכן בקשות רכש iProsis',
    subtitle: 'spike',
    welcome:
      'שאלו על בקשת רכש — לדוגמה "הצג בקשת רכש 0010000007" או "רשימת בקשות רכש אחרונות למפעל ITE1".',
    placeholder: 'שאלו על בקשת רכש…',
    send: 'שליחה',
    you: 'את/ה',
    agent: 'סוכן',
    error: 'שגיאה',
    rowsFromSap: '{count} שורות מ-SAP',
    checking: 'בודק…',
    statusUnavailable: 'סטטוס לא זמין',
    mockData: 'נתוני דמו',
    aiOffline: 'AI לא זמין',
    langEn: 'English',
    langHe: 'עברית'
  }
};

function normalizeLang(lang) {
  if (!lang) return 'en';
  const code = String(lang).toLowerCase().slice(0, 2);
  return code === 'he' ? 'he' : 'en';
}

function containsHebrew(text) {
  return /[\u0590-\u05FF]/.test(String(text || ''));
}

function detectLanguage(message, preferred) {
  if (preferred) return normalizeLang(preferred);
  if (containsHebrew(message)) return 'he';
  return 'en';
}

function resolveLanguage(req, message) {
  const bodyLang = req.body && req.body.lang;
  const queryLang = req.query && req.query.lang;
  const headerLang = req.get('accept-language');
  const preferred =
    bodyLang ||
    queryLang ||
    (headerLang && headerLang.split(',')[0]) ||
    process.env.DEFAULT_LANG;
  return detectLanguage(message, preferred);
}

function t(lang, key, vars = {}) {
  const bucket = STRINGS[normalizeLang(lang)] || STRINGS.en;
  let text = bucket[key] || STRINGS.en[key] || key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

function uiStrings(lang) {
  const code = normalizeLang(lang);
  const keys = [
    'title',
    'subtitle',
    'welcome',
    'placeholder',
    'send',
    'you',
    'agent',
    'error',
    'rowsFromSap',
    'checking',
    'statusUnavailable',
    'mockData',
    'aiOffline',
    'langEn',
    'langHe'
  ];
  return Object.fromEntries(keys.map((key) => [key, t(code, key)]));
}

module.exports = {
  normalizeLang,
  containsHebrew,
  detectLanguage,
  resolveLanguage,
  t,
  uiStrings
};
