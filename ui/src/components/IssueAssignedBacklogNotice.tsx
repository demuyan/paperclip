import { uiStyle } from "@/lib/ui-refresh";
import { Flag } from "lucide-react";
import type { Agent } from "@paperclipai/shared";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

interface IssueAssignedBacklogNoticeProps {
  issueStatus: string;
  assigneeAgent: Agent | null;
  assigneeUserId?: string | null;
  onResume?: () => void;
  resuming?: boolean;
}

export function IssueAssignedBacklogNotice({
  issueStatus,
  assigneeAgent,
  assigneeUserId,
  onResume,
  resuming,
}: IssueAssignedBacklogNoticeProps) {
  if (issueStatus !== "backlog") return null;
  if (!assigneeAgent && !assigneeUserId) return null;

  const assigneeLabel = assigneeAgent?.name ?? t("loc.g21.common.theAssignee");

  return (
    <div
      data-testid="issue-assigned-backlog-notice"
      data-issue-status={issueStatus}
      className={`mb-3 rounded-md border ${uiStyle("border-amber-300/70 bg-amber-50/90 px-3 py-2.5 text-sm text-amber-950 shadow-sm dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100", "border-warning/50 bg-warning-surface px-3 py-2.5 text-sm text-warning shadow-sm")}`}
    >
      <div className="flex items-start gap-2">
        <Flag className={uiStyle("mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300", "mt-0.5 h-4 w-4 shrink-0 text-warning")} />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="leading-5">
            <span className="font-medium">{t("loc.g21.backlog.parked")}</span> —{" "}
            <span className="font-medium">{assigneeLabel}</span>{" "}
            {t("loc.g21.backlog.willNotBeAsked")}
          </p>
          {assigneeAgent ? (
            <p className={uiStyle("text-xs leading-5 text-amber-800 dark:text-amber-200", "text-xs leading-5 text-warning")}>
              {t("loc.g21.backlog.commentsStillNotify")}
            </p>
          ) : null}
          {onResume ? (
            <div className="pt-0.5">
              <Button
                size="sm"
                variant="outline"
                className={uiStyle("h-7 border-amber-400/70 bg-background/80 text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-background/40 dark:text-amber-100 dark:hover:bg-amber-500/15", "h-7 border-warning/50 bg-background/80 text-warning hover:bg-warning/15 dark:bg-background/40")}
                onClick={onResume}
                disabled={resuming}
                data-testid="issue-assigned-backlog-resume"
              >
                {resuming ? t("loc.g21.backlog.resuming") : t("loc.g21.backlog.resumeNow")}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
