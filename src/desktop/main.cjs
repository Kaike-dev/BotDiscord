const path = require("node:path");
const { app, BrowserWindow, ipcMain } = require("electron");

const desktopDirectory = __dirname;
const rendererHtml = path.join(desktopDirectory, "renderer", "index.html");
const preloadScript = path.join(desktopDirectory, "preload.cjs");

/**
 * A interface desktop lê e grava exatamente o mesmo arquivo JSON do bot, para
 * que as duas entradas vejam os mesmos torneios. `DATA_FILE` tem prioridade;
 * fora do empacotamento o padrão é `data/tournaments.json` na raiz do projeto.
 */
function resolveDataFile() {
    if (process.env.DATA_FILE) {
        return path.resolve(process.env.DATA_FILE);
    }

    if (app.isPackaged) {
        return path.join(app.getPath("userData"), "tournaments.json");
    }

    return path.join(desktopDirectory, "..", "..", "data", "tournaments.json");
}

async function createService() {
    // O restante do projeto é ES Modules; o processo principal do Electron é
    // CommonJS, então os módulos de domínio entram por import() dinâmico.
    const [{ createJsonStore }, { createTournamentService }] = await Promise.all([
        import("../data/json-store.js"),
        import("../core/tournaments.js"),
    ]);

    return createTournamentService(createJsonStore(resolveDataFile()));
}

async function loadOptions() {
    const { MATCH_RESULT_CHOICES, TOURNAMENT_TYPE_CHOICES } = await import(
        "../core/tournaments.js"
    );

    return {
        tournamentTypes: TOURNAMENT_TYPE_CHOICES,
        matchResults: MATCH_RESULT_CHOICES,
    };
}

function createWindow() {
    const window = new BrowserWindow({
        width: 1120,
        height: 760,
        minWidth: 880,
        minHeight: 560,
        title: "Torneios",
        backgroundColor: "#101319",
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            preload: preloadScript,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            spellcheck: false,
        },
    });

    window.once("ready-to-show", () => window.show());

    // A janela só pode exibir o HTML local; nada de navegar para a web.
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());

    window.loadFile(rendererHtml);
}

function registerIpcHandlers(service) {
    // Os handlers só repassam o pedido ao serviço: validação, código de erro e
    // mensagem nascem no domínio, nunca duplicados aqui.
    ipcMain.handle("tournaments:list", () => service.listTournaments());
    ipcMain.handle("tournaments:table", (_event, request) =>
        service.getTable(request ?? {}),
    );
    ipcMain.handle("tournaments:create", (_event, request) =>
        service.createTournament(request ?? {}),
    );
    ipcMain.handle("tournaments:addPlayer", (_event, request) =>
        service.addPlayer(request ?? {}),
    );
    ipcMain.handle("tournaments:recordMatch", (_event, request) =>
        service.recordMatch(request ?? {}),
    );
    ipcMain.handle("tournaments:setActive", (_event, request) =>
        service.setActive(request ?? {}),
    );
    ipcMain.handle("tournaments:options", () => loadOptions());
}

app.whenReady().then(async () => {
    const service = await createService();

    registerIpcHandlers(service);
    createWindow();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});