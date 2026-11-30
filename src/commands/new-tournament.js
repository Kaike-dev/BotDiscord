import {
  ApplicationIntegrationType,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";

import {
  ERROR_CODES,
  TOURNAMENT_TYPE_CHOICES,
  tournamentService,
  tournamentTypeLabel,
} from "../core/tournaments.js";

export const data = new SlashCommandBuilder()
  .setName("new_tournament")
  .setDescription("Cria um novo torneio e o torna ativo")
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild)
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("Nome do torneio")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(true),
  )
  .addStringOption((option) =>
    option
      .setName("tipo")
      .setDescription("Tipo do torneio")
      .setRequired(true)
      .addChoices(
        ...TOURNAMENT_TYPE_CHOICES.map(({ value, label }) => ({
          name: label,
          value,
        })),
      ),
  );

export async function execute(interaction) {
  const name = interaction.options.getString("name", true);
  const type = interaction.options.getString("tipo", true);

  const outcome = await tournamentService.createTournament({ name, type });

  if (!outcome.ok) {
    const content =
      outcome.code === ERROR_CODES.DUPLICATE_TOURNAMENT
        ? " Já existe um torneio com esse nome."
        : ` ${outcome.message}`;

    await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.reply(
    ` Torneio **${name}** criado e definido como ativo (tipo: ${tournamentTypeLabel(outcome.type)}).`,
  );
}
