import { loadCommonNames } from "./commonNames.js";
import { Op } from "sequelize";
import {
  Phylum,
  Class,
  Order,
  Family,
  Genus,
  Species,
  Variety,
  TaxonomyImage,
  PlantImage,
} from "../../models/index.js";

export const getTaxonomyTreeSmartSelectOptions = async (req, res) => {
  try {
    const [phyla, classes, orders, families, genera, species] =
      await Promise.all([
        Phylum.findAll({
          attributes: ["phylum_id", "scientific_name", "canonical_name"],
          raw: true,
        }),
        Class.findAll({
          attributes: [
            "class_id",
            "scientific_name",
            "canonical_name",
            "phylum_id",
          ],
          raw: true,
        }),
        Order.findAll({
          attributes: ["order_id", "scientific_name", "canonical_name"],
          include: [{ model: Class, attributes: ["class_id", "phylum_id"] }],
          raw: true,
          nest: true,
        }),
        Family.findAll({
          attributes: ["family_id", "scientific_name", "canonical_name"],
          include: [
            {
              model: Order,
              attributes: ["order_id"],
              include: [
                { model: Class, attributes: ["class_id", "phylum_id"] },
              ],
            },
          ],
          raw: true,
          nest: true,
        }),
        Genus.findAll({
          attributes: [
            "genus_id",
            "scientific_name",
            "canonical_name",
            "family_id",
          ],
          include: [
            {
              model: Family,
              attributes: ["family_id"],
              include: [
                {
                  model: Order,
                  attributes: ["order_id"],
                  include: [
                    { model: Class, attributes: ["class_id", "phylum_id"] },
                  ],
                },
              ],
            },
          ],
          raw: true,
          nest: true,
        }),
        Species.findAll({
          attributes: [
            "species_id",
            "scientific_name",
            "canonical_name",
            "genus_id",
          ],
          include: [{ model: Genus, attributes: ["genus_id", "family_id"] }],
          raw: true,
          nest: true,
        }),
      ]);

    // Trích xuất toàn bộ ID để nạp Tên phổ thông đồng bộ
    const entitiesConfig = [
      { array: phyla, idField: "phylum_id", rank: "phylum" },
      { array: classes, idField: "class_id", rank: "class" },
      { array: orders, idField: "order_id", rank: "order" },
      { array: families, idField: "family_id", rank: "family" },
      { array: genera, idField: "genus_id", rank: "genus" },
      { array: species, idField: "species_id", rank: "species" },
    ];

    const targets = Object.fromEntries(entitiesConfig.map(({ array, rank, idField }) =>
      [rank, new Set(array.map((item) => item[idField]))],
    ));
    const optionName = await loadCommonNames(targets);

    // Format mảng map trả ra cấu trúc chuẩn cho Front-end SmartSelect
    const formatOptions = (list, idField, rank) =>
      list.map((item) => {
        const vName = optionName(rank, item[idField]);
        return {
          value: item[idField],
          label: `${item.scientific_name} ${vName ? "- " + vName : ""}`,
          scientific_name: item.scientific_name,
          vietnamese_name: vName,
          english_name: optionName(rank, item[idField], ["eng"]),
          // Giữ lại các trường quan hệ phả hệ phục vụ bộ lọc cascading tương tác ngược ở FE
          phylum_id:
            item.phylum_id ||
            item.Class?.phylum_id ||
            item.Order?.Class?.phylum_id ||
            item.Family?.Order?.Class?.phylum_id ||
            item.Genus?.Family?.Order?.Class?.phylum_id,
          class_id:
            item.class_id ||
            item.Order?.class_id ||
            item.Family?.Order?.class_id ||
            item.Genus?.Family?.Order?.class_id,
          order_id:
            item.order_id ||
            item.Family?.order_id ||
            item.Genus?.Family?.order_id,
          family_id:
            item.family_id ||
            item.Genus?.family_id ||
            item.Genus?.Family?.family_id,
          genus_id: item.genus_id,
        };
      });

    return res.json({
      phylum: formatOptions(phyla, "phylum_id", "phylum"),
      class: formatOptions(classes, "class_id", "class"),
      order: formatOptions(orders, "order_id", "order"),
      family: formatOptions(families, "family_id", "family"),
      genus: formatOptions(genera, "genus_id", "genus"),
      species: formatOptions(species, "species_id", "species"),
    });
  } catch (error) {
    console.error("Lỗi tại getTaxonomyTreeSmartSelectOptions:", error);
    return res
      .status(500)
      .json({ error: "Lỗi đồng bộ danh mục cấu trúc phả hệ." });
  }
};

const hierarchy = [
  { model: Phylum, rank: "phylum", children: "Classes" },
  { model: Class, rank: "class", children: "Orders" },
  { model: Order, rank: "order", children: "Families" },
  { model: Family, rank: "family", children: "Genera" },
  { model: Genus, rank: "genus", children: "Species" },
  { model: Species, rank: "species", children: "Varieties" },
];

function attributesAt(index) {
  const { rank } = hierarchy[index];
  const attributes = [rank + "_id", "scientific_name", "code"];
  if (index) attributes.push(hierarchy[index - 1].rank + "_id");
  return attributes;
}

function parentsOf(index) {
  if (index === 0) return [];
  return [{
    model: hierarchy[index - 1].model,
    attributes: attributesAt(index - 1),
    include: parentsOf(index - 1),
  }];
}

async function loadTaxa(filters) {
  const selected = hierarchy.findLastIndex(({ rank }) => filters[rank + "_id"]);
  if (selected < 0) {
    return Promise.all(hierarchy.map(({ model }, index) =>
      model.findAll({ attributes: attributesAt(index), raw: true }),
    ));
  }

  const rows = hierarchy.map(() => []);
  const { model, rank } = hierarchy[selected];
  const record = await model.findByPk(filters[rank + "_id"], {
    attributes: attributesAt(selected),
    include: parentsOf(selected),
  });
  if (!record) return rows;

  let node = record.toJSON();
  for (let index = selected; index >= 0 && node; index -= 1) {
    const field = hierarchy[index].rank + "_id";
    if (filters[field] && Number(filters[field]) !== node[field]) return hierarchy.map(() => []);
    const parent = index ? hierarchy[index - 1].model.name : null;
    const current = { ...node };
    if (parent) delete current[parent];
    rows[index] = [current];
    node = parent ? node[parent] : null;
  }

  for (let index = selected + 1; index < hierarchy.length; index += 1) {
    const parentId = hierarchy[index - 1].rank + "_id";
    const ids = rows[index - 1].map((item) => item[parentId]);
    if (!ids.length) break;
    rows[index] = await hierarchy[index].model.findAll({
      attributes: attributesAt(index),
      where: { [parentId]: { [Op.in]: ids } },
      raw: true,
    });
  }
  return rows;
}

export async function getTaxonomyTree(req, res, next) {
  try {
    const rows = await loadTaxa(req.query);
    const targets = Object.fromEntries(hierarchy.map(({ rank }, index) =>
      [rank, new Set(rows[index].map((row) => row[rank + "_id"]))],
    ));
    const conditions = Object.entries(targets)
      .filter(([, ids]) => ids.size)
      .map(([rank, ids]) => ({ rank, id_entity: { [Op.in]: [...ids] } }));

    const [taxonName, images, varieties] = await Promise.all([
      loadCommonNames(targets),
      conditions.length ? TaxonomyImage.findAll({
        attributes: ["rank", "id_entity", "url", "is_external"],
        where: { [Op.or]: conditions },
        order: [["is_background", "DESC NULLS LAST"], ["createdAt", "DESC"]],
        raw: true,
      }) : [],
      targets.species.size ? Variety.findAll({
        attributes: ["variety_id", "scientific_name", "variant_type", "code", "species_id"],
        where: { species_id: { [Op.in]: [...targets.species] } },
        include: [{
          model: PlantImage,
          where: { is_background: true },
          required: false,
          limit: 1,
          attributes: ["url"],
        }],
      }) : [],
    ]);

    const varietyName = await loadCommonNames({
      variety: new Set(varieties.map((item) => item.variety_id)),
    });
    const imageByTaxon = new Map();
    for (const image of images) {
      const key = image.rank + ":" + image.id_entity;
      if (!imageByTaxon.has(key)) imageByTaxon.set(key, image);
    }

    const levels = hierarchy.map(({ rank, children }, index) => new Map(rows[index].map((row) => {
      const id = row[rank + "_id"];
      const image = imageByTaxon.get(rank + ":" + id);
      return [id, {
        ...row,
        [children]: [],
        common_name: taxonName(rank, id),
        english_name: taxonName(rank, id, ["eng"]),
        thumbnail: image?.url ?? "/default-plant.png",
        is_external_image: image?.is_external ?? true,
      }];
    })));
    const orphans = { classes: [], orders: [], families: [], genera: [], species: [] };

    for (const level of levels.slice(1).entries()) {
      const [parentIndex, nodes] = level;
      const { rank, children } = hierarchy[parentIndex];
      for (const node of nodes.values()) {
        const parent = levels[parentIndex].get(node[rank + "_id"]);
        if (parent) parent[children].push(node);
        else {
          node.isOrphan = true;
          orphans[children.toLowerCase()].push(node);
        }
      }
    }

    for (const variety of varieties) {
      const id = variety.variety_id;
      levels.at(-1).get(variety.species_id)?.Varieties.push({
        variety_id: id,
        common_name: varietyName("variety", id),
        english_name: varietyName("variety", id, ["eng"]),
        variety_name: variety.scientific_name,
        variant_type: variety.variant_type,
        code: variety.code,
        species_id: variety.species_id,
        thumbnail: variety.PlantImages?.[0]?.url ?? "/default-plant.png",
      });
    }

    res.json({ success: true, tree: [...levels[0].values()], orphans });
  } catch (error) {
    next(error);
  }
}
