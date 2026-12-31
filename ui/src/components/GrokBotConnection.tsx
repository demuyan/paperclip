import { describeError } from "@/api/errors";
import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DotPairing } from "@paperclipai/shared";
import { grokBotApi } from "@/api/grokBot";
import { buildGrokAccessPrompt, buildGrokRoutinePrompt } from "@/lib/grok-bot-setup-prompt";
import { AgentSetupPrompt } from "./AgentSetupPrompt";
import { CopyText } from "./CopyText";
import { Button, buttonVariants } from "./ui/button";
import { Input } from "./ui/input";
import { queryKeys } from "@/lib/queryKeys";
import { useGrokRoutineVerification } from "@/hooks/useGrokRoutineVerification";
import { t } from "@/i18n";

/** Configuration writes update the authoritative binding, never an unsaved agent form. */
export function GrokBotConnection({ companyId, agentId }: { companyId?: string; agentId?: string }) {
  const pairingCodeId = useId();
  const cache = useQueryClient();
  const key = ["grok-binding", companyId, agentId];
  const state = useQuery({ queryKey: key, enabled: !!companyId && !!agentId,
    queryFn: ({ signal }) => grokBotApi.connection(companyId!, agentId!, signal), refetchInterval: 5000 });
  const [pairing, setPairing] = useState<DotPairing | null>(null);
  const [replace, setReplace] = useState(false);
  const [botName, setBotName] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookKey, setWebhookKey] = useState("");
  const [inspected, setInspected] = useState(false);
  const binding = state.data?.binding, routine = binding?.routine, exchange = routine?.lastExchange;
  const accessEnded = binding && !binding.connected && binding.status !== "pairing";
  const refresh = async () => {
    await cache.invalidateQueries({ queryKey: key });
    if (companyId && agentId) await cache.invalidateQueries({ queryKey: queryKeys.agents.detail(agentId) });
  };
  const verify = useGrokRoutineVerification(companyId, agentId, binding, refresh);
  const pair = useMutation({ mutationFn: async () => { setPairing(await grokBotApi.pair(companyId!, agentId!, binding?.status === "pairing" ? binding.id : undefined)); }, onSuccess: refresh, gcTime: 0 });
  const configure = useMutation({ mutationFn: async () => {
    await grokBotApi.configure(companyId!, agentId!, { bindingId: binding!.id, expectedRevision: routine?.revision ?? 0, botName, webhookUrl, webhookKey });
    setWebhookUrl(""); setWebhookKey(""); setReplace(false); verify.reset();
  }, onSuccess: refresh, gcTime: 0 });
  const retryDelivery = useMutation({ mutationFn: (correlationId: string) => grokBotApi.retry(companyId!, agentId!, correlationId), onSuccess: refresh });
  const disconnect = useMutation({ mutationFn: (bindingId: string) => grokBotApi.disconnect(companyId!, agentId!, bindingId),
    onSuccess: () => { setPairing(null); setReplace(false); setWebhookUrl(""); setWebhookKey(""); verify.reset(); }, onSettled: refresh });
  const recover = useMutation({ mutationFn: () => grokBotApi.recover(companyId!, agentId!), onSuccess: async () => { setInspected(false); verify.reset(); await refresh(); } });
  const stop = useMutation({ mutationFn: (runId: string) => grokBotApi.stop(companyId!, agentId!, runId), onSuccess: refresh });
  useEffect(() => { if (routine?.botName) setBotName(routine.botName); }, [routine?.botName]);
  useEffect(() => {
    if (!pairing) return;
    const timer = window.setTimeout(() => setPairing(null), Math.max(0, Date.parse(pairing.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pairing]);
  if (!agentId) return <p className="text-sm text-muted-foreground">{t("loc.g18.saveGrokBotAgentBeforeConnecting")}</p>;
  const busy = pair.isPending || configure.isPending || verify.busy || disconnect.isPending || recover.isPending || stop.isPending || retryDelivery.isPending;
  const error = state.error ?? pair.error ?? configure.error ?? verify.error ?? disconnect.error ?? recover.error ?? stop.error ?? retryDelivery.error;
  const recovering = state.data?.recoveryNeeded || routine?.recoveryNeeded;
  const pending = verify.awaitingVerification || exchange && ["prepared", "sending", "accepted"].includes(exchange.status) && Date.parse(exchange.expiresAt) > Date.now();
  return <section aria-label={t("loc.g18.grokBotConnectionAria")} className="space-y-4 text-sm">
    <p className="text-muted-foreground">{t("loc.g18.grokBotRunsInDescription")}</p>
    {state.isPending && <p role="status">{t("loc.g18.loadingConnection")}</p>}
    {error && <p role="alert" className="text-destructive">{describeError(error).body}</p>}
    {state.data && !state.data.enabled && <p className="text-muted-foreground">{t("loc.g18.enableGrokBotAndRunner")}</p>}
    {binding?.connected ? <>
      <p>{t("loc.g18.grokAccessConnected")} {verify.awaitingVerification ? t("loc.g18.waitingForAuthenticatedReply") : routine?.verified && !recovering ? t("loc.g18.routineRoundTripVerified") : t("loc.g18.assignmentsRequireVerifiedRoutine")}</p>
      <dl className="space-y-2 text-muted-foreground"><div><dt>{t("loc.g18.bot")}</dt><dd>{routine?.botName ?? t("loc.g18.notConfigured")}</dd></div><div><dt>{t("loc.g18.lastVerifiedExchange")}</dt><dd>{routine?.verifiedAt ? new Date(routine.verifiedAt).toLocaleString() : t("loc.g18.notYetVerified")}</dd></div><div><dt>{t("loc.g18.lastAuthenticatedContact")}</dt><dd>{routine?.lastContactAt ? new Date(routine.lastContactAt).toLocaleString() : t("loc.g18.notYetObserved")}</dd></div></dl>
      {!verify.awaitingVerification && exchange && <p>{t("loc.g18.lastRoutineExchangeSummary", { accepted: ["accepted", "acknowledged"].includes(exchange.status) ? t("common.yes") : t("loc.g18.unconfirmed"), reply: exchange.acknowledgedAt ? t("common.yes") : t("common.no") })}</p>}
      {!verify.awaitingVerification && exchange?.status === "rejected" && <div className="space-y-2"><p>{t("loc.g18.routineRejectedDelivery")}</p><Button variant="outline" disabled={busy || recovering} onClick={() => retryDelivery.mutate(exchange.id)}>{t("loc.g18.retryRejectedDelivery")}</Button></div>}
      {!routine?.configured || replace ? <div className="space-y-3">
        <label className="block space-y-2"><span>{t("loc.g18.botNameInGrok")}</span><Input value={botName} onChange={e => setBotName(e.target.value)} maxLength={100} /></label>
        <AgentSetupPrompt prompt={buildGrokRoutinePrompt(binding.id, botName || "your Bot")} label={t("loc.g18.copyRoutineInstructions")} title={t("loc.g18.enableAssignments")} description={t("loc.g18.enableAssignmentsDescription")} />
        <label className="block space-y-2"><span>{t("loc.g18.webhookUrl")}</span><Input type="password" autoComplete="off" value={webhookUrl} onChange={e => setWebhookUrl(e.target.value)} /></label>
        <label className="block space-y-2"><span>{t("loc.g18.webhookKey")}</span><Input type="password" autoComplete="off" value={webhookKey} onChange={e => setWebhookKey(e.target.value)} /></label>
        <Button disabled={busy || recovering || !botName.trim() || !webhookUrl || !webhookKey} onClick={() => configure.mutate()}>{t("loc.g18.saveRoutine")}</Button>
      </div> : <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !!pending || recovering || !!binding.assignment} onClick={verify.verify}>{t("loc.g18.verifyConnection")}</Button>
        <Button variant="outline" disabled={busy || !!pending || recovering || !!binding.assignment} onClick={() => setReplace(true)}>{t("loc.g18.replaceRoutineCredentials")}</Button>
      </div>}
    </> : accessEnded ? <p role="status">{t("loc.g18.agentAccessEnded")}</p> : <>
      <Button disabled={busy || !state.data?.enabled || !state.data.canConfigureConnection} onClick={() => pair.mutate()}>{t("loc.g18.reconnectAgentAccess")}</Button>
      {pairing && state.data?.resourceUrl && <>
        <AgentSetupPrompt prompt={buildGrokAccessPrompt(state.data.resourceUrl, botName || "your Bot")} label={t("loc.g18.copyConnectionInstructions")} title={t("loc.g18.reconnectGrokBot")} description={t("loc.g18.reconnectGrokBotDescription")} />
        <div className="space-y-2">
          <label htmlFor={pairingCodeId}>{t("loc.g18.oneUsePairingCode")}</label>
          <div className="flex items-center gap-2">
            <Input id={pairingCodeId} type="password" autoComplete="off" readOnly value={pairing.pairingCode} onFocus={e => e.target.select()} />
            <CopyText text={pairing.pairingCode} ariaLabel={t("loc.g18.copyPairingCodeAria")} className={buttonVariants({ variant: "outline", size: "sm" })}>{t("loc.g18.copyCode")}</CopyText>
          </div>
          <p className="text-xs text-muted-foreground">{t("loc.g18.copyCodeIntoPaperclip")}</p>
        </div>
      </>}
    </>}
    {binding?.assignment && <div className="space-y-2"><p>{accessEnded ? t("loc.g18.paperclipWorkSessionStillOpen") : binding.assignment.status === "offered" ? t("loc.g18.awaitingAcknowledgement") : t("loc.g18.workingInPaperclipWorkSession")}</p><Button variant="outline" disabled={busy} onClick={() => stop.mutate(binding.assignment!.runId)}>{t("loc.g18.stopPaperclipWork")}</Button><p className="text-xs text-muted-foreground">{t("loc.g18.stopPaperclipWorkDescription")}</p></div>}
    {recovering && <div className="space-y-3 rounded-md border border-border p-3">
      <p className="font-medium">{t("loc.g18.recoveryNeeded")}</p><p className="text-muted-foreground">{t("loc.g18.recoveryNeededDescription")}</p>
      <label className="flex items-start gap-2"><input type="checkbox" checked={inspected} onChange={e => setInspected(e.target.checked)} /><span>{t("loc.g18.inspectedGrokConfirmation")}</span></label>
      <Button variant="outline" disabled={busy || !inspected || !!binding?.assignment} onClick={() => recover.mutate()}>{t("loc.g18.clearRecoveryHold")}</Button>
      <p className="text-xs text-muted-foreground">{t("loc.g18.clearRecoveryHoldDescription")}</p>
    </div>}
    {binding && (binding.connected || accessEnded) && <Button variant="outline" disabled={busy} onClick={() => disconnect.mutate(binding.id)}>{t("loc.g18.disconnectAgentAccess")}</Button>}
  </section>;
}
