const bridge = globalThis.torneios;

const elements = {
    activeBadge: document.querySelector("#active-badge"),
    contentMeta: document.querySelector("#content-meta"),
    errorBox: document.querySelector("#error-box"),
    footnote: document.querySelector("#footnote"),
    list: document.querySelector("#tournament-list"),
    standingsBody: document.querySelector("#standings-body"),
    stateEmpty: document.querySelector("#state-empty"),
    stateLoading: document.querySelector("#state-loading"),
    tableWrapper: document.querySelector("#table-wrapper"),
};

const viewState = {
    active: null,
    selected: null,
};

function setVisible(element, visible) {
    element.hidden = !visible;
}

function showError(message) {
    elements.errorBox.textContent = message;
    setVisible(elements.errorBox, true);
}

function clearError() {
    elements.errorBox.textContent = "";
    setVisible(elements.errorBox, false);
}

function setLoading(loading) {
    setVisible(elements.stateLoading, loading);
}

function percent(value) {
    return `${value.toFixed(2)}%`;
}

function renderTournamentList(tournaments) {
    elements.list.replaceChildren();

    for (const name of tournaments) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tournament-list__item";
        button.dataset.tournament = name;
        button.textContent = name;

        if (name === viewState.selected) {
            button.classList.add("tournament-list__item--selected");
            button.setAttribute("aria-current", "true");
        }

        elements.list.append(button);
    }

    const hasTournaments = tournaments.length > 0;
    setVisible(elements.stateEmpty, !hasTournaments);
    elements.contentMeta.textContent = hasTournaments
        ? `${tournaments.length} torneio(s) cadastrado(s)`
        : "";
}

function renderActiveBadge(active) {
    if (!active) {
        elements.activeBadge.textContent = "";
        setVisible(elements.activeBadge, false);
        return;
    }

    elements.activeBadge.textContent = `Ativo: ${active}`;
    setVisible(elements.activeBadge, true);
}

function renderStandings(table) {
    elements.standingsBody.replaceChildren();

    for (const row of table.standings) {
        const tr = document.createElement("tr");

        const cells = [
            { text: row.position, className: "numeric" },
            { text: row.name },
            { text: row.played, className: "numeric" },
            { text: row.wins, className: "numeric" },
            { text: row.draws, className: "numeric" },
            { text: row.losses, className: "numeric" },
            { text: row.points, className: "numeric numeric--strong" },
            { text: percent(row.winPercentage), className: "numeric" },
            { text: percent(row.weightedWinPercentage), className: "numeric" },
        ];

        for (const { text, className } of cells) {
            const td = document.createElement("td");
            td.textContent = String(text);
            if (className) {
                td.className = className;
            }
            tr.append(td);
        }

        elements.standingsBody.append(tr);
    }
}

async function loadTable(tournament) {
    clearError();
    setLoading(true);
    setVisible(elements.tableWrapper, false);
    setVisible(elements.footnote, false);

    const table = await bridge.table(tournament ? { tournament } : {});

    setLoading(false);

    if (!table.ok) {
        elements.contentMeta.textContent = tournament ?? "";
        elements.footnote.textContent = table.message;
        setVisible(elements.footnote, true);
        return;
    }

    renderStandings(table);
    setVisible(elements.tableWrapper, true);
    elements.contentMeta.textContent = `${table.tournament} · ${table.matches} partida(s)`;
    elements.footnote.textContent =
        "Pontos, depois vitórias e depois percentual de vitória.";
    setVisible(elements.footnote, true);
}

async function reload() {
    clearError();
    setLoading(true);

    const listed = await bridge.list();

    setLoading(false);
    renderActiveBadge(listed.active);
    renderTournamentList(listed.tournaments);

    const target =
        viewState.selected ??
        listed.active ??
        listed.tournaments[0] ??
        null;

    viewState.selected = target;

    if (target) {
        await loadTable(target);
    }
}

elements.list.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-tournament]");

    if (!button) {
        return;
    }

    viewState.selected = button.dataset.tournament;
    await reload();
});

document.querySelector("#refresh-button").addEventListener("click", () => {
    reload().catch((error) => {
        setLoading(false);
        showError(`Não foi possível atualizar: ${error.message}`);
    });
});

reload().catch((error) => {
    setLoading(false);
    showError(`Não foi possível carregar os torneios: ${error.message}`);
});