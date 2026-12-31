import { TaskVoiceLauncher } from "@/components/voice/TaskVoiceLauncher";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Paperclip, Settings } from "lucide-react";
import type {
  ChatPublicationState,
  ChatFileTransferPhase,
  IssueAttachment,
} from "@paperclipai/shared";
import {
  chatEndpointsApi,
  type ChatProvider,
  type ChatPublicationSummary,
  type ExternalChannelBindingSummary,
} from "@/api/chatEndpoints";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/context/ToastContext";
import { Link } from "@/lib/router";
import { cn } from "@/lib/utils";
import { queryKeys } from "@/lib/queryKeys";
import { useChatConnectorsEnabled, chatProviderVisible } from "@/hooks/useChatConnectorsEnabled";
import { issuesApi } from "@/api/issues";
import { describeError } from "@/api/errors";
import { classifySendFailure, type SendOutcome } from "@/lib/pending-send";
import { useAutoResend } from "@/hooks/useDurableSubmit";
import { useDraftOwner, useDraftOwnerReader } from "@/hooks/useDraftOwner";
import { useAccountBoundMutation } from "@/hooks/useAccountBoundMutation";
import { retryTransientOnly } from "@/lib/query-client";
import { useQueryView } from "@/components/QueryView";
import {
  boardSendDraftKey,
  clearBoardSendDraft,
  canDismissBoardSendBatch,
  readBoardSendDraft,
  readBoardSendRejection,
  writeBoardSendDraft,
  type BoardSendRejection,
  type RetainedBoardSend,
} from "./board-send-draft";

import { LegacyBoardSendNotice } from "./LegacyBoardSendNotice";
import { AppLogo } from "@/pages/apps/AppLogo";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { t } from "@/i18n";

const providerNames: Record<ChatProvider, string> = {
  speko: "Speko",
  slack: "Slack",
  github: "GitHub",
  discord: "Discord",
  "microsoft-teams": "Microsoft Teams",
  telegram: "Telegram",
  agentmail: "AgentMail",
  "imessage-photon": "iMessage Photon",
};

type PublicationFeedback = {
  title: string;
  body: string;
  tone: "info" | "success" | "warn" | "error";
};

const publicationFeedback: Record<ChatPublicationState, PublicationFeedback> = {
  awaiting_consent: {
    get title() { return t("loc.g10.feedbackAwaitingConsentTitle"); },
    get body() { return t("loc.g10.feedbackAwaitingConsentBody"); },
    tone: "info",
  },
  published: {
    get title() { return t("loc.g10.feedbackPublishedTitle"); },
    get body() { return t("loc.g10.feedbackPublishedBody"); },
    tone: "success",
  },
  pending: {
    get title() { return t("loc.g10.feedbackPendingTitle"); },
    get body() { return t("loc.g10.feedbackPendingBody"); },
    tone: "info",
  },
  streaming: {
    get title() { return t("loc.g10.feedbackStreamingTitle"); },
    get body() { return t("loc.g10.feedbackStreamingBody"); },
    tone: "info",
  },
  retry: {
    get title() { return t("loc.g10.feedbackRetryTitle"); },
    get body() { return t("loc.g10.feedbackRetryBody"); },
    tone: "warn",
  },
  delivery_unknown: {
    get title() { return t("loc.g10.feedbackDeliveryUnknownTitle"); },
    get body() { return t("loc.g10.feedbackDeliveryUnknownBody"); },
    tone: "warn",
  },
  failed: {
    get title() { return t("loc.g10.feedbackFailedTitle"); },
    get body() { return t("loc.g10.feedbackFailedBody"); },
    tone: "error",
  },
  cancelled: {
    get title() { return t("loc.g10.feedbackCancelledTitle"); },
    get body() { return t("loc.g10.feedbackCancelledBody"); },
    tone: "info",
  },
};

const filePhaseLabels: Record<ChatFileTransferPhase, string> = {
  get consent_pending() { return t("loc.g10.filePhaseConsentPending"); },
  get consent_sending() { return t("loc.g10.filePhaseConsentSending"); },
  get consent_unknown() { return t("loc.g10.filePhaseConsentUnknown"); },
  get awaiting_consent() { return t("loc.g10.filePhaseAwaitingConsent"); },
  get upload_pending() { return t("loc.g10.filePhaseUploadPending"); },
  get uploading() { return t("loc.g10.filePhaseUploading"); },
  get upload_unknown() { return t("loc.g10.filePhaseUploadUnknown"); },
  get file_info_pending() { return t("loc.g10.filePhaseFileInfoPending"); },
  get file_info_sending() { return t("loc.g10.filePhaseFileInfoSending"); },
  get file_info_unknown() { return t("loc.g10.filePhaseFileInfoUnknown"); },
  get delivered() { return t("loc.g10.filePhaseDelivered"); },
  get declined() { return t("loc.g10.filePhaseDeclined"); },
  get expired() { return t("loc.g10.filePhaseExpired"); },
  get cancelled() { return t("loc.g10.filePhaseCancelled"); },
  get conflict() { return t("loc.g10.filePhaseConflict"); },
};

export function useIssueChatBinding(companyId: string, issueId: string, skipExternalBinding = false) {
  const { enabled } = useChatConnectorsEnabled();
  const queryEnabled = !skipExternalBinding && Boolean(companyId && issueId) && !issueId.startsWith("chat:");
  const query = useQuery({
    queryKey: ["issue-chat-binding", companyId, issueId],
    queryFn: () => chatEndpointsApi.getIssueBinding(issueId),
    enabled: queryEnabled,
  });
  return {
    binding: queryEnabled && chatProviderVisible(query.data?.provider, enabled) ? (query.data ?? null) : null,
    isLoading: queryEnabled && query.isLoading,
  };
}

export type ExternalComposerDraft = {
  storageKey: string;
  composing: boolean;
  body: string;
  selectedAttachmentIds: string[];
};

type ConnectedTaskProps = {
  className?: string;
  attachments?: IssueAttachment[];
  companyId: string;
  issueId: string;
  issueCacheRefs?: string[];
  assigneeAgentId?: string | null;
  composerDraftRef?: { current: ExternalComposerDraft | null };
  skipExternalBinding?: boolean;
};

export function ExternallyConnectedTaskBanner(props: ConnectedTaskProps) {
  const { binding } = useIssueChatBinding(props.companyId, props.issueId, props.skipExternalBinding);
  const draftOwner = useDraftOwner();
  return <>
    {draftOwner !== undefined && binding && binding.provider !== "speko" && binding.provider !== "agentmail" && <ConnectedTaskComposer
      key={boardSendDraftKey(props.companyId, props.issueId, binding.endpointId, binding.conversationId, draftOwner)}
      {...props}
      binding={binding}
      draftOwner={draftOwner}
    />}
    <TaskVoiceLauncher companyId={props.companyId} issueId={props.issueId} agentId={props.assigneeAgentId} boundEndpointId={binding?.provider === "speko" ? binding.endpointId : undefined} />
  </>;
}

function ConnectedTaskComposer({
  className,
  attachments = [],
  companyId,
  issueId,
  issueCacheRefs,
  composerDraftRef,
  binding,
  draftOwner,
}: ConnectedTaskProps & { binding: ExternalChannelBindingSummary; draftOwner: string }) {
  const readOwner = useDraftOwnerReader();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [composing, setComposing] = useState(false);
  const [body, setBody] = useState("");
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useState<string[]>([]);
  const [publication, setPublication] = useState<ChatPublicationSummary | null>(null);
  const idempotencyKey = useRef<string | null>(null);
  const retainedSend = useRef<RetainedBoardSend | null>(null);
  const retainedScopeKey = useRef<string | null>(null);
  const [unconfirmedRequest, setUnconfirmedRequest] = useState(false);
  const [rejection, setRejection] = useState<BoardSendRejection | null>(null);
  const [excludedAttachmentIds, setExcludedAttachmentIds] = useState<string[]>([]);
  const [selectionNotice, setSelectionNotice] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [unownedRequest, setUnownedRequest] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadInFlight = useRef(false);
  const mounted = useRef(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedAttachments, setUploadedAttachments] = useState<IssueAttachment[]>([]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const storageKey = binding
    ? boardSendDraftKey(companyId, issueId, binding.endpointId, binding.conversationId, draftOwner)
    : null;
  const legacyStorageKey = boardSendDraftKey(companyId, issueId, binding.endpointId, binding.conversationId);
  const loadedStorageKey = useRef<string | null>(null);
  useEffect(() => {
    if (!storageKey || loadedStorageKey.current === storageKey) return;
    loadedStorageKey.current = storageKey;
    try {
      if (sessionStorage.getItem(legacyStorageKey) !== null) {
        setUnownedRequest(true);
        setStorageError(t("loc.g10.unknownSenderError"));
        setComposing(true);
        return;
      }
      const saved = readBoardSendDraft(storageKey);
      const unsent = !saved && composerDraftRef?.current?.storageKey === storageKey ? composerDraftRef.current : null;
      retainedScopeKey.current = storageKey;
      retainedSend.current = saved;
      idempotencyKey.current = saved?.idempotencyKey ?? null;
      setBody(saved?.body ?? unsent?.body ?? "");
      setSelectedAttachmentIds(saved?.attachmentIds ?? unsent?.selectedAttachmentIds ?? []);
      setPublication(saved?.publication ?? null);
      setUnconfirmedRequest(Boolean(saved && !saved.publication && !saved.rejection));
      setRejection(saved?.rejection ?? null);
      setComposing(Boolean(saved || unsent?.composing));
      setStorageError(null);
    } catch {
      setStorageError(t("loc.g10.savedDeliveryIdentityError"));
      setComposing(true);
    }
  }, [composerDraftRef, legacyStorageKey, storageKey, unownedRequest]);
  const deliveryScopeReady = Boolean(
    storageKey && loadedStorageKey.current === storageKey && retainedScopeKey.current === storageKey,
  );
  useEffect(() => {
    if (!composerDraftRef || !deliveryScopeReady || !storageKey) return;
    if (retainedSend.current || (!composing && !body && selectedAttachmentIds.length === 0)) {
      if (composerDraftRef.current?.storageKey === storageKey) composerDraftRef.current = null;
      return;
    }
    composerDraftRef.current = { storageKey, composing, body, selectedAttachmentIds };
  }, [body, composerDraftRef, composing, deliveryScopeReady, selectedAttachmentIds, storageKey]);
  const invalidateTask = useCallback(() => {
    for (const ref of new Set([issueId, ...(issueCacheRefs ?? [])])) {
      for (const queryKey of [
        queryKeys.issues.comments(ref),
        queryKeys.issues.attachments(ref),
        queryKeys.issues.detail(ref),
        queryKeys.issues.activity(ref),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    }
  }, [issueId, issueCacheRefs, queryClient]);
  const finishPublication = useCallback(() => {
    if (storageKey) {
      try {
        clearBoardSendDraft(storageKey);
      } catch {
        /* The retained anchor remains safe to recheck after reload. */
      }
    }
    retainedSend.current = null;
    setUnconfirmedRequest(false);
    setRejection(null);
    setSelectionNotice(false);
    setPublication(null);
    idempotencyKey.current = null;
    setBody("");
    setSelectedAttachmentIds([]);
    setUploadedAttachments([]);
    setUploadError(null);
    setComposing(false);
    invalidateTask();
    pushToast(publicationFeedback.published);
  }, [invalidateTask, pushToast, storageKey]);
  // Keep the first returned ID as the anchor. A batch's blocking row may
  // change as text and files finish; no read is allowed to submit another send.
  const publicationStatus = useQuery({
    queryKey: [
      "chat-publication-batch",
      draftOwner,
      companyId,
      binding?.endpointId,
      binding?.conversationId,
      publication?.id,
    ],
    queryFn: () =>
      chatEndpointsApi.getPublicationBatchStatus(
        binding!.endpointId,
        binding!.conversationId,
        publication!.id,
      ),
    enabled: deliveryScopeReady && Boolean(publication),
    staleTime: 0,
    refetchInterval: 2_000,
    refetchIntervalInBackground: false,
    retry: retryTransientOnly(0),
  });
  // Read publication status through the shared view: the receipt render uses
  // the cached batch during transient refetch failures,and a no-data failure
  // drops into readable copy.
  const publicationStatusView = useQueryView(publicationStatus);
  useEffect(() => {
    const batch = publicationStatus.data;
    if (
      publication &&
      batch &&
      batch.total > 0 &&
      batch.published === batch.total &&
      batch.publication.state === "published"
    ) {
      finishPublication();
    }
  }, [publication, publicationStatus.data, finishPublication]);
  const publish = useAccountBoundMutation({
    mutationFn: (input: {
      attachmentIds: string[];
      body: string;
      idempotencyKey: string;
      endpointId: string;
      conversationId: string;
    }) => {
      if (readOwner() !== draftOwner) throw new DOMException(t("loc.g10.accountChangedError"), "AbortError");
      return chatEndpointsApi.publishBoardMessage(
        input.endpointId,
        input.conversationId,
        input.body,
        input.idempotencyKey,
        input.attachmentIds,
      );
    },
    onSuccess: (result) => {
      invalidateTask();
      const feedback = publicationFeedback[result.state];
      setPublication(result.state === "published" ? null : result);
      if (result.state === "published") {
        finishPublication();
        return;
      }
      setUnconfirmedRequest(false);
      if (storageKey && retainedSend.current) {
        retainedSend.current = {
          ...retainedSend.current,
          publication: {
            id: result.id,
            state: result.state,
            attempts: result.attempts,
          },
        };
        try {
          writeBoardSendDraft(storageKey, retainedSend.current);
        } catch {
          // The pre-POST payload/key is already persisted. It remains a safe,
          // explicit same-request retry when the publication ID cannot be saved.
        }
      }
      pushToast({
        ...feedback,
        action: {
          get label() { return t("loc.g10.viewActivity"); },
          href: `/apps/chat/${binding!.endpointId}/activity`,
        },
      });
    },
    onError: (error, request) => {
      const rejected = readBoardSendRejection(error, request);
      if (rejected && retainedSend.current && storageKey) {
        const saved = { ...retainedSend.current, rejection: rejected };
        try {
          // Keep the negative receipt through reload before offering a new key.
          writeBoardSendDraft(storageKey, saved);
        } catch {
          setStorageError(t("loc.g10.rejectedSendSaveError"));
          return;
        }
        retainedSend.current = saved;
        setRejection(rejected);
        setUnconfirmedRequest(false);
        invalidateTask();
        pushToast({
          get title() { return t("loc.g10.updateNotSent"); },
          get body() { return t("loc.g10.rejectedToastBody"); },
          tone: "error",
        });
        return;
      }
      // Outages and lost receipts resend on their own with the same request
      // identity; the inline notice covers them.
      if (classifySendFailure(error) === "pending") return;
      pushToast({
        get title() { return t("loc.g10.couldntConfirmDelivery"); },
        get body() { return t("loc.g10.couldntConfirmDeliveryBody", { detail: describeError(error).body }); },
        tone: "error",
      });
    },
  });
  // A send that failed with an outage or a lost receipt in this session
  // resends with its saved key; the server returns the original publication
  // instead of queueing another message. A send restored after reload has an
  // unknown outcome and waits for an explicit retry.
  const resendWaiting = Boolean(
    deliveryScopeReady &&
    unconfirmedRequest &&
    retainedSend.current &&
    !rejection &&
    !publication &&
    !storageError &&
    publish.status === "error" &&
    classifySendFailure(publish.error) === "pending",
  );
  const autoResend = useAutoResend({
    sourceId: `board-send:${storageKey ?? issueId}`,
    active: resendWaiting,
    resend: async (): Promise<SendOutcome> => {
      const input = retainedSend.current;
      if (!input || readOwner() !== draftOwner) return "rejected";
      try {
        await publish.mutateAsync({
          ...input,
          endpointId: binding.endpointId,
          conversationId: binding.conversationId,
        });
        return "sent";
      } catch (error) {
        return classifySendFailure(error);
      }
    },
  });
  // Automatic resends gave up while online; only Resend now tries again.
  const resendStalled = resendWaiting && autoResend.stalled && !autoResend.resending;
  const uploadDisabled = Boolean(
    retainedSend.current ||
    publication ||
    publish.isPending ||
    publish.isError ||
    unconfirmedRequest ||
    storageError ||
    !deliveryScopeReady ||
    uploading,
  );
  async function uploadFile(file: File) {
    if (uploadDisabled || uploadInFlight.current || retainedSend.current)
      return;
    uploadInFlight.current = true;
    setUploading(true);
    setUploadError(null);
    try {
      const attachment = await issuesApi.uploadAttachment(
        companyId,
        issueId,
        file,
      );
      if (!mounted.current) return;
      setUploadedAttachments((current) => [...current, attachment]);
      setSelectedAttachmentIds((current) => [...current, attachment.id]);
      idempotencyKey.current = null;
    } catch (error) {
      if (mounted.current) {
        setUploadError(
          t("loc.g10.uploadErrorBody", { detail: describeError(error).body }),
        );
      }
    } finally {
      uploadInFlight.current = false;
      if (mounted.current) setUploading(false);
      // An interrupted response may still have stored the file on this task.
      invalidateTask();
    }
  }
  // Keep newly uploaded files usable before the task refetch completes. Once
  // present, server metadata wins (especially a file bound to a sent comment).
  const taskAttachments = [
    ...new Map(
      [...uploadedAttachments, ...attachments].map((attachment) => [
        attachment.id,
        attachment,
      ]),
    ).values(),
  ];
  useEffect(() => {
    // Metadata may arrive after this file was selected but before Send. Never
    // silently keep a now-hidden selection, and never rewrite a retained send.
    if (retainedSend.current) return;
    const newlyBound = attachments
      .filter((file) => file.issueCommentId !== null)
      .map((file) => file.id);
    if (!selectedAttachmentIds.some((id) => newlyBound.includes(id))) return;
    setSelectedAttachmentIds((current) =>
      current.filter((id) => !newlyBound.includes(id)),
    );
    setSelectionNotice(true);
    idempotencyKey.current = null;
  }, [attachments, selectedAttachmentIds]);
  const showingRetainedFiles = Boolean(retainedSend.current);
  // Comment binding removes files from new-send eligibility, not from the
  // immutable receipt for the current send. Saved names survive reload while
  // task metadata is loading (or a selected attachment has since been removed).
  const visibleAttachments = retainedSend.current
    ? retainedSend.current.attachmentIds.map((id) => ({
        id,
        originalFilename:
          retainedSend.current?.attachmentNames?.find((file) => file.id === id)
            ?.name ??
          taskAttachments.find((attachment) => attachment.id === id)
            ?.originalFilename ??
          t("loc.g10.selectedTaskFileUnavailable"),
      }))
    : taskAttachments.filter(
        (attachment) =>
          attachment.issueCommentId === null &&
          !excludedAttachmentIds.includes(attachment.id),
      );
  const currentPublication = publicationStatus.data?.publication ?? publication;
  const batch = publicationStatus.data;
  const dismissible =
    Boolean(publicationStatus.data) &&
    !publicationStatus.isFetching &&
    canDismissBoardSendBatch(batch);
  const mixedTerminal =
    canDismissBoardSendBatch(batch) && batch!.published < batch!.total;
  const currentFeedback = mixedTerminal
    ? {
        get title() { return t("loc.g10.feedbackMixedTitle"); },
        get body() { return t("loc.g10.feedbackMixedBody"); },
        tone: "info" as const,
      }
    : currentPublication?.state === "cancelled" &&
        (batch?.awaitingConsent ?? 0) > 0
      ? {
          get title() { return t("loc.g10.feedbackRemainingConsentTitle"); },
          get body() { return t("loc.g10.feedbackRemainingConsentBody"); },
          tone: "info" as const,
        }
      : currentPublication
        ? publicationFeedback[currentPublication.state]
        : null;
  const activityPath = `/apps/chat/${binding.endpointId}/activity`;
  return (
    <section
      aria-label={t("loc.g10.externalConversation")}
      className={cn("task-context-notice space-y-3", className)}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2.5 md:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3 md:basis-64">
          <AppLogo
            name={providerNames[binding.provider]}
            brandKey={binding.provider}
            size={24}
            compact
            className="rounded-md"
          />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {t("loc.g10.connectedTo", { provider: providerNames[binding.provider] })}
            </p>
            <p className={cn("truncate text-xs text-muted-foreground", ANALYTICS_MASK_CLASS)}>
              {binding.externalLabel} · {binding.provider === "slack"
                ? t("loc.g10.slackSyncNotice")
                : t("loc.g10.fixedAssignmentNotice")}
            </p>
          </div>
        </div>
        <div className="order-1 flex w-full min-w-0 flex-wrap items-center gap-2 md:order-none md:w-auto">
          {binding.externalUrl && (
            <Button asChild size="sm" variant="outline" className="flex-1 md:flex-initial">
              <a href={binding.externalUrl} target="_blank" rel="noreferrer">
                {t("loc.g10.openProvider", { provider: providerNames[binding.provider] })} <ExternalLink />
              </a>
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="flex-1 md:flex-initial"
            onClick={() => setComposing((value) => !value)}
          >
            {t("loc.g10.sendToChannel")}
          </Button>
        </div>
        <Button asChild size="icon-sm" variant="ghost" className="shrink-0 text-muted-foreground hover:text-foreground">
          <Link to={`/apps/chat/${binding.endpointId}/conversations`} aria-label={t("loc.g10.connectionSettings")} title={t("loc.g10.connectionSettings")}>
            <Settings className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
      {composing && (
        <div className="space-y-2 border-t border-border pt-3">
          <label
            className="text-xs font-medium"
            htmlFor="external-board-update"
          >
            {t("loc.g10.taskUpdate")}
          </label>
          <Textarea
            id="external-board-update"
            value={body}
            disabled={
              Boolean(publication) ||
              Boolean(rejection) ||
              publish.isError ||
              unconfirmedRequest ||
              Boolean(storageError) ||
              !deliveryScopeReady
            }
            onChange={(event) => {
              setBody(event.target.value);
              idempotencyKey.current = null;
              publish.reset();
            }}
            placeholder={t("loc.g10.taskUpdatePlaceholder")}
          />
          {selectedAttachmentIds.length > 0 && !body.trim() && (
            <p className="text-xs text-muted-foreground">
              {t("loc.g10.addMessageForFiles")}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              className="hidden"
              aria-label={t("loc.g10.attachFileAria")}
              disabled={uploadDisabled}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void uploadFile(file);
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploadDisabled}
              onClick={() => fileInput.current?.click()}
            >
              <Paperclip />
              {uploading ? t("loc.g10.uploading") : t("loc.g10.attachFile")}
            </Button>
            <p className="text-xs text-muted-foreground">
              {t("loc.g10.filesStayOnTask")}
            </p>
          </div>
          {uploadError && (
            <p role="alert" className="text-xs text-destructive">
              {uploadError}
            </p>
          )}
          {selectionNotice && (
            <p role="status" className="text-xs text-muted-foreground">
              {t("loc.g10.selectionNotice")}
            </p>
          )}
          {visibleAttachments.length > 0 && (
            <fieldset
              className="space-y-2 rounded-md border border-border bg-background p-3"
              disabled={
                showingRetainedFiles ||
                Boolean(publication) ||
                publish.isError ||
                unconfirmedRequest ||
                Boolean(storageError) ||
                !deliveryScopeReady
              }
            >
              <legend className="px-1 text-xs font-medium">
                {showingRetainedFiles
                  ? t("loc.g10.filesInThisSend")
                  : t("loc.g10.includeTaskFiles")}
              </legend>
              <p className="text-xs text-muted-foreground">
                {binding.provider === "github"
                  ? t("loc.g10.githubFileNotice")
                  : binding.provider === "microsoft-teams" &&
                      !showingRetainedFiles
                    ? t("loc.g10.teamsFileNotice")
                    : showingRetainedFiles
                      ? t("loc.g10.retainedFilesNotice")
                      : t("loc.g10.checkedFilesNotice")}
              </p>
              <div className="space-y-2">
                {visibleAttachments.map((attachment) => {
                  const label =
                    attachment.originalFilename ?? t("loc.g10.unnamedAttachment");
                  return (
                    <label
                      className="flex items-center gap-2 text-xs"
                      key={attachment.id}
                    >
                      <Checkbox
                        disabled={showingRetainedFiles}
                        checked={selectedAttachmentIds.includes(attachment.id)}
                        onCheckedChange={(checked) => {
                          setSelectedAttachmentIds((current) =>
                            checked === true
                              ? [...current, attachment.id]
                              : current.filter((id) => id !== attachment.id),
                          );
                          idempotencyKey.current = null;
                          publish.reset();
                        }}
                      />
                      <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="truncate">{label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {storageError && (
            <p role="alert" className="text-xs text-destructive">
              {storageError}{" "}
              <Link className="underline underline-offset-4" to={activityPath}>{t("loc.g10.openActivity")}</Link>
            </p>
          )}
          {unownedRequest && <LegacyBoardSendNotice onDiscard={() => {
            if (readOwner() !== draftOwner) return;
            try { clearBoardSendDraft(legacyStorageKey); }
            catch {
              setStorageError(t("loc.g10.discardRecordError"));
              return;
            }
            loadedStorageKey.current = null;
            setUnownedRequest(false);
            setStorageError(null);
          }} />}
          {rejection && (
            <div
              role="alert"
              className="space-y-1 rounded-md border border-border bg-background p-3 text-xs"
            >
              <p className="font-medium">{t("loc.g10.updateNotSent")}</p>
              <p className="text-muted-foreground">
                {t("loc.g10.rejectionBody")}
              </p>
              <Button
                size="sm"
                variant="outline"
                disabled={Boolean(storageError)}
                onClick={() => {
                  if (!storageKey || !retainedSend.current?.rejection) return;
                  try {
                    clearBoardSendDraft(storageKey);
                  } catch {
                    setStorageError(t("loc.g10.clearRejectionError"));
                    return;
                  }
                  const invalidIds =
                    retainedSend.current.rejection.attachmentIds;
                  setExcludedAttachmentIds((current) => [
                    ...new Set([...current, ...invalidIds]),
                  ]);
                  setSelectedAttachmentIds((current) =>
                    current.filter((id) => !invalidIds.includes(id)),
                  );
                  setUploadedAttachments((current) =>
                    current.filter((file) => !invalidIds.includes(file.id)),
                  );
                  retainedSend.current = null;
                  idempotencyKey.current = null;
                  setRejection(null);
                  setUnconfirmedRequest(false);
                  setSelectionNotice(true);
                  publish.reset();
                }}
              >
                {t("loc.g10.editRejectedSend")}
              </Button>
            </div>
          )}
          {!rejection &&
            (publish.isError || unconfirmedRequest) &&
            // An automatic resend keeps the waiting notice up while it runs.
            (!publish.isPending || autoResend.resending) &&
            !publication && (
              <div
                role="alert"
                className="space-y-1 rounded-md border border-border bg-background p-3 text-xs"
              >
                <p className="font-medium">
                  {resendStalled
                    ? t("loc.g10.resendStalledTitle")
                    : resendWaiting || autoResend.resending
                      ? t("loc.g10.sendingWhenReconnected")
                      : t("loc.g10.deliveryUnconfirmedTitle")}
                </p>
                <p className="text-muted-foreground">
                  {resendStalled
                    ? t("loc.g10.resendStalledBody")
                    : resendWaiting || autoResend.resending
                      ? t("loc.g10.resendWaitingBody")
                      : t("loc.g10.deliveryUnconfirmedBody")}
                </p>
                <Link
                  className="inline-block font-medium underline underline-offset-4"
                  to={activityPath}
                >
                  {t("loc.g10.openActivity")}
                </Link>
              </div>
            )}
          {publication && currentPublication && currentFeedback && (
            <div
              role={
                currentPublication.state === "failed" ||
                currentPublication.state === "delivery_unknown"
                  ? "alert"
                  : "status"
              }
              className="space-y-1 rounded-md border border-border bg-background p-3 text-xs"
            >
              <p className="font-medium">{currentFeedback.title}</p>
              <p className="text-muted-foreground">{currentFeedback.body}</p>
              {batch && (
                <p className="text-muted-foreground">
                  {batch.declined !== undefined &&
                  batch.expired !== undefined &&
                  batch.cancelled !== undefined &&
                  batch.awaitingConsent !== undefined
                    ? [
                        t("loc.g10.batchPublished", { count: batch.published }),
                        ...(batch.awaitingConsent
                          ? [t("loc.g10.batchAwaitingConsent", { count: batch.awaitingConsent })]
                          : []),
                        ...(batch.declined
                          ? [t("loc.g10.batchDeclined", { count: batch.declined })]
                          : []),
                        ...(batch.expired ? [t("loc.g10.batchExpired", { count: batch.expired })] : []),
                        ...(batch.cancelled
                          ? [t("loc.g10.batchCancelled", { count: batch.cancelled })]
                          : []),
                      ].join(" · ")
                    : t("loc.g10.batchPublishedOfTotal", { published: batch.published, total: batch.total })}
                </p>
              )}
              {batch?.parts?.some((part) => part.fileTransfer) && (
                <ul
                  className="space-y-1 text-muted-foreground"
                  aria-label={t("loc.g10.fileDeliveryOutcomes")}
                >
                  {batch.parts
                    .filter((part) => part.fileTransfer)
                    .map((part) => (
                      <li key={part.id}>
                        {part.fileTransfer!.filename} —{" "}
                        {filePhaseLabels[part.fileTransfer!.phase]}
                      </li>
                    ))}
                </ul>
              )}
              {publicationStatusView.kind === "error" && (
                <p role="alert" className="text-muted-foreground">
                  {t("loc.g10.deliveryStatusRefreshError")}
                </p>
              )}
              {currentPublication.redactedError && (
                <p className="text-muted-foreground">
                  {t("loc.g10.providerDetail", { detail: currentPublication.redactedError })}
                </p>
              )}
              <Link
                className="inline-block font-medium underline underline-offset-4"
                to={activityPath}
              >
                {t("loc.g10.openActivity")}
              </Link>
              {dismissible && (
                <Button
                  className="ml-3"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (storageKey) {
                      try {
                        clearBoardSendDraft(storageKey);
                      } catch {
                        setStorageError(t("loc.g10.clearDeliveryIdentityError"));
                        return;
                      }
                    }
                    setStorageError(null);
                    retainedSend.current = null;
                    setUnconfirmedRequest(false);
                    setPublication(null);
                    setBody("");
                    setSelectedAttachmentIds([]);
                    setUploadedAttachments([]);
                    setUploadError(null);
                    idempotencyKey.current = null;
                    publish.reset();
                  }}
                >
                  {t("loc.g10.dismissDeliveryReceipt")}
                </Button>
              )}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {binding.provider === "slack"
                ? t("loc.g10.slackSendNotice")
                : t("loc.g10.ordinaryCommentsNotice")}
            </p>
            <Button
              size="sm"
              disabled={
                !body.trim() ||
                publish.isPending ||
                uploading ||
                Boolean(publication) ||
                Boolean(rejection) ||
                Boolean(storageError) ||
                !deliveryScopeReady
              }
              onClick={() => {
                if (
                  uploadInFlight.current ||
                  readOwner() !== draftOwner ||
                  !storageKey ||
                  loadedStorageKey.current !== storageKey ||
                  retainedScopeKey.current !== storageKey
                )
                  return;
                if (resendWaiting) {
                  // Same saved request; also restarts the automatic resends.
                  autoResend.resendNow();
                  return;
                }
                idempotencyKey.current ??= crypto.randomUUID();
                const input = retainedSend.current ?? {
                  attachmentIds: selectedAttachmentIds,
                  attachmentNames: selectedAttachmentIds.map((id) => ({
                    id,
                    name:
                      taskAttachments.find((attachment) => attachment.id === id)
                        ?.originalFilename ?? t("loc.g10.unnamedAttachment"),
                  })),
                  body: body.trim(),
                  idempotencyKey: idempotencyKey.current,
                  publication: null,
                };
                try {
                  if (!storageKey) throw new Error(t("loc.g10.missingDeliveryScope"));
                  writeBoardSendDraft(storageKey, input);
                } catch {
                  setStorageError(t("loc.g10.storagePreserveError"));
                  return;
                }
                retainedSend.current = input;
                setUnconfirmedRequest(true);
                publish.mutate({
                  ...input,
                  endpointId: binding.endpointId,
                  conversationId: binding.conversationId,
                });
              }}
            >
              {publish.isPending
                ? t("loc.g10.sending")
                : resendWaiting
                  ? t("loc.g10.resendNow")
                  : !rejection && (publish.isError || unconfirmedRequest)
                  ? t("loc.g10.retrySafely")
                  : t("loc.g10.sendToChannel")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
