import { store as defaultStore } from "../data/json-store.js";
import { buildStandings } from "../domain/standings.js";

/**
 * Regras de negócio dos torneios, independentes de qualquer interface.
 *
 * Os comandos do Discord e a interface desktop chamam este módulo; nenhum dos
 * dois reimplementa validação, pontuação ou persistência. As respostas são
 * discriminadas por `ok` e `code`, para que cada interface escolha como
 * apresentar o resultado.
 */

export const TOURNAMENT_TYPE_CHOICES = Object.freeze([
    Object.freeze({ value: "pontos_corridos", label: "Pontos Corridos" }),
    Object.freeze({ value: "fase_de_grupos", label: "Fase de Grupos" }),
    Object.freeze({ value: "suico", label: "Suíço" }),
    Object.freeze({ value: "mata_mata", label: "Mata-mata" }),
]);

export const MATCH_RESULT_CHOICES = Object.freeze([
    Object.freeze({ value: "1", label: "Vitória jogador 1" }),
    Object.freeze({ value: "2", label: "Vitória jogador 2" }),
    Object.freeze({ value: "draw", label: "Empate" }),
]);

const typeLabels = new Map(
    TOURNAMENT_TYPE_CHOICES.map(({ value, label }) => [value, label]),
);
const resultLabels = new Map(
    MATCH_RESULT_CHOICES.map(({ value, label }) => [value, label]),
);

export function tournamentTypeLabel(type) {
    return typeLabels.get(type) ?? type;
}

export function matchResultLabel(result) {
    return resultLabels.get(result) ?? result;
}

export const ERROR_CODES = Object.freeze({
    INVALID_NAME: "INVALID_NAME",
    INVALID_TYPE: "INVALID_TYPE",
    INVALID_RESULT: "INVALID_RESULT",
    NO_ACTIVE: "NO_ACTIVE",
    TOURNAMENT_NOT_FOUND: "TOURNAMENT_NOT_FOUND",
    DUPLICATE_TOURNAMENT: "DUPLICATE_TOURNAMENT",
    DUPLICATE_PLAYER: "DUPLICATE_PLAYER",
    PLAYER_NOT_FOUND: "PLAYER_NOT_FOUND",
    SAME_PLAYER: "SAME_PLAYER",
    EMPTY_TOURNAMENT: "EMPTY_TOURNAMENT",
});

const ERROR_MESSAGES = Object.freeze({
    [ERROR_CODES.INVALID_NAME]: "O nome deve ter entre 1 e 100 caracteres.",
    [ERROR_CODES.INVALID_TYPE]: "Tipo de torneio inválido.",
    [ERROR_CODES.INVALID_RESULT]: "Resultado de partida inválido.",
    [ERROR_CODES.NO_ACTIVE]: "Não há torneio ativo nem foi especificado um.",
    [ERROR_CODES.TOURNAMENT_NOT_FOUND]: "Esse torneio não existe.",
    [ERROR_CODES.DUPLICATE_TOURNAMENT]: "Já existe um torneio com esse nome.",
    [ERROR_CODES.DUPLICATE_PLAYER]: "Jogador já cadastrado.",
    [ERROR_CODES.PLAYER_NOT_FOUND]:
        "Ambos os jogadores precisam estar cadastrados no torneio.",
    [ERROR_CODES.SAME_PLAYER]:
        "Um jogador não pode disputar uma partida contra si mesmo.",
    [ERROR_CODES.EMPTY_TOURNAMENT]: "Esse torneio ainda não tem jogadores.",
});

function fail(code) {
    return { ok: false, code, message: ERROR_MESSAGES[code] };
}

/** Mesma faixa aceita pelas opções de texto dos slash commands. */
function isValidName(value) {
    return typeof value === "string" && value.length >= 1 && value.length <= 100;
}

function defineOwn(target, key, value) {
    Object.defineProperty(target, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
    });
}

function emptyPlayerStats() {
    return { wins: 0, losses: 0, draws: 0, played: 0, points: 0 };
}

export function createTournamentService(store) {
    if (
        !store ||
        typeof store.load !== "function" ||
        typeof store.update !== "function"
    ) {
        throw new TypeError("store must provide load() and update()");
    }

    return Object.freeze({
        getState() {
            return store.load();
        },

        async listTournaments() {
            const state = await store.load();

            return {
                ok: true,
                active: state.active,
                tournaments: Object.keys(state.tournaments),
            };
        },

        async createTournament({ name, type } = {}) {
            if (!isValidName(name)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }
            if (!typeLabels.has(type)) {
                return fail(ERROR_CODES.INVALID_TYPE);
            }

            let result;

            await store.update((state) => {
                if (Object.hasOwn(state.tournaments, name)) {
                    result = fail(ERROR_CODES.DUPLICATE_TOURNAMENT);
                    return;
                }

                defineOwn(state.tournaments, name, { type, players: {}, matches: [] });
                state.active = name;
                result = { ok: true, name, type, active: true };
            });

            return result;
        },

        async addPlayer({ name, tournament } = {}) {
            if (!isValidName(name)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }
            if (tournament != null && !isValidName(tournament)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }

            let result;

            await store.update((state) => {
                const active = tournament || state.active;

                if (!active) {
                    result = fail(ERROR_CODES.NO_ACTIVE);
                    return;
                }
                if (!Object.hasOwn(state.tournaments, active)) {
                    result = fail(ERROR_CODES.TOURNAMENT_NOT_FOUND);
                    return;
                }

                const { players } = state.tournaments[active];

                if (Object.hasOwn(players, name)) {
                    result = fail(ERROR_CODES.DUPLICATE_PLAYER);
                    return;
                }

                defineOwn(players, name, emptyPlayerStats());
                result = { ok: true, player: name, tournament: active };
            });

            return result;
        },

        async recordMatch({ player1, player2, result, tournament } = {}) {
            if (!isValidName(player1) || !isValidName(player2)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }
            if (tournament != null && !isValidName(tournament)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }
            if (!resultLabels.has(result)) {
                return fail(ERROR_CODES.INVALID_RESULT);
            }

            let outcome;

            await store.update((state) => {
                const active = tournament || state.active;

                if (!active) {
                    outcome = fail(ERROR_CODES.NO_ACTIVE);
                    return;
                }
                if (!Object.hasOwn(state.tournaments, active)) {
                    outcome = fail(ERROR_CODES.TOURNAMENT_NOT_FOUND);
                    return;
                }

                const current = state.tournaments[active];
                const { players } = current;

                if (
                    !Object.hasOwn(players, player1) ||
                    !Object.hasOwn(players, player2)
                ) {
                    outcome = fail(ERROR_CODES.PLAYER_NOT_FOUND);
                    return;
                }
                if (player1 === player2) {
                    outcome = fail(ERROR_CODES.SAME_PLAYER);
                    return;
                }

                const first = players[player1];
                const second = players[player2];
                first.played += 1;
                second.played += 1;

                if (result === "1") {
                    first.wins += 1;
                    second.losses += 1;
                    first.points += 3;
                } else if (result === "2") {
                    second.wins += 1;
                    first.losses += 1;
                    second.points += 3;
                } else {
                    first.draws += 1;
                    second.draws += 1;
                    first.points += 1;
                    second.points += 1;
                }

                current.matches.push({ p1: player1, p2: player2, result });
                outcome = { ok: true, tournament: active, player1, player2, result };
            });

            return outcome;
        },

        async setActive({ name } = {}) {
            if (!isValidName(name)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }

            let outcome;

            await store.update((state) => {
                if (!Object.hasOwn(state.tournaments, name)) {
                    outcome = fail(ERROR_CODES.TOURNAMENT_NOT_FOUND);
                    return;
                }

                state.active = name;
                outcome = { ok: true, active: name };
            });

            return outcome;
        },

        async getTable({ tournament } = {}) {
            if (tournament != null && !isValidName(tournament)) {
                return fail(ERROR_CODES.INVALID_NAME);
            }

            const state = await store.load();
            const active = tournament || state.active;

            if (!active) {
                return fail(ERROR_CODES.NO_ACTIVE);
            }
            if (!Object.hasOwn(state.tournaments, active)) {
                return fail(ERROR_CODES.TOURNAMENT_NOT_FOUND);
            }

            const { players, matches, type } = state.tournaments[active];

            if (Object.keys(players).length === 0) {
                return {
                    ...fail(ERROR_CODES.EMPTY_TOURNAMENT),
                    tournament: active,
                };
            }

            return {
                ok: true,
                tournament: active,
                type,
                matches: matches.length,
                standings: buildStandings(players),
            };
        },
    });
}

export const tournamentService = createTournamentService(defaultStore);