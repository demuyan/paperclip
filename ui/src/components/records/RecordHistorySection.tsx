import { t, useTranslation } from "@/i18n";
import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronRight,
  FileDiff,
  History,
  User,
  Wrench,
} from "lucide-react";
import type {
  RecordChangeEntryDiff,
  RecordChangeEventKind,
  RecordColumn,
  RecordHistoryEntry,
} from "@paperclipai/shared";
import { recordsApi } from "@/api/records";
import { Button } from "@/components/ui/button";
import { queryKeys } from "@/lib/queryKeys";
import { Link } from "@/lib/router";
import { cn, relativeTime } from "@/lib/utils";

type HistoryFilterTab = "all" | "properties" | "document" | "relations";

const FILTER_TABS: ReadonlyArray<{ id: HistoryFilterTab; label: string }> = [
  { id: "all", label: "common.all" },
  { id: "properties", label: "taskPanelRecords.records.history.tabProperties" },
  { id: "document", label: "taskPanelRecords.records.history.document" },
  { id: "relations", label: "taskPanelRecords.records.history.tabRelations" },
];

const EVENT_KIND_LABELS: Record<RecordChangeEventKind, string> = {
  created: "taskPanelRecords.records.history.events.created",
  updated: "taskPanelRecords.records.history.events.updated",
  archived: "taskPanelRecords.records.history.events.archived",
  restored: "taskPanelRecords.records.history.events.restored",
  document_updated: "taskPanelRecords.records.history.events.document_updated",
  relations_changed: "taskPanelRecords.records.history.events.relations_changed",
  attachments_changed: "taskPanelRecords.records.history.events.attachments_changed",
  issues_changed: "taskPanelRecords.records.history.events.issues_changed",
};

const SYSTEM_FIELD_LABELS: Record<string, string> = {
  title: "taskPanelRecords.records.fields.title",
  recordKey: "taskPanelRecords.records.fields.key",
  externalRef: "taskPanelRecords.records.history.externalLink",
  archived: "common.archived",
  position: "taskPanelRecords.records.history.position",
};

function formatScalarValue(
  value: unknown,
  column?: RecordColumn,
  userLabels?: ReadonlyMap<string, string>,
  agentLabels?: ReadonlyMap<string, string>,
): string {
  if (value === null || value === undefined || value === "") return t("taskPanelRecords.records.empty");
  if (typeof value === "boolean") return value ? t("common.yes") : t("common.no");
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    if (column?.kind === "user") {
      return userLabels?.get(value) ?? t("common.user");
    }
    if (column?.kind === "agent") {
      return agentLabels?.get(value) ?? t("taskPanelRecords.records.share.agent");
    }
    if (column?.kind === "status" || column?.kind === "select") {
      const opt = column.config?.options?.find((o) => o.key === value);
      return opt?.label ?? value;
    }
    return value.length > 80 ? `${value.slice(0, 77)}…` : value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return t("taskPanelRecords.records.empty");
    return value
      .map((item) => formatScalarValue(item, column, userLabels, agentLabels))
      .join(", ");
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.provider === "string" && typeof obj.externalId === "string") {
      return `${obj.provider}:${obj.externalId}`;
    }
    return JSON.stringify(value);
  }
  return String(value);
}

function ActorIcon({ actorType }: { actorType: RecordHistoryEntry["actorType"] }) {
  const cls = "size-3 shrink-0 text-muted-foreground";
  if (actorType === "agent") return <Bot className={cls} aria-hidden="true" />;
  if (actorType === "user") return <User className={cls} aria-hidden="true" />;
  return <Wrench className={cls} aria-hidden="true" />;
}

function renderDiffItem(params: {
  diff: RecordChangeEntryDiff;
  index: number;
  entry: RecordHistoryEntry;
  columnsById: ReadonlyMap<string, RecordColumn>;
  userLabels?: ReadonlyMap<string, string>;
  agentLabels?: ReadonlyMap<string, string>;
  onOpenDocumentDiff?: (fromRev: number | null, toRev: number) => void;
}) {
  const { diff, index, entry, columnsById, userLabels, agentLabels, onOpenDocumentDiff } =
    params;

  if ("field" in diff) {
    if (diff.field === "document") {
      const revLabel =
        diff.restoredFromRevisionNumber != null
          ? t("taskPanelRecords.records.history.restoredRevision", { from: diff.restoredFromRevisionNumber, to: diff.toRevisionNumber })
          : diff.fromRevisionNumber != null
            ? `v${diff.fromRevisionNumber} → v${diff.toRevisionNumber}`
            : t("taskPanelRecords.records.history.createdRevision", { to: diff.toRevisionNumber });
      return (
        <div
          key={`doc-${index}`}
          className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{t("taskPanelRecords.records.history.document")}</span>
            <span className="font-mono text-xs">{revLabel}</span>
            {diff.changeSummary ? (
              <span className="truncate text-muted-foreground">· {diff.changeSummary}</span>
            ) : null}
          </div>
          {onOpenDocumentDiff && diff.fromRevisionNumber != null ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() =>
                onOpenDocumentDiff(diff.fromRevisionNumber, diff.toRevisionNumber)
              }
              className="h-6 px-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <FileDiff className="size-3" />
              {t("taskPanelRecords.records.history.viewDiff")}
            </Button>
          ) : null}
        </div>
      );
    }

    if (diff.field === "attachments") {
      const col = diff.colId ? columnsById.get(diff.colId) : undefined;
      const label = col?.name ?? diff.colName ?? (diff.colId ? diff.colKey : t("taskPanelRecords.records.history.notesAttachments"));
      return (
        <div key={`att-${index}`} className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-foreground">{label}</span>
          {diff.added.map((att) => (
            <span
              key={`add-${att.assetId}`}
              className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground"
            >
              + {att.filename}
            </span>
          ))}
          {diff.removed.map((att) => (
            <span
              key={`rem-${att.assetId}`}
              className="rounded bg-muted/60 px-1.5 py-0.5 text-xs text-muted-foreground line-through"
            >
              − {att.filename}
            </span>
          ))}
        </div>
      );
    }

    if (diff.field === "issues") {
      return (
        <div key={`iss-${index}`} className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-foreground">{t("nav.tasks")}</span>
          {diff.added.map((item, i) => (
            <span
              key={`add-${item.issueId ?? i}`}
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
            >
              + {item.redacted ? t("taskPanelRecords.records.history.privateTask") : (item.identifier ?? t("taskPanelRecords.records.history.task"))}
            </span>
          ))}
          {(diff.updated ?? []).map((item, i) => (
            <span
              key={`upd-${item.issueId ?? i}`}
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
            >
              ~ {item.redacted ? t("taskPanelRecords.records.history.privateTask") : (item.identifier ?? t("taskPanelRecords.records.history.task"))}
            </span>
          ))}
          {diff.removed.map((item, i) => (
            <span
              key={`rem-${item.issueId ?? i}`}
              className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-xs text-muted-foreground line-through"
            >
              − {item.redacted ? t("taskPanelRecords.records.history.privateTask") : (item.identifier ?? t("taskPanelRecords.records.history.task"))}
            </span>
          ))}
        </div>
      );
    }

    const fieldLabel = (SYSTEM_FIELD_LABELS[diff.field] ? t(SYSTEM_FIELD_LABELS[diff.field]!) : diff.field);
    return (
      <div
        key={`sys-${diff.field}-${index}`}
        className="flex flex-wrap items-center gap-1.5 text-xs"
      >
        <span className="font-medium text-foreground">{fieldLabel}</span>
        <span className="text-muted-foreground">
          {formatScalarValue(diff.from, undefined, userLabels, agentLabels)}
        </span>
        <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="text-foreground">
          {formatScalarValue(diff.to, undefined, userLabels, agentLabels)}
        </span>
      </div>
    );
  }

  const column = columnsById.get(diff.colId);
  const colLabel = column?.name ?? diff.colName ?? diff.colKey;

  if (diff.kind === "relation") {
    const added = Array.isArray(diff.added) ? diff.added : [];
    const removed = Array.isArray(diff.removed) ? diff.removed : [];
    const resolveTitle = (id: unknown) => {
      if (typeof id !== "string") return t("taskPanelRecords.records.fields.record");
      const meta = entry.relatedRecordTitles?.[id];
      if (!meta) return t("taskPanelRecords.records.fields.record");
      return meta.title;
    };
    return (
      <div
        key={`rel-${diff.colId}-${index}`}
        className="flex flex-wrap items-center gap-1.5 text-xs"
      >
        <span className="font-medium text-foreground">{colLabel}</span>
        {added.map((id, i) => (
          <span
            key={`add-${i}`}
            className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground"
          >
            + {resolveTitle(id)}
          </span>
        ))}
        {removed.map((id, i) => (
          <span
            key={`rem-${i}`}
            className="rounded bg-muted/60 px-1.5 py-0.5 text-xs text-muted-foreground line-through"
          >
            − {resolveTitle(id)}
          </span>
        ))}
      </div>
    );
  }

  if (Array.isArray(diff.added) || Array.isArray(diff.removed)) {
    const added = diff.added ?? [];
    const removed = diff.removed ?? [];
    return (
      <div
        key={`arr-${diff.colId}-${index}`}
        className="flex flex-wrap items-center gap-1.5 text-xs"
      >
        <span className="font-medium text-foreground">{colLabel}</span>
        {added.map((val, i) => (
          <span
            key={`add-${i}`}
            className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground"
          >
            + {formatScalarValue(val, column, userLabels, agentLabels)}
          </span>
        ))}
        {removed.map((val, i) => (
          <span
            key={`rem-${i}`}
            className="rounded bg-muted/60 px-1.5 py-0.5 text-xs text-muted-foreground line-through"
          >
            − {formatScalarValue(val, column, userLabels, agentLabels)}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      key={`prop-${diff.colId}-${index}`}
      className="flex flex-wrap items-center gap-1.5 text-xs"
    >
      <span className="font-medium text-foreground">{colLabel}</span>
      <span className="text-muted-foreground">
        {formatScalarValue(diff.from, column, userLabels, agentLabels)}
      </span>
      <ArrowRight className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="text-foreground">
        {formatScalarValue(diff.to, column, userLabels, agentLabels)}
      </span>
    </div>
  );
}

export interface RecordHistorySectionProps {
  companyId: string;
  recordId: string;
  columns: readonly RecordColumn[];
  userLabels?: ReadonlyMap<string, string>;
  agentLabels?: ReadonlyMap<string, string>;
  defaultExpanded?: boolean;
  onOpenDocumentDiff?: (fromRev: number | null, toRev: number) => void;
  className?: string;
}

export function RecordHistorySection({
  companyId,
  recordId,
  columns,
  userLabels,
  agentLabels,
  defaultExpanded = false,
  onOpenDocumentDiff,
  className,
}: RecordHistorySectionProps) {
  useTranslation();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [activeTab, setActiveTab] = useState<HistoryFilterTab>("all");

  const columnsById = useMemo(
    () => new Map(columns.map((col) => [col.id, col])),
    [columns],
  );

  const serverKindFilter: RecordChangeEventKind | undefined =
    activeTab === "document"
      ? "document_updated"
      : activeTab === "relations"
        ? "relations_changed"
        : undefined;

  const historyQuery = useInfiniteQuery({
    queryKey: queryKeys.records.history(companyId, recordId, {
      kind: serverKindFilter ?? "all",
    }),
    queryFn: ({ pageParam }) =>
      recordsApi.listHistory(companyId, recordId, {
        kind: serverKindFilter,
        limit: 20,
        cursor: typeof pageParam === "string" ? pageParam : undefined,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(expanded && companyId && recordId),
  });

  const entries = useMemo(() => {
    const all = historyQuery.data?.pages.flatMap((p) => p.entries) ?? [];
    if (activeTab === "properties") {
      return all.filter(
        (entry) =>
          entry.eventKind === "created" ||
          entry.eventKind === "updated" ||
          entry.eventKind === "archived" ||
          entry.eventKind === "restored" ||
          entry.changes.some(
            (d) =>
              ("kind" in d && d.kind !== "relation") ||
              ("field" in d &&
                (d.field === "title" ||
                  d.field === "recordKey" ||
                  d.field === "externalRef" ||
                  d.field === "archived" ||
                  d.field === "position")),
          ),
      );
    }
    return all;
  }, [activeTab, historyQuery.data]);

  return (
    <section aria-label={t("taskPanelRecords.records.history.sectionLabel")} className={cn("space-y-2.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
        >
          {expanded ? (
            <ChevronDown className="size-3.5" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3.5" aria-hidden="true" />
          )}
          <History className="size-3.5" aria-hidden="true" />
          <span>{t("taskPanelRecords.records.history.title")}</span>
        </button>

        {expanded ? (
          <div className="flex items-center gap-1" role="tablist" aria-label={t("taskPanelRecords.records.history.filter")}>
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-md px-2 py-0.5 text-xs font-medium transition-colors",
                  activeTab === tab.id
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                )}
              >
                {t(tab.label)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {expanded ? (
        <div className="space-y-2 px-1.5">
          {entries.length > 0 ? (
            <ol className="space-y-2 border-l border-border/60 pl-3">
              {entries.map((entry) => (
                <li key={entry.id} className="space-y-1 py-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <ActorIcon actorType={entry.actorType} />
                    <span className="font-medium text-foreground">
                      {entry.actorLabel ?? t("taskPanelRecords.records.history.system")}
                    </span>
                    <span>· {t(EVENT_KIND_LABELS[entry.eventKind])}</span>
                    {entry.actorRunId ? (
                      <Link
                        to={`/agents/${entry.actorAgentId ?? ""}/runs/${entry.actorRunId}`}
                        className="font-mono text-xs text-info hover:underline"
                      >
                        {t("taskPanelRecords.records.history.run")}
                      </Link>
                    ) : null}
                    <span className="ml-auto font-mono text-xs text-muted-foreground">
                      #{entry.generation} · {relativeTime(entry.createdAt)}
                    </span>
                  </div>

                  {entry.changes.length > 0 ? (
                    <div className="space-y-1 rounded-md border border-border/50 bg-muted/20 px-2.5 py-1.5">
                      {entry.changes.map((diff, idx) =>
                        renderDiffItem({
                          diff,
                          index: idx,
                          entry,
                          columnsById,
                          userLabels,
                          agentLabels,
                          onOpenDocumentDiff,
                        }),
                      )}
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : historyQuery.isLoading ? (
            <p className="py-3 text-xs text-muted-foreground">{t("taskPanelRecords.records.history.loading")}</p>
          ) : historyQuery.error ? (
            <p className="py-3 text-xs text-destructive">{t("taskPanelRecords.records.history.loadFailed")}</p>
          ) : (
            <p className="py-3 text-xs text-muted-foreground">{t("taskPanelRecords.records.history.empty")}</p>
          )}

          {historyQuery.hasNextPage ? (
            <div className="pt-1">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={historyQuery.isFetchingNextPage}
                onClick={() => void historyQuery.fetchNextPage()}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                {historyQuery.isFetchingNextPage ? t("taskPanelRecords.records.loading") : t("taskPanelRecords.records.loadMore")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
