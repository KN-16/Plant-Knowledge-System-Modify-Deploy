import { useMemo } from "react";
import { useLocale } from "./useLocale";

const englishFallbacks = {
  Compound_Pinnate: "Pinnately compound",
  Compound_Palmate: "Palmately compound",
  proparte_synonym: "Pro parte synonym",
};

export default function useBotanicalTerms(mapping) {
  const { language, terms } = useLocale();

  return useMemo(() => {
    if (language !== "en") return mapping;
    return Object.fromEntries(Object.entries(mapping).map(([group, entries]) => [
      group,
      Object.fromEntries(Object.entries(entries).map(([code, value]) => {
        const label = terms?.[group]?.[code] || englishFallbacks[code] ||
          (code[0].toUpperCase() + code.slice(1).replaceAll("_", " "));
        return [code, typeof value === "string" ? label : { ...value, label }];
      })),
    ]));
  }, [mapping, language, terms]);
}
