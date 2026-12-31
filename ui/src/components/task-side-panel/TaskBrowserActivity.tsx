import { t, useTranslation } from "@/i18n";
import type { TaskBrowser } from "@paperclipai/shared";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TaskBrowserActivity({
  browser,
  label: labelProp,
  onOpen,
}: {
  browser: TaskBrowser;
  label?: string;
  onOpen?: (id: string) => void;
}) {
  useTranslation();
  const label = labelProp ?? t("taskPanelRecords.taskPanel.browser.label");
  const closed = browser.status === "closed" || browser.status === "failed";
  return (
    <div className="flex flex-wrap items-center gap-2 py-1 text-sm" aria-label={t("taskPanelRecords.taskPanel.browser.sessionOf", { label })}>
      <Globe className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>{label}</span>
      <span className="text-muted-foreground">· {t(`taskPanelRecords.taskPanel.browser.status.${browser.status}`, { defaultValue: browser.status })}</span>
      {onOpen && (
        <Button variant="ghost" size="sm" onClick={() => onOpen(browser.id)}>
          {closed ? t("taskPanelRecords.taskPanel.browser.viewSession") : t("taskPanelRecords.taskPanel.browser.openBrowser")}
        </Button>
      )}
    </div>
  );
}
