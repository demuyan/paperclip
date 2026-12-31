import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PROMPT_INJECTION_DEFAULT_MODEL, updatePromptInjectionPreventionSchema,
  type PromptInjectionPreventionSettings, type UpdatePromptInjectionPrevention,
  type PromptInjectionTestResult, type AiManagedConnectionSummary } from "@paperclipai/shared";
import { promptInjectionPreventionApi } from "@/api/prompt-injection-prevention";
import { isQueryViewSettled, useQueryView } from "@/components/QueryView";
import { usePageContentReady } from "@/hooks/usePageContentReady";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleField } from "@/components/agent-config-primitives";
import { ConnectionChoiceList } from "@/features/connections/ConnectionChoiceList";
import { ConnectionSetupFlow } from "@/features/connections/ConnectionSetupFlow";
import { AppLogo } from "@/pages/apps/AppLogo";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Link } from "@/lib/router";
import { t } from "@/i18n";

const editable = (s: PromptInjectionPreventionSettings): UpdatePromptInjectionPrevention => ({
  enabled: s.enabled, connectionId: s.connectionId, grantId: s.grantId, model: s.model,
});
export function PromptInjectionPreventionSettingsView({ settings, choices, models = [], newlyConnectedId, saving, testing, error, result,
  onSave, onTest, onAdd, onConnectionChange, onDraftChange, onRequestModels,
}: {
  settings: PromptInjectionPreventionSettings; choices: AiManagedConnectionSummary[];
  models?: Array<{ id: string; label?: string }>; newlyConnectedId?: string | null;
  saving?: boolean; testing?: boolean; error?: string | null; result?: PromptInjectionTestResult | null;
  onSave: (settings: UpdatePromptInjectionPrevention) => void; onTest: () => void; onAdd?: () => void;
  onConnectionChange?: (id: string | null) => void; onDraftChange?: () => void; onRequestModels?: () => void;
}) {
  const [draft, setDraft] = useState(() => editable(settings));
  const modelId = useId();
  const revision = JSON.stringify(editable(settings)), draftRevision = JSON.stringify(draft);
  useEffect(() => { setDraft(editable(settings)); onConnectionChange?.(settings.connectionId); }, [revision, settings.companyId]);
  useEffect(() => { onDraftChange?.(); }, [draftRevision, settings.companyId, onDraftChange]);
  const appliedConnection = useRef<string | null>(null);
  useEffect(() => {
    if (!newlyConnectedId) { appliedConnection.current = null; return; }
    if (appliedConnection.current === newlyConnectedId) return;
    const c = choices.find(c => c.id === newlyConnectedId);
    if (!c) return;
    appliedConnection.current = newlyConnectedId;
    setDraft(d => ({ ...d, connectionId: c.id, grantId: c.grantId, model: d.model || PROMPT_INJECTION_DEFAULT_MODEL, enabled: true }));
    onConnectionChange?.(c.id);
    onRequestModels?.();
  }, [newlyConnectedId, choices, onConnectionChange, onRequestModels]);
  const selected = choices.find(c => c.grantId === draft.grantId);
  const dirty = revision !== draftRevision;
  return <section aria-label={t("loc.g31.promptInjectionPrevention")} className="max-w-2xl space-y-4">
    <h2 className="text-lg font-semibold">{t("loc.g31.promptInjectionPrevention")}</h2>
    <p className="text-sm text-muted-foreground">{t("loc.g31.promptInjectionDescription")}</p>
    <ConnectionChoiceList selectedId={draft.grantId ?? undefined} disabled={saving || testing}
      choices={choices.map(c => ({ id: c.grantId, name: c.name, description: c.status === "connected" ? t("loc.g31.connected") : t("loc.g31.needsAttention"),
        icon: <AppLogo name="OpenRouter" brandKey="openrouter" size={24} /> }))}
      onSelect={grantId => {
        const c = choices.find(c => c.grantId === grantId)!;
        setDraft(d => ({ ...d, connectionId: c.id, grantId, model: d.model || PROMPT_INJECTION_DEFAULT_MODEL, enabled: true }));
        onConnectionChange?.(c.id);
        onRequestModels?.();
      }} />
    {!choices.length && <p className="text-sm text-muted-foreground">{t("loc.g31.addSharedOpenRouter")}</p>}
    <div className="flex items-center gap-3">
      {onAdd && <Button variant="outline" size="sm" disabled={saving || testing} onClick={onAdd}>{t("loc.g31.addOpenRouterConnection")}</Button>}
      <Link to="/apps" className="text-sm underline underline-offset-4">{t("loc.g31.manageConnections")}</Link>
    </div>
    {draft.connectionId && <fieldset disabled={saving || testing} className="space-y-4">
      {(!selected || selected.status !== "connected") && <p role="status" className="text-sm text-muted-foreground">{t("loc.g31.savedConnectionUnavailable")}</p>}
      <div className="space-y-2">
        <label htmlFor={`${modelId}-input`} className="text-sm font-medium">{t("loc.g31.model")}</label>
        <Input id={`${modelId}-input`} list={modelId} value={draft.model} placeholder={PROMPT_INJECTION_DEFAULT_MODEL}
          onFocus={() => onRequestModels?.()}
          onClick={() => onRequestModels?.()}
          onChange={e => { onRequestModels?.(); setDraft(d => ({ ...d, model: e.target.value })); }} />
        <datalist id={modelId}>{models.map(m => <option key={m.id} value={m.id}>{m.label ?? m.id}</option>)}</datalist>
      </div>
      <ToggleField label={t("loc.g31.useModelForChecks")} checked={draft.enabled} onChange={enabled => setDraft(d => ({ ...d, enabled }))} />
      <Button variant="ghost" size="sm" onClick={() => {
        setDraft(d => ({ ...d, connectionId: null, grantId: null, enabled: false })); onConnectionChange?.(null);
      }}>{t("loc.g31.clearSelection")}</Button>
    </fieldset>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!dirty && result && <div role={result.passed ? "status" : "alert"} className={result.passed ? "space-y-2 text-sm" : "space-y-2 text-sm text-destructive"}>
      <p>{result.passed ? t("loc.g31.bothChecksPassed") : t("loc.g31.checksFailed")}</p>
      {result.samples.map(s => <p key={s.name} className="text-xs">{s.name}: {s.passed ? t("loc.g31.passed") : s.reason ? t("loc.g31.modelUnavailableFallback", { reason: s.reason }) : t("loc.g31.incorrectVerdict")} · {t("loc.g31.seconds", { seconds: (s.durationMs / 1000).toFixed(2) })}</p>)}
    </div>}
    <div className="flex items-center justify-between gap-3">
      <div className="space-y-1">
        <Button variant="outline" size="sm" onClick={onTest} disabled={dirty || !settings.enabled || saving || testing}>{testing ? t("loc.g31.testing") : t("loc.g31.testModelChecks")}</Button>
        <p className="text-xs text-muted-foreground">{dirty ? t("loc.g31.saveBeforeTesting") : t("loc.g31.testHint")}</p>
      </div>
      {dirty && <Button disabled={saving || testing || !updatePromptInjectionPreventionSchema.safeParse(draft).success || (draft.enabled && selected?.status !== "connected")}
        onClick={() => onSave(draft)}>{saving ? t("loc.g31.saving") : t("loc.g31.saveSettings")}</Button>}
    </div>
  </section>;
}
export function PromptInjectionPreventionSettingsSection({ companyId }: { companyId: string }) {
  const client = useQueryClient(), key = ["prompt-injection-prevention", companyId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => promptInjectionPreventionApi.settings(companyId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const queryView = useQueryView(query);
  usePageContentReady(isQueryViewSettled(queryView.kind) || (!query.isPending && Boolean(query.error)), null, { enabled: Boolean(companyId) });
  const [adding, setAdding] = useState(false);
  const [newlyConnectedId, setNewlyConnectedId] = useState<string | null>(null);
  const [selectedConnection, setSelectedConnection] = useState<{ companyId: string; value: string | null } | null>(null);
  const [modelsRequestedFor, setModelsRequestedFor] = useState<string | null>(null);
  const defaultConnectionId = query.data?.canManage ? (query.data.settings?.connectionId ?? null) : null;
  const connectionId = selectedConnection?.companyId === companyId ? selectedConnection.value : defaultConnectionId;
  const modelsRequested = modelsRequestedFor === companyId;
  const requestModels = useCallback(() => {
    setModelsRequestedFor(companyId);
  }, [companyId]);
  const models = useQuery({
    queryKey: ["prompt-injection-models", companyId, connectionId],
    queryFn: () => promptInjectionPreventionApi.models(companyId, connectionId!),
    enabled: Boolean(companyId && connectionId && modelsRequested),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const revision = JSON.stringify(query.data?.settings ?? { companyId });
  const test = useMutation({ mutationFn: (_revision: string) => promptInjectionPreventionApi.test(companyId),
    onSettled: () => { void client.invalidateQueries({ predicate: q => String(q.queryKey[0]).includes("cost") }); } });
  const resetTest = test.reset;
  useEffect(() => { resetTest(); }, [revision, companyId, resetTest]);
  useEffect(() => { setAdding(false); setNewlyConnectedId(null); setModelsRequestedFor(null); }, [companyId]);
  const save = useMutation({ mutationFn: (data: UpdatePromptInjectionPrevention) => promptInjectionPreventionApi.update(companyId, data),
    onSuccess: settings => { test.reset(); client.setQueryData(key, { ...query.data, settings }); } });
  const handleConnectionChange = useCallback((nextId: string | null) => {
    setSelectedConnection(prev => {
      const current = prev?.companyId === companyId ? prev.value : defaultConnectionId;
      return current === nextId ? prev : { companyId, value: nextId };
    });
  }, [companyId, defaultConnectionId]);
  if (query.isPending) return <p className="text-sm text-muted-foreground">{t("loc.g31.loading")}</p>;
  if (query.error) return <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{t("loc.g31.loadFailed")}</p><Button variant="outline" onClick={() => void query.refetch()}>{t("loc.g31.tryAgain")}</Button></div>;
  if (!query.data?.canManage || !query.data.settings) return null;
  return <>
    <PromptInjectionPreventionSettingsView key={companyId} settings={query.data.settings} choices={query.data.choices} models={models.data}
      newlyConnectedId={newlyConnectedId} saving={save.isPending} testing={test.isPending}
      error={save.error?.message ?? test.error?.message ?? (models.error ? t("loc.g31.loadModelsError") : null)}
      result={test.variables === revision ? test.data : null}
      onConnectionChange={handleConnectionChange}
      onDraftChange={resetTest}
      onRequestModels={requestModels}
      onSave={value => save.mutate(value)} onTest={() => test.mutate(revision)} onAdd={() => setAdding(true)} />
    <Dialog open={adding} onOpenChange={setAdding}>
      <DialogContent className="sm:max-w-2xl max-h-(--sz-85vh) overflow-y-auto">
        <DialogHeader><DialogTitle>{t("loc.g31.addDialogTitle")}</DialogTitle><DialogDescription>{t("loc.g31.addDialogDescription")}</DialogDescription></DialogHeader>
        <ConnectionSetupFlow host="dialog" serviceSlug="openrouter" forceNewConnection aiConnection={{ provider: "openrouter", method: "api_key", mode: "shared" }} requiredAiOwnership="shared"
          onCancel={() => setAdding(false)} onComplete={async result => {
            const refreshed = await query.refetch();
            if ("connectionId" in result && result.connectionId && refreshed.data?.choices.some(c => c.id === result.connectionId)) setNewlyConnectedId(result.connectionId);
            setAdding(false);
          }} />
      </DialogContent>
    </Dialog>
  </>;
}
