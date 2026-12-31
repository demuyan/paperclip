/**
 * Single source of truth for adapter display metadata.
 *
 * Built-in adapters have entries in `adapterDisplayMap`. External (plugin)
 * adapters get sensible defaults derived from their type string via
 * `getAdapterDisplay()`.
 */
import { t } from "@/i18n";
import type { ComponentType } from "react";
import { agentHarnessName } from "@paperclipai/shared";
import {
  Bot,
  Cloud,
  Code,
  Gem,
  Moon,
  MousePointer2,
  Sparkles,
  Terminal,
  Cpu,
} from "lucide-react";
import { OpenCodeLogoIcon } from "@/components/OpenCodeLogoIcon";
import { pendingAgentSetupDisplayAdapter } from "@/lib/agent-setup-choice";

// ---------------------------------------------------------------------------
// Type suffix parsing
// ---------------------------------------------------------------------------

// Suffixes stripped from type ids when deriving a human-readable label for
// unknown (plugin) adapter types. "_local" is a legacy qualifier from before
// first-class Environments and is never displayed; "_gateway" is re-appended
// as " (gateway)" to disambiguate gateway variants. Known adapters in
// `adapterDisplayMap` have final labels and never get a derived suffix.
const STRIPPED_TYPE_SUFFIXES = ["_local", "_gateway"] as const;

const DISPLAY_SUFFIXES: Record<string, string> = {
  _gateway: "gateway",
};

function getTypeSuffix(type: string): string | null {
  for (const [suffix, mode] of Object.entries(DISPLAY_SUFFIXES)) {
    if (type.endsWith(suffix)) return mode;
  }
  return null;
}

function withSuffix(label: string, suffix: string | null): string {
  return suffix ? `${label} (${suffix})` : label;
}

// ---------------------------------------------------------------------------
// Display metadata per adapter type
// ---------------------------------------------------------------------------

export interface AdapterDisplayInfo {
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  recommended?: boolean;
  comingSoon?: boolean;
  disabledLabel?: string;
  experimental?: boolean;
  hideFromVisualSelection?: boolean;
}

const adapterDisplayMap: Record<string, AdapterDisplayInfo> = {
  antigravity_runtime: { label: "Google Antigravity", get description() { return t("setupFlow.display.antigravityRuntime"); }, icon: Gem, hideFromVisualSelection: true },
  copilot_runtime: { label: "GitHub Copilot", get description() { return t("setupFlow.display.copilotRuntime"); }, icon: Code, hideFromVisualSelection: true },
  kimi_runtime: { label: "Kimi Code (Runner)", get description() { return t("setupFlow.display.kimiRuntime"); }, icon: Moon, hideFromVisualSelection: true },
  acpx_local: {
    get label() { return t("setupFlow.display.acpxLabel"); },
    get description() { return t("setupFlow.display.acpx"); },
    icon: Bot,
    comingSoon: true,
    get disabledLabel() { return t("setupFlow.display.acpxDisabled"); },
    hideFromVisualSelection: true,
  },
  claude_local: {
    label: "Claude Code",
    get description() { return t("setupFlow.display.claude"); },
    icon: Sparkles,
    recommended: true,
  },
  codex_local: {
    label: "Codex",
    get description() { return t("setupFlow.display.codex"); },
    icon: Code,
    recommended: true,
  },
  paperclip_runner: {
    label: "Paperclip Runner",
    get description() { return t("setupFlow.display.paperclipRunner"); },
    icon: Cpu,
    experimental: true,
  },
  gemini_local: {
    label: "Gemini CLI",
    get description() { return t("setupFlow.display.gemini"); },
    icon: Gem,
  },
  grok_local: {
    label: "Grok Build",
    get description() { return t("setupFlow.display.grok"); },
    icon: Bot,
  },
  kimi_local: {
    label: "Kimi Code",
    get description() { return t("setupFlow.display.kimi"); },
    icon: Moon,
  },
  hermes_gateway: {
    label: "Hermes Gateway",
    get description() { return t("setupFlow.display.hermesGateway"); },
    icon: Bot,
    hideFromVisualSelection: true,
  },
  hermes_local: {
    label: "Hermes",
    get description() { return t("setupFlow.display.hermes"); },
    icon: Bot,
  },
  opencode_local: {
    label: "OpenCode",
    get description() { return t("setupFlow.display.opencode"); },
    icon: OpenCodeLogoIcon,
  },
  pi_local: {
    label: "Pi",
    get description() { return t("setupFlow.display.pi"); },
    icon: Terminal,
  },
  cursor: {
    label: "Cursor",
    get description() { return t("setupFlow.display.cursor"); },
    icon: MousePointer2,
  },
  // Display-only choice: persisted as paperclip_runner with provider openai_dot.
  azure_foundry: {
    label: "Microsoft Foundry",
    get description() { return t("setupFlow.display.azureFoundry"); },
    icon: Cloud,
  },
  grok_bot: { label: "Grok Bot", experimental: true, icon: Bot, get description() { return t("setupFlow.display.grokBot"); } },
  openai_dot: {
    label: "OpenAI Dot",
    get description() { return t("setupFlow.display.openaiDot"); },
    icon: Bot,
    experimental: true,
  },
  muse: {
    get label() { return t("setupFlow.display.museLabel"); },
    get description() { return t("setupFlow.display.muse"); },
    icon: Bot,
    experimental: true,
  },
  cursor_cloud: {
    label: "Cursor Cloud",
    get description() { return t("setupFlow.display.cursorCloud"); },
    icon: MousePointer2,
  },
  openclaw_gateway: {
    label: "OpenClaw Gateway",
    get description() { return t("setupFlow.display.openclawGateway"); },
    icon: Bot,
    comingSoon: true,
    get disabledLabel() { return t("setupFlow.display.openclawGatewayDisabled"); },
    hideFromVisualSelection: true,
  },
  process: {
    get label() { return t("loc.g00.process"); },
    get description() { return t("setupFlow.display.process"); },
    icon: Cpu,
    comingSoon: true,
  },
  http: {
    label: "HTTP",
    get description() { return t("setupFlow.display.http"); },
    icon: Cpu,
    comingSoon: true,
  },
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function humanizeType(type: string): string {
  // Strip known type suffixes so "droid_local" → "Droid", not "Droid Local"
  let base = type;
  for (const suffix of STRIPPED_TYPE_SUFFIXES) {
    if (base.endsWith(suffix)) {
      base = base.slice(0, -suffix.length);
      break;
    }
  }
  return base.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getAdapterLabel(type: string): string {
  // Known labels are final — only unknown (plugin) types get a derived
  // suffix, so labels like "OpenClaw Gateway" don't become
  // "OpenClaw Gateway (gateway)".
  const known = adapterDisplayMap[type];
  if (known) return known.label;
  return withSuffix(humanizeType(type), getTypeSuffix(type));
}

export function getAdapterLabels(): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const [type, info] of Object.entries(adapterDisplayMap)) {
    labels[type] = info.label;
  }
  return labels;
}

export function getAdapterDisplay(type: string): AdapterDisplayInfo {
  const known = adapterDisplayMap[type];
  if (known) return known;

  const suffix = getTypeSuffix(type);
  const label = withSuffix(humanizeType(type), suffix);
  return {
    label,
    description: suffix ? t("setupFlow.display.externalWithSuffix", { suffix }) : t("setupFlow.display.external"),
    icon: Cpu,
  };
}

export function agentDisplayAdapterType(agent: { adapterType: string; adapterConfig: Record<string, unknown>; pauseReason?: unknown; metadata?: unknown }): string {
  const pendingSetup = pendingAgentSetupDisplayAdapter(agent);
  if (pendingSetup) return pendingSetup;
  if (agent.adapterType !== "paperclip_runner") return agent.adapterType;
  const config = agent.adapterConfig ?? {};
  if (
    config.provider === "openai_dot" ||
    config.provider === "grok_bot" ||
    config.provider === "muse" ||
    config.provider === "azure_foundry"
  ) {
    return config.provider;
  }
  const harness = agentHarnessName(agent.adapterType, config);
  return [
    "codex_local",
    "claude_local",
    "opencode_local",
    "pi_local",
    "grok_local",
    "kimi_local",
    "cursor",
    "cursor_cloud",
    "antigravity_runtime",
    "copilot_runtime",
  ].includes(harness) ? harness : agent.adapterType;
}

export function isKnownAdapterType(type: string): boolean {
  return type in adapterDisplayMap;
}
