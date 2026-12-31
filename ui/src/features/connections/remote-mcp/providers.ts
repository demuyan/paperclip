import { t } from "@/i18n";

/** Presentation metadata only. Each provider will have its own catalog entry and connection. */
export type RemoteMcpProviderId = "zapier" | "arcade" | "composio" | "executor";

export interface RemoteMcpProvider {
  id: RemoteMcpProviderId;
  name: string;
  description: string;
  instructions: string[];
  setupUrl: string;
  dashboardUrl: string;
  defaultUrl: string;
  placeholder: string;
  urlHelp: string;
  authHelp: string;
  supportsBrowserAuth: boolean;
}

export const remoteMcpProviders: Record<RemoteMcpProviderId, RemoteMcpProvider> = {
  zapier: {
    id: "zapier", name: "Zapier", supportsBrowserAuth: false,
    get description() { return t("loc.g55.providerZapierDescription"); },
    instructions: [
      t("loc.g55.providerZapierInstruction1"),
      t("loc.g55.providerZapierInstruction2"),
      t("loc.g55.providerZapierInstruction3"),
    ],
    setupUrl: "https://docs.zapier.com/mcp/get-started/connect/other",
    dashboardUrl: "https://mcp.zapier.com",
    defaultUrl: "", get placeholder() { return t("loc.g55.providerZapierPlaceholder"); },
    urlHelp: t("loc.g55.providerZapierUrlHelp"),
    get authHelp() { return t("loc.g55.providerZapierAuthHelp"); },
  },
  arcade: {
    id: "arcade", name: "Arcade", supportsBrowserAuth: true,
    get description() { return t("loc.g55.providerArcadeDescription"); },
    instructions: [
      t("loc.g55.providerArcadeInstruction1"),
      t("loc.g55.providerArcadeInstruction2"),
      t("loc.g55.providerArcadeInstruction3"),
    ],
    setupUrl: "https://docs.arcade.dev/en/operate/governance/mcp-gateways",
    dashboardUrl: "https://app.arcade.dev",
    defaultUrl: "", placeholder: "https://api.arcade.dev/mcp/your-gateway",
    get urlHelp() { return t("loc.g55.providerArcadeUrlHelp"); },
    authHelp: t("loc.g55.providerArcadeAuthHelp"),
  },
  composio: {
    id: "composio", name: "Composio", supportsBrowserAuth: true,
    get description() { return t("loc.g55.providerComposioDescription"); },
    instructions: [
      t("loc.g55.providerComposioInstruction1"),
      t("loc.g55.providerComposioInstruction2"),
    ],
    setupUrl: "https://docs.composio.dev/docs/composio-connect",
    dashboardUrl: "https://dashboard.composio.dev",
    defaultUrl: "https://connect.composio.dev/mcp", placeholder: "https://connect.composio.dev/mcp",
    get urlHelp() { return t("loc.g55.providerComposioUrlHelp"); },
    authHelp: t("loc.g55.providerComposioAuthHelp"),
  },
  executor: {
    id: "executor", name: "Executor", supportsBrowserAuth: true,
    get description() { return t("loc.g55.providerExecutorDescription"); },
    instructions: [
      t("loc.g55.providerExecutorInstruction1"),
      t("loc.g55.providerExecutorInstruction2"),
      t("loc.g55.providerExecutorInstruction3"),
    ],
    setupUrl: "https://executor.sh/docs/mcp-proxy",
    dashboardUrl: "https://executor.sh",
    defaultUrl: "", get placeholder() { return t("loc.g55.providerExecutorPlaceholder"); },
    urlHelp: t("loc.g55.providerExecutorUrlHelp"),
    get authHelp() { return t("loc.g55.providerExecutorAuthHelp"); },
  },
};
