import { RAW_ENUMS } from "../models/enums.js";

const ranks = new Set(["phylum", "class", "order", "family", "genus", "species", "variety"]);
const sorts = new Set(["name_asc", "name_desc", "view_count_asc", "view_count_desc", "image_count_asc", "image_count_desc"]);
const pickers = new Set(["default", "family", "genus", "species", "all"]);
const languages = new Set(["vie", "eng", "other"]);
const ids = ["phylum_id", "class_id", "order_id", "family_id", "genus_id", "species_id", "dist_province_id", "parent_id"];
const decimals = ["leaf_length_min", "leaf_width_min", "petiole_length_min", "stem_height_min"];

function integer(value, min, max) {
  return /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
}

const rules = {
  page: (value) => integer(value, 1, 10_000),
  limit: (value) => integer(value, 1, 48),
  rank: (value) => ranks.has(value),
  display_rank: (value) => ranks.has(value),
  sort: (value) => sorts.has(value),
  model_get: (value) => pickers.has(value),
  lang_priority: (value) => value.split(",").every((language) => languages.has(language)),
  search: (value) => value.length <= 120,
  variant_type: (value) => value === "all" || RAW_ENUMS.VARIANT_TYPE.includes(value),
  species_type: (value) => value === "all" || RAW_ENUMS.SPECIES_TYPE.includes(value),
  leaf_type: (value) => RAW_ENUMS.LEAF_TYPE.includes(value),
  leaf_shape: (value) => RAW_ENUMS.LEAF_SHAPE.includes(value),
  leaf_margin: (value) => RAW_ENUMS.LEAF_MARGIN.includes(value),
  leaf_arrangement: (value) => RAW_ENUMS.LEAF_ARRANGEMENT.includes(value),
  stem_type: (value) => RAW_ENUMS.STEM_TYPE.includes(value),
  stem_surface: (value) => RAW_ENUMS.STEM_SURFACE.includes(value),
  inflorescence: (value) => RAW_ENUMS.INFLORESCENCE.includes(value),
  dist_status: (value) => RAW_ENUMS.DISTRIBUTION_STATUS.includes(value),
  ...Object.fromEntries(ids.map((field) => [field, (value) => integer(value, 1, 2_147_483_647)])),
  ...Object.fromEntries(
    ["book_volume", "book_page_from", "book_page_to", "flower_petal_count"]
      .map((field) => [field, (value) => integer(value, 0, 100_000)]),
  ),
  ...Object.fromEntries(decimals.map((field) => [field, (value) =>
    /^\d+(?:\.\d+)?$/.test(value) && Number(value) <= 100_000])),
};

function invalid(res, field) {
  return res.status(400).json({
    success: false,
    code: "INVALID_INPUT",
    field,
    message: "Giá trị tra cứu không hợp lệ.",
  });
}

export function validatePublicQuery(req, res, next) {
  for (const [field, value] of Object.entries(req.query)) {
    if (typeof value !== "string" || value.length > 250) return invalid(res, field);
    const rule = Object.hasOwn(rules, field) ? rules[field] : null;
    if (rule && !rule(value)) return invalid(res, field);
  }

  const { book_page_from: from, book_page_to: to } = req.query;
  if (from && to && Number(from) > Number(to)) return invalid(res, "book_page_to");
  next();
}

export function validatePublicId(req, res, next) {
  if (!integer(req.params.id, 1, 2_147_483_647)) return invalid(res, "id");
  next();
}

export function validateComparison(req, res, next) {
  const { ids: selection, rank } = req.body ?? {};
  if (rank !== undefined && !ranks.has(rank)) return invalid(res, "rank");

  const values = typeof selection === "string" ? selection.split(",") : selection;
  if (!Array.isArray(values) || values.length < 1 || values.length > 4 ||
      !values.every((value) => (typeof value === "string" || typeof value === "number") &&
        integer(String(value), 1, 2_147_483_647))) {
    return invalid(res, "ids");
  }
  req.body.ids = [...new Set(values.map(Number))];
  next();
}
