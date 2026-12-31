import { useId } from "react";
import { t } from "@/i18n";
import { AGENT_ROLES, AGENT_ROLE_LABELS } from "@paperclipai/shared";
import type { MuseInvitationDraft } from "@/lib/muse-invitation-draft";
import { Input } from "../ui/input";
import { Link } from "@/lib/router";
import { ArrowLeft, Bot, Check, Circle, CircleAlert, Loader2 } from "lucide-react";
import { AdapterMark } from "../AdapterMark";
import { AgentSetupPrompt } from "../AgentSetupPrompt";
import { Button } from "../ui/button";
import { DialogDescription, DialogTitle } from "../ui/dialog";
import { cn } from "@/lib/utils";

export type ExternalAgentPreset = "dot" | "grok_bot" | "muse" | "hermes" | "other";
export type DotConnectionState = {
  phase: "waiting" | "connected" | "subscribed" | "testing" | "finishing" | "ready";
  problem?: "event_timeout" | "prompt_unavailable" | "offline" | "agent_unavailable";
};

const presets = [
  { id: "dot", name: "Dot", adapter: "openai_dot", get description() { return t("newAgent.invite.presetDotDesc"); } },
  { id: "grok_bot", name: "Grok Bot", adapter: "grok_bot", get description() { return t("newAgent.invite.presetGrokDesc"); } },
  { id: "muse", get name() { return t("newAgent.invite.presetMuseName"); }, adapter: "muse", get description() { return t("newAgent.invite.presetMuseDesc"); } },
  { id: "hermes", name: "Hermes", adapter: "hermes_gateway", get description() { return t("newAgent.invite.presetHermesDesc"); } },
  { id: "other", get name() { return t("newAgent.invite.presetOtherName"); }, adapter: "http", get description() { return t("newAgent.invite.presetOtherDesc"); } },
] as const;

export function ExternalAgentPresetPicker({ onSelect, dotDisabledReason, grokDisabledReason, museEnabled = false }: { onSelect: (preset: ExternalAgentPreset) => void; dotDisabledReason?: string; grokDisabledReason?: string; museEnabled?: boolean }) {
  return <div className={cn("grid grid-cols-2 gap-3", !museEnabled && "sm:grid-cols-4")}>
    {presets.filter(preset => preset.id !== "muse" || museEnabled).map(preset => <button
      key={preset.id}
      type="button"
      onClick={() => onSelect(preset.id)}
      disabled={preset.id === "dot" && !!dotDisabledReason || preset.id === "grok_bot" && !!grokDisabledReason}
      title={preset.id === "dot" ? dotDisabledReason : preset.id === "grok_bot" ? grokDisabledReason : undefined}
      className="flex aspect-square flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card px-3 py-4 text-center transition-colors disabled:opacity-50 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <AdapterMark type={preset.adapter} className="size-8" />
      <span className="text-sm font-medium">{preset.name}</span>
      <span className="sr-only">{preset.description}</span>
    </button>)}
  </div>;
}

const checks = [
  { get title() { return t("loc.g28.dotCheckConnectedTitle"); }, description: t("loc.g28.dotCheckConnectedDesc") },
  { get title() { return t("loc.g28.dotCheckUpdatesTitle"); }, description: t("loc.g28.dotCheckUpdatesDesc") },
  { get title() { return t("loc.g28.dotCheckTestTitle"); }, description: t("loc.g28.dotCheckTestDesc") },
];

/** Controlled by server evidence in the invite controller, never by copying a prompt. */
export function DotConnectionChecks({ state }: { state: DotConnectionState }) {
  const completed = { waiting: 0, connected: 1, subscribed: 2, testing: 2, finishing: 3, ready: 3 }[state.phase];
  const message = state.problem === "agent_unavailable" ? t("loc.g28.dotProblemAgentUnavailable")
    : state.problem === "offline" ? t("loc.g28.dotProblemOffline")
    : state.problem === "prompt_unavailable" ? t("loc.g28.dotProblemPromptUnavailable")
    : state.problem === "event_timeout" ? t("loc.g28.dotProblemEventTimeout")
    : state.phase === "finishing" ? t("loc.g28.dotPhaseFinishing")
    : state.phase === "ready" ? t("loc.g28.dotPhaseReady")
    : state.phase === "waiting" ? t("loc.g28.dotPhaseWaiting")
    : state.phase === "connected" ? t("loc.g28.dotPhaseConnected")
    : t("loc.g28.dotPhaseConfirmingTest");
  return <section aria-label={t("loc.g28.dotConnectionChecksAria")} className="space-y-4">
    <ol className="space-y-4">
      {checks.map((check, index) => {
        const done = index < completed;
        const failed = index === completed && state.problem === "event_timeout";
        const active = index === completed && !state.problem;
        const Icon = done ? Check : failed ? CircleAlert : active ? Loader2 : Circle;
        return <li key={check.title} className="flex items-start gap-3" aria-current={active ? "step" : undefined}>
          <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", done ? "bg-accent text-foreground" : failed ? "text-destructive" : "text-muted-foreground")}>
            <Icon className={cn("size-4", active && "animate-spin motion-reduce:animate-none")} />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className={cn("text-sm", done || active || failed ? "font-medium" : "text-muted-foreground")}>
              {check.title}<span className="sr-only">{done ? t("loc.g28.checkComplete") : failed ? t("loc.g28.checkNeedsAttention") : active ? t("loc.g28.checkInProgress") : t("loc.g28.checkWaiting")}</span>
            </p>
            {done && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{check.description}</p>}
          </div>
        </li>;
      })}
    </ol>
    <p role={state.problem && state.problem !== "prompt_unavailable" ? "alert" : "status"} aria-live="polite" className={cn("text-sm leading-relaxed", state.problem && state.problem !== "prompt_unavailable" ? "text-destructive" : "text-muted-foreground")}>{message}</p>
  </section>;
}

export type MuseConnectionState = {
  paired: boolean;
  receiverDetected: boolean;
  backgroundReplyVerified: boolean;
  ready: boolean;
  finishing?: boolean;
  testing?: boolean;
  problem?: "no_recent_response" | "prompt_unavailable" | "offline" | "agent_unavailable" | "disconnected" | "disabled" | "connection_expired";
};

/** Receiver contact is separate from an authenticated, independent worker reply. */
export function MuseConnectionChecks({ state }: { state: MuseConnectionState }) {
  const milestones = [
    { get title() { return t("loc.g28.museMilestonePairedTitle"); }, done: state.paired, get description() { return t("loc.g28.museMilestonePairedDesc"); } },
    { get title() { return t("loc.g28.museMilestoneReceiverTitle"); }, done: state.receiverDetected, get description() { return t("loc.g28.museMilestoneReceiverDesc"); } },
    { get title() { return t("loc.g28.museMilestoneReplyTitle"); }, done: state.backgroundReplyVerified, get description() { return t("loc.g28.museMilestoneReplyDesc"); } },
  ];
  const checksPassed = milestones.every(item => item.done);
  const message = state.problem === "offline" ? t("loc.g28.museProblemOffline")
    : state.problem === "disconnected" ? t("loc.g28.museProblemDisconnected")
    : state.problem === "connection_expired" ? t("loc.g28.museProblemExpired")
    : state.problem === "disabled" ? t("loc.g28.museProblemDisabled")
    : state.problem === "prompt_unavailable" ? t("loc.g28.museProblemPromptUnavailable")
    : state.problem === "agent_unavailable" ? t("loc.g28.museProblemAgentUnavailable")
    : state.problem === "no_recent_response" ? t("loc.g28.museProblemNoRecentResponse")
    : state.testing ? t("loc.g28.museTesting")
    : checksPassed && state.ready ? t("loc.g28.museReady")
    : checksPassed ? t("loc.g28.museFinishingSetup")
    : !state.paired ? t("loc.g28.museWatchingForPair")
    : !state.receiverDetected ? t("loc.g28.museWaitingForReceiver")
    : t("loc.g28.museWaitingForBackgroundReply");
  return <section aria-label={t("loc.g28.museConnectionChecksAria")} className="space-y-4">
    <ol className="space-y-4">
      {milestones.map(item => <li key={item.title} className="flex items-start gap-3">
        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", item.done ? "bg-accent text-foreground" : "text-muted-foreground")}>
          {item.done ? <Check className="size-4" /> : <Circle className="size-4" />}
        </span>
        <div className="min-w-0 pt-0.5">
          <p className={cn("text-sm", item.done ? "font-medium" : "text-muted-foreground")}>
            {item.title}<span className="sr-only">{item.done ? t("loc.g28.checkComplete") : t("loc.g28.checkWaiting")}</span>
          </p>
          {item.done && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.description}</p>}
        </div>
      </li>)}
    </ol>
    <p role="status" aria-live="polite" className="text-sm leading-relaxed text-muted-foreground">{message}</p>
  </section>;
}

/** Shared presentation for the invitation flow. The caller owns invitations and watching. */
export function ExternalAgentInviteContent({
  preset, prompt, companyName, connection, onSelect, onBack, onClose, onCopied, onRetry, onNewPrompt,
  dotDisabledReason, grokDisabledReason, busy = false, error, approvalHref, museEnabled = false, museConnection, museDraft, onMuseDraftChange, onMuseContinue,
}: {
  museEnabled?: boolean;
  museConnection?: MuseConnectionState;
  museDraft?: MuseInvitationDraft;
  onMuseDraftChange?: (draft: MuseInvitationDraft) => void;
  onMuseContinue?: () => void;
  dotDisabledReason?: string;
  grokDisabledReason?: string;
  busy?: boolean;
  error?: string;
  approvalHref?: string;
  preset: ExternalAgentPreset | null;
  prompt: string;
  companyName: string;
  connection: DotConnectionState;
  onSelect: (preset: ExternalAgentPreset) => void;
  onBack: () => void;
  onClose: () => void;
  onCopied: () => void;
  onRetry: () => void;
  onNewPrompt: () => void;
}) {
  const detailsId = useId();
  const muse = preset === "muse";
  const museDetails = muse && !!museDraft;
  const museAwaitingInvitation = muse && !museDetails && !museConnection && !approvalHref;
  const museReady = muse && !!museConnection?.ready && museConnection.paired && museConnection.receiverDetected && museConnection.backgroundReplyVerified && !museConnection.problem && !museConnection.testing;
  const provider = presets.find(item => item.id === preset);
  const dot = preset === "dot";
  const ready = museReady || (dot && connection.phase === "ready" && !connection.problem);
  const connecting = dot && connection.phase !== "waiting";
  const progressLabel = connection.problem === "agent_unavailable" ? t("newAgent.invite.progressAgentUnavailable")
    : connection.problem === "offline" ? t("newAgent.invite.progressOffline")
    : connection.problem === "event_timeout" ? t("newAgent.invite.progressTimeout")
    : connection.phase === "finishing" ? t("newAgent.invite.progressFinishing")
    : connection.phase === "connected" ? t("newAgent.invite.progressConnecting") : t("newAgent.invite.progressConfirming");
  return <>
    <div className="min-h-0 space-y-6 overflow-y-auto px-6 pb-6 pt-8 sm:px-8">
      <div className="space-y-3 pr-5">
        {muse && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-4" />{t("newAgent.basics.back")}</Button>}
        {provider && <AdapterMark type={provider.adapter} className="size-10" />}
        <div className="space-y-2">
          <DialogTitle className="text-xl font-semibold tracking-tight">
            {!provider ? t("newAgent.basics.inviteExternal") : muse ? ready ? t("newAgent.invite.museConnectedTitle") : museDetails || museAwaitingInvitation ? t("newAgent.invite.inviteMuseTitle") : t("newAgent.invite.connectMuseTitle") : dot ? ready ? t("newAgent.invite.dotConnectedTitle") : t("newAgent.invite.connectDotTitle") : preset === "hermes" ? t("newAgent.invite.inviteHermesTitle") : t("newAgent.invite.inviteAgentTitle")}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {!provider ? t("newAgent.invite.bringAgentDesc", { company: companyName })
              : muse ? museDetails ? t("newAgent.invite.museDetailsDesc", { company: companyName })
              : museAwaitingInvitation ? t("newAgent.invite.museAwaitingDesc")
              : ready ? t("newAgent.invite.museReadyDesc", { company: companyName })
              : !prompt && !museConnection?.paired ? t("newAgent.invite.museCheckingDesc")
              : t("newAgent.invite.musePasteDesc")
              : ready ? t("newAgent.invite.dotReadyDesc", { company: companyName })
              : connection.problem === "agent_unavailable" ? t("newAgent.invite.dotUnavailableDesc")
              : connection.phase === "finishing" ? t("newAgent.invite.dotFinishingDesc")
              : connecting ? t("newAgent.invite.dotConnectingDesc")
              : dot ? t("newAgent.invite.dotCopyDesc")
              : preset === "hermes" ? t("newAgent.invite.hermesCopyDesc") : t("newAgent.invite.otherCopyDesc")}
          </DialogDescription>
        </div>
      </div>
      {error && <div role="alert" className="space-y-3 text-sm text-destructive"><p>{error}</p>{!museAwaitingInvitation && <Button variant="outline" disabled={busy} onClick={onRetry}>{t("common.retry")}</Button>}</div>}
      {!provider ? <><ExternalAgentPresetPicker onSelect={onSelect} dotDisabledReason={dotDisabledReason} grokDisabledReason={grokDisabledReason} museEnabled={museEnabled} />
        {dotDisabledReason && <p className="text-sm text-muted-foreground">{dotDisabledReason}</p>}{grokDisabledReason && grokDisabledReason !== dotDisabledReason && <p className="text-sm text-muted-foreground">{grokDisabledReason}</p>}</>
        : approvalHref ? <p className="text-sm text-muted-foreground">{t("newAgent.invite.approvalPending", { provider: muse ? "Muse" : "Dot" })}</p>
        : museAwaitingInvitation ? busy ? <p role="status" className="text-sm text-muted-foreground">{t("newAgent.invite.loadingMuseInvitation")}</p> : null
        : muse && busy && !museDetails && !prompt && !museConnection?.paired ? <p role="status" className="text-sm text-muted-foreground">{t("newAgent.invite.loadingMuseSetup")}</p>
        : museDetails ? <form id={detailsId} className="space-y-4" onSubmit={event => { event.preventDefault(); if (museDraft.name.trim() && !busy) onMuseContinue?.(); }}>
          <div className="space-y-2">
            <label htmlFor={`${detailsId}-name`} className="text-sm font-medium">{t("newAgent.basics.agentNameLabel")}</label>
            <Input id={`${detailsId}-name`} disabled={busy} autoFocus maxLength={100} value={museDraft.name} placeholder="Muse" onChange={event => onMuseDraftChange?.({ ...museDraft, name: event.target.value })} />
          </div>
          <div className="space-y-2">
            <label htmlFor={`${detailsId}-role`} className="text-sm font-medium">{t("newAgent.invite.roleLabel")}</label>
            <select id={`${detailsId}-role`} disabled={busy} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={museDraft.role} onChange={event => {
              const role = AGENT_ROLES.find(value => value === event.target.value);
              if (role) onMuseDraftChange?.({ ...museDraft, role });
            }}>{AGENT_ROLES.map(role => <option key={role} value={role}>{AGENT_ROLE_LABELS[role]}</option>)}</select>
          </div>
          <p className="text-xs text-muted-foreground">{t("newAgent.invite.museToolsNote")}</p>
        </form>
        : muse && museConnection ? <>
          <MuseConnectionChecks state={museConnection} />
          {museConnection.problem === "no_recent_response" && <Button variant="outline" disabled={busy} onClick={onRetry}>{t("newAgent.invite.testBackgroundReply")}</Button>}
          {museConnection.problem === "offline" && <Button variant="outline" disabled={busy} onClick={onRetry}>{t("newAgent.invite.refreshConnection")}</Button>}
          {!museConnection.paired && <a href="https://muse.ai" target="_blank" rel="noopener noreferrer" className="inline-flex text-sm text-foreground underline underline-offset-4">{t("newAgent.invite.openMuse")}</a>}
          <p className="text-xs text-muted-foreground">{t("newAgent.invite.museReceiverNote")}</p>
        </>
        : busy && !prompt && connection.phase === "waiting" ? <p role="status" className="text-sm text-muted-foreground">{t("newAgent.invite.preparingInvitation")}</p> : dot ? <>
        <div className="border-t pt-6"><DotConnectionChecks state={connection} />
          {connection.phase === "waiting" && <p className="mt-4 text-xs text-muted-foreground">{t("newAgent.invite.dotCostNote")}</p>}</div>
        {connection.problem === "event_timeout" && <Button variant="outline" disabled={busy} onClick={onRetry}>{t("newAgent.invite.retryTestEvent")}</Button>}
        {connection.problem === "offline" && <Button variant="outline" disabled={busy} onClick={onRetry}>{t("newAgent.invite.reconnectUpdates")}</Button>}
      </> : <p className="text-sm leading-relaxed text-muted-foreground">{t("newAgent.invite.genericFooterNote", { company: companyName })}</p>}
    </div>
    <div className="flex items-center justify-between gap-3 border-t px-6 py-4 sm:px-8">
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={muse ? onClose : provider ? onBack : onClose}>
          {provider && !muse && <ArrowLeft className="size-4" />}{muse ? ready ? t("common.close") : t("newAgent.invite.saveAndExit") : provider ? t("newAgent.basics.back") : t("common.cancel")}
        </Button>
      </div>
      {provider && (approvalHref ? <Button asChild><Link to={approvalHref} onClick={onClose}>{t("newAgent.invite.reviewApproval")}</Link></Button>
        : museDetails ? <Button type="submit" form={detailsId} disabled={busy || !museDraft.name.trim()}>{busy ? t("newAgent.invite.preparing") : t("newAgent.invite.continue")}</Button>
        : ready ? <Button onClick={onClose}>{t("newAgent.invite.done")}</Button>
        : museAwaitingInvitation ? <Button disabled={busy} onClick={onRetry}>{busy ? t("newAgent.invite.loadingSetup") : t("newAgent.invite.refreshSetup")}</Button>
        : muse ? museConnection?.problem === "disconnected" || museConnection?.problem === "connection_expired" ? <Button disabled={busy} onClick={onNewPrompt}>{t("newAgent.invite.reconnectMuse")}</Button>
          : museConnection?.problem === "prompt_unavailable" ? <Button disabled={busy} onClick={onNewPrompt}>{t("newAgent.invite.createNewPrompt")}</Button>
          : !museConnection?.paired && prompt ? <AgentSetupPrompt key={prompt} prompt={prompt} label={t("newAgent.invite.copySetupPrompt")} title={t("newAgent.invite.connectMuseTitle")} agent={{ name: "Muse", icon: <Bot className="size-5" /> }} description={t("newAgent.invite.musePromptDesc")} align="end" className="min-w-0 shrink" onCopied={onCopied} />
          : busy ? <Button disabled>{t("newAgent.invite.preparing")}</Button>
          : <Button asChild><a href="https://muse.ai" target="_blank" rel="noopener noreferrer">{t("newAgent.invite.openMuse")}</a></Button>
        : connecting ? <Button disabled aria-live="polite">
          {!connection.problem && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {progressLabel}
        </Button>
        : dot && connection.problem === "prompt_unavailable" ? <Button disabled={busy} onClick={onNewPrompt}>{t("newAgent.invite.createNewPrompt")}</Button>
        : !prompt || busy ? <Button disabled>{busy ? t("newAgent.invite.preparing") : t("newAgent.invite.waitingForDot")}</Button>
        : <AgentSetupPrompt
          key={preset}
          prompt={prompt}
          label={dot ? t("newAgent.invite.copySetupPrompt") : t("newAgent.invite.copyInvitationPrompt")}
          title={dot ? t("newAgent.invite.connectDotTitle") : t("newAgent.invite.inviteAgentTitle")}
          description={dot ? t("newAgent.invite.dotPromptDesc") : t("newAgent.invite.otherPromptDesc")}
          agent={dot ? { name: "Dot", src: "/brands/adapters/openai-dot.svg" } : undefined}
          align="end"
          className="min-w-0 shrink"
          onCopied={onCopied}
        />)}
    </div>
  </>;
}
