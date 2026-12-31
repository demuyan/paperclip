import { useState } from "react";
import { t } from "@/i18n";
import { AiConnectionPicker } from "./AiConnectionPicker";
import { LocalProviderLoginInstructions, ProviderApiKeyCard } from "@/components/AdapterLoginChrome";
import type {
  AiConnectionBinding,
  AiConnectionRequirement,
  AiConnectionSummary,
} from "./model";

const requirement: AiConnectionRequirement = {
  companyId: "design-example",
  provider: "anthropic",
  method: "subscription",
};
const account: AiConnectionSummary = {
  ...requirement,
  method: "subscription",
  id: "example",
  grantId: "example-grant",
  get name() { return t("loc.g05.aiDesign.sampleAccountName"); },
  ownership: "personal",
  ownerUserId: "example-user",
  get ownerName() { return t("loc.g05.aiDesign.sampleOwnerName"); },
  status: "connected",
  isDefault: true,
};

export function AiConnectionDesignExamples() {
  const [binding, setBinding] = useState<AiConnectionBinding>({
    provider: "anthropic",
    method: "subscription",
    mode: "responsible_user",
  });
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        {t("loc.g05.aiDesign.intro")}
      </p>
      <p className="text-sm text-muted-foreground">{t("loc.g05.aiDesign.secondary")}</p>
      <AiConnectionPicker
        requirement={requirement}
        connections={[account]}
        value={binding}
        currentUserId="example-user"
        agentId="example-agent"
        agentName="Nova"
        onChange={setBinding}
        readOnly
        onConnect={() => {}}
      />
      <ProviderApiKeyCard
        providerName="OpenAI"
        value=""
        disabled
        onChange={() => {}}
        onSubmit={() => {}}
        placeholder={t("loc.g05.aiAuth.apiKeyPlaceholder")}
      />
      <LocalProviderLoginInstructions
        adapterType="claude_local"
        login={{ isolated: true, preparing: false, status: "sign_in_required", error: null,
          authorizationUrl: "https://claude.ai/oauth/authorize?example=1", retry: () => {} }}
      />
    </div>
  );
}
