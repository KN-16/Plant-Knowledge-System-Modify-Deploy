import { QueryTypes } from "sequelize";
import sequelize from "../../config/database.js";
import { botanicalTerms } from "../../models/botanicalTerms.js";

export async function getBotanicalTerms(_req, res, next) {
  const terms = {};
  for (const { group, code, english } of botanicalTerms) {
    (terms[group] ??= {})[code] = english;
  }

  try {
    const rows = await sequelize.query(
      "SELECT group_name, term_code, english FROM botanical_terms",
      { type: QueryTypes.SELECT },
    );
    for (const row of rows) {
      const group = Object.hasOwn(terms, row.group_name) ? terms[row.group_name] : null;
      if (group && Object.hasOwn(group, row.term_code)) group[row.term_code] = row.english;
    }
  } catch (error) {
    if (error.original?.code !== "42P01") return next(error);
  }

  res.set("Cache-Control", "public, max-age=3600").json(terms);
}
