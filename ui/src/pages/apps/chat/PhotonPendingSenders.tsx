import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, MessageSquarePlus } from "lucide-react";
import { chatEndpointsApi } from "@/api/chatEndpoints";
import { describeError } from "@/api/errors";
import { QueryErrorState, useQueryView } from "@/components/QueryView";
import { Button } from "@/components/ui/button";
import { useToast } from "@/context/ToastContext";
import { ANALYTICS_MASK_CLASS, ANALYTICS_NO_CAPTURE_CLASS } from "@/lib/analytics/privacy";
import { copyTextToClipboard } from "@/lib/clipboard";
import { queryKeys } from "@/lib/queryKeys";
import { cn } from "@/lib/utils";

export const MAX_VISIBLE_PENDING_SENDERS = 10;

export function PhotonPendingSenders({
  endpointId,
  agentName,
}: {
  endpointId: string;
  agentName: string;
}) {
  const { pushToast } = useToast();
  const [confirmation, setConfirmation] = useState<{
    principalId: string;
    label: string;
    url: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setConfirmation(null);
    setCopied(false);
  }, [endpointId]);

  const principalsQuery = useQuery({
    queryKey: queryKeys.chatEndpoints.principals(endpointId),
    queryFn: () => chatEndpointsApi.listPrincipals(endpointId),
    refetchInterval: 5000,
  });
  const principalsView = useQueryView(principalsQuery);

  const createIntent = useMutation({
    mutationFn: ({ principalId }: { principalId: string; label: string }) =>
      chatEndpointsApi.createLinkIntent(endpointId, principalId),
    onSuccess: ({ confirmationUrl }, { principalId, label }) => {
      setCopied(false);
      setConfirmation({
        principalId,
        label,
        url: new URL(confirmationUrl, window.location.origin).toString(),
      });
    },
    onError: (error) =>
      pushToast({
        title: "確認リンクを作成できませんでした",
        body: describeError(error).body,
        tone: "error",
      }),
  });

  const { pendingCount, visibleSenders } = useMemo(() => {
    const principals = principalsQuery.data ?? [];
    let count = 0;
    const visible: typeof principals = [];
    for (const link of principals) {
      if (link.status !== "pending") continue;
      count += 1;
      if (visible.length < MAX_VISIBLE_PENDING_SENDERS) {
        visible.push(link);
      }
    }
    return { pendingCount: count, visibleSenders: visible };
  }, [principalsQuery.data]);

  if (principalsView.kind === "error") {
    return (
      <section className="max-w-3xl" aria-label="リンク待ちの送信者">
        <QueryErrorState
          size="inline"
          error={principalsQuery.error}
          action="保留中のメッセージ送信者の読み込み"
          onRetry={principalsView.retry}
          retrying={principalsView.isFetching}
        />
      </section>
    );
  }

  if (pendingCount === 0) return null;

  const hiddenCount = pendingCount - visibleSenders.length;

  return (
    <section
      className="max-w-3xl space-y-3 rounded-md border border-primary/40 bg-primary/5 p-4 shadow-sm"
      aria-label="リンク待ちの送信者"
    >
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <MessageSquarePlus className="size-4 text-primary" aria-hidden="true" />
          {`${pendingCount} 件の送信者がリンク待ち`}
        </h2>
        <p className="text-sm text-muted-foreground">
          これらのメッセージ送信者が {agentName} にメッセージを送信しました。サインインして作業を開始できるよう、個人用の確認リンクを作成してください。
        </p>
      </div>
      <div role="list" aria-label="未リンクのメッセージ送信者" className="divide-y divide-border border-y border-border">
        {visibleSenders.map((sender) => (
          <div
            key={sender.id}
            role="listitem"
            className="flex flex-wrap items-center justify-between gap-3 py-2.5"
          >
            <div className={cn("min-w-0", ANALYTICS_MASK_CLASS)}>
              <p className="truncate text-sm font-medium">{sender.externalLabel}</p>
              <p className="text-xs text-muted-foreground">アカウント確認待ち</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={createIntent.isPending}
              onClick={() =>
                createIntent.mutate({
                  principalId: sender.principalId,
                  label: sender.externalLabel,
                })
              }
            >
              {createIntent.isPending && createIntent.variables?.principalId === sender.principalId
                ? "リンクを作成中…"
                : "確認リンクを作成"}
            </Button>
          </div>
        ))}
      </div>
      {hiddenCount > 0 && (
        <p className="text-xs text-muted-foreground">
          保留中の送信者 {pendingCount} 件のうち最初の {visibleSenders.length} 件を表示しています。すべての送信者を管理するには「アクセス」タブを開いてください。
        </p>
      )}
      {confirmation && (
        <div className="space-y-2 rounded-md border border-border bg-background p-3">
          <p className={cn("text-sm font-medium", ANALYTICS_MASK_CLASS)}>
            {confirmation.label} を確認
          </p>
          <p className="text-xs text-muted-foreground">
            ご自身の番号である場合はこのリンクを開き、それ以外の場合は本人にのみ送信してください。確認するには Paperclip にサインインする必要があります。
          </p>
          <p className={cn("break-all text-xs text-muted-foreground", ANALYTICS_NO_CAPTURE_CLASS)}>
            {confirmation.url}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void copyTextToClipboard(confirmation.url).then(
                  () => {
                    setCopied(true);
                    pushToast({ title: "確認リンクをコピーしました", tone: "success" });
                  },
                  () =>
                    pushToast({
                      title: "リンクをコピーできませんでした",
                      body: "手動で選択してコピーしてください。",
                      tone: "error",
                    }),
                );
              }}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "コピーしました" : "リンクをコピー"}
            </Button>
            <Button asChild size="sm">
              <a href={confirmation.url} target="_blank" rel="noreferrer">
                確認ページを開く
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
