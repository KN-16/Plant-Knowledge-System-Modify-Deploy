import { loadCommonNames } from "./commonNames.js";
import { Op, QueryTypes, literal } from "sequelize";
import sequelize from "../../config/database.js";
import {
  Phylum,
  Class,
  Order,
  Family,
  Genus,
  Species,
  Variety,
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
  { model: Phylum, rank: "phylum" },
  { model: Class, rank: "class" },
  { model: Order, rank: "order" },
  { model: Family, rank: "family" },
  { model: Genus, rank: "genus" },
  { model: Species, rank: "species" },
  { model: Variety, rank: "variety" },
];

const pageSize = 24;

function attributesAt(index) {
  const { rank } = hierarchy[index];
  const attributes = [rank + "_id", "scientific_name"];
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

function summarizeTaxon(row, index) {
  const { rank } = hierarchy[index];
  return {
    rank,
    id: row[rank + "_id"],
    scientific_name: row.scientific_name,
    missingParent: index > 0 && row[hierarchy[index - 1].rank + "_id"] == null,
  };
}

async function loadTrail(index, id) {
  const record = await hierarchy[index].model.findByPk(id, {
    attributes: attributesAt(index),
    include: parentsOf(index),
  });
  const trail = [];
  let row = record?.toJSON();
  for (let level = index; row; level -= 1) {
    trail.unshift(summarizeTaxon(row, level));
    row = level > 0 ? row[hierarchy[level - 1].model.name] : null;
  }
  return trail;
}

async function attachThumbnails(nodes) {
  if (!nodes.length) return;

  const images = await sequelize.query(`
    SELECT target.rank, target.id, coalesce(taxon.url, plant.url) AS thumbnail
    FROM unnest($ranks::text[], $ids::integer[]) AS target(rank, id)
    LEFT JOIN LATERAL (
      SELECT image.url
      FROM taxonomy_images AS image
      WHERE image.id_entity = target.id AND image.rank::text = target.rank AND image.url <> ''
      ORDER BY image.is_background DESC NULLS LAST, image."createdAt" DESC, image.id DESC
      LIMIT 1
    ) AS taxon ON true
    LEFT JOIN LATERAL (
      SELECT image.url
      FROM plant_images AS image
      WHERE target.rank = 'variety' AND taxon.url IS NULL AND image.variety_id = target.id AND image.url <> ''
      ORDER BY image.is_background DESC NULLS LAST, image."createdAt" DESC, image.plant_image_id DESC
      LIMIT 1
    ) AS plant ON true`, {
    bind: { ranks: nodes.map(({ rank }) => rank), ids: nodes.map(({ id }) => id) },
    type: QueryTypes.SELECT,
  });

  const thumbnailByTaxon = new Map(images.map(({ rank, id, thumbnail }) => [`${rank}:${id}`, thumbnail]));
  for (const node of nodes) node.thumbnail = thumbnailByTaxon.get(`${node.rank}:${node.id}`) ?? null;
}

export async function getTaxonomyTree(req, res, next) {
  const { rank, parent_id: parentId, page = 1, search = "" } = req.query;
  if (parentId && !rank) {
    return res.status(400).json({ message: "Thiếu cấp phân loại của nhánh." });
  }

  const selected = rank ? hierarchy.findIndex((level) => level.rank === rank) : 0;
  const index = parentId ? selected + 1 : selected;
  const keyword = parentId ? "" : search.trim();

  try {
    const trail = parentId ? await loadTrail(selected, parentId) : [];
    if (parentId && !trail.length) {
      return res.status(404).json({ message: "Không tìm thấy nhánh phân loại." });
    }

    const result = { trail, nodes: [], rank: hierarchy[index]?.rank ?? null, hasMore: false };
    if (!result.rank) {
      await attachThumbnails(trail);
      return res.json(result);
    }

    const { model, rank: resultRank } = hierarchy[index];
    const idField = resultRank + "_id";
    const where = parentId ? { [rank + "_id"]: parentId } : {};
    const options = {
      attributes: attributesAt(index),
      where,
      order: [["scientific_name", "ASC"], [idField, "ASC"]],
      limit: pageSize + 1,
      offset: (Number(page) - 1) * pageSize,
      raw: true,
    };

    if (keyword) {
      const pattern = "%" + keyword.replace(/[\\%_]/g, (character) => "\\" + character) + "%";
      where[Op.or] = [
        { scientific_name: { [Op.iLike]: pattern } },
        { canonical_name: { [Op.iLike]: pattern } },
        { code: { [Op.iLike]: pattern } },
        literal(`EXISTS (
          SELECT 1 FROM "common_names" AS cn
          WHERE cn.rank = $treeRank AND cn.id_entity = "${model.name}"."${idField}"
            AND cn.name ILIKE $treePattern
        )`),
      ];
      options.bind = { treeRank: resultRank, treePattern: pattern };
    }

    const rows = await model.findAll(options);
    const nodes = rows.slice(0, pageSize).map((row) => summarizeTaxon(row, index));
    const [name] = await Promise.all([
      loadCommonNames({ [resultRank]: new Set(nodes.map(({ id }) => id)) }),
      attachThumbnails([...trail, ...nodes]),
    ]);
    result.nodes = nodes.map((node) => ({
      ...node,
      common_name: name(resultRank, node.id),
      english_name: name(resultRank, node.id, ["eng"]),
    }));
    result.hasMore = rows.length > pageSize;
    res.json(result);
  } catch (error) {
    next(error);
  }
}
