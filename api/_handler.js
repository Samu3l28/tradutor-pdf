// Adaptador comum das funções da Vercel (arquivos com "_" na frente não viram rotas).
const { handleDeepl } = require('../lib/deepl');

module.exports = (action) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST.' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body || '{}'); } catch { res.status(400).json({ error: 'JSON inválido' }); return; }
  }
  const r = await handleDeepl(action, body);
  res.status(r.status).json(r.json);
};
