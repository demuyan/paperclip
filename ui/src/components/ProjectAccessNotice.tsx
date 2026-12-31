import { describeError } from "@/api/errors";
import { ShieldCheck, ShieldX, ArrowRight } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "../lib/utils";
import { t } from "@/i18n";

export interface ProjectAccessNoticeProps {
  agentName?: string;
  projectName?: string;
  ready: boolean;
  canManage: boolean;
  canRetry: boolean;
  onManage: () => void;
  onRetry: () => void;
  error?: Error | null;
  className?: string;
}

export function ProjectAccessNotice({ agentName = t("loc.g30.thisAgent"), projectName, ready, canManage, canRetry, onManage, onRetry, error, className }: ProjectAccessNoticeProps) {
  return <section role={ready ? "status" : "alert"} aria-label={t("loc.g30.projectAccess")} className={cn("space-y-4 rounded-lg border border-border p-4", className)}>
    <div className="flex items-start gap-3">
      {ready ? <ShieldCheck className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden /> : <ShieldX className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />}
      <div className="min-w-0 space-y-2">
        <h3 className="text-sm font-semibold">{ready ? t("loc.g30.projectAccessReady") : t("loc.g30.agentCannotAccessProject", { agentName })}</h3>
        <p className="text-sm text-muted-foreground">{ready
          ? t("loc.g30.projectAccessReadyDescription")
          : t("loc.g30.projectAccessNeededDescription", { project: projectName ?? t("loc.g30.aProject") })}</p>
        {!ready && !canManage && <p className="text-sm text-muted-foreground">{t("loc.g30.agentManagementPermissionHint")}</p>}
      </div>
    </div>
    <div className="flex flex-wrap gap-2 pl-8">
      {ready ? canRetry && <Button size="sm" onClick={onRetry}>{t("loc.g30.retryTask")}<ArrowRight className="size-4" aria-hidden /></Button>
        : <Button size="sm" variant="outline" onClick={onManage}>{canManage ? t("loc.g30.manageProjectAccess") : t("loc.g30.viewAgentAccess")}<ArrowRight className="size-4" aria-hidden /></Button>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{describeError(error).body}</p>}
    {!ready && <details className="pl-8 text-xs text-muted-foreground"><summary className="cursor-pointer">{t("loc.g30.runDetails")}</summary>
      <dl className="mt-3 grid grid-cols-2 gap-2"><dt>{t("loc.g30.stoppedDuring")}</dt><dd>{t("loc.g30.workspaceSetup")}</dd><dt>{t("loc.g30.reason")}</dt><dd>{t("loc.g30.projectOutsideAllowedScope")}</dd><dt>{t("loc.g30.providerStarted")}</dt><dd>{t("loc.g30.no")}</dd></dl>
    </details>}
  </section>;
}
