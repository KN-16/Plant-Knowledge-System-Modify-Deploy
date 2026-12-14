import { Op } from "sequelize";
import { CommonName } from "../../models/index.js";

const nameKey = (rank, id, language) => [rank, id, language].join(":");
const preferredLanguages = ["vie", "eng", "other"];

export function indexCommonNames(rows) {
  const names = new Map();
  for (const row of rows) {
    const key = nameKey(row.rank, row.id_entity, row.lang);
    if (row.name?.trim() && !names.has(key)) names.set(key, row.name);
  }

  return (rank, id, languages = preferredLanguages) => {
    for (const language of languages) {
      const name = names.get(nameKey(rank, id, language));
      if (name) return name;
    }
    return "";
  };
}

export async function loadCommonNames(targets, languages = preferredLanguages) {
  const conditions = Object.entries(targets)
    .filter(([, ids]) => ids.size > 0)
    .map(([rank, ids]) => ({ rank, id_entity: { [Op.in]: [...ids] } }));
  if (!conditions.length) return indexCommonNames([]);

  const rows = await CommonName.findAll({
    attributes: ["rank", "id_entity", "lang", "name"],
    where: { [Op.or]: conditions, lang: { [Op.in]: languages } },
    order: [["primary", "DESC NULLS LAST"], ["id", "ASC"]],
    raw: true,
  });
  return indexCommonNames(rows);
}

export async function addVarietyNames(rows) {
  const targets = { variety: new Set(), species: new Set(), genus: new Set(), family: new Set() };
  const nodes = [];
  for (const row of rows) {
    const species = row.Species;
    const genus = species?.Genus;
    const family = genus?.Family;
    for (const [rank, node] of [["variety", row], ["species", species], ["genus", genus], ["family", family]]) {
      const id = node?.[rank + "_id"];
      if (!id) continue;
      targets[rank].add(id);
      nodes.push({ rank, id, node });
    }
  }
  const name = await loadCommonNames(targets);
  for (const { rank, id, node } of nodes) {
    node.english_name = name(rank, id, ["eng"]);
    if (rank === "variety") {
      node.common_name = name(rank, id);
      node.variety_name = node.scientific_name;
    } else {
      node.vietnamese_name = name(rank, id, ["vie"]);
    }
  }
  return rows;
}
