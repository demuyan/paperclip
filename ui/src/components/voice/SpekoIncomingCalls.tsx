import { useQueryView } from "@/components/QueryView";
import { describeError } from "@/api/errors";
import { Link } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PhoneIncoming } from "lucide-react";
import type { VoiceInboundCall } from "@paperclipai/shared";
import { t } from "@/i18n";
import { voicePhoneApi } from "@/api/voicePhone";
import { issuesApi } from "@/api/issues";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export interface SpekoIncomingCallCardProps { call: VoiceInboundCall; tasks?: {id: string; label: string}[]; busy?: boolean; error?: string; onDecide(input: {approve: boolean; approvalCode: string; issueId?: string}): void }
export function SpekoIncomingCallCard({call, tasks = [], busy, error, onDecide}: SpekoIncomingCallCardProps) {
  const [code, setCode] = useState(""), [issueId, setIssueId] = useState(""), [invalid, setInvalid] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = ["guest_intake", "awaiting_approval", "approving"].includes(call.state);
  useEffect(() => { if (!pending) heading.current?.focus(); }, [pending]);
  if (call.state === "guest_intake") return <section className="max-w-xl space-y-3 rounded-md border border-primary/40 bg-primary/5 p-4 shadow-sm" aria-label={t("loc.g50.incomingConversation")}>
    <h3 className="flex items-center gap-2 text-sm font-semibold"><PhoneIncoming className="size-4 text-primary" aria-hidden="true" />{t("loc.g50.incomingConversation")}</h3>
    {call.intakeIssueId && <Link className="text-sm text-primary underline" to={`/issues/${call.intakeIssueId}`}>{t("loc.g50.openConversationTask")}</Link>}
    <p className="text-sm text-muted-foreground">{t("loc.g50.callerLowTrustTask")}</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button variant="outline" disabled={busy} onClick={() => onDecide({approve: false, approvalCode: call.approvalCode})}>{t("loc.g50.endCall")}</Button>
  </section>;
  return <section className={pending ? "max-w-xl space-y-3 rounded-md border border-primary/50 bg-primary/5 p-4 shadow-sm" : "max-w-xl space-y-3 rounded-md border border-border p-4"} aria-label={t("loc.g50.incomingCallApproval")}>
    <h3 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-sm font-semibold">{pending && <PhoneIncoming className="size-4 text-primary" aria-hidden="true" />}{call.state === "approved" ? t("loc.g50.callApproved") : call.state === "denied" ? t("loc.g50.callDenied") : call.state === "expired" ? t("loc.g50.callExpired") : call.state === "ended" ? t("loc.g50.callerHungUp") : t("loc.g50.incomingCallAwaitingApproval")}</h3>
    {call.intakeIssueId && <Link className="text-sm text-primary underline" to={`/issues/${encodeURIComponent(call.intakeIssueId)}`}>{t("loc.g50.reviewPhoneIntake")}</Link>}
    {pending ? <form className="space-y-3" onSubmit={event => {event.preventDefault(); if (code !== call.approvalCode) {setInvalid(true); return;} setInvalid(false); onDecide({approve: true, approvalCode: code, ...(issueId ? {issueId} : {})});}}>
      <p className="text-sm text-muted-foreground">{t("loc.g50.approveCallInstructions")}</p>
      <label className="grid gap-2 text-sm font-medium">{t("loc.g50.codeSpokenOnCall")}<Input inputMode="numeric" autoComplete="off" maxLength={6} value={code} disabled={busy} aria-invalid={invalid} onChange={event => {setCode(event.target.value); setInvalid(false);}} /></label>
      <label className="grid min-w-0 gap-2 text-sm font-medium">{t("loc.g50.conversationTask")}<select data-speko-task-select aria-label={t("loc.g50.conversationTask")} className="w-full min-w-0 rounded-md border border-input bg-background p-2 text-sm" disabled={busy} value={issueId} onChange={event => setIssueId(event.target.value)}><option value="">{t("loc.g50.continueOrCreateConversation")}</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.label}</option>)}</select></label>
      {invalid && <p role="alert" className="text-sm text-destructive">{t("loc.g50.codeMismatch")}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between gap-3"><Button type="button" variant="ghost" disabled={busy} onClick={() => onDecide({approve: false, approvalCode: call.approvalCode})}>{t("loc.g50.denyCall")}</Button><Button type="submit" disabled={busy}>{busy ? t("loc.g50.confirming") : t("loc.g50.approveLiveCall")}</Button></div>
    </form> : <p className="text-sm text-muted-foreground">{call.state === "approved" ? t("loc.g50.approvalSent") : t("loc.g50.callNoPrivateAccess")}</p>}
  </section>;
}
export function SpekoIncomingCalls({companyId, endpointId, agentId}: {companyId: string; endpointId: string; agentId: string}) {
  const [decision, setDecision] = useState<VoiceInboundCall>();
  const host = useRef<HTMLDivElement>(null), restoreTaskFocus = useRef(false);
  useEffect(() => {
    if (!decision) return;
    // The pending-call API omits approved calls; this is a brief confirmation,
    // not a live status indicator after the caller hangs up.
    const timeout = setTimeout(() => setDecision(undefined), 5000);
    return () => clearTimeout(timeout);
  }, [decision]);
  useEffect(() => { setDecision(undefined); restoreTaskFocus.current = false; }, [companyId, endpointId]);
  const query = useQuery({queryKey: ["speko-incoming", companyId, endpointId], queryFn: () => voicePhoneApi.incoming(companyId, endpointId), refetchInterval: 2000});
  const queryView = useQueryView(query);
  const needsTaskSelection = Boolean(query.data?.some(call => ["awaiting_approval", "approving"].includes(call.state)));
  const tasks = useQuery({queryKey: ["speko-approval-tasks", companyId, agentId], queryFn: () => issuesApi.list(companyId, {assigneeAgentId: agentId}), enabled: needsTaskSelection});
  const tasksView = useQueryView(tasks);
  useEffect(() => {
    if (restoreTaskFocus.current && !tasks.isFetching && !(tasksView.kind === "error")) {
      restoreTaskFocus.current = false;
      host.current?.querySelector<HTMLSelectElement>('select[data-speko-task-select]')?.focus();
    }
  }, [tasks.data, tasks.isFetching, (tasksView.kind === "error")]);
  const mutation = useMutation({mutationFn: ({id, ...input}: {id: string; approve: boolean; approvalCode: string; issueId?: string}) => voicePhoneApi.decide(companyId, endpointId, id, input), onSuccess: result => { setDecision(result); return query.refetch(); }});
  const calls = [...(query.data ?? []).filter(call => call.id !== decision?.id), ...(decision ? [decision] : [])];
  if (queryView.kind !== "error" && !calls.length && !(needsTaskSelection && tasksView.kind === "error")) return null;
  return <div ref={host} className="space-y-3">{needsTaskSelection && (tasksView.kind === "error") && <div role="alert" className="space-y-2 text-sm"><p>{t("loc.g50.taskListLoadFailed")}</p><Button variant="outline" disabled={tasks.isFetching} onClick={() => { restoreTaskFocus.current = true; void tasks.refetch().then(result => { if (result.status === "error") restoreTaskFocus.current = false; }); }}>{t("loc.g50.retryTasks")}</Button></div>}{queryView.kind === "error" && <p role="alert" className="text-sm text-destructive">{t("loc.g50.incomingCallApprovalUnavailable", { error: describeError(query.error).body })}</p>}{queryView.kind !== "error" && calls.map(call => <SpekoIncomingCallCard key={call.id} call={call} tasks={tasks.data?.filter(task => !["done", "cancelled"].includes(task.status)).map(task => ({id: task.id, label: `${task.identifier ?? t("loc.g50.taskFallback")} · ${task.title}`}))} busy={mutation.isPending && mutation.variables?.id === call.id} error={mutation.variables?.id === call.id ? mutation.error?.message : undefined} onDecide={input => mutation.mutate({id: call.id, ...input})} />)}</div>;
}
