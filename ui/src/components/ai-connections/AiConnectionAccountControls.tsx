import { useState, type ReactNode } from "react";
import { t } from "@/i18n";
import { RefreshCw, Unplug } from "lucide-react";
import type { ConnectionGrant } from "@paperclipai/shared";
import { RevokeGrantDialog } from "@/pages/apps/app-detail/IdentitiesSection";
import { Button } from "@/components/ui/button";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";
import { AI_PROVIDERS, type AiConnectionSummary } from "./model";
import { describeError } from "@/api/errors";
import { AiDefaultCrown } from "./AiConnectionDefault";
import { isOwnAiAccount } from "./useAiConnectionDefaults";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";

/** AI-only account controls; identity, access and navigation belong to AppDetail. */
export function AiConnectionAccountControls({
  account, grant, currentUserId, readOnly, defaultPending, onMakeDefault, onReconnect, onRevoke, revocationDetails,
  canEditPaidCredits, paidCreditsPending, onTogglePaidCredits,
}: {
  account: AiConnectionSummary;
  grant: ConnectionGrant;
  currentUserId: string;
  readOnly?: boolean;
  defaultPending?: boolean;
  onMakeDefault: () => void;
  onReconnect: () => void;
  onRevoke: () => void | Promise<void>;
  revocationDetails?: ReactNode;
  canEditPaidCredits?: boolean;
  paidCreditsPending?: boolean;
  onTogglePaidCredits?: (usePaidCredits: boolean) => void;
}) {
  const [revoking, setRevoking] = useState(false);
  const [revokePending, setRevokePending] = useState(false);
  const [revokeError, setRevokeError] = useState<string>();
  const eligibleForDefault = isOwnAiAccount(account, currentUserId);
  const available = account.status === "connected";
  const activeDefault = account.isDefault && available;
  const providerName = AI_PROVIDERS[account.provider].name;
  const isAntigravitySubscription = account.provider === "google" && account.method === "subscription" && !account.routing;
  const usePaidCredits = account.usePaidCredits !== false;
  return (
    <section className="space-y-4" aria-label={t("loc.g05.aiAccount.accountSettings")}>
      {eligibleForDefault && (
        <div className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3",
          activeDefault && "border-(--status-task-done)/30 bg-(--status-task-done)/5",
        )}>
          <div className="flex items-center gap-3">
            {account.isDefault && <AiDefaultCrown account={account} />}
            <h3 role={account.isDefault ? "status" : undefined} className={cn("text-sm font-semibold", account.isDefault && !available && "text-destructive")}>{account.isDefault ? available ? t("loc.g05.aiConnection.defaultFor", { provider: providerName }) : t("loc.g05.aiConnection.defaultUnavailable") : t("loc.g05.aiConnection.yourDefault", { provider: providerName })}</h3>
          </div>
          {!account.isDefault && (!readOnly && account.canSetDefault ? (
            <Button variant="outline" size="sm" disabled={!available || Boolean(account.unavailableReason) || defaultPending} onClick={onMakeDefault}>{t("loc.g05.aiConnection.setAsDefaultFor", { provider: providerName })}</Button>
          ) : <span className="text-xs text-muted-foreground">{t("loc.g05.aiConnection.notDefault")}</span>)}
        </div>
      )}
      {isAntigravitySubscription && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-sm font-semibold">{t("loc.g05.aiAccount.usePaidCredits")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("loc.g05.aiAccount.usePaidCreditsDescription")}
            </p>
          </div>
          <ToggleSwitch
            aria-label={t("loc.g05.aiAccount.usePaidCredits")}
            checked={usePaidCredits}
            disabled={readOnly || !canEditPaidCredits || !onTogglePaidCredits || paidCreditsPending}
            onCheckedChange={(checked) => onTogglePaidCredits?.(checked)}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className={cn("break-words text-xs text-muted-foreground", ANALYTICS_MASK_CLASS)}>{account.method === "subscription" ? t("loc.g05.aiAccount.subscription") : t("loc.g05.aiAccount.apiKey")}{account.accountLabel ? ` · ${account.accountLabel}` : ""}</p>
        </div>
        {!readOnly && grant.capabilities?.canRevoke && (
          <div className="flex flex-wrap items-center gap-2">
            {<Button variant="outline" size="sm" onClick={onReconnect}><RefreshCw className="size-4" aria-hidden />{t("loc.g05.aiAccount.reconnect")}</Button>}
            {account.status !== "revoked" && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setRevoking(true)}><Unplug className="size-4" aria-hidden />{t("loc.g05.aiAccount.revokeIdentity")}</Button>}
          </div>
        )}
      </div>
      {revoking && <RevokeGrantDialog grant={grant} providerName={account.name} pending={revokePending} credentialPolicy={account.ownership === "shared" ? "shared" : "per_user"} isOwnIdentity={account.ownerUserId === currentUserId}
        description={t("loc.g05.aiAccount.revokeDescription")}
        onCancel={() => setRevoking(false)} onConfirm={async () => { setRevokePending(true); setRevokeError(undefined); try { await onRevoke(); setRevoking(false); } catch (error) { setRevokeError(describeError(error).body); } finally { setRevokePending(false); } }}>{revokeError && <p role="alert" className="text-sm text-destructive">{revokeError}</p>}{revocationDetails}</RevokeGrantDialog>}
    </section>
  );
}
