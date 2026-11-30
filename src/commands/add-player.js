import {
  ApplicationIntegrationType,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";

import { ERROR_CODES, tournamentService } from "../core/tournaments.js";

export const data = new SlashCommandBuilder()
  .setName("add_player")
  .setDescription("Adiciona um jogador a um torneio (padrão: ativo)")
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild)
  .addStringOption((option) =>
    option
      .setName("nome")
      .setDescription("Nome do jogador")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(true),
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
  [ERROR_CODES.DUPLICATE_PLAYER, " Jogador já cadastrado."],
]);

export async function execute(interaction) {
  const name = interaction.options.getString("nome", true);
  const tournament = interaction.options.getString("torneio");

  const outcome = await tournamentService.addPlayer({ name, tournament });

  if (!outcome.ok) {
    const content = errorMessages.get(outcome.code) ?? ` ${outcome.message}`;

    await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply(
    ` Jogador **${name}** adicionado ao torneio **${outcome.tournament}**.`,
  );
}
