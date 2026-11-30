const bridge = globalThis.torneios;

const elements = {
    activeSelect: document.querySelector("#active-select"),
    activeValue: document.querySelector("#active-value"),
    error: document.querySelector("#error"),
    feedback: document.querySelector("#feedback"),
    footnote: document.querySelector("#footnote"),
    navList: document.querySelector("#nav-list"),
    player1Select: document.querySelector("#player1-select"),
    player2Select: document.querySelector("#player2-select"),
    resultSelect: document.querySelector("#result-select"),
    standingsBody: document.querySelector("#standings-body"),
    standingsSub: document.querySelector("#standings-sub"),
    stateEmpty: document.querySelector("#state-empty"),
    stateLoading: document.querySelector("#state-loading"),
    tableCaption: document.querySelector("#table-caption"),
    tableWrap: document.querySelector("#table-wrap"),
    typeSelect: document.querySelector("#type-select"),
};

const state = {
    active: null,
    selected: null,
    tournaments: [],
};

let feedbackTimer;

function toggle(element, visible) {
    element.hidden = !visible;
}

function showError(message) {
    elements.error.textContent = message;
    toggle(elements.error, true);
}

function clearMessages() {
    elements.error.textContent = "";
    toggle(elements.error, false);
    elements.feedback.textContent = "";
    toggle(elements.feedback, false);
}

function showFeedback(message) {
    clearTimeout(feedbackTimer);
    elements.feedback.textContent = message;
    toggle(elements.feedback, true);
    feedbackTimer = setTimeout(() => toggle(elements.feedback, false), 4000);
}

function percent(value) {
    return `${value.toFixed(2)}%`;
}

function fillSelect(select, values) {
    const previous = select.value;
    select.replaceChildren();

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

function renderNav(tournaments) {
    elements.navList.replaceChildren();

    for (const name of tournaments) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "nav__item";
        item.dataset.tournament = name;

        const label = document.createElement("span");
        label.textContent = name;
        item.append(label);

        if (name === state.active) {
            const flag = document.createElement("span");
            flag.className = "nav__flag";
            flag.textContent = "ativo";
            item.append(flag);
        }

        if (name === state.selected) {
            item.classList.add("nav__item--selected");
            item.setAttribute("aria-current", "true");
        }

        elements.navList.append(item);
    }

    toggle(elements.stateEmpty, tournaments.length === 0);
}

function renderActiveStatus(active) {
    elements.activeValue.textContent = active ?? "nenhum";
}

function renderStandings(table) {
    elements.standingsBody.replaceChildren();

    for (const row of table.standings) {
        const tr = document.createElement("tr");

        const cells = [
            { text: row.position, className: "num" },
            { text: row.name, className: "player" },
            { text: row.played, className: "num" },
            { text: row.wins, className: "num" },
            { text: row.draws, className: "num" },
            { text: row.losses, className: "num" },
            { text: row.points, className: "num num--strong" },
            { text: percent(row.winPercentage), className: "num" },
            { text: percent(row.weightedWinPercentage), className: "num" },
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

/** Evita a forma mecanica "0 partida(s)". */
function pluralMatches(count) {
    if (count === 0) {
        return "Nenhuma partida registrada";
    }

    return count === 1 ? "1 partida registrada" : `${count} partidas registradas`;
}

function syncOperations(table) {
    const hasTournaments = state.tournaments.length > 0;

    for (const form of document.querySelectorAll(".op")) {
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

    fillSelect(elements.player1Select, players);
    fillSelect(elements.player2Select, players);
    fillSelect(
        elements.activeSelect,
        state.tournaments.map((name) => ({ value: name, label: name })),
    );

    if (state.active) {
        elements.activeSelect.value = state.active;
    }

    if (
        players.length > 1 &&
        elements.player2Select.value === elements.player1Select.value
    ) {
        const other = players.find(({ value }) => value !== elements.player1Select.value);

        if (other) {
            elements.player2Select.value = other.value;
        }
    }

    const canPlay = players.length > 1;
    elements.player1Select.disabled = !canPlay;
    elements.player2Select.disabled = !canPlay;
    elements.resultSelect.disabled = !canPlay;
    document.querySelector("#form-match button[type=submit]").disabled = !canPlay;
}

async function loadStandings(tournament) {
    toggle(elements.tableWrap, false);
    toggle(elements.footnote, false);

    const table = await bridge.table(tournament ? { tournament } : {});

    if (!table.ok) {
        elements.standingsSub.textContent = tournament ?? state.active ?? "";
        elements.footnote.textContent = table.message;
        toggle(elements.footnote, true);
        syncOperations(null);
        return;
    }

    renderStandings(table);
    elements.tableCaption.textContent = `Classificação de ${table.tournament}`;
    elements.standingsSub.textContent = pluralMatches(table.matches);
    elements.footnote.textContent =
        "Critério de desempate: pontos, vitórias e aproveitamento.";
    toggle(elements.tableWrap, true);
    toggle(elements.footnote, true);
    syncOperations(table);
}

async function refresh() {
    const listed = await bridge.list();

    state.tournaments = listed.tournaments;
    state.active = listed.active;

    renderActiveStatus(listed.active);
    renderNav(listed.tournaments);

    if (!state.selected || !listed.tournaments.includes(state.selected)) {
        state.selected = listed.active ?? listed.tournaments[0] ?? null;
    }

    if (state.selected) {
        await loadStandings(state.selected);
        return;
    }

    elements.standingsSub.textContent = "";
    toggle(elements.tableWrap, false);
    toggle(elements.footnote, false);
    syncOperations(null);
}

async function mutate(operation, successMessage) {
    clearMessages();

    const outcome = await operation();

    if (!outcome.ok) {
        showError(outcome.message);
        return false;
    }

    showFeedback(successMessage(outcome));
    await refresh();
    return true;
}

function run(task) {
    task.catch((error) => showError(`Operação não concluída: ${error.message}`));
}

elements.navList.addEventListener("click", (event) => {
    const item = event.target.closest("button[data-tournament]");

    if (!item) {
        return;
    }

    state.selected = item.dataset.tournament;
    run(
        refresh().catch((error) => {
            showError(`Classificação não carregada: ${error.message}`);
        }),
    );
});

document.querySelector("#refresh").addEventListener("click", () => {
    clearMessages();
    run(refresh());
});

document.querySelector("#form-tournament").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    run(
        mutate(
            () =>
                bridge.createTournament({
                    name: form.elements.name.value,
                    type: form.elements.type.value,
                }),
            (outcome) => `Torneio ${outcome.name} criado e definido como ativo.`,
        ).then((ok) => {
            if (ok) {
                form.reset();
            }
        }),
    );
});

document.querySelector("#form-player").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    run(
        mutate(
            () =>
                bridge.addPlayer({
                    name: form.elements.name.value,
                    tournament: state.selected,
                }),
            (outcome) => `Jogador ${outcome.player} adicionado a ${outcome.tournament}.`,
        ).then((ok) => {
            if (ok) {
                form.reset();
            }
        }),
    );
});

document.querySelector("#form-match").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    run(
        mutate(
            () =>
                bridge.recordMatch({
                    player1: form.elements.player1.value,
                    player2: form.elements.player2.value,
                    result: form.elements.result.value,
                    tournament: state.selected,
                }),
            (outcome) =>
                `Partida registrada em ${outcome.tournament}: ${outcome.player1} contra ${outcome.player2}.`,
        ),
    );
});

document.querySelector("#form-active").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    run(
        mutate(
            () => bridge.setActive({ name: form.elements.name.value }),
            (outcome) => `Torneio ativo definido: ${outcome.active}.`,
        ),
    );
});

async function start() {
    toggle(elements.stateLoading, true);
    clearMessages();

    try {
        const options = await bridge.options();

        fillSelect(elements.typeSelect, options.tournamentTypes);
        fillSelect(elements.resultSelect, options.matchResults);
        await refresh();
    } finally {
        toggle(elements.stateLoading, false);
    }
}

start().catch((error) => {
    toggle(elements.stateLoading, false);
    showError(`Interface não iniciada: ${error.message}`);
});