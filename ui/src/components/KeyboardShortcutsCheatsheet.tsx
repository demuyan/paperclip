import { t } from "@/i18n";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isMacPlatform } from "@/lib/keyboardShortcuts";

interface ShortcutEntry {
  keys: string[];
  label: string;
  /** Render keys as a simultaneous chord (joined with "+") rather than a
   *  "then" sequence. */
  combo?: boolean;
}

interface ShortcutSection {
  title: string;
  shortcuts: ShortcutEntry[];
}

function buildSections(coordinatorDecisions: boolean): ShortcutSection[] {
  const modKey = isMacPlatform() ? "⌘" : "Ctrl";
  const decisionsShortcuts: ShortcutEntry[] = coordinatorDecisions
    ? [
        { keys: ["j"], get label() { return t("loc.g26.moveDown"); } },
        { keys: ["↓"], get label() { return t("loc.g26.moveDown"); } },
        { keys: ["k"], get label() { return t("loc.g26.moveUp"); } },
        { keys: ["↑"], get label() { return t("loc.g26.moveUp"); } },
        { keys: [modKey, "Enter"], get label() { return t("loc.g26.runPrimaryCardAction"); }, combo: true },
        { keys: ["Enter"], get label() { return t("loc.g26.previewArtifactOrOpenDecision"); } },
        { keys: ["o"], get label() { return t("loc.g26.openLinkedTask"); } },
        { keys: ["y"], get label() { return t("loc.g26.archiveSelectedCard"); } },
        { keys: ["u"], get label() { return t("loc.g26.undoLastArchive"); } },
        { keys: ["m"], get label() { return t("loc.g26.openCardActionsMenu"); } },
        { keys: ["Esc"], get label() { return t("loc.g26.clearSelection"); } },
        { keys: [modKey], get label() { return t("loc.g26.holdToShowButtonShortcutBadges"); } },
      ]
    : [
        { keys: ["j"], get label() { return t("loc.g26.moveDown"); } },
        { keys: ["↓"], get label() { return t("loc.g26.moveDown"); } },
        { keys: ["k"], get label() { return t("loc.g26.moveUp"); } },
        { keys: ["↑"], get label() { return t("loc.g26.moveUp"); } },
        { keys: ["Enter"], get label() { return t("loc.g26.expandOrCollapseDecision"); } },
        { keys: ["x"], get label() { return t("loc.g26.dismissDecision"); } },
        { keys: ["y"], get label() { return t("loc.g26.dismissDecision"); } },
      ];
  return [
    {
      get title() { return t("loc.g26.inbox"); },
      shortcuts: [
        { keys: ["j"], get label() { return t("loc.g26.moveDown"); } },
        { keys: ["↓"], get label() { return t("loc.g26.moveDown"); } },
        { keys: ["k"], get label() { return t("loc.g26.moveUp"); } },
        { keys: ["↑"], get label() { return t("loc.g26.moveUp"); } },
        { keys: ["←"], get label() { return t("loc.g26.collapseSelectedGroup"); } },
        { keys: ["→"], get label() { return t("loc.g26.expandSelectedGroup"); } },
        { keys: ["Enter"], get label() { return t("loc.g26.openSelectedItem"); } },
        { keys: ["a"], get label() { return t("loc.g26.archiveItem"); } },
        { keys: ["y"], get label() { return t("loc.g26.archiveItem"); } },
        { keys: ["r"], get label() { return t("loc.g26.markAsRead"); } },
        { keys: ["U"], get label() { return t("loc.g26.markAsUnread"); } },
      ],
    },
    {
      get title() { return t("loc.g26.taskDetail"); },
      shortcuts: [
        { keys: ["y"], get label() { return t("loc.g26.quickArchiveBackToInbox"); } },
        { keys: ["g", "i"], get label() { return t("loc.g26.goToInbox"); } },
        { keys: ["g", "c"], get label() { return t("loc.g26.focusCommentComposer"); } },
      ],
    },
    {
      get title() { return t("loc.g26.decisions"); },
      shortcuts: decisionsShortcuts,
    },
    {
      get title() { return t("loc.g26.global"); },
      shortcuts: [
        { keys: ["/"], get label() { return t("loc.g26.searchCurrentPageOrQuickSearch"); } },
        { keys: ["c"], get label() { return t("loc.g26.newTask"); } },
        { keys: ["["], get label() { return t("loc.g26.toggleSidebar"); } },
        { keys: ["]"], get label() { return t("loc.g26.togglePanel"); } },
        { keys: ["?"], get label() { return t("loc.g26.showKeyboardShortcuts"); } },
      ],
    },
  ];
}

function KeyCap({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-foreground shadow-(--shadow-extract-10)">
      {children}
    </kbd>
  );
}

export function KeyboardShortcutsCheatsheetContent({
  coordinatorDecisions = true,
}: {
  coordinatorDecisions?: boolean;
} = {}) {
  const sections = buildSections(coordinatorDecisions);
  return (
    <>
      <div className="max-h-(--sz-70vh) overflow-y-auto divide-y divide-border border-t border-border">
        {sections.map((section) => (
          <div key={section.title} className="px-5 py-3">
            <h3 className="mb-2 text-(length:--text-micro) font-semibold uppercase tracking-wider text-muted-foreground">
              {section.title}
            </h3>
            <div className="space-y-1.5">
              {section.shortcuts.map((shortcut) => (
                <div
                  key={shortcut.label + shortcut.keys.join()}
                  className="flex items-center justify-between gap-4"
                >
                  <span className="text-sm text-foreground/90">{shortcut.label}</span>
                  <div className="flex items-center gap-1">
                    {shortcut.keys.map((key, i) => (
                      <span key={key} className="flex items-center gap-1">
                        {i > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {shortcut.combo ? "+" : t("loc.g26.then")}
                          </span>
                        )}
                        <KeyCap>{key}</KeyCap>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-border px-5 py-3">
        <p className="text-xs text-muted-foreground">
          {t("loc.g26.pressPrefix")} <KeyCap>Esc</KeyCap> {t("loc.g26.pressSuffix")}
        </p>
      </div>
    </>
  );
}

export function KeyboardShortcutsCheatsheet({
  open,
  onOpenChange,
  coordinatorDecisions = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coordinatorDecisions?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md gap-0 p-0 overflow-hidden" showCloseButton={false}>
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-base">{t("loc.g26.keyboardShortcuts")}</DialogTitle>
        </DialogHeader>
        <KeyboardShortcutsCheatsheetContent coordinatorDecisions={coordinatorDecisions} />
      </DialogContent>
    </Dialog>
  );
}
