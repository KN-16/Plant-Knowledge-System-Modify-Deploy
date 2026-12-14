import { useEffect, useMemo, useState } from "react";
import { LocaleContext } from "./useLocale";
import english from "./en.json";
import publicService from "../services/publicService";

const storageKey = "plantdb.language";

function initialLanguage() {
  try {
    return localStorage.getItem(storageKey) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

export default function LocaleProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage);
  const [terms, setTerms] = useState(null);

  useEffect(() => {
    if (language !== "en" || terms) return;
    let current = true;
    publicService.getBotanicalTerms().then((data) => {
      if (current) setTerms(data);
    }).catch(() => {});
    return () => { current = false; };
  }, [language, terms]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(storageKey, language);
    } catch {
      // The language remains available for the active session.
    }
  }, [language]);

  const locale = useMemo(() => {
    const isEnglish = language === "en";
    const number = new Intl.NumberFormat(language);
    return {
      language,
      terms,
      setLanguage,
      t(message, values = []) {
        if (typeof message !== "string") return message;
        const text = isEnglish && Object.hasOwn(english, message) ? english[message] : message;
        return text.replace(/\{(\d+)\}/g, (_, index) => String(values[index] ?? ""));
      },
      commonName(item, vietnamese = item?.common_name ?? item?.vietnamese_name) {
        return isEnglish ? item?.english_name || "" : vietnamese || "";
      },
      number: (value) => number.format(value),
    };
  }, [language, terms]);

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}
