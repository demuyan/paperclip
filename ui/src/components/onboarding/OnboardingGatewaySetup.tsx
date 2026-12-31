import { t, useTranslation } from "@/i18n";
import { useState } from "react";
import type { AiConnectionBinding } from "@paperclipai/shared";
import { useAzureFoundryEnabled } from "@/hooks/useAzureFoundryEnabled";
import { AiProviderSetup } from "../ai-connections/AiProviderSetup";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";

export function OnboardingGatewaySetup({
  companyId,
  agentId,
  environmentId,
  adapterType,
  disabled,
  className,
  onComplete,
}: {
  companyId: string;
  agentId?: string;
  environmentId?: string;
  adapterType: "codex_local" | "claude_local";
  disabled?: boolean;
  className?: string;
  onComplete: (binding: Exclude<AiConnectionBinding, { mode: "responsible_user" }>) => void;
}) {
  useTranslation();
  const [openMode, setOpenMode] = useState<"gateway" | "microsoft-foundry" | null>(null);
  const { enabled: azureFoundryEnabled } = useAzureFoundryEnabled();
  return <>
    <div className="flex flex-wrap items-center gap-1">
      {adapterType === "codex_local" && azureFoundryEnabled && (
        <Button
          type="button"
          variant="ghost"
          className={className}
          disabled={disabled}
          onClick={() => setOpenMode("microsoft-foundry")}
        >
          {t("setupFlow.onboarding.useFoundry")}
        </Button>
      )}
      <Button type="button" variant="ghost" className={className} disabled={disabled} onClick={() => setOpenMode("gateway")}>
        {t("setupFlow.onboarding.useCustomGateway")}
      </Button>
    </div>
    <Dialog open={openMode !== null} onOpenChange={(nextOpen) => { if (!nextOpen) setOpenMode(null); }}>
      <DialogContent className="max-h-(--sz-85vh) overflow-y-auto sm:max-w-2xl" onKeyDown={event => event.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>
            {openMode === "microsoft-foundry" ? t("setupFlow.onboarding.foundryConnection") : t("setupFlow.onboarding.customGatewayConnection")}
          </DialogTitle>
          <DialogDescription>
            {openMode === "microsoft-foundry"
              ? t("setupFlow.onboarding.foundryDescription")
              : t("setupFlow.onboarding.gatewayDescription")}
          </DialogDescription>
        </DialogHeader>
        {openMode && (
          <AiProviderSetup
            companyId={companyId}
            agentId={agentId}
            environmentId={environmentId}
            initialProvider={openMode === "microsoft-foundry" ? "microsoft-foundry" : "gateway"}
            initialProtocol={adapterType === "codex_local" ? "responses" : "messages"}
            submitLabel={t("setupFlow.onboarding.saveConnection")}
            onCancel={() => setOpenMode(null)}
            onComplete={binding => { setOpenMode(null); onComplete(binding); }}
          />
        )}
      </DialogContent>
    </Dialog>
  </>;
}

export function OnboardingCloudProviderSetup({
  companyId,
  agentId,
  environmentId,
  disabled,
  onComplete,
}: {
  companyId: string;
  agentId?: string;
  environmentId?: string;
  disabled?: boolean;
  onComplete: (binding: Exclude<AiConnectionBinding, { mode: "responsible_user" }>) => void;
}) {
  useTranslation();
  const [open, setOpen] = useState(false);
  const { enabled: azureFoundryEnabled } = useAzureFoundryEnabled();
  return <>
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="-ml-2 mt-2 text-xs text-muted-foreground hover:text-foreground"
      disabled={disabled}
      onClick={() => setOpen(true)}
    >
      {azureFoundryEnabled
        ? t("setupFlow.onboarding.useFoundryBedrockGateway")
        : t("setupFlow.onboarding.useBedrockGateway")}
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-(--sz-85vh) overflow-y-auto sm:max-w-2xl" onKeyDown={event => event.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{t("setupFlow.onboarding.cloudProviderTitle")}</DialogTitle>
          <DialogDescription>
            {azureFoundryEnabled
              ? t("setupFlow.onboarding.cloudProviderDescriptionFoundry")
              : t("setupFlow.onboarding.cloudProviderDescription")}
          </DialogDescription>
        </DialogHeader>
        <AiProviderSetup
          companyId={companyId}
          agentId={agentId}
          environmentId={environmentId}
          advancedOnly
          submitLabel={t("setupFlow.onboarding.saveConnection")}
          onCancel={() => setOpen(false)}
          onComplete={binding => { setOpen(false); onComplete(binding); }}
        />
      </DialogContent>
    </Dialog>
  </>;
}
