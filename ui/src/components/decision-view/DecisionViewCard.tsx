import { useCallback, useState } from "react";
import type { RequestDecisionViewInteraction } from "@paperclipai/shared";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import type { McpAppDisplayMode } from "../mcp-app/mcp-app-host";
import { DecisionViewFrame } from "./DecisionViewFrame";
import {
  mcpAppNavigationGuardSupported,
  type DecisionViewDraft,
} from "./decision-view-host";

const UNSUPPORTED_BROWSER_MESSAGE = t("loc.g13.unsupportedBrowserMessage");

export interface DecisionViewCardProps {
  interaction: RequestDecisionViewInteraction;
  onSubmitDecision?: (
    interaction: RequestDecisionViewInteraction,
    decision: { value: unknown; summary: string },
  ) => Promise<void> | void;
  onCancelDecision?: (
    interaction: RequestDecisionViewInteraction,
  ) => Promise<void> | void;
  /** Optional initial display mode (useful for Storybook / deep links). */
  initialDisplayMode?: McpAppDisplayMode;
  /** Optional initial expanded state for settled read-only views. */
  defaultExpandedResolved?: boolean;
  /** Optional external error message rendered in the trusted card chrome. */
  errorMessage?: string | null;
  className?: string;
}

function settledOutcomeLabel(interaction: RequestDecisionViewInteraction): string {
  const outcome = interaction.result?.outcome;
  if (outcome === "submitted" || interaction.status === "answered") return t("loc.g13.outcomeSubmitted");
  if (outcome === "stale_target") return t("loc.g13.outcomeExpiredTargetUpdated");
  if (outcome === "superseded_by_comment") return t("loc.g13.outcomeSupersededByComment");
  if (outcome === "superseded_by_newer_request") return t("loc.g13.outcomeSupersededByNewerRequest");
  if (outcome === "skipped") return t("loc.g13.outcomeSkipped");
  if (outcome === "withdrawn") return t("loc.g13.outcomeWithdrawn");
  if (outcome === "issue_closed") return t("loc.g13.outcomeClosedWithTask");
  if (interaction.status === "cancelled") return t("loc.g13.outcomeCancelled");
  if (interaction.status === "expired") return t("loc.g13.outcomeExpired");
  return t("loc.g13.outcomeSettled");
}

/**
 * Trusted Paperclip chrome for `request_decision_view` interactions.
 *
 * Security & UX boundary:
 * - The sandboxed iframe (`DecisionViewFrame`) can ONLY emit live draft state via `window.paperclip.setDraft(...)`.
 * - Paperclip's own trusted footer displays the live human-readable summary and owns the Cancel + Submit buttons.
 * - Settled interactions lock into `readOnly: true` and show the submitted summary + collapsible frozen view.
 */
export function DecisionViewCard({
  interaction,
  onSubmitDecision,
  onCancelDecision,
  initialDisplayMode = "inline",
  defaultExpandedResolved = false,
  errorMessage = null,
  className,
}: DecisionViewCardProps) {
  const isPending = interaction.status === "pending";
  const isReadOnly = !isPending;
  const unsupported = !mcpAppNavigationGuardSupported();

  const [displayMode, setDisplayMode] = useState<McpAppDisplayMode>(initialDisplayMode);
  const [draft, setDraft] = useState<DecisionViewDraft | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resolvedExpanded, setResolvedExpanded] = useState(defaultExpandedResolved);

  const title = interaction.title?.trim() || t("loc.g13.interactiveReview");
  const prompt = interaction.payload.prompt.trim();
  const showPromptSubtitle = Boolean(prompt && prompt !== title);
  const submitLabel = interaction.payload.submitLabel?.trim() || t("loc.g13.submitDecision");
  const cancelLabel = interaction.payload.cancelLabel?.trim() || t("common.cancel");
  const requireDraft = interaction.payload.requireDraft !== false;

  const canSubmit =
    isPending &&
    !submitting &&
    !cancelling &&
    Boolean(onSubmitDecision) &&
    draft?.valid !== false &&
    (!requireDraft || (draft !== null && draft.summary.trim().length > 0));

  const effectiveError = errorMessage || localError;

  const handleDraftChange = useCallback((nextDraft: DecisionViewDraft) => {
    setDraft(nextDraft);
    setLocalError(null);
  }, []);

  const handleDraftInvalid = useCallback((reason: string) => {
    setDraft({
      value: null,
      summary: "",
      valid: false,
    });
    setLocalError(reason);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!onSubmitDecision || !isPending) return;
    if (draft?.valid === false) return;
    const value = draft ? draft.value : null;
    const summary = draft?.summary.trim() || interaction.payload.prompt.trim();
    if (!summary) {
      setLocalError(t("loc.g13.selectBeforeSubmitting"));
      return;
    }
    setSubmitting(true);
    setLocalError(null);
    try {
      await onSubmitDecision(interaction, { value, summary });
      setDisplayMode("inline");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("loc.g13.couldNotSubmitDecision"));
    } finally {
      setSubmitting(false);
    }
  }, [draft, interaction, isPending, onSubmitDecision]);

  const handleCancel = useCallback(async () => {
    if (!onCancelDecision || !isPending) return;
    setCancelling(true);
    setLocalError(null);
    try {
      await onCancelDecision(interaction);
      setDisplayMode("inline");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("loc.g13.couldNotCancelReview"));
    } finally {
      setCancelling(false);
    }
  }, [interaction, isPending, onCancelDecision]);

  const fullscreen = displayMode === "fullscreen" && !unsupported;

  const renderFrame = (mode: McpAppDisplayMode) => (
    <DecisionViewFrame
      title={title}
      html={interaction.payload.html}
      data={interaction.payload.data}
      media={interaction.payload.media}
      readOnly={isReadOnly}
      initialDraft={draft}
      resolvedValue={isReadOnly ? (interaction.result?.value ?? null) : null}
      defaultHeight={interaction.payload.defaultHeight}
      displayMode={mode}
      onRequestDisplayMode={setDisplayMode}
      onDraftChange={handleDraftChange}
      onDraftInvalid={handleDraftInvalid}
      className={mode === "fullscreen" ? "min-h-0 flex-1" : undefined}
    />
  );

  const trustedFooter = isPending ? (
    <div
      data-testid="decision-view-footer"
      className="flex flex-col gap-3 border-t border-border/60 bg-muted/15 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1">
        {draft?.summary ? (
          <p
            data-testid="decision-view-summary"
            className="text-xs font-medium text-foreground/90 leading-snug"
          >
            {draft.summary}
          </p>
        ) : (
          <p
            data-testid="decision-view-summary-placeholder"
            className="text-xs text-muted-foreground"
          >
            {t("loc.g13.previewDecisionHint")}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2">
        {onCancelDecision ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => void handleCancel()}
            disabled={submitting || cancelling}
          >
            {cancelling ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                {t("loc.g13.cancelling")}
              </>
            ) : (
              cancelLabel
            )}
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          data-testid="decision-view-submit"
          onClick={() => void handleSubmit()}
          disabled={!canSubmit}
        >
          {submitting ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              {t("loc.g13.submittingDecision")}
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </div>
  ) : null;

  if (isReadOnly) {
    const isSubmitted =
      interaction.status === "answered" || interaction.result?.outcome === "submitted";
    const resolvedSummary =
      interaction.result?.summary?.trim() ||
      interaction.result?.reason?.trim() ||
      settledOutcomeLabel(interaction);

    return (
      <div
        data-testid="decision-view-card"
        data-status={interaction.status}
        className={cn(
          "min-w-0 overflow-hidden rounded-lg border border-border bg-card",
          ANALYTICS_MASK_CLASS,
          className,
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {isSubmitted ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <span className="truncate text-sm font-medium text-foreground">{title}</span>
            <Badge variant="secondary" className="shrink-0 text-xs font-normal">
              {settledOutcomeLabel(interaction)}
            </Badge>
          </div>
          <div className="flex items-center gap-1.5">
            {!unsupported ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => setResolvedExpanded((prev) => !prev)}
                data-testid="decision-view-toggle-resolved"
              >
                {resolvedExpanded ? (
                  <>
                    <ChevronDown className="mr-1 h-3.5 w-3.5" />
                    {t("loc.g13.hideReview")}
                  </>
                ) : (
                  <>
                    <ChevronRight className="mr-1 h-3.5 w-3.5" />
                    {t("loc.g13.inspectReview")}
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </div>
        <div className="border-t border-border/60 bg-muted/20 px-3.5 py-2 text-xs text-foreground">
          <span data-testid="decision-view-resolved-summary">{resolvedSummary}</span>
        </div>
        {resolvedExpanded && !unsupported ? (
          <div className="border-t border-border/60">
            {fullscreen ? (
              <div className="flex items-center justify-between gap-2 py-2 text-xs text-muted-foreground">
                <span>{t("loc.g13.inspectingReadOnlyFullScreen")}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDisplayMode("inline")}
                >
                  {t("loc.g13.exitFullScreen")}
                </Button>
              </div>
            ) : (
              renderFrame("inline")
            )}
          </div>
        ) : null}
        {fullscreen ? (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) setDisplayMode("inline");
            }}
          >
            <DialogContent
              data-testid="decision-view-fullscreen"
              showCloseButton={false}
              className={cn(
                "inset-4 top-4 left-4 flex h-auto w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-none md:top-4 md:translate-y-0",
                ANALYTICS_MASK_CLASS,
              )}
            >
              <div className="flex min-w-0 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <DialogTitle className="truncate text-sm font-medium">{title}</DialogTitle>
                  <Badge variant="secondary" className="shrink-0 text-xs font-normal">
                    {settledOutcomeLabel(interaction)}
                  </Badge>
                </div>
                <DialogDescription className="sr-only">
                  {t("loc.g13.readOnlyHistoricalReview")}
                </DialogDescription>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDisplayMode("inline")}
                >
                  <Minimize2 className="mr-1.5 h-3.5 w-3.5" />
                  {t("loc.g13.exitFullScreen")}
                </Button>
              </div>
              <div className="flex min-h-0 flex-1 flex-col p-3">{renderFrame("fullscreen")}</div>
              <div className="border-t border-border bg-muted/25 px-4 py-2.5 text-xs text-muted-foreground">
                {resolvedSummary}
              </div>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-testid="decision-view-card"
      data-status={interaction.status}
      className={cn(
        "min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-xs",
        ANALYTICS_MASK_CLASS,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border/60 px-5 pt-4 pb-3.5">
        <div className="min-w-0 space-y-0.5">
          <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
            {title}
          </h3>
          {showPromptSubtitle ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{prompt}</p>
          ) : null}
        </div>
        {!unsupported ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-mr-1.5 -mt-0.5 h-7 w-7 shrink-0 text-muted-foreground/75 hover:text-foreground"
            onClick={() => setDisplayMode(fullscreen ? "inline" : "fullscreen")}
            data-testid="decision-view-expand"
            title={t("loc.g13.expandToFullScreen")}
            aria-label={t("loc.g13.expandToFullScreen")}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>

      {unsupported ? (
        <div
          role="status"
          data-testid="decision-view-unsupported"
          className="px-5 py-4 text-xs text-muted-foreground"
        >
          {UNSUPPORTED_BROWSER_MESSAGE}
        </div>
      ) : fullscreen ? (
        <div
          role="status"
          data-testid="decision-view-fullscreen-placeholder"
          className="flex items-center justify-between gap-2 px-5 py-4 text-xs text-muted-foreground"
        >
          <span>{t("loc.g13.showingReviewFullScreen")}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDisplayMode("inline")}
          >
            {t("loc.g13.backToThread")}
          </Button>
        </div>
      ) : (
        <div>{renderFrame("inline")}</div>
      )}

      {effectiveError ? (
        <div
          role="alert"
          data-testid="decision-view-error"
          className="border-t border-destructive/40 bg-destructive/10 px-5 py-2.5 text-xs text-destructive"
        >
          {effectiveError}
        </div>
      ) : null}

      {fullscreen ? null : trustedFooter}

      {fullscreen ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setDisplayMode("inline");
          }}
        >
          <DialogContent
            data-testid="decision-view-fullscreen"
            showCloseButton={false}
            className={cn(
              "inset-4 top-4 left-4 flex h-auto w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-none md:top-4 md:translate-y-0",
              ANALYTICS_MASK_CLASS,
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
              <div className="min-w-0 space-y-0.5">
                <DialogTitle className="truncate text-sm font-semibold tracking-tight">
                  {title}
                </DialogTitle>
                <DialogDescription className="truncate text-xs">
                  {showPromptSubtitle ? prompt : t("loc.g13.reviewAndSubmitDescription")}
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setDisplayMode("inline")}
                data-testid="decision-view-exit-fullscreen"
              >
                <Minimize2 className="mr-1.5 h-3.5 w-3.5" />
                {t("loc.g13.exitFullScreen")}
              </Button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{renderFrame("fullscreen")}</div>
            {effectiveError ? (
              <div
                role="alert"
                className="border-t border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
              >
                {effectiveError}
              </div>
            ) : null}
            {trustedFooter}
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
