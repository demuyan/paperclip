import { t } from "@/i18n";

export const agentRosterColumns = [
  { id: "status", get label() { return t("loc.g58.columnStatus"); } },
  { id: "harness", get label() { return t("loc.g58.columnHarness"); } },
  { id: "model", get label() { return t("loc.g58.columnDefaultModel"); } },
  { id: "connection", get label() { return t("loc.g58.columnConnection"); } },
  { id: "createdBy", get label() { return t("loc.g58.columnCreatedBy"); } },
] as const;

export type AgentRosterColumnId = (typeof agentRosterColumns)[number]["id"];

export const allAgentRosterColumns: readonly AgentRosterColumnId[] = agentRosterColumns.map(
  (column) => column.id,
);

export const defaultAgentRosterColumns: readonly AgentRosterColumnId[] = allAgentRosterColumns;

export function normalizeAgentRosterColumns(
  value: unknown,
  fallback: readonly AgentRosterColumnId[] = defaultAgentRosterColumns,
): AgentRosterColumnId[] {
  if (!Array.isArray(value)) return [...fallback];
  const selected = new Set(
    value.filter((id): id is AgentRosterColumnId =>
      allAgentRosterColumns.includes(id as AgentRosterColumnId),
    ),
  );
  return allAgentRosterColumns.filter((id) => selected.has(id));
}
