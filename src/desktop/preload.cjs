const { contextBridge, ipcRenderer } = require("electron");

/**
 * Única ponte entre a tela e o processo principal: sem acesso a Node, sem
 * acesso ao sistema de arquivos, apenas os canais explicitamente listados.
 */
contextBridge.exposeInMainWorld("torneios", {
    list: () => ipcRenderer.invoke("tournaments:list"),
    table: (request) => ipcRenderer.invoke("tournaments:table", request),
    createTournament: (request) =>
        ipcRenderer.invoke("tournaments:create", request),
    addPlayer: (request) => ipcRenderer.invoke("tournaments:addPlayer", request),
    recordMatch: (request) =>
        ipcRenderer.invoke("tournaments:recordMatch", request),
    setActive: (request) => ipcRenderer.invoke("tournaments:setActive", request),
    options: () => ipcRenderer.invoke("tournaments:options"),
});