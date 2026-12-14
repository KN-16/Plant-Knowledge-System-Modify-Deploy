import { UI_MAPPINGS } from "./enums.js";

const englishLabels = {
  Whole_Plant: "Whole plant",
  Compound_Pinnate: "Pinnately compound",
  Compound_Palmate: "Palmately compound",
  proparte_synonym: "Pro parte synonym",
};

export const botanicalTerms = Object.entries(UI_MAPPINGS).flatMap(([group, entries]) =>
  Object.entries(entries).map(([code, value]) => {
    const vietnamese = typeof value === "string" ? value : value.label;
    const fallback = code[0].toUpperCase() + code.slice(1).replaceAll("_", " ");
    return {
      group,
      code,
      vietnamese,
      english: englishLabels[code] || fallback,
    };
  }),
);
