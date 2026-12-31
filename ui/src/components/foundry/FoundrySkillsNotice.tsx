import { sanitizeMicrosoftFoundryPortalUrl } from "@paperclipai/shared";
import { Cloud, ExternalLink } from "lucide-react";
import { t } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface FoundrySkillsNoticeProps {
  foundryAgentName: string;
  foundryPortalUrl?: string | null;
}

/**
 * Shown on the Skills tab for hired Microsoft Foundry agents instead of the
 * inert Paperclip Skills assignment picker.
 */
export function FoundrySkillsNotice({
  foundryAgentName,
  foundryPortalUrl,
}: FoundrySkillsNoticeProps) {
  const portalUrl = sanitizeMicrosoftFoundryPortalUrl(foundryPortalUrl);

  return (
    <div
      data-testid="foundry-skills-notice"
      className="max-w-2xl space-y-4 rounded-lg border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Badge variant="secondary" className="gap-1.5">
          <Cloud className="size-3" />
          {t("loc.g17.foundryHostedAgent")}
        </Badge>
        <Button asChild size="sm" variant="outline">
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline"
          >
            {t("loc.g17.openInMicrosoftFoundry")}
            <ExternalLink className="size-3.5" />
          </a>
        </Button>
      </div>
      <div className="space-y-1.5">
        <h3 className="text-sm font-medium text-foreground">
          {t("loc.g17.skillsManagedInsideFoundry")}
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-mono text-foreground">{foundryAgentName}</span>{" "}
          {t("loc.g17.foundrySkillsNoticeBody")}
        </p>
      </div>
    </div>
  );
}
