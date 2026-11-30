const bridge = globalThis.torneios;

const elements = {
    activeBadge: document.querySelector("#active-badge"),
    activeSelect: document.querySelector("#active-select"),
    contentMeta: document.querySelector("#content-meta"),
    errorBox: document.querySelector("#error-box"),
    footnote: document.querySelector("#footnote"),
    list: document.querySelector("#tournament-list"),
    player1Select: document.querySelector("#player1-select"),
    player2Select: document.querySelector("#player2-select"),
    resultSelect: document.querySelector("#result-select"),
    standingsBody: document.querySelector("#standings-body"),
    stateEmpty: document.querySelector("#state-empty"),
    stateLoading: document.querySelector("#state-loading"),
    tableWrapper: document.querySelector("#table-wrapper"),
    toast: document.querySelector("#toast"),
    typeSelect: document.querySelector("#type-select"),
};

const viewState = {
    active: null,
    selected: null,
    options: null,
    tournaments: [],
};

let toastTimer;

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

function showToast(message) {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    setVisible(elements.toast, true);
    toastTimer = setTimeout(() => setVisible(elements.toast, false), 3200);
}

function setLoading(loading) {
    setVisible(elements.stateLoading, loading);
}

function percent(value) {
    return `${value.toFixed(2)}%`;
}

function fillSelect(select, values, { placeholder } = {}) {
    const previous = select.value;
    select.replaceChildren();

    if (placeholder) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = placeholder;
        select.append(option);
    }

    for (const { value, label } of values) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.append(option);
    }

    if (values.some(({ value }) => value === previous)) {
        select.value = previous;
    }
}

function renderTournamentList(tournaments) {
    elements.list.replaceChildren();

    for (const name of tournaments) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tournament-list__item";
        button.dataset.tournament = name;
        button.textContent = name;

        if (name === viewState.active) {
            const marker = document.createElement("span");
            marker.className = "tournament-list__marker";
            marker.textContent = "ativo";
            button.append(marker);
        }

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

function syncActionForms(table) {
    const hasTournaments = viewState.tournaments.length > 0;

    for (const form of document.querySelectorAll(".form")) {
        for (const control of form.querySelectorAll("input, select, button")) {
            control.disabled = !hasTournaments;
        }
    }

    if (!hasTournaments) {
        return;
    }

    const players =
        table?.ok && table.standings
            ? table.standings.map(({ name }) => ({ value: name, label: name }))
            : [];

    fillSelect(elements.player1Select, players, {
        placeholder: players.length ? null : "Sem jogadores",
    });
    fillSelect(elements.player2Select, players, {
        placeholder: players.length ? null : "Sem jogadores",
    });
    fillSelect(
        elements.activeSelect,
        viewState.tournaments.map((name) => ({ value: name, label: name })),
    );

    if (viewState.active) {
        elements.activeSelect.value = viewState.active;
    }

    if (players.length > 1 && elements.player2Select.value === elements.player1Select.value) {
        const other = players.find(({ value }) => value !== elements.player1Select.value);
        if (other) {
            elements.player2Select.value = other.value;
        }
    }

    const hasTwoPlayers = players.length > 1;
    elements.player1Select.disabled = !hasTwoPlayers;
    elements.player2Select.disabled = !hasTwoPlayers;
    elements.resultSelect.disabled = !hasTwoPlayers;
    elements.player1Select.form.querySelector("button[type=submit]").disabled =
        !hasTwoPlayers;
}

async function loadTable(tournament) {
    setVisible(elements.tableWrapper, false);
    setVisible(elements.footnote, false);

    const table = await bridge.table(tournament ? { tournament } : {});

    if (!table.ok) {
        elements.contentMeta.textContent = tournament ?? viewState.active ?? "";
        elements.footnote.textContent = table.message;
        setVisible(elements.footnote, true);
        syncActionForms(null);
        return table;
    }

    renderStandings(table);
    setVisible(elements.tableWrapper, true);
    elements.contentMeta.textContent = `${table.tournament} · ${table.matches} partida(s)`;
    elements.footnote.textContent =
        "Critério de desempate: pontos, vitórias e percentual de vitória.";
    setVisible(elements.footnote, true);
    syncActionForms(table);

    return table;
}

async function refresh() {
    const listed = await bridge.list();

    viewState.tournaments = listed.tournaments;
    viewState.active = listed.active;

    renderActiveBadge(listed.active);
    renderTournamentList(listed.tournaments);

    if (
        !viewState.selected ||
        !listed.tournaments.includes(viewState.selected)
    ) {
        viewState.selected = listed.active ?? listed.tournaments[0] ?? null;
    }

    if (viewState.selected) {
        await loadTable(viewState.selected);
    } else {
        setVisible(elements.tableWrapper, false);
        setVisible(elements.footnote, false);
        syncActionForms(null);
    }
}

async function runMutation(operation, successMessage) {
    clearError();

    const outcome = await operation();

    if (!outcome.ok) {
        showError(outcome.message);
        return false;
    }

    showToast(typeof successMessage === "function" ? successMessage(outcome) : successMessage);
    await refresh();
    return true;
}

function trackActivity(task) {
    task.catch((error) => showError(`Não foi possível concluir: ${error.message}`));
}

elements.list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-tournament]");

    if (!button) {
        return;
    }

    viewState.selected = button.dataset.tournament;
    trackActivity(
        refresh().catch((error) => {
            showError(`Não foi possível carregar a tabela: ${error.message}`);
        }),
    );
});

document.querySelector("#refresh-button").addEventListener("click", () => {
    trackActivity(refresh());
});

document.querySelector("#form-tournament").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    trackActivity(
        runMutation(
            () =>
                bridge.createTournament({
                    name: form.elements.name.value,
                    type: form.elements.type.value,
                }),
            (outcome) => `Torneio “${outcome.name}” criado e definido como ativo.`,
        ).then((succeeded) => {
            if (succeeded) {
                form.reset();
            }
        }),
    );
});

document.querySelector("#form-player").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    trackActivity(
        runMutation(
            () =>
                bridge.addPlayer({
                    name: form.elements.name.value,
                    tournament: viewState.selected,
                }),
            (outcome) => `Jogador “${outcome.player}” adicionado a ${outcome.tournament}.`,
        ).then((succeeded) => {
            if (succeeded) {
                form.reset();
            }
        }),
    );
});

document.querySelector("#form-match").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    trackActivity(
        runMutation(
            () =>
                bridge.recordMatch({
                    player1: form.elements.player1.value,
                    player2: form.elements.player2.value,
                    result: form.elements.result.value,
                    tournament: viewState.selected,
                }),
            (outcome) =>
                `Partida registrada: ${outcome.player1} vs ${outcome.player2}.`,
        ),
    );
});

document.querySelector("#form-active").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    trackActivity(
        runMutation(
            () => bridge.setActive({ name: form.elements.name.value }),
            (outcome) => `Torneio ativo agora é “${outcome.active}”.`,
        ),
    );
});

async function start() {
    setLoading(true);
    clearError();

    try {
        const [options] = await Promise.all([bridge.options(), refresh()]);

        viewState.options = options;
        fillSelect(elements.typeSelect, options.tournamentTypes);
        fillSelect(elements.resultSelect, options.matchResults);
        syncActionForms(null);
    } finally {
        setLoading(false);
    }
}

start().catch((error) => {
    setLoading(false);
    showError(`Não foi possível iniciar a interface: ${error.message}`);
});