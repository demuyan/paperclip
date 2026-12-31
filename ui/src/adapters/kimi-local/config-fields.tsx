import { t, useTranslation } from "@/i18n";
import { uiStyle } from "@/lib/ui-refresh";
import { configFieldsForSection } from "../config-sections";
import type { AdapterConfigFieldsProps } from "../types";
import {
  DraftInput,
  Field,
} from "../../components/agent-config-primitives";
import { ChoosePathButton } from "../../components/PathInstructionsModal";
import { NativeSelect } from "../../components/ui/select";

const inputClass =
  `w-full rounded-md border ${uiStyle("border-border px-2.5 py-1.5 bg-transparent outline-none text-sm font-mono placeholder:text-muted-foreground/40", "field-outline px-2.5 py-1.5 bg-transparent text-sm font-mono")}`;
const instructionsFileHint = () =>
  t("setupFlow.adapters.instructionsFileHintKimi");
const KIMI_API_PROTOCOLS = ["kimi", "anthropic", "openai"] as const;

type KimiApiConfig = {
  model?: string;
  protocol?: string;
  baseUrl?: string;
};

function readPlainEnvString(env: unknown, key: string): string {
  if (!env || typeof env !== "object" || Array.isArray(env)) return "";
  const entry = (env as Record<string, unknown>)[key];
  if (typeof entry === "string") return entry;
  if (entry && typeof entry === "object" && (entry as { type?: unknown }).type === "plain") {
    const value = (entry as { value?: unknown }).value;
    return typeof value === "string" ? value : "";
  }
  return "";
}

export function KimiLocalConfigFields({
  section,
  isCreate,
  values,
  set,
  config,
  eff,
  mark,
  hideInstructionsFile,
}: AdapterConfigFieldsProps) {
  useTranslation();
  const effectiveEnv = isCreate
    ? values?.envBindings
    : eff("adapterConfig", "env", config.env);
  const storedKimiApi = (isCreate
    ? values?.adapterSchemaValues?.kimiApi
    : eff("adapterConfig", "kimiApi", config.kimiApi)) as KimiApiConfig | undefined;
  const kimiModel =
    storedKimiApi?.model ?? readPlainEnvString(effectiveEnv, "KIMI_MODEL_NAME");
  const kimiProtocol =
    storedKimiApi?.protocol || readPlainEnvString(effectiveEnv, "KIMI_MODEL_PROVIDER_TYPE") || "kimi";
  const kimiBaseUrl =
    storedKimiApi?.baseUrl ?? readPlainEnvString(effectiveEnv, "KIMI_MODEL_BASE_URL");

  function commitKimiApi(next: { model: string; protocol: string; baseUrl: string }) {
    const trimmedModel = next.model.trim();
    const trimmedBaseUrl = next.baseUrl.trim();
    const protocol = next.protocol || "kimi";
    const currentEnv =
      effectiveEnv && typeof effectiveEnv === "object" && !Array.isArray(effectiveEnv)
        ? { ...(effectiveEnv as Record<string, unknown>) }
        : {};
    if (trimmedModel) {
      currentEnv.KIMI_MODEL_NAME = { type: "plain", value: trimmedModel };
      currentEnv.KIMI_MODEL_PROVIDER_TYPE = { type: "plain", value: protocol };
    } else {
      delete currentEnv.KIMI_MODEL_NAME;
      delete currentEnv.KIMI_MODEL_PROVIDER_TYPE;
    }
    if (trimmedBaseUrl) {
      currentEnv.KIMI_MODEL_BASE_URL = { type: "plain", value: trimmedBaseUrl };
    } else {
      delete currentEnv.KIMI_MODEL_BASE_URL;
    }
    const nextKimiApi =
      trimmedModel || trimmedBaseUrl
        ? { model: trimmedModel, protocol, baseUrl: trimmedBaseUrl }
        : undefined;
    if (isCreate && set) {
      set({
        ...(trimmedModel ? { model: "" } : {}),
        adapterSchemaValues: {
          ...(values?.adapterSchemaValues ?? {}),
          kimiApi: nextKimiApi,
        },
      });
      return;
    }
    if (trimmedModel) {
      mark("adapterConfig", "model", undefined);
    }
    mark("adapterConfig", "kimiApi", nextKimiApi);
    mark("adapterConfig", "env", currentEnv);
  }

  return configFieldsForSection(section, (
    <>
      {!hideInstructionsFile && (
        <Field label={t("setupFlow.adapters.instructionsFile")} hint={instructionsFileHint()}>
          <div className="flex items-center gap-2">
            <DraftInput
              value={
                isCreate
                  ? values!.instructionsFilePath ?? ""
                  : eff(
                      "adapterConfig",
                      "instructionsFilePath",
                      String(config.instructionsFilePath ?? ""),
                    )
              }
              onCommit={(v) =>
                isCreate
                  ? set!({ instructionsFilePath: v })
                  : mark("adapterConfig", "instructionsFilePath", v || undefined)
              }
              immediate
              className={inputClass}
              placeholder="/absolute/path/to/AGENTS.md"
            />
            <ChoosePathButton />
          </div>
        </Field>
      )}
      <Field
        label={t("setupFlow.adapters.kimiModelName")}
        hint={t("setupFlow.adapters.kimiModelNameHint")}
      >
        <DraftInput
          aria-label={t("setupFlow.adapters.kimiModelName")}
          value={kimiModel}
          onCommit={(v) => commitKimiApi({ model: v, protocol: kimiProtocol, baseUrl: kimiBaseUrl })}
          immediate
          className={inputClass}
          placeholder="kimi-for-coding"
        />
      </Field>
      <Field label={t("setupFlow.adapters.kimiProtocol")}>
        <NativeSelect
          aria-label={t("setupFlow.adapters.kimiProtocol")}
          value={kimiProtocol}
          onChange={(event) =>
            commitKimiApi({ model: kimiModel, protocol: event.target.value, baseUrl: kimiBaseUrl })
          }
        >
          {KIMI_API_PROTOCOLS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label={t("setupFlow.adapters.kimiBaseUrl")}
        hint={t("setupFlow.adapters.kimiBaseUrlHint")}
      >
        <DraftInput
          aria-label={t("setupFlow.adapters.kimiBaseUrl")}
          value={kimiBaseUrl}
          onCommit={(v) => commitKimiApi({ model: kimiModel, protocol: kimiProtocol, baseUrl: v })}
          immediate
          className={inputClass}
          placeholder={t("setupFlow.adapters.providerDefault")}
        />
      </Field>
    </>
  ));
}
