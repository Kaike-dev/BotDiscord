import {
  ApplicationIntegrationType,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";

import { ERROR_CODES, tournamentService } from "../core/tournaments.js";

export const data = new SlashCommandBuilder()
  .setName("set_active")
  .setDescription("Define qual torneio será usado como ativo")
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild)
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("Nome do torneio")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(true),
  );

export async function execute(interaction) {
  const name = interaction.options.getString("name", true);

  const outcome = await tournamentService.setActive({ name });

  if (!outcome.ok) {
    const content =
      outcome.code === ERROR_CODES.TOURNAMENT_NOT_FOUND
        ? " Não existe torneio com esse nome."
        : ` ${outcome.message}`;

    await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply(` O torneio ativo agora é **${name}**.`);
}
