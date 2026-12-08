// Ponte com a API do DeepL, usada pelas funções da Vercel (api/) e pelo servidor local (server.js).
// A chave vem do navegador a cada pedido e não é gravada em lugar nenhum.

const DEEPL_SOURCES = new Set(['AR', 'BG', 'CS', 'DA', 'DE', 'EL', 'EN', 'ES', 'ET', 'FI', 'FR', 'HU', 'ID', 'IT',
  'JA', 'KO', 'LT', 'LV', 'NB', 'NL', 'PL', 'PT', 'RO', 'RU', 'SK', 'SL', 'SV', 'TR', 'UK', 'ZH']);

const DEEPL_ERRORS = {
  403: 'Chave do DeepL inválida. Confira se copiou a chave inteira.',
  456: 'A cota mensal do DeepL acabou.',
  429: 'O DeepL pediu uma pausa (muitos pedidos seguidos).',
};

// Chaves da conta gratuita terminam em ":fx" e usam outro endereço.
const deeplBase = (key) => (/:fx$/.test(key) ? 'https://api-free.deepl.com' : 'https://api.deepl.com');

async function deeplCall(key, path, body) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const res = await fetch(deeplBase(key) + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    let data = {};
    try { data = JSON.parse(await res.text()); } catch { /* resposta sem JSON */ }
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

const fail = (status, data) => ({
  status,
  json: { error: DEEPL_ERRORS[status] || (data && data.message) || `O DeepL respondeu ${status}` },
});

// action: 'usage' | 'translate'. Devolve { status, json }.
async function handleDeepl(action, body) {
  body = body || {};
  const key = typeof body.key === 'string' ? body.key.trim() : '';
  if (!key || key.length > 200) return { status: 403, json: { error: DEEPL_ERRORS[403] } };

  try {
    if (action === 'usage') {
      const r = await deeplCall(key, '/v2/usage');
      if (r.status !== 200) return fail(r.status, r.data);
      return { status: 200, json: { used: r.data.character_count, limit: r.data.character_limit } };
    }

    const texts = Array.isArray(body.texts) ? body.texts.filter((t) => typeof t === 'string') : [];
    if (!texts.length || texts.length > 50) return { status: 400, json: { error: 'Envie de 1 a 50 textos por pedido.' } };
    if (texts.reduce((s, t) => s + t.length, 0) > 60000) return { status: 400, json: { error: 'Textos grandes demais para um pedido.' } };
    const payload = { text: texts, target_lang: 'PT-BR' };
    const src = String(body.source || '').toUpperCase();
    if (DEEPL_SOURCES.has(src)) payload.source_lang = src;
    const r = await deeplCall(key, '/v2/translate', payload);
    if (r.status !== 200) return fail(r.status, r.data);
    return { status: 200, json: { translations: (r.data.translations || []).map((t) => t.text) } };
  } catch (e) {
    const error = e.name === 'AbortError' ? 'O DeepL demorou demais para responder.' : 'Não foi possível falar com o DeepL.';
    return { status: 502, json: { error } };
  }
}

module.exports = { handleDeepl };
