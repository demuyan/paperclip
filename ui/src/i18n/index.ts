import i18n, { type InitOptions, type TOptions } from "i18next";
import { initReactI18next, useTranslation as useReactI18nextTranslation } from "react-i18next";

import { DEFAULT_LOCALE, i18nextResources, supportedLocales } from "./locales";

const i18nextOptions: InitOptions = {
  resources: i18nextResources,
  lng: DEFAULT_LOCALE,
  fallbackLng: "en",
  supportedLngs: supportedLocales,
  defaultNS: "translation",
  interpolation: { escapeValue: false },
  returnObjects: false,
  initAsync: false,
};

function syncDocumentLang(lang: string | undefined) {
  if (typeof document !== "undefined" && lang) {
    document.documentElement.lang = lang;
  }
}

void i18n
  .use(initReactI18next)
  .init(i18nextOptions)
  .then(() => {
    syncDocumentLang(i18n.language);
  })
  .catch((error: unknown) => {
    console.error("Failed to initialize i18next", error);
  });

i18n.on("languageChanged", (lang) => {
  syncDocumentLang(lang);
});

export function t(key: string, options: TOptions = {}) {
  return i18n.t(key, options);
}

export const useTranslation = useReactI18nextTranslation;
export { i18n };
