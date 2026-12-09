# Tradutor de PDF → Português (Brasil)

Traduz PDFs para o português do Brasil **mantendo a formatação** (páginas, imagens, fontes, cores).

- **Site publicado:** https://tradutor-pdf-weld.vercel.app
- **Programa para Windows:** baixe grátis no itch.io → https://r4ndom-28.itch.io/tradutor-de-pdf
- As orientações de uso ficam na aba **Como usar** do próprio site.

## Estrutura do projeto
| Arquivo | Para que serve |
|---|---|
| `index.html` | O app inteiro (tela, leitura do PDF, layout, tradução). |
| `lib/deepl.js` | Ponte com a API do DeepL (usada pela Vercel e pelo servidor local). |
| `api/deepl/translate.js`, `api/deepl/usage.js` | Funções da Vercel: `/api/deepl/translate` e `/api/deepl/usage`. |
| `api/health.js` | `/api/health`, só para verificar se está no ar. |
| `vercel.json` | Configuração da Vercel (tempo máximo das funções, cabeçalhos). |
| `server.js` + `iniciar.bat` | Servidor local para testar no computador (faz o mesmo que a Vercel). |
| `electron/main.js`, `electron/preload.js` | Programa de computador (Electron): liga o servidor interno e abre o app numa janela. |
| `build/icon.png`, `build/icon.ico` | Ícone do programa. |
| `.vercel/`, `.env.local` | Ligação com o projeto na Vercel. **Não compartilhe** (já estão no `.gitignore`). |

## Testar no computador
Dê dois cliques em `iniciar.bat` (ou rode `npm run dev`). Abre em http://127.0.0.1:5173.

## Programa para Windows (.exe)
```
npm install
node node_modules/electron/install.js   # baixa o Electron (o npm novo bloqueia esse passo automático)
npm start                               # abre o programa para testar
npm run dist:win                        # gera o instalador e o portátil em release/
```
O programa leva o servidor dentro dele: Google e DeepL funcionam sem depender da Vercel,
e o **Salvar como PDF** gera o arquivo direto, sem a janela de impressão.
Para uma nova versão, aumente `version` no `package.json` e rode `npm run dist:win` de novo.

## Publicar uma nova versão na Vercel
Na pasta do projeto:

```
vercel deploy --prod
```

## Como funciona
- Cada página do PDF é desenhada como imagem **sem o texto** (fundo, figuras, linhas).
- O texto é extraído com posição, fonte, tamanho e cor, traduzido, e colocado por cima no mesmo lugar.
- Páginas digitalizadas passam por OCR (Tesseract.js).
- Tradutores: Google Tradutor (direto do navegador) ou DeepL (pela função `/api/deepl/*`).
- Quedas de conexão: limite de 25 s por pedido e novas tentativas automáticas (até 2 min de espera entre elas).
- O PDF nunca sai do navegador. A chave do DeepL fica no navegador do usuário e só passa pela função
  da Vercel a caminho do DeepL; nada é gravado no servidor.
