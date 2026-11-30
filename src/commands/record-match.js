import {
  ApplicationIntegrationType,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";

import {
  ERROR_CODES,
  MATCH_RESULT_CHOICES,
  matchResultLabel,
  tournamentService,
} from "../core/tournaments.js";

export const data = new SlashCommandBuilder()
  .setName("record_match")
  .setDescription("Registra o resultado entre dois jogadores em um torneio")
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild)
  .addStringOption((option) =>
    option
      .setName("player1")
      .setDescription("Primeiro jogador")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("player2")
      .setDescription("Segundo jogador")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("resultado")
      .setDescription("Resultado da partida")
      .setRequired(true)
      .addChoices(
        { name: "Vitória jogador1", value: "1" },
        { name: "Vitória jogador2", value: "2" },
        { name: "Empate", value: "draw" },
      ),
  )
  .addStringOption((option) =>
    option
      .setName("torneio")
      .setDescription("Nome do torneio")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(false),
  );

const errorMessages = new Map([
  [ERROR_CODES.NO_ACTIVE, " Não há torneio ativo nem foi especificado um."],
  [ERROR_CODES.TOURNAMENT_NOT_FOUND, " Esse torneio não existe."],
  [
    ERROR_CODES.PLAYER_NOT_FOUND,
    " Ambos os jogadores precisam estar cadastrados no torneio.",
  ],
  [
    ERROR_CODES.SAME_PLAYER,
    " Um jogador não pode disputar uma partida contra si mesmo.",
  ],
]);

export async function execute(interaction) {
  const player1 = interaction.options.getString("player1", true);
  const player2 = interaction.options.getString("player2", true);
  const result = interaction.options.getString("resultado", true);
  const tournament = interaction.options.getString("torneio");

  const outcome = await tournamentService.recordMatch({
    player1,
    player2,
    result,
    tournament,
  });

  if (!outcome.ok) {
    const content = errorMessages.get(outcome.code) ?? ` ${outcome.message}`;

    await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply(
    ` Resultado registrado em **${outcome.tournament}**: **${player1}** vs **${player2}** → ${matchResultLabel(result)}`,
  );
}
