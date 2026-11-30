import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { createJsonStore } from "../src/data/json-store.js";
import {
    createTournamentService,
    ERROR_CODES,
    TOURNAMENT_TYPE_CHOICES,
} from "../src/core/tournaments.js";

async function createIsolatedService(t) {
    const directory = await mkdtemp(path.join(os.tmpdir(), "core-service-test-"));
    const dataFile = path.join(directory, "tournaments.json");

    t.after(() => rm(directory, { recursive: true, force: true }));

    return {
        service: createTournamentService(createJsonStore(dataFile)),
        readPersisted: () => readFile(dataFile, "utf8").then(JSON.parse),
    };
}

test("createTournament rejects names and types outside the documented rules", async (t) => {
    const { service } = await createIsolatedService(t);

    assert.equal(
        (await service.createTournament({ name: "", type: "pontos_corridos" })).code,
        ERROR_CODES.INVALID_NAME,
    );
    assert.equal(
        (await service.createTournament({ name: "a".repeat(101), type: "suico" }))
            .code,
        ERROR_CODES.INVALID_NAME,
    );
    assert.equal(
        (await service.createTournament({ name: "Copa", type: "liga" })).code,
        ERROR_CODES.INVALID_TYPE,
    );

    const created = await service.createTournament({
        name: "Copa",
        type: "pontos_corridos",
    });
    assert.deepEqual(created, {
        ok: true,
        name: "Copa",
        type: "pontos_corridos",
        active: true,
    });

    const duplicate = await service.createTournament({
        name: "Copa",
        type: "suico",
    });
    assert.equal(duplicate.code, ERROR_CODES.DUPLICATE_TOURNAMENT);
});

test("the service records a match, scores it and returns ordered standings", async (t) => {
    const { service, readPersisted } = await createIsolatedService(t);

    await service.createTournament({ name: "Copa", type: "pontos_corridos" });
    await service.addPlayer({ name: "Ana" });
    await service.addPlayer({ name: "Bruno" });
    await service.addPlayer({ name: "Carla" });

    const match = await service.recordMatch({
        player1: "Ana",
        player2: "Bruno",
        result: "1",
    });
    assert.deepEqual(match, {
        ok: true,
        tournament: "Copa",
        player1: "Ana",
        player2: "Bruno",
        result: "1",
    });

    const draw = await service.recordMatch({
        player1: "Carla",
        player2: "Bruno",
        result: "draw",
    });
    assert.equal(draw.ok, true);

    const persisted = await readPersisted();
    assert.deepEqual(persisted.tournaments.Copa.players.Ana, {
        wins: 1,
        losses: 0,
        draws: 0,
        played: 1,
        points: 3,
    });
    assert.deepEqual(persisted.tournaments.Copa.matches, [
        { p1: "Ana", p2: "Bruno", result: "1" },
        { p1: "Carla", p2: "Bruno", result: "draw" },
    ]);

    const table = await service.getTable({});
    assert.equal(table.ok, true);
    assert.equal(table.tournament, "Copa");
    assert.equal(table.matches, 2);
    // Pontos, depois vitórias e depois ordem de cadastro (regra de buildStandings).
    assert.deepEqual(
        table.standings.map(({ position, name, points, played }) => ({
            position,
            name,
            points,
            played,
        })),
        [
            { position: 1, name: "Ana", points: 3, played: 1 },
            { position: 2, name: "Bruno", points: 1, played: 2 },
            { position: 3, name: "Carla", points: 1, played: 1 },
        ],
    );
});

test("rejected mutations leave the persisted data untouched", async (t) => {
    const { service, readPersisted } = await createIsolatedService(t);

    await service.createTournament({ name: "Copa", type: "pontos_corridos" });
    await service.addPlayer({ name: "Ana" });
    await service.addPlayer({ name: "Bruno" });
    await service.recordMatch({ player1: "Ana", player2: "Bruno", result: "1" });

    const before = await readPersisted();

    const samePlayer = await service.recordMatch({
        player1: "Ana",
        player2: "Ana",
        result: "draw",
    });
    assert.equal(samePlayer.code, ERROR_CODES.SAME_PLAYER);

    const unknownPlayer = await service.recordMatch({
        player1: "Ana",
        player2: "Zoe",
        result: "2",
    });
    assert.equal(unknownPlayer.code, ERROR_CODES.PLAYER_NOT_FOUND);

    const duplicatePlayer = await service.addPlayer({ name: "Ana" });
    assert.equal(duplicatePlayer.code, ERROR_CODES.DUPLICATE_PLAYER);

    const missingTournament = await service.setActive({ name: "Inexistente" });
    assert.equal(missingTournament.code, ERROR_CODES.TOURNAMENT_NOT_FOUND);

    assert.deepEqual(await readPersisted(), before);
});

test("getTable distinguishes a missing active tournament from an empty one", async (t) => {
    const { service } = await createIsolatedService(t);

    assert.equal((await service.getTable({})).code, ERROR_CODES.NO_ACTIVE);

    await service.createTournament({ name: "Copa", type: "mata_mata" });

    const empty = await service.getTable({});
    assert.equal(empty.code, ERROR_CODES.EMPTY_TOURNAMENT);
    assert.equal(empty.tournament, "Copa");

    const unknown = await service.getTable({ tournament: "Outra" });
    assert.equal(unknown.code, ERROR_CODES.TOURNAMENT_NOT_FOUND);
});

test("setActive and listTournaments expose every created tournament", async (t) => {
    const { service } = await createIsolatedService(t);

    await service.createTournament({ name: "Copa", type: "suico" });
    await service.createTournament({ name: "Liga", type: "fase_de_grupos" });

    const listed = await service.listTournaments();
    assert.deepEqual(listed, {
        ok: true,
        active: "Liga",
        tournaments: ["Copa", "Liga"],
    });

    assert.deepEqual(await service.setActive({ name: "Copa" }), {
        ok: true,
        active: "Copa",
    });

    const table = await service.getTable({});
    assert.equal(table.code, ERROR_CODES.EMPTY_TOURNAMENT);
    assert.equal(table.tournament, "Copa");
});

test("every tournament type exposed to the interfaces is accepted by the service", async (t) => {
    const { service } = await createIsolatedService(t);

    for (const { value } of TOURNAMENT_TYPE_CHOICES) {
        const outcome = await service.createTournament({ name: value, type: value });
        assert.equal(outcome.ok, true, `type ${value} should be accepted`);
    }
});