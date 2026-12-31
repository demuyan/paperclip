import { describeError } from "@/api/errors";
import { t, useTranslation } from "@/i18n";
import { useQuery } from "@tanstack/react-query";
import { grokBotApi } from "@/api/grokBot";
import { Link } from "@/lib/router";

export const GROK_BOT_APPROVAL_GUIDANCE = "If work stalls, check the Grok Bot desktop app for pending approvals, especially during file uploads.";
/** The same guidance in the active locale, for surfaces whose surrounding copy is localized. */
export const grokBotApprovalGuidance = () => t("errorCopy.grokBotApprovalGuidance");

/** Reports observed Paperclip activity; this is not a provider availability indicator. */
export function GrokBotWorkSummary({ companyId, agentId }: { companyId: string; agentId: string }) {
  useTranslation();
  const state = useQuery({ queryKey: ["grok-binding", companyId, agentId], queryFn: ({ signal }) => grokBotApi.connection(companyId, agentId, signal), refetchInterval: 10000 });
  const data = state.data, binding = data?.binding, routine = binding?.routine;
  return <div className="space-y-2 text-sm">
    {state.error && <p role="alert" className="text-destructive">{t("setupFlow.grokBot.refreshFailed", { detail: describeError(state.error).body })}</p>}
    <p>{data?.recoveryNeeded ? t("setupFlow.grokBot.recoveryNeeded") : binding?.assignment?.status === "offered" ? t("setupFlow.grokBot.awaitingAcknowledgement") : binding?.assignment ? t("setupFlow.grokBot.working") : routine?.verified ? t("setupFlow.grokBot.noActiveSession") : t("setupFlow.grokBot.setupIncomplete")}</p>
    {data?.currentTask && <Link className="underline" to={`/issues/${data.currentTask.id}`}>{data.currentTask.identifier}: {data.currentTask.title}</Link>}
    <p className="text-muted-foreground">{t("setupFlow.grokBot.queuedTasks", { value: data?.queuedTaskCount ?? t("setupFlow.grokBot.checking") })}</p>
    <p className="text-muted-foreground">{t("setupFlow.grokBot.lastContact", { time: routine?.lastContactAt ? new Date(routine.lastContactAt).toLocaleString() : t("setupFlow.grokBot.notObserved") })}</p>
    <p className="text-xs text-muted-foreground">{t("setupFlow.grokBot.activityNote", { guidance: binding?.assignment && binding.assignment.status !== "offered" ? grokBotApprovalGuidance() : t("setupFlow.grokBot.openDesktopApp") })}</p>
  </div>;
}
