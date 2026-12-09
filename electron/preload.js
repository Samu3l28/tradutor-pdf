// Ponte mínima entre a página e o programa: só o "Salvar como PDF".
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  savePdf: (baseName) => ipcRenderer.invoke("save-pdf", baseName),
});
