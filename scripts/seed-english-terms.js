import { QueryTypes } from "sequelize";
import sequelize from "../config/database.js";
import { botanicalTerms } from "../models/botanicalTerms.js";

const referenceNames = [
  ["Aquilaria crassna", "Agarwood", "https://cites.application.developpement-durable.gouv.fr/viewtaxon.do?id=25869"],
  ["Melaleuca cajuputi", "Cajeput", "https://www.nparks.gov.sg/florafaunaweb/flora/3/0/3019"],
  ["Diospyros decandra", "Gold apple", "https://pharmacy.mahidol.ac.th/newspdf/sirimedinfo/285_en.pdf"],
  ["Manihot esculenta", "Cassava", "https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_maes.pdf"],
  ["Piper sarmentosum", "Wild pepper", "https://www.nparks.gov.sg/florafaunaweb/flora/2/3/2342"],
  ["Cynometra cauliflora", "Nam nam", "https://www.nparks.gov.sg/florafaunaweb/flora/2/8/2833"],
  ["Dendrobium anosmum", "Unscented dendrobium", "https://www.rhs.org.uk/plants/5432/dendrobium-anosmum/details"],
  ["Cratoxylum formosum", "Pink mempat", "https://www.science.nus.edu.sg/wp-content/uploads/sites/11/2024/02/100_common_plants_NSSF.pdf#page=91"],
];

try {
  const result = await sequelize.transaction(async (transaction) => {
    await sequelize.query("SELECT pg_advisory_xact_lock(1648317420)", { transaction });
    await sequelize.query(
      `CREATE TABLE IF NOT EXISTS botanical_terms (
         group_name text NOT NULL,
         term_code text NOT NULL,
         vietnamese text NOT NULL,
         english text NOT NULL,
         PRIMARY KEY (group_name, term_code)
       )`,
      { transaction },
    );
    await sequelize.query(
      `INSERT INTO botanical_terms (group_name, term_code, vietnamese, english)
       SELECT e."group", e.code, e.vietnamese, e.english
         FROM jsonb_to_recordset(CAST($terms AS jsonb))
           AS e("group" text, code text, vietnamese text, english text)
       ON CONFLICT (group_name, term_code) DO NOTHING`,
      { bind: { terms: JSON.stringify(botanicalTerms) }, transaction },
    );

    const insertedNames = [];
    for (const [scientificName, englishName, reference] of referenceNames) {
      const result = await sequelize.query(
        `WITH target AS (
           SELECT min(species_id) AS species_id
             FROM species
            WHERE canonical_name = $scientificName
           HAVING count(*) = 1
         )
         INSERT INTO common_names (id_entity, rank, lang, name, "primary", "createdAt", "updatedAt")
         SELECT target.species_id, 'species', 'eng', $englishName, true, now(), now()
           FROM target
          WHERE NOT EXISTS (
            SELECT 1 FROM common_names
             WHERE id_entity = target.species_id AND rank = 'species' AND lang = 'eng'
          )
         RETURNING name`,
        { bind: { scientificName, englishName }, type: QueryTypes.SELECT, transaction },
      );
      if (result.length) insertedNames.push({ scientificName, englishName, reference });
    }

    const [{ terms }] = await sequelize.query(
      "SELECT count(*)::int AS terms FROM botanical_terms",
      { type: QueryTypes.SELECT, transaction },
    );
    return { terms, insertedNames };
  });
  console.log("Botanical terms in database:", result.terms);
  console.table(result.insertedNames);
} catch (error) {
  console.error("Seed failed:", error.original?.code ?? error.name);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
