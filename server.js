// Servidor local do Tradutor de PDF (para testar no computador, sem a Vercel).
// Escuta só em http://127.0.0.1. Faz o mesmo que o site publicado:
// serve o index.html e responde às rotas /api/deepl/* usando lib/deepl.js.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { handleDeepl } = require('./lib/deepl');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 5173;
const ROOT = __dirname;
const PUBLIC_FILES = new Set(['index.html']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function readJson(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('Pedido grande demais')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new Error('JSON inválido')); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

// Cria o servidor (usado aqui e pelo programa de computador em electron/main.js).
function createAppServer() {
  return http.createServer(handleRequest);
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${HOST}`);

  if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true });
  const m = url.pathname.match(/^\/api\/deepl\/(translate|usage)$/);
  if (m) {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    let body;
    try { body = await readJson(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    const r = await handleDeepl(m[1], body);
    return sendJson(res, r.status, r.json);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  // Só os arquivos públicos do site (o mesmo que a Vercel publica).
  const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  if (!PUBLIC_FILES.has(name)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
    return;
  }
  fs.readFile(path.join(ROOT, name), (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(name)] || 'application/octet-stream' });
    res.end(data);
  });
}

module.exports = { createAppServer, HOST };

// Rodando direto (node server.js / iniciar.bat): sobe o servidor e, com --open, abre o navegador.
if (require.main === module) {
const server = createAppServer();
server.listen(PORT, HOST, () => {
  const address = `http://${HOST}:${PORT}`;
  console.log(`\n  Tradutor de PDF rodando em ${address}`);
  console.log('  (apenas nesta máquina). Feche esta janela ou pressione Ctrl+C para parar.\n');
  if (process.argv.includes('--open')) {
    const cmd = process.platform === 'win32' ? `start "" "${address}"`
      : process.platform === 'darwin' ? `open "${address}"` : `xdg-open "${address}"`;
    exec(cmd);
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`A porta ${PORT} já está em uso. Talvez o app já esteja aberto em http://${HOST}:${PORT}`);
  } else console.error(err);
  process.exit(1);
});
}
