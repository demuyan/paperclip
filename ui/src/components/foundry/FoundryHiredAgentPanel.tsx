import {
  buildMicrosoftFoundryPortalUrl,
  sanitizeMicrosoftFoundryPortalUrl,
  type MicrosoftFoundryProtocol,
} from "@paperclipai/shared";
import { Cloud, ExternalLink } from "lucide-react";
import { t } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleSwitch } from "@/components/ui/toggle-switch";

export interface FoundryHiredAgentPanelProps {
  foundryAgentName: string;
  foundryAgentVersion: string | null;
  foundryProtocol: MicrosoftFoundryProtocol;
  enablePaperclipMcp: boolean;
  maxEstimatedSessionCostUsd: number;
  companyContextInstructions: string;
  foundryPortalUrl: string | null;
  projectEndpoint?: string | null;
  onChangeProtocol: (protocol: MicrosoftFoundryProtocol) => void;
  onChangeEnablePaperclipMcp: (enabled: boolean) => void;
  onChangeMaxSessionCostUsd: (usd: number) => void;
  onChangeCompanyContextInstructions: (text: string) => void;
}

/**
 * Honest settings surface for custom agents hired from Microsoft Foundry.
 * Replaces inert Paperclip Model / Harness pickers with the controls that
 * actually apply to a remote Foundry Hosted Agent container.
 */
export function FoundryHiredAgentPanel({
  foundryAgentName,
  foundryAgentVersion,
  foundryProtocol,
  enablePaperclipMcp,
  maxEstimatedSessionCostUsd,
  companyContextInstructions,
  foundryPortalUrl,
  projectEndpoint,
  onChangeProtocol,
  onChangeEnablePaperclipMcp,
  onChangeMaxSessionCostUsd,
  onChangeCompanyContextInstructions,
}: FoundryHiredAgentPanelProps) {
  const fallbackPortalUrl = projectEndpoint
    ? buildMicrosoftFoundryPortalUrl({
        projectEndpoint,
        agentName: foundryAgentName,
      })
    : "https://ai.azure.com";
  const resolvedPortalUrl = sanitizeMicrosoftFoundryPortalUrl(
    foundryPortalUrl,
    fallbackPortalUrl,
  );

  return (
    <div
      data-testid="foundry-hired-agent-panel"
      className="space-y-4 rounded-lg border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Cloud className="size-3" />
              {t("loc.g17.foundryHostedAgent")}
            </Badge>
            {foundryAgentVersion && (
              <Badge variant="outline" className="font-mono text-xs">
                v{foundryAgentVersion}
              </Badge>
            )}
            <Badge variant="outline" className="text-xs uppercase">
              {foundryProtocol}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("loc.g17.foundryOwnershipBefore")}{" "}
            <span className="font-mono text-foreground">{foundryAgentName}</span>{" "}
            {t("loc.g17.foundryOwnershipAfter")}
          </p>
        </div>

        <Button asChild size="sm" variant="outline">
          <a
            href={resolvedPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline"
          >
            {t("loc.g17.openInMicrosoftFoundry")}
            <ExternalLink className="size-3.5" />
          </a>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="foundry-settings-protocol"
            className="text-xs font-medium text-foreground"
          >
            {t("loc.g17.wireProtocol")}
          </label>
          <Select
            value={foundryProtocol}
            onValueChange={(val) => {
              const nextProto = val as MicrosoftFoundryProtocol;
              onChangeProtocol(nextProto);
              if (nextProto === "a2a" && enablePaperclipMcp) {
                onChangeEnablePaperclipMcp(false);
              }
            }}
          >
            <SelectTrigger id="foundry-settings-protocol" className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="responses">{t("loc.g17.openaiResponsesSse")}</SelectItem>
              <SelectItem value="a2a">{t("loc.g17.a2aV1")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-0 space-y-1">
          <label
            htmlFor="foundry-settings-budget"
            className="text-xs font-medium text-foreground"
          >
            {t("loc.g17.estimatedSessionSpendCeiling")}
          </label>
          <Input
            id="foundry-settings-budget"
            type="number"
            min={0.1}
            max={10000}
            step={0.5}
            value={maxEstimatedSessionCostUsd}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed) && parsed > 0) {
                onChangeMaxSessionCostUsd(parsed);
              }
            }}
          />
        </div>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-md border border-border bg-muted/30 px-3 py-2.5">
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-foreground">
            {t("loc.g17.paperclipMcpTools")}
          </div>
          <p className="text-xs text-muted-foreground">
            {foundryProtocol === "a2a"
              ? t("loc.g17.mcpRequiresResponses")
              : t("loc.g17.mcpToolsDescription")}
          </p>
        </div>
        <ToggleSwitch
          aria-label={t("loc.g17.paperclipMcpTools")}
          disabled={foundryProtocol === "a2a"}
          checked={foundryProtocol === "responses" && enablePaperclipMcp}
          onCheckedChange={onChangeEnablePaperclipMcp}
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="foundry-settings-context"
          className="text-xs font-medium text-foreground"
        >
          {t("loc.g17.companyContextInstructions")}
        </label>
        <textarea
          id="foundry-settings-context"
          rows={3}
          value={companyContextInstructions}
          onChange={(e) => onChangeCompanyContextInstructions(e.target.value)}
          placeholder={t("loc.g17.companyContextPlaceholder")}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
    </div>
  );
}
