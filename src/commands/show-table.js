import {
  ApplicationIntegrationType,
  AttachmentBuilder,
  InteractionContextType,
  MessageFlags,
  SlashCommandBuilder,
} from "discord.js";

import { ERROR_CODES, tournamentService } from "../core/tournaments.js";
import { formatTable } from "../utils/table.js";

export const data = new SlashCommandBuilder()
  .setName("show_table")
  .setDescription("Mostra a tabela de um torneio (padrão: ativo)")
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .setContexts(InteractionContextType.Guild)
  .addStringOption((option) =>
    option
      .setName("name")
      .setDescription("Nome do torneio")
      .setMinLength(1)
      .setMaxLength(100)
      .setRequired(false),
  );

const errorMessages = new Map([
  [
    ERROR_CODES.NO_ACTIVE,
    " Não há torneio ativo nem nome especificado.",
  ],
  [ERROR_CODES.TOURNAMENT_NOT_FOUND, " Esse torneio não existe."],
]);

export async function execute(interaction) {
  const tournament = interaction.options.getString("name");

  const outcome = await tournamentService.getTable({ tournament });

  if (!outcome.ok) {
    const content =
      outcome.code === ERROR_CODES.EMPTY_TOURNAMENT
        ? ` O torneio **${outcome.tournament}** ainda não tem jogadores.`
        : (errorMessages.get(outcome.code) ?? ` ${outcome.message}`);

    await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    return;
  }

  const table = formatTable(
    ["Pos", "Jogador", "J", "V", "E", "D", "Pts", "Win %", "Win % Ponderada"],
    outcome.standings.map((row) => [
      row.position,
      row.name,
      row.played,
      row.wins,
      row.draws,
      row.losses,
      row.points,
      `${row.winPercentage.toFixed(2)}%`,
      `${row.weightedWinPercentage.toFixed(2)}%`,
    ]),
  );
  const codeBlockSafeTable = table.replaceAll("```", "``\u200b`");
  const message = `**Tabela: ${outcome.tournament}**\n\`\`\`${codeBlockSafeTable}\`\`\``;

  if (message.length <= 2_000) {
    await interaction.reply(message);
    return;
  }

  const attachment = new AttachmentBuilder(
    Buffer.from(`Tabela: ${outcome.tournament}\n\n${table}\n`, "utf8"),
    { name: "tabela.txt" },
  );
  await interaction.reply({
    content: "A tabela completa está no arquivo anexado.",
    files: [attachment],
  });
}
