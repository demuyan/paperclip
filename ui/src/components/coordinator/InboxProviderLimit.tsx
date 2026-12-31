import type { ReactNode } from "react";
import { AnimatePresence } from "motion/react";
import type { AttentionItem, AttentionProviderLimit } from "@paperclipai/shared";
import { Link } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { ANALYTICS_WORK_CONTENT_CLASS } from "@/lib/analytics/privacy";
import { t, useTranslation } from "@/i18n";

// Stands in for the time while the sentence is translated, so the time keeps its <time> element.
const TIME_SLOT = "\u0001";

/** A translated sentence whose `{{time}}` is a real <time> element. */
function withTime(key: string, iso: string, options: { count?: number } = {}): ReactNode {
  const [before, after = ""] = t(key, { ...options, time: TIME_SLOT }).split(TIME_SLOT);
  return <>{before}<time dateTime={iso}>{formatDateTime(iso)}</time>{after}</>;
}

function RetryStatus({ limit }: { limit: AttentionProviderLimit }) {
  if (limit.state === "needs_retry") return t("inboxCards.limit.needsRetry");
  if (limit.state === "retry_requested") return t("inboxCards.limit.retryRequested");
  return limit.retryAt ? withTime("inboxCards.limit.retryScheduledFor", limit.retryAt) : t("inboxCards.limit.retryScheduled");
}

/** This disclosure has no dismissal or retry action. Both belong to the child cards. */
export function InboxLimitCards({ items, renderCard }: {
  items: readonly AttentionItem[];
  renderCard: (item: AttentionItem) => ReactNode;
}) {
  useTranslation();
  const chains = items.filter(item => item.providerLimit?.grouping === "retry_chain" && item.relatedIssue);
  const taskCount = new Set(chains.map(item => item.relatedIssue!.id)).size;
  if (taskCount < 2) return <AnimatePresence mode="popLayout" initial={false}>{items.map(renderCard)}</AnimatePresence>;
  const grouped = new Set(chains);
  return <AnimatePresence mode="popLayout" initial={false}>{items.map(item => {
    if (!grouped.has(item)) return renderCard(item);
    if (item !== chains[0]) return null;
    return <details key="usage-limits" className="coordinator-decision-card">
      <summary className="cursor-pointer font-medium">{t("inboxCards.limit.tasksHitLimits", { count: taskCount })}</summary>
      <div className="mt-3 space-y-3"><AnimatePresence mode="popLayout" initial={false}>{chains.map(renderCard)}</AnimatePresence></div>
    </details>;
  })}</AnimatePresence>;
}

export function InboxProviderLimit({ item, evidence }: { item: AttentionItem; evidence: readonly AttentionItem[] }) {
  useTranslation();
  const state = item.providerLimit!;
  if (state.grouping === "retry_chain" && item.relatedIssue) {
    const task = item.relatedIssue;
    return <div className="space-y-2">
      <h2><Link to={task.href!}>{task.identifier} <span className={ANALYTICS_WORK_CONTENT_CLASS}>{task.title}</span></Link></h2>
      <p className="text-sm"><RetryStatus limit={state} /></p>
      <p className="text-sm text-muted-foreground">{t("inboxCards.limit.attempts", { count: state.attempts })} · {state.resetAt
        ? withTime("inboxCards.limit.providerResetAt", state.resetAt)
        : t("inboxCards.limit.resetUnknown")}</p>
      <div className="flex flex-wrap items-center gap-3">
        {state.state === "needs_retry" && <Button size="sm" asChild><Link to={task.href!}>{t("inboxCards.limit.openTaskToRetry")}</Link></Button>}
        <Link to={`/agents/${state.agentId}/runs/${state.runId}`} className="text-sm underline">{t("inboxCards.limit.agentRunLog", { agent: state.agentName })}</Link>
      </div>
    </div>;
  }
  const members = [item, ...evidence].filter(member => member.providerLimit && member.relatedIssue);
  const tasks = [...new Map(members.map(member => [member.relatedIssue!.id, member])).values()];
  const manual = tasks.filter(task => task.providerLimit!.state === "needs_retry");
  const title = manual.length
    ? t("inboxCards.limit.needRetryTitle", { count: manual.length })
    : t("inboxCards.limit.pausedTitle", { count: tasks.length });
  const scheduled = tasks.filter(task => task.providerLimit!.state === "scheduled");
  const firstRetry = scheduled[0]?.providerLimit?.retryAt;
  const sharedRetryAt = firstRetry && scheduled.every(task => task.providerLimit!.retryAt === firstRetry) ? firstRetry : null;
  return <div className="space-y-3">
    <h2>{title}</h2>
    {state.resetAt && <p className="text-sm text-muted-foreground">{withTime("inboxCards.limit.providerResetAtSentence", state.resetAt)}</p>}
    {scheduled.length > 0 && <p className="text-sm text-muted-foreground">{sharedRetryAt
      ? withTime("inboxCards.limit.scheduledCountAt", sharedRetryAt, { count: scheduled.length })
      : t("inboxCards.limit.scheduledCount", { count: scheduled.length })}</p>}
    {!scheduled.length && !manual.length && <p className="text-sm text-muted-foreground">{t("inboxCards.limit.requestedWaiting")}</p>}
    {manual.length > 0 && <p className="text-sm text-muted-foreground">{t("inboxCards.limit.openAffected")}</p>}
    <details><summary className="cursor-pointer text-sm">{t("inboxCards.limit.viewTasks", { count: tasks.length })}</summary>
      <ul className="mt-2 space-y-2">{tasks.map(member => {
        const task = member.relatedIssue!;
        const limit = member.providerLimit!;
        return <li key={task.id} className="flex flex-wrap items-center gap-2 text-sm">
          <Link to={task.href!} className="underline">{task.identifier} <span className={ANALYTICS_WORK_CONTENT_CLASS}>{task.title}</span></Link>
          <span>{limit.agentName} · <RetryStatus limit={limit} /></span>
          <Link to={`/agents/${limit.agentId}/runs/${limit.runId}`} className="underline">{t("inboxCards.limit.runLog")}</Link>
        </li>;
      })}</ul>
    </details>
    {manual.length === 1 && <Button size="sm" asChild><Link to={manual[0]!.relatedIssue!.href!}>{t("inboxCards.limit.openTaskToRetry")}</Link></Button>}
  </div>;
}
