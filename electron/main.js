// Programa de computador do Tradutor de PDF (Electron).
// Liga o servidor do app só neste computador (127.0.0.1) e abre o app numa janela própria.
// Assim o Google Tradutor e o DeepL funcionam como no site, sem depender da internet para o app em si.
const { app, BrowserWindow, shell, Menu, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs/promises");
const { createAppServer, HOST } = require("../server.js");

// Porta fixa para o navegador interno lembrar a chave do DeepL e o tradutor escolhido entre aberturas.
const PREFERRED_PORT = 47823;

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
let appOrigin = "";

function startServer() {
  return new Promise((resolve, reject) => {
    const server = createAppServer();
    server.once("error", (err) => {
      if (err.code !== "EADDRINUSE") return reject(err);
      // Porta ocupada por outro programa: usa uma livre qualquer.
      const fallback = createAppServer();
      fallback.once("error", reject);
      fallback.listen(0, HOST, () => resolve(fallback.address().port));
    });
    server.listen(PREFERRED_PORT, HOST, () => resolve(server.address().port));
  });
}

function createWindow(port) {
  appOrigin = `http://${HOST}:${port}`;
  win = new BrowserWindow({
    width: 1320, height: 880, minWidth: 420, minHeight: 500,
    title: "Tradutor de PDF",
    backgroundColor: "#0f1311",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });
  Menu.setApplicationMenu(null);
  // Links externos (ex.: site do DeepL) abrem no navegador, não dentro do app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(appOrigin)) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
  win.loadURL(appOrigin + "/");
}

// "Salvar como PDF": gera o PDF direto (no tamanho das páginas originais) e pergunta onde salvar.
ipcMain.handle("save-pdf", async (event, baseName) => {
  const owner = BrowserWindow.fromWebContents(event.sender);
  const safe = String(baseName || "documento").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 150) || "documento";
  const { canceled, filePath } = await dialog.showSaveDialog(owner, {
    title: "Salvar PDF traduzido",
    defaultPath: path.join(app.getPath("documents"), safe + ".pdf"),
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (canceled || !filePath) return { ok: false, canceled: true };
  const data = await event.sender.printToPDF({
    preferCSSPageSize: true,
    printBackground: true,
    margins: { marginType: "none" },
  });
  await fs.writeFile(filePath, data);
  shell.showItemInFolder(filePath);
  return { ok: true, path: filePath };
});

app.on("second-instance", () => {
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});

app.whenReady()
  .then(startServer)
  .then(createWindow)
  .catch((err) => {
    dialog.showErrorBox("Tradutor de PDF", "Não foi possível iniciar o programa:\n" + (err && err.message || err));
    app.quit();
  });

app.on("window-all-closed", () => app.quit());
