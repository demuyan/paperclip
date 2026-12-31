import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import type { VoicePhoneConfiguration } from "@paperclipai/shared";
import { t } from "@/i18n";
import { voiceCallbacksApi } from "@/api/voiceCallbacks";
import { voicePhoneApi } from "@/api/voicePhone";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

const E164_RE = /^\+[1-9]\d{6,14}$/;
function normalizePhoneInput(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]+/g, "");
  return compact;
}

export interface SpekoPhoneLineFormProps {
  configuration?: VoicePhoneConfiguration;
  callbackPhoneNumber?: string | null;
  loading?: boolean;
  saving?: boolean;
  saved?: boolean;
  error?: string;
  onRefresh(): void;
  onSave(input: {
    numberId: string;
    enabled: boolean;
    guestIntake?: boolean;
    lowTrustEnvironmentId?: string | null;
    callerAllowlistEnabled?: boolean;
    allowedCallerNumbers?: string[];
  }): void;
}
export function SpekoPhoneLineForm({configuration, callbackPhoneNumber, loading, saving, saved, error, onRefresh, onSave}: SpekoPhoneLineFormProps) {
  const [numberId, setNumberId] = useState(configuration?.number?.id ?? "");
  const [enabled, setEnabled] = useState(configuration?.number?.enabled ?? false);
  const [guestIntake, setGuestIntake] = useState(configuration?.number?.guestIntake ?? false);
  const [callerAllowlistEnabled, setCallerAllowlistEnabled] = useState(configuration?.number?.callerAllowlistEnabled ?? true);
  const [allowedCallerNumbers, setAllowedCallerNumbers] = useState<string[]>(configuration?.number?.allowedCallerNumbers ?? []);
  const [draftCaller, setDraftCaller] = useState("");
  const [callerInvalid, setCallerInvalid] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [environmentId, setEnvironmentId] = useState(configuration?.number?.lowTrustEnvironmentId ?? "");
  useEffect(() => {
    setNumberId(configuration?.number?.id ?? "");
    setEnabled(configuration?.number?.enabled ?? false);
    setGuestIntake(configuration?.number?.guestIntake ?? false);
    setCallerAllowlistEnabled(configuration?.number?.callerAllowlistEnabled ?? true);
    setAllowedCallerNumbers(configuration?.number?.allowedCallerNumbers ?? []);
    setEnvironmentId(configuration?.number?.lowTrustEnvironmentId ?? "");
  }, [configuration]);
  const selected = configuration?.inventory.find(n => n.id === numberId);
  const addCallerNumber = (raw: string) => {
    const normalized = normalizePhoneInput(raw);
    if (!E164_RE.test(normalized)) { setCallerInvalid(true); return false; }
    setCallerInvalid(false);
    setAllowedCallerNumbers(prev => prev.includes(normalized) ? prev : [...prev, normalized]);
    setDraftCaller("");
    return true;
  };
  return <section className="max-w-xl space-y-3">
    <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{t("loc.g50.incomingCalls")}</h2><Button size="sm" variant="ghost" disabled={loading || saving} onClick={onRefresh}>{t("loc.g50.refreshNumbers")}</Button></div>
    <p className="text-sm text-muted-foreground">{t("loc.g50.incomingCallsDescription")}</p>
    {loading && <p role="status" className="text-sm text-muted-foreground">{t("loc.g50.loadingSpekoNumbers")}</p>}
    {!loading && !configuration?.inventory.length && <p className="text-sm text-muted-foreground">{t("loc.g50.noNumbersAvailable")} <a className="text-primary underline" href="https://platform.speko.ai" target="_blank" rel="noreferrer">{t("loc.g50.buyOrImportNumber")}</a>{t("loc.g50.numberSetupSuffix")}</p>}
    <form className="space-y-3" onSubmit={event => {
      event.preventDefault();
      if (!numberId || !selected?.available) { setInvalid(true); return; }
      let nextAllowed = allowedCallerNumbers;
      if (callerAllowlistEnabled && draftCaller.trim()) {
        const normalized = normalizePhoneInput(draftCaller);
        if (!E164_RE.test(normalized)) { setCallerInvalid(true); return; }
        nextAllowed = allowedCallerNumbers.includes(normalized) ? allowedCallerNumbers : [...allowedCallerNumbers, normalized];
        setAllowedCallerNumbers(nextAllowed);
        setDraftCaller("");
        setCallerInvalid(false);
      }
      setInvalid(false);
      onSave({
        numberId,
        enabled,
        guestIntake,
        lowTrustEnvironmentId: environmentId || null,
        callerAllowlistEnabled,
        allowedCallerNumbers: nextAllowed,
      });
    }}>
      <label className="grid min-w-0 gap-2 text-sm font-medium">{t("loc.g50.companyPhoneNumber")}<select aria-label={t("loc.g50.companyPhoneNumber")} disabled={loading || saving} className="min-w-0 w-full rounded-md border border-input bg-background p-2 text-sm" value={numberId} onChange={event => {setNumberId(event.target.value); setInvalid(false);}}><option value="">{t("loc.g50.selectANumber")}</option>{configuration?.inventory.map(n => <option key={n.id} value={n.id} disabled={!n.available}>{n.phoneNumber}{n.label ? ` · ${n.label}` : ""}{!n.available ? ` · ${t("loc.g50.unavailable")}` : ""}</option>)}</select></label>
      {selected && !selected.inboundReady && <p className="text-sm text-muted-foreground">{t("loc.g50.completeNumberSetup")}{selected.issues.length ? ` ${selected.issues.join(". ")}` : ""}</p>}
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={enabled} disabled={loading || saving} onCheckedChange={value => setEnabled(value === true)} />{t("loc.g50.enableIncomingCalls")}</label>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={callerAllowlistEnabled} disabled={loading || saving} onCheckedChange={value => setCallerAllowlistEnabled(value === true)} />{t("loc.g50.autoApproveAllowlisted")}</label>
      {callerAllowlistEnabled && <div className="space-y-2 rounded-md border border-border p-3">
        <div className="text-sm font-medium">{t("loc.g50.allowedCallerNumbers")}</div>
        <p className="text-xs text-muted-foreground">{t("loc.g50.allowedCallerNumbersHint")}</p>
        {allowedCallerNumbers.length > 0 && <ul className="flex flex-wrap gap-2" aria-label={t("loc.g50.allowedCallerNumbers")}>{allowedCallerNumbers.map(phone => <li key={phone} className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-mono"><span>{phone}</span><button type="button" aria-label={t("loc.g50.removePhone", { phone })} disabled={loading || saving} className="text-muted-foreground hover:text-foreground" onClick={() => setAllowedCallerNumbers(prev => prev.filter(n => n !== phone))}><X className="size-3.5" aria-hidden="true" /></button></li>)}</ul>}
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label={t("loc.g50.addAllowedCallerNumber")} placeholder="+12015551234" value={draftCaller} disabled={loading || saving} aria-invalid={callerInvalid} className="max-w-xs font-mono text-sm" onChange={event => {setDraftCaller(event.target.value); setCallerInvalid(false);}} onKeyDown={event => {if (event.key === "Enter") {event.preventDefault(); addCallerNumber(draftCaller);}}} />
          <Button type="button" size="sm" variant="outline" disabled={loading || saving || !draftCaller.trim()} onClick={() => addCallerNumber(draftCaller)}>{t("loc.g50.addNumber")}</Button>
          {callbackPhoneNumber && !allowedCallerNumbers.includes(callbackPhoneNumber) && <Button type="button" size="sm" variant="ghost" disabled={loading || saving} onClick={() => addCallerNumber(callbackPhoneNumber)}>{t("loc.g50.addMyCallback", { phone: callbackPhoneNumber })}</Button>}
        </div>
        {callerInvalid && <p role="alert" className="text-xs text-destructive">{t("loc.g50.internationalPhoneHint")}</p>}
      </div>}
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={guestIntake} disabled={loading || saving} onCheckedChange={value => setGuestIntake(value === true)} />{t("loc.g50.guestIntakeLabel")}</label>
      {guestIntake && <p className="text-sm text-muted-foreground">{t("loc.g50.guestIntakeHint")}</p>}
      {guestIntake && <label className="grid min-w-0 gap-2 text-sm font-medium">{t("loc.g50.executionSandbox")}<select aria-label={t("loc.g50.executionSandbox")} disabled={loading || saving} className="min-w-0 w-full rounded-md border border-input bg-background p-2 text-sm" value={environmentId} onChange={event => setEnvironmentId(event.target.value)}><option value="">{t("loc.g50.useAgentSandbox")}</option>{configuration?.sandboxEnvironments?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select><span className="text-sm font-normal text-muted-foreground">{t("loc.g50.sandboxHint")}</span></label>}
      {invalid && <p role="alert" className="text-sm text-destructive">{t("loc.g50.chooseAvailableNumber")}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center justify-between gap-3"><p role="status" className="text-sm text-muted-foreground">{saved ? t("loc.g50.incomingCallSettingSaved") : ""}</p><Button type="submit" disabled={loading || saving}>{saving ? t("loc.g50.saving") : t("loc.g50.saveIncomingCallSetting")}</Button></div>
    </form>
  </section>;
}
export function SpekoPhoneLine({companyId, endpointId}: {companyId: string; endpointId: string}) {
  const queryClient = useQueryClient(), key = ["speko-phone-line", companyId, endpointId];
  const query = useQuery({queryKey: key, queryFn: () => voicePhoneApi.configuration(companyId, endpointId)});
  const callbackQuery = useQuery({queryKey: ["speko-callback", companyId, endpointId], queryFn: () => voiceCallbacksApi.get(companyId, endpointId)});
  const mutation = useMutation({mutationFn: (input: {numberId: string; enabled: boolean; guestIntake?: boolean; lowTrustEnvironmentId?: string | null; callerAllowlistEnabled?: boolean; allowedCallerNumbers?: string[]}) => voicePhoneApi.save(companyId, endpointId, input), onSuccess: data => queryClient.setQueryData(key, data)});
  return <SpekoPhoneLineForm configuration={query.data} callbackPhoneNumber={callbackQuery.data?.phoneNumber ?? null} loading={query.isLoading} saving={mutation.isPending} saved={mutation.isSuccess} error={(mutation.error ?? query.error)?.message} onRefresh={() => void query.refetch()} onSave={input => mutation.mutate(input)} />;
}
