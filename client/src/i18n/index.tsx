import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { en } from "./en";
import { fr, type DictKey } from "./fr";
import type { Locale } from "../lib/types";

const dicts = { fr, en };

interface I18n {
  lang: Locale;
  setLang: (l: Locale) => void;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  /** Picks the French or English version of database content. */
  L: (frText: string | null | undefined, enText: string | null | undefined) => string;
}

const Ctx = createContext<I18n | null>(null);

function initialLang(): Locale {
  const saved = localStorage.getItem("ash.lang");
  if (saved === "fr" || saved === "en") return saved;
  return navigator.language?.toLowerCase().startsWith("en") ? "en" : "fr";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Locale>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Locale) => {
    localStorage.setItem("ash.lang", l);
    setLangState(l);
  }, []);
  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      t: (key, vars) => {
        let s: string = dicts[lang][key] ?? fr[key] ?? key;
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
        return s;
      },
      L: (frText, enText) => (lang === "fr" ? frText || enText || "" : enText || frText || ""),
    }),
    [lang, setLang],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n outside provider");
  return v;
}
