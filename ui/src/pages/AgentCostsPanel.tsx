import { useTranslation } from "@/i18n";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Coins, DollarSign, PlayCircle, ReceiptText } from "lucide-react";
import type { CostByAgent, CostByAgentModel } from "@paperclipai/shared";
import { CostAmount } from "../components/CostAmount";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { PageSkeleton } from "../components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { useDateRange, PRESET_KEYS, PRESET_LABELS } from "../hooks/useDateRange";
import { costsByAgentModelQueryOptions, costsByAgentQueryOptions } from "../lib/costs-queries";
import { billingTypeDisplayName, formatCents, formatTokens, providerDisplayName } from "../lib/utils";

export function agentCostRow(rows: readonly CostByAgent[] | undefined, agentId: string): CostByAgent | null {
  return rows?.find((row) => row.agentId === agentId) ?? null;
}

export function agentModelCostRows(rows: readonly CostByAgentModel[] | undefined, agentId: string): CostByAgentModel[] {
  return (rows ?? [])
    .filter((row) => row.agentId === agentId)
    .sort((a, b) => b.costCents - a.costCents);
}

export function AgentCostsPanel({ agentId, agentName, companyId }: { agentId: string; agentName: string; companyId: string }) {
  useTranslation();
  const { preset, setPreset, customFrom, setCustomFrom, customTo, setCustomTo, from, to, customReady } = useDateRange();
  const reportFrom = ["custom", "mtd", "ytd"].includes(preset) ? from || undefined : undefined;
  const reportTo = preset === "custom" ? to || undefined : preset;
  const enabled = Boolean(companyId) && customReady;
  const byAgentQuery = useQuery({
    ...costsByAgentQueryOptions(companyId, reportFrom, reportTo, from || undefined, to || undefined),
    enabled,
  });
  const byAgentModelQuery = useQuery({
    ...costsByAgentModelQueryOptions(companyId, reportFrom, reportTo, from || undefined, to || undefined),
    enabled,
  });
  const row = useMemo(() => agentCostRow(byAgentQuery.data, agentId), [byAgentQuery.data, agentId]);
  const models = useMemo(() => agentModelCostRows(byAgentModelQuery.data, agentId), [byAgentModelQuery.data, agentId]);
  const isLoading = byAgentQuery.isLoading || byAgentModelQuery.isLoading;
  const loadError =
    (!byAgentQuery.data ? byAgentQuery.error : null) ??
    (!byAgentModelQuery.data ? byAgentModelQuery.error : null);
  const totalTokens = useMemo(
    () => (row ? row.inputTokens + row.cachedInputTokens + row.outputTokens : 0),
    [row],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="コスト期間">
        {PRESET_KEYS.map((key) => (
          <Button key={key} variant={preset === key ? "secondary" : "ghost"} size="sm" onClick={() => setPreset(key)} aria-pressed={preset === key}>
            {PRESET_LABELS[key]}
          </Button>
        ))}
      </div>
      {preset === "custom" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3">
          <input type="date" aria-label="開始日" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground" />
          <span className="text-sm text-muted-foreground">〜</span>
          <input type="date" aria-label="終了日" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground" />
        </div>
      ) : null}
      {!customReady ? (
        <p className="text-sm text-muted-foreground">データを読み込むには開始日と終了日を選択してください。</p>
      ) : isLoading ? (
        <PageSkeleton variant="costs" />
      ) : loadError ? (
        <p role="alert" className="text-sm text-destructive">{agentName} のコストを読み込めませんでした。しばらくしてからもう一度お試しください。</p>
      ) : !row ? (
        <EmptyState icon={DollarSign} message={`この期間に ${agentName} のコストイベントはありません。`} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricCard appearance="card" icon={ReceiptText} value={formatCents(row.costCents)} label="支出" description={`${row.eventCount} 件の台帳イベント`} />
            <MetricCard appearance="card" icon={Coins} value={formatTokens(totalTokens)} label="トークン" description={`入力 ${formatTokens(row.inputTokens + row.cachedInputTokens)}（キャッシュ ${formatTokens(row.cachedInputTokens)}）· 出力 ${formatTokens(row.outputTokens)}`} />
            <MetricCard appearance="card" icon={PlayCircle} value={row.apiRunCount + row.subscriptionRunCount} label="実行" description={`API ${row.apiRunCount} · サブスクリプション ${row.subscriptionRunCount}`} />
          </div>
          <section className="space-y-3" aria-labelledby="agent-cost-models-heading">
            <h3 id="agent-cost-models-heading" className="text-sm font-medium text-foreground">モデル別</h3>
            {models.length === 0 ? (
              <p className="text-sm text-muted-foreground">この期間のモデル別内訳はありません。</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {models.map((model) => {
                  const share = row.costCents > 0 ? Math.round((model.costCents / row.costCents) * 100) : 0;
                  return (
                    <li key={`${model.provider}:${model.model}:${model.billingType}`} className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="truncate text-foreground">
                          {providerDisplayName(model.provider)}
                          <span className="mx-1 text-muted-foreground">/</span>
                          <span className="font-mono">{model.model}</span>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {providerDisplayName(model.biller)} · {billingTypeDisplayName(model.billingType)}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <CostAmount
                          costCents={model.costCents}
                          eventCount={model.eventCount}
                          estimatedEventCount={model.estimatedEventCount}
                          suffix={<span className="ml-1 font-normal text-muted-foreground">({share}%)</span>}
                        />
                        <div className="text-xs text-muted-foreground">
                          {formatTokens(model.inputTokens + model.cachedInputTokens + model.outputTokens)} tok
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
