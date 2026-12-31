import { AlertTriangle } from "lucide-react";
import { t, useTranslation } from "@/i18n";
import type { ToolProfileListItem } from "@paperclipai/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type ProfileActionDialogKind = "archive" | "delete" | "restore";

export function ProfileActionDialog({
  kind,
  profile,
  pending,
  onClose,
  onArchive,
  onRestore,
  onDelete,
}: {
  kind: ProfileActionDialogKind | null;
  profile: Pick<ToolProfileListItem, "summary"> | null;
  pending: boolean;
  onClose: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}) {
  useTranslation();
  if (!kind || !profile) return null;

  const defaultDeleteBlocked = kind === "delete" && profile.summary.isCompanyDefault;
  const copy = {
    archive: {
      title: t("toolsPages.profiles.action.archiveTitle"),
      body: t("toolsPages.profiles.action.archiveBody", { count: profile.summary.appliesToAgentCount }),
      confirm: t("toolsPages.profiles.action.archive"),
      action: onArchive,
    },
    restore: {
      title: t("toolsPages.profiles.action.restoreTitle"),
      body: t("toolsPages.profiles.action.restoreBody"),
      confirm: t("toolsPages.profiles.action.restore"),
      action: onRestore,
    },
    delete: {
      title: t("toolsPages.profiles.action.deleteTitle"),
      body: defaultDeleteBlocked
        ? t("toolsPages.profiles.action.deleteBlockedBody")
        : t("toolsPages.profiles.action.deleteBody", { count: profile.summary.assignmentCount }),
      confirm: t("toolsPages.profiles.action.delete"),
      action: onDelete,
    },
  }[kind];

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.body}</DialogDescription>
        </DialogHeader>
        {defaultDeleteBlocked ? (
          <div className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t("toolsPages.profiles.action.deleteBlockedHint")}</span>
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            variant={kind === "delete" ? "destructive" : "default"}
            disabled={pending || defaultDeleteBlocked}
            onClick={copy.action}
          >
            {copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
