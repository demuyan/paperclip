import { useId } from "react";
import { t } from "@/i18n";
import { Check, Circle, Loader2 } from "lucide-react";
import { AGENT_ROLES, type CreateGrokInvitation, type DotPairing, type GrokConnection } from "@paperclipai/shared";
import { AdapterMark } from "../AdapterMark";
import { AgentSetupPrompt } from "../AgentSetupPrompt";
import { Button, buttonVariants } from "../ui/button";
import { CopyText } from "../CopyText";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/select";
import { DialogDescription, DialogTitle } from "../ui/dialog";
import { buildGrokAccessPrompt, buildGrokRoutinePrompt } from "@/lib/grok-bot-setup-prompt";
import { Link } from "@/lib/router";

export type GrokSetupStep = 0 | 1 | 2 | 3;
export interface GrokBotSetupContentProps {
  step: GrokSetupStep; companyName: string; details: CreateGrokInvitation;
  created: boolean; loading?: boolean; busy?: boolean; error?: string; accessEnded?: boolean; awaitingVerification?: boolean;
  managers: Array<{ id: string; name: string }>;
  connection?: GrokConnection; pairing: DotPairing | null; approvalHref?: string;
  webhookUrl: string; webhookKey: string; editingCredentials?: boolean;
  onEditCredentials?: () => void;
  onDetails: (details: CreateGrokInvitation) => void;
  onCredentials: (url: string, key: string) => void;
  onBack: () => void; onExit: () => void; onNext: () => void; onRetry: () => void;
}
const steps = [t("loc.g28.grokStepIdentify"), t("loc.g28.grokStepConnect"), t("loc.g28.grokStepAssignments"), t("loc.g28.grokStepVerify")];
export function GrokBotSetupContent(p: GrokBotSetupContentProps) {
  const pairingCodeId = useId();
  const binding = p.connection?.binding;
  const routine = binding?.routine;
  const exchange = routine?.lastExchange?.kind === "verify" ? routine.lastExchange : null;
  const replied = binding?.connected && !p.awaitingVerification && !!routine?.verified;
  const delivered = replied || !p.awaitingVerification && (exchange?.status === "accepted" || exchange?.status === "acknowledged");
  const ready = binding?.connected && replied && p.connection?.agentLifecycleState === "ready" && !!p.connection.canConfigureConnection && !routine?.recoveryNeeded;
  const pending = p.awaitingVerification || exchange && ["prepared", "sending", "accepted"].includes(exchange.status) && Date.parse(exchange.expiresAt) > Date.now();
  const nextDisabled = p.busy || p.loading || p.accessEnded || !!p.approvalHref
    || p.step === 0 && (!p.details.name.trim() || !p.details.botName.trim())
    || p.step === 1 && !binding?.connected
    || p.step === 2 && ((!routine?.configured || p.editingCredentials) && (!p.webhookUrl || !p.webhookKey))
    || p.step === 3 && !ready && (!!pending || !!routine?.recoveryNeeded || !!replied);
  return <>
    <div className="min-h-0 space-y-6 overflow-y-auto px-6 pb-6 pt-8 sm:px-8">
      <div className="space-y-3 pr-5">
        <AdapterMark type="grok_bot" className="size-10" />
        <DialogTitle className="text-xl font-semibold tracking-tight">{ready ? t("loc.g28.grokConnectedTitle") : t("loc.g28.grokConnectTitle")}</DialogTitle>
        <DialogDescription className="text-sm leading-relaxed">{ready ? t("loc.g28.grokConnectedDesc", { botName: p.details.botName, companyName: p.companyName }) : t("loc.g28.grokConnectDesc", { companyName: p.companyName })}</DialogDescription>
      </div>
      <ol aria-label={t("loc.g28.grokSetupAria")} className="grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
        {steps.map((label, index) => <li key={label} aria-current={p.step === index ? "step" : undefined} className={p.step === index ? "font-medium text-foreground" : ""}>{index + 1}. {label}</li>)}
      </ol>
      {p.error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{p.error}</p><Button variant="outline" disabled={p.busy} onClick={p.onRetry}>{t("common.retry")}</Button></div>}
      {p.loading ? <p role="status" className="text-sm text-muted-foreground">{t("loc.g28.grokRestoringSetup")}</p> : p.approvalHref ? <p className="text-sm text-muted-foreground">{t("loc.g28.grokAwaitingApproval")}</p> : p.accessEnded ? <p role="status" className="text-sm text-muted-foreground">{t("loc.g28.grokAccessEnded")}</p> : <>
        {p.step === 0 && <div className="space-y-4">
          <label className="block space-y-2 text-sm"><span>{t("loc.g28.paperclipName")}</span><Input value={p.details.name} disabled={p.created} onChange={e => p.onDetails({ ...p.details, name: e.target.value })} autoComplete="off" maxLength={100} /></label>
          <label className="block space-y-2 text-sm"><span>{t("loc.g28.botNameInGrok")}</span><Input value={p.details.botName} disabled={p.created} onChange={e => p.onDetails({ ...p.details, botName: e.target.value })} autoComplete="off" maxLength={100} /></label>
          <p className="text-xs text-muted-foreground">{t("loc.g28.botNameHint")}</p>
          <label className="block space-y-2 text-sm"><span>{t("loc.g28.role")}</span><NativeSelect disabled={p.created} value={p.details.role ?? "general"} onChange={e => p.onDetails({ ...p.details, role: e.target.value as CreateGrokInvitation["role"] })}>{AGENT_ROLES.map(role => <option key={role} value={role}>{role.replaceAll("_", " ")}</option>)}</NativeSelect></label>
          <label className="block space-y-2 text-sm"><span>{t("loc.g28.manager")}</span><NativeSelect disabled={p.created} value={p.details.reportsTo ?? ""} onChange={e => p.onDetails({ ...p.details, reportsTo: e.target.value || null })}><option value="">{t("loc.g28.noManager")}</option>{p.managers.map(manager => <option key={manager.id} value={manager.id}>{manager.name}</option>)}</NativeSelect></label>
        </div>}
        {p.step === 1 && <div className="space-y-4 text-sm">
          <p>{t("loc.g28.grokConnectionInstructions")}</p>
          {p.connection?.resourceUrl && <AgentSetupPrompt prompt={buildGrokAccessPrompt(p.connection.resourceUrl, p.details.botName)} label={t("loc.g28.copyConnectionInstructions")} title={t("loc.g28.connectPaperclipAccess")} description={t("loc.g28.grokAccessPromptDesc")} />}
          {!binding?.connected && p.pairing && <div className="space-y-2">
            <label htmlFor={pairingCodeId}>{t("loc.g28.oneUsePairingCode")}</label>
            <div className="flex items-center gap-2">
              <Input id={pairingCodeId} value={p.pairing.pairingCode} readOnly type="password" autoComplete="off" />
              <CopyText text={p.pairing.pairingCode} ariaLabel={t("loc.g28.copyPairingCodeAria")} className={buttonVariants({ variant: "outline", size: "sm" })}>{t("loc.g28.copyCode")}</CopyText>
            </div>
            <p className="text-xs text-muted-foreground">{t("loc.g28.pairingCodeHint", { time: new Date(p.pairing.expiresAt).toLocaleTimeString() })}</p>
          </div>}
          <p role="status" aria-live="polite" className="text-muted-foreground">{binding?.connected ? t("loc.g28.agentAccessConnected") : t("loc.g28.watchingForAuthorization")}</p>
          <p className="text-xs text-muted-foreground">{t("loc.g28.grokPluginsAccountWide")}</p>
        </div>}
        {p.step === 2 && <div className="space-y-4 text-sm">
          <p>{t("loc.g28.grokRoutineInstructions")}</p>
          {binding && <AgentSetupPrompt prompt={buildGrokRoutinePrompt(binding.id, p.details.botName)} label={t("loc.g28.copyRoutineInstructions")} title={t("loc.g28.enableAssignments")} description={t("loc.g28.grokRoutinePromptDesc")} />}
          <p className="text-xs text-muted-foreground">{t("loc.g28.grokRoutineFallback")}</p>
          {routine?.configured && !p.editingCredentials && !p.webhookUrl && !p.webhookKey ? <div className="space-y-2"><p role="status" className="text-muted-foreground">{t("loc.g28.routineCredentialsStored")}</p>{p.onEditCredentials && <Button variant="outline" onClick={p.onEditCredentials} disabled={p.busy}>{t("loc.g28.replaceRoutineCredentials")}</Button>}</div> : <>
            <label className="block space-y-2"><span>{t("loc.g28.webhookUrl")}</span><Input value={p.webhookUrl} onChange={e => p.onCredentials(e.target.value, p.webhookKey)} type="password" autoComplete="off" spellCheck={false} /></label>
            <label className="block space-y-2"><span>{t("loc.g28.webhookKey")}</span><Input value={p.webhookKey} onChange={e => p.onCredentials(p.webhookUrl, e.target.value)} type="password" autoComplete="off" spellCheck={false} /></label>
          </>}
          <p className="text-xs text-muted-foreground">{t("loc.g28.grokCredentialsNote")}</p>
        </div>}
        {p.step === 3 && <section aria-label={t("loc.g28.grokConnectionChecksAria")} className="space-y-4 text-sm">
          {[{ get label() { return t("loc.g28.assignmentDelivered"); }, done: delivered }, { get label() { return t("loc.g28.replyReceived"); }, done: replied }].map(check => <p key={check.label} className="flex items-center gap-3">{check.done ? <Check className="size-4" /> : pending ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Circle className="size-4 text-muted-foreground" />}{check.label}<span className="text-muted-foreground">{check.done ? t("loc.g28.checkCompleteLabel") : t("loc.g28.checkWaitingLabel")}</span></p>)}
          <p role="status" aria-live="polite" className="text-muted-foreground">{routine?.recoveryNeeded ? t("loc.g28.grokRecoveryNeeded") : p.awaitingVerification ? t("loc.g28.grokAwaitingVerification") : ready ? t("loc.g28.grokReady") : replied ? t("loc.g28.grokFinishingSetup") : exchange?.status === "rejected" ? t("loc.g28.grokDeliveryRejected") : delivered ? t("loc.g28.grokDeliveryAccepted") : t("loc.g28.grokSendChallenge")}</p>
          <p className="text-xs text-muted-foreground">{t("loc.g28.grokExternalUsageNote")}</p>
        </section>}
      </>}
    </div>
    <div className="flex items-center justify-between gap-3 border-t px-6 py-4 sm:px-8">
      <div className="flex items-center gap-2"><Button variant="ghost" onClick={p.onBack} disabled={p.busy}>{t("common.back")}</Button><Button variant="ghost" onClick={p.onExit} disabled={p.busy}>{t("loc.g28.saveAndExit")}</Button></div>
      {p.approvalHref ? <Button asChild><Link to={p.approvalHref} onClick={p.onExit}>{t("loc.g28.reviewApproval")}</Link></Button> : <Button onClick={p.onNext} disabled={nextDisabled}>{p.busy ? t("loc.g28.savingEllipsis") : ready ? t("common.done") : p.step === 3 ? pending ? t("loc.g28.waitingForReplyEllipsis") : replied ? t("loc.g28.finishingSetupEllipsis") : t("loc.g28.verifyConnection") : t("loc.g28.continue")}</Button>}
    </div>
  </>;
}
