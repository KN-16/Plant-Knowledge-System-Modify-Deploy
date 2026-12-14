import { Op, Sequelize } from "sequelize";
import {
  Phylum,
  Class,
  Order,
  Family,
  Genus,
  Species,
  Variety,
  MorphologyLeaf,
  MorphologyStem,
  MorphologyFlower,
  MorphologyFruit,
  MorphologyLeafSpecies,
  MorphologyStemSpecies,
  MorphologyFlowerSpecies,
  MorphologyFruitSpecies,
  HoSpeciesData,
  CommonName,
  TaxonomyImage,
} from "../../models/index.js";

export const getTaxonomyPageSmartSelectOptions = async (req, res) => {
  try {
    const model_get = req.query.model_get || "default";
    const langPriority = req.query.lang_priority
      ? req.query.lang_priority.split(",")
      : ["vie"];

    const get_vietnamese_name = async (
      targets,
      langPriority = ["vie", "eng", "other"],
    ) => {
      // 1. Chuẩn hóa dữ liệu đầu vào luôn luôn thành dạng Mảng để xử lý đồng nhất
      const targetList = Array.isArray(targets) ? targets : [targets];

      // Lọc bỏ các mục rỗng không có ID để tránh phát sinh lỗi cú pháp SQL
      const validTargets = targetList.filter((t) => t.ids && t.ids.length > 0);

      // Tạo sẵn cấu trúc Map rỗng trả về để tránh lỗi crash undefined ở các bước map sau
      const resultMap = {};
      targetList.forEach((t) => {
        resultMap[t.rank] = {};
      });

      if (validTargets.length === 0) return resultMap;

      // 2. Xây dựng ma trận điều kiện Op.or kết hợp chặt chẽ cặp [rank + id_entity]
      const orConditions = validTargets.map((t) => ({
        rank: t.rank,
        id_entity: { [Op.in]: t.ids },
      }));

      // 3. Thực thi đúng 1 truy vấn duy nhất.
      // Tận dụng ORDER BY tầng DB (primary DESC) giúp bản ghi ưu tiên luôn nằm đầu tiên trên RAM
      const commonNames = await CommonName.findAll({
        where: {
          [Op.or]: orConditions,
          lang: { [Op.in]: langPriority },
        },
        order: [
          ["primary", "DESC"],
          ["id", "ASC"],
        ],
        raw: true,
      });

      // 4. Triển khai giải thuật Fallback đa ngôn ngữ hiệu năng cao trực tiếp trên RAM
      validTargets.forEach((target) => {
        const { rank, ids } = target;

        ids.forEach((id) => {
          // Lọc nhanh khoên vùng các tên gọi thuộc về thực thể hiện tại
          const entityNames = commonNames.filter(
            (cn) => cn.rank === rank && cn.id_entity === id,
          );
          let resolvedName = "";

          // Duyệt tuyến tính qua mảng ngôn ngữ theo mức độ ưu tiên chỉ định
          for (const lang of langPriority) {
            const matchedRecord = entityNames.find((cn) => cn.lang === lang);
            if (matchedRecord) {
              // Nhờ câu lệnh ORDER BY của DB, bản ghi tìm thấy đầu tiên luôn là primary chuẩn xác nhất
              resolvedName = matchedRecord.name;
              break; // Thoát vòng lặp ngôn ngữ ngay khi tìm thấy mức ưu tiên cao nhất
            }
          }
          resultMap[rank][id] = resolvedName;
        });
      });

      return resultMap;
    };

    // CASE 1: ĐIỀU HƯỚNG TẢI DỮ LIỆU CỐT LÕI MẶC ĐỊNH (Ngành, Lớp, Bộ) -> Gọi 1 Request CommonName
    if (model_get === "default") {
      const [phyla, classes, orders] = await Promise.all([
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
          where: { phylum_id: { [Op.ne]: null } },
          raw: true,
        }),
        Order.findAll({
          attributes: [
            "order_id",
            "scientific_name",
            "canonical_name",
            "class_id",
          ],
          include: [
            {
              model: Class,
              attributes: ["class_id", "phylum_id"],
              where: { phylum_id: { [Op.ne]: null } },
              required: true,
            },
          ],
          raw: true,
          nest: true,
        }),
      ]);

      // Gộp mảng chỉ định nhiều rank truy vấn DB duy nhất một lượt
      const nameMaps = await get_vietnamese_name(
        [
          { rank: "phylum", ids: phyla.map((p) => p.phylum_id) },
          { rank: "class", ids: classes.map((c) => c.class_id) },
          { rank: "order", ids: orders.map((o) => o.order_id) },
        ],
        langPriority,
      );

      const formattedPhyla = phyla.map((p) => ({
        ...p,
        vietnamese_name: nameMaps.phylum[p.phylum_id] || "",
      }));
      const formattedClasses = classes.map((c) => ({
        ...c,
        vietnamese_name: nameMaps.class[c.class_id] || "",
      }));
      const formattedOrders = orders.map((o) => ({
        ...o,
        vietnamese_name: nameMaps.order[o.order_id] || "",
      }));

      return res.json([formattedPhyla, formattedClasses, formattedOrders]);
    }

    // CASE 2: TẢI ĐỘNG DANH MỤC HỌ (Family) -> Gọi 1 Request CommonName
    if (model_get === "family") {
      const families = await Family.findAll({
        attributes: ["family_id", "scientific_name", "canonical_name"],
        include: [
          {
            model: Order,
            attributes: ["order_id"],
            include: [
              {
                model: Class,
                attributes: ["class_id", "phylum_id"],
                where: { phylum_id: { [Op.ne]: null } },
                required: true,
              },
            ],
          },
        ],
        raw: true,
        nest: true,
      });
      const nameMaps = await get_vietnamese_name(
        { rank: "family", ids: families.map((f) => f.family_id) },
        langPriority,
      );
      const formattedFamilies = families.map((f) => ({
        ...f,
        vietnamese_name: nameMaps.family[f.family_id] || "",
      }));
      return res.json(formattedFamilies);
    }

    // CASE 3: TẢI ĐỘNG DANH MỤC CHI (Genus) -> Gọi 1 Request CommonName
    if (model_get === "genus") {
      const genera = await Genus.findAll({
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
                  {
                    model: Class,
                    attributes: ["class_id", "phylum_id"],
                    where: { phylum_id: { [Op.ne]: null } },
                    required: true,
                  },
                ],
                required: true,
              },
            ],
          },
        ],
        raw: true,
        nest: true,
      });
      const nameMaps = await get_vietnamese_name(
        { rank: "genus", ids: genera.map((g) => g.genus_id) },
        langPriority,
      );
      const formattedGenera = genera.map((g) => ({
        ...g,
        vietnamese_name: nameMaps.genus[g.genus_id] || "",
      }));
      return res.json(formattedGenera);
    }

    // CASE 4: TẢI ĐỘNG DANH MỤC LOÀI (Species) -> Gọi 1 Request CommonName
    if (model_get === "species") {
      const species = await Species.findAll({
        attributes: [
          "species_id",
          "scientific_name",
          "canonical_name",
          "genus_id",
        ],
        include: [
          {
            model: Genus,
            attributes: ["genus_id"],
            include: [
              {
                model: Family,
                attributes: ["family_id"],
                include: [
                  {
                    model: Order,
                    attributes: ["order_id"],
                    include: [
                      {
                        model: Class,
                        attributes: ["class_id", "phylum_id"],
                        where: { phylum_id: { [Op.ne]: null } },
                        required: true,
                      },
                    ],
                    required: true,
                  },
                ],
                required: true,
              },
            ],
            required: true,
          },
        ],
        raw: true,
        nest: true,
      });
      const nameMaps = await get_vietnamese_name(
        { rank: "species", ids: species.map((s) => s.species_id) },
        langPriority,
      );
      const formattedSpecies = species.map((s) => ({
        ...s,
        vietnamese_name: nameMaps.species[s.species_id] || "",
      }));
      return res.json(formattedSpecies);
    }

    // CASE 5: TẢI TOÀN BỘ CÂY PHẢ HỆ (Tối ưu hóa gộp 6 rank thành 1 Request CommonName duy nhất)
    if (model_get === "all") {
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
            where: { phylum_id: { [Op.ne]: null } },
          }),
          Order.findAll({
            attributes: ["order_id", "scientific_name", "canonical_name"],
            include: [
              {
                model: Class,
                attributes: ["class_id", "phylum_id"],
                where: { phylum_id: { [Op.ne]: null } },
                required: true,
              },
            ],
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
                  {
                    model: Class,
                    attributes: ["class_id", "phylum_id"],
                    where: { phylum_id: { [Op.ne]: null } },
                    required: true,
                  },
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
                      {
                        model: Class,
                        attributes: ["class_id", "phylum_id"],
                        where: { phylum_id: { [Op.ne]: null } },
                        required: true,
                      },
                    ],
                    required: true,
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
            include: [
              {
                model: Genus,
                attributes: ["genus_id"],
                include: [
                  {
                    model: Family,
                    attributes: ["family_id"],
                    include: [
                      {
                        model: Order,
                        attributes: ["order_id"],
                        include: [
                          {
                            model: Class,
                            attributes: ["class_id", "phylum_id"],
                            where: { phylum_id: { [Op.ne]: null } },
                            required: true,
                          },
                        ],
                        required: true,
                      },
                    ],
                    required: true,
                  },
                ],
                required: true,
              },
            ],
            raw: true,
            nest: true,
          }),
        ]);

      // Gộp tất cả 6 tầng phả hệ thành 1 câu query Op.or duy nhất
      const nameMaps = await get_vietnamese_name(
        [
          { rank: "phylum", ids: phyla.map((p) => p.phylum_id) },
          { rank: "class", ids: classes.map((c) => c.class_id) },
          { rank: "order", ids: orders.map((o) => o.order_id) },
          { rank: "family", ids: families.map((f) => f.family_id) },
          { rank: "genus", ids: genera.map((g) => g.genus_id) },
          { rank: "species", ids: species.map((s) => s.species_id) },
        ],
        langPriority,
      );

      return res.json([
        phyla.map((p) => ({
          ...p,
          vietnamese_name: nameMaps.phylum[p.phylum_id] || "",
        })),
        classes.map((c) => ({
          ...c,
          vietnamese_name: nameMaps.class[c.class_id] || "",
        })),
        orders.map((o) => ({
          ...o,
          vietnamese_name: nameMaps.order[o.order_id] || "",
        })),
        families.map((f) => ({
          ...f,
          vietnamese_name: nameMaps.family[f.family_id] || "",
        })),
        genera.map((g) => ({
          ...g,
          vietnamese_name: nameMaps.genus[g.genus_id] || "",
        })),
        species.map((s) => ({
          ...s,
          vietnamese_name: nameMaps.species[s.species_id] || "",
        })),
      ]);
    }

    return res
      .status(400)
      .json({ error: "Tham số yêu cầu model_get không hợp lệ." });
  } catch (error) {
    // console.error('Error in getSpeciesPageSmartSelectOptions Unified Engine:', error);
    return res
      .status(500)
      .json({ error: "Lỗi hệ thống xử lý đồng bộ danh mục." });
  }
};

/**
 * API CHÍNH: Lọc, Tìm kiếm tự do, phân trang dữ liệu Đa cấp bậc (Từ Ngành đến Loài)
 */

export const getTaxonomyList = async (req, res) => {
  try {
    const {
      display_rank = "species",
      search,
      sort,
      page = 1,
      limit = 12,
      phylum_id,
      class_id,
      order_id,
      family_id,
      genus_id,
      species_id,
      species_type,
      variant_type, // Tiếp nhận 2 biến phân hóa phân cấp mới
      is_recorded_in_vietnam,
      uses,
      description,
      has_leaf_filter,
      leaf_type,
      leaf_shape,
      leaf_arrangement,
      leaf_margin,
      leaf_length_min,
      leaf_width_min,
      petiole_length_min,
      has_stem_filter,
      stem_type,
      stem_surface,
      stem_color,
      stem_height_min,
      has_flower_filter,
      inflorescence,
      flower_color,
      flower_petal_count,
      habit_stem_root,
      leaves,
      reproduction,
      phenology,
      habitat_ecology,
      notes,
      book_volume,
      book_page_from,
      book_page_to,
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);

    // 1. Ánh xạ Cấu hình Model đích theo Bậc Phân loại hiển thị (Bao gồm hệ thống Variety mới)
    let targetModel;
    let idField;
    let codePrefix = "TAX";

    switch (display_rank) {
      case "phylum":
        targetModel = Phylum;
        idField = "phylum_id";
        codePrefix = "PHYL";
        break;
      case "class":
        targetModel = Class;
        idField = "class_id";
        codePrefix = "CLASS";
        break;
      case "order":
        targetModel = Order;
        idField = "order_id";
        codePrefix = "ORD";
        break;
      case "family":
        targetModel = Family;
        idField = "family_id";
        codePrefix = "FAM";
        break;
      case "genus":
        targetModel = Genus;
        idField = "genus_id";
        codePrefix = "GEN";
        break;
      case "variety":
        targetModel = Variety;
        idField = "variety_id";
        codePrefix = "VAR";
        break;
      case "species":
      default:
        targetModel = Species;
        idField = "species_id";
        codePrefix = "SPC";
        break;
    }

    const rootWhere = {};
    const rootIncludes = [];

    // Xử lý Tìm kiếm Tự do
    if (search) {
      const matchedCommonNames = await CommonName.findAll({
        where: { name: { [Op.iLike]: `%${search}%` }, rank: display_rank },
        attributes: ["id_entity"],
        raw: true,
      });
      const commonNameEntityIds = matchedCommonNames.map((cn) => cn.id_entity);

      rootWhere[Op.or] = [
        { scientific_name: { [Op.iLike]: `%${search}%` } },
        { canonical_name: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];

      // Nếu có tên thường gọi khớp, đẩy thẳng ID vào mảng Op.or của câu truy vấn gốc ban đầu
      if (commonNameEntityIds.length > 0) {
        rootWhere[Op.or].push({
          [idField]: { [Op.in]: commonNameEntityIds },
        });
      }
    }

    if (is_recorded_in_vietnam !== undefined && is_recorded_in_vietnam !== "") {
      rootWhere.is_recorded_in_vietnam = is_recorded_in_vietnam === "true";
    }

    if (description && targetModel.rawAttributes.description) {
      rootWhere.description = { [Op.iLike]: `%${description}%` };
    }

    // Kiểm soát Phân hóa Sub-type bậc con kế bên thanh sắp xếp (Yêu cầu 1.5)
    if (display_rank === "species" && species_type && species_type !== "all") {
      console.log("Áp dụng bộ lọc species_type:", species_type);
      rootWhere.species_type = species_type;
    }
    if (display_rank === "variety" && variant_type && variant_type !== "all") {
      rootWhere.variant_type = variant_type;
    }

    // 2. Xây dựng Chuỗi Kết hợp JOIN Phả hệ Cấp trên Động (Yêu cầu 1.4: Ràng buộc required: true tối ưu hóa dữ liệu sạch)
    const phylumFilter = phylum_id ? { phylum_id } : undefined;
    const classFilter = class_id ? { class_id } : undefined;
    const orderFilter = order_id ? { order_id } : undefined;
    const familyFilter = family_id ? { family_id } : undefined;
    const genusFilter = genus_id ? { genus_id } : undefined;
    const speciesFilter = species_id ? { species_id } : undefined;

    if (display_rank === "class") {
      if (phylum_id) rootWhere.phylum_id = phylum_id;
      rootIncludes.push({
        model: Phylum,
        required: true,
        attributes: [],
        where: phylumFilter,
      });
    } else if (display_rank === "order") {
      if (class_id) rootWhere.class_id = class_id;
      rootIncludes.push({
        model: Class,
        required: true,
        attributes: [],
        where: classFilter,
        include: [
          {
            model: Phylum,
            required: true,
            attributes: [],
            where: phylumFilter,
          },
        ],
      });
    } else if (display_rank === "family") {
      if (order_id) rootWhere.order_id = order_id;
      rootIncludes.push({
        model: Order,
        required: true,
        attributes: [],
        where: orderFilter,
        include: [
          {
            model: Class,
            required: true,
            attributes: [],
            where: classFilter,
            include: [
              {
                model: Phylum,
                required: true,
                attributes: [],
                where: phylumFilter,
              },
            ],
          },
        ],
      });
    } else if (display_rank === "genus") {
      if (family_id) rootWhere.family_id = family_id;
      rootIncludes.push({
        model: Family,
        required: true,
        attributes: [],
        where: familyFilter,
        include: [
          {
            model: Order,
            required: true,
            attributes: [],
            where: orderFilter,
            include: [
              {
                model: Class,
                required: true,
                attributes: [],
                where: classFilter,
                include: [
                  {
                    model: Phylum,
                    required: true,
                    attributes: [],
                    where: phylumFilter,
                  },
                ],
              },
            ],
          },
        ],
      });
    } else if (display_rank === "species") {
      if (genus_id) rootWhere.genus_id = genus_id;
      rootIncludes.push({
        model: Genus,
        required: true,
        attributes: [],
        where: genusFilter,
        include: [
          {
            model: Family,
            required: true,
            attributes: [],
            where: familyFilter,
            include: [
              {
                model: Order,
                required: true,
                attributes: [],
                where: orderFilter,
                include: [
                  {
                    model: Class,
                    required: true,
                    attributes: [],
                    where: classFilter,
                    include: [
                      {
                        model: Phylum,
                        required: true,
                        attributes: [],
                        where: phylumFilter,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    } else if (display_rank === "variety") {
      if (species_id) rootWhere.species_id = species_id;
      rootIncludes.push({
        model: Species,
        required: true,
        attributes: [],
        where: speciesFilter,
        include: [
          {
            model: Genus,
            required: true,
            attributes: [],
            where: genusFilter,
            include: [
              {
                model: Family,
                required: true,
                attributes: [],
                where: familyFilter,
                include: [
                  {
                    model: Order,
                    required: true,
                    attributes: [],
                    where: orderFilter,
                    include: [
                      {
                        model: Class,
                        required: true,
                        attributes: [],
                        where: classFilter,
                        include: [
                          {
                            model: Phylum,
                            required: true,
                            attributes: [],
                            where: phylumFilter,
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    }

    // 3. Tích hợp HoSpeciesData cho cả Species, Genus và Variety (Yêu cầu 1.2)
    if (["species", "variety", "genus"].includes(display_rank)) {
      const hoWhere = {};
      if (habit_stem_root)
        hoWhere.habit_stem_root = { [Op.iLike]: `%${habit_stem_root}%` };
      if (leaves) hoWhere.leaves = { [Op.iLike]: `%${leaves}%` };
      if (reproduction)
        hoWhere.reproduction = { [Op.iLike]: `%${reproduction}%` };
      if (phenology) hoWhere.phenology = { [Op.iLike]: `%${phenology}%` };
      if (habitat_ecology)
        hoWhere.habitat_ecology = { [Op.iLike]: `%${habitat_ecology}%` };
      if (notes) hoWhere.notes = { [Op.iLike]: `%${notes}%` };

      const bookWhere = {};
      if (book_volume) bookWhere.volume = parseInt(book_volume);
      if (book_page_from || book_page_to) {
        bookWhere.page_number = {};
        if (book_page_from)
          bookWhere.page_number[Op.gte] = parseInt(book_page_from);
        if (book_page_to)
          bookWhere.page_number[Op.lte] = parseInt(book_page_to);
      }

      const isHoFilterActive =
        Object.keys(hoWhere).length > 0 || Object.keys(bookWhere).length > 0;
      if (isHoFilterActive) {
        const hoIncludeStructure = {
          model: HoSpeciesData,
          where: Object.keys(hoWhere).length > 0 ? hoWhere : {},
          required: true,
          attributes: [],
        };

        if (Object.keys(bookWhere).length > 0)
          hoIncludeStructure.where = {
            ...hoIncludeStructure.where,
            ...bookWhere,
          };

        rootIncludes.push(hoIncludeStructure);
      }
    }

    // Các bộ lọc Hình thái học nâng cao (Chỉ áp dụng với loài)
    if (["species", "variety"].includes(display_rank)) {
      if (uses) rootWhere.uses = { [Op.iLike]: `%${uses}%` };

      //Get morphology Model tương ứng với bậc hiển thị hiện tại
      const MorphologyLeafModel =
        display_rank === "species" ? MorphologyLeafSpecies : MorphologyLeaf;
      const MorphologyStemModel =
        display_rank === "species" ? MorphologyStemSpecies : MorphologyStem;
      const MorphologyFlowerModel =
        display_rank === "species" ? MorphologyFlowerSpecies : MorphologyFlower;

      if (has_leaf_filter === "true") {
        const leafWhere = {};
        if (leaf_type) leafWhere.leaf_type = leaf_type;
        if (leaf_shape) leafWhere.shape = leaf_shape;
        if (leaf_arrangement) leafWhere.arrangement = leaf_arrangement;
        if (leaf_margin) leafWhere.margin = leaf_margin;
        if (leaf_length_min)
          leafWhere.length_min = { [Op.gte]: parseFloat(leaf_length_min) };
        if (leaf_width_min)
          leafWhere.width_min = { [Op.gte]: parseFloat(leaf_width_min) };
        if (petiole_length_min)
          leafWhere.petiole_length = {
            [Op.gte]: parseFloat(petiole_length_min),
          };
        if (Object.keys(leafWhere).length > 0)
          rootIncludes.push({
            model: MorphologyLeafModel,
            where: leafWhere,
            required: true,
            attributes: [],
          });
      }

      if (has_stem_filter === "true") {
        const stemWhere = {};
        if (stem_type) stemWhere.stem_type = stem_type;
        if (stem_surface) stemWhere.surface = stem_surface;
        if (stem_color) stemWhere.color = { [Op.iLike]: `%${stem_color}%` };
        if (stem_height_min)
          stemWhere.height_min = { [Op.gte]: parseFloat(stem_height_min) };
        if (Object.keys(stemWhere).length > 0)
          rootIncludes.push({
            model: MorphologyStemModel,
            where: stemWhere,
            required: true,
            attributes: [],
          });
      }

      if (has_flower_filter === "true") {
        const flowerWhere = {};
        if (inflorescence) flowerWhere.inflorescence = inflorescence;
        if (flower_color)
          flowerWhere.color = { [Op.iLike]: `%${flower_color}%` };
        if (flower_petal_count)
          flowerWhere.petal_count = parseInt(flower_petal_count);
        if (Object.keys(flowerWhere).length > 0)
          rootIncludes.push({
            model: MorphologyFlowerModel,
            where: flowerWhere,
            required: true,
            attributes: [],
          });
      }
    }

    // 4. Xử lý Cấu trúc Sắp xếp Trực tiếp dưới Database tầng SQL (Yêu cầu 1.3 - Triệt tiêu lỗi phân trang)
    let orderClause = [
      ["createdAt", "DESC"],
      [idField, "ASC"],
    ];
    if (sort === "name_asc")
      orderClause = [
        ["scientific_name", "ASC"],
        [idField, "ASC"],
      ];
    else if (sort === "name_desc")
      orderClause = [
        ["scientific_name", "DESC"],
        [idField, "ASC"],
      ];
    else if (sort === "view_count_desc")
      orderClause = [
        ["view_count", "DESC"],
        [idField, "ASC"],
      ];
    else if (sort === "view_count_asc")
      orderClause = [
        ["view_count", "ASC"],
        [idField, "ASC"],
      ];
    else if (sort === "image_count_desc" || sort === "image_count_asc") {
      const direction = sort === "image_count_desc" ? "DESC" : "ASC";
      orderClause = [
        [
          Sequelize.literal(`(
            SELECT COUNT(*) FROM "taxonomy_images" AS "img"
            WHERE "img"."id_entity" = "${targetModel.name}"."${idField}"
            AND "img"."rank" = ${targetModel.sequelize.escape(display_rank)}
          )`),
          direction,
        ],
        [idField, "ASC"],
      ];
    }
    // console.log("Root Where Clause:", rootWhere);
    // 5. Thực thi Query tập dữ liệu gốc từ Database (Kết hợp Filter, Sort, Pagination chuẩn quy trình)
    let { count, rows } = await targetModel.findAndCountAll({
      where: rootWhere,
      include: rootIncludes,
      limit: parseInt(limit),
      offset: offset,
      distinct: true,
      order: orderClause,
      // logging: console.log,
    });

    const entityIds = rows.map((r) => r[idField]);

    // 6. Trích xuất RAM xử lý chuyển đổi hình ảnh và Đa Ngôn ngữ Fallback bậc thang
    const [commonNames, taxonomyImages] = await Promise.all([
      CommonName.findAll({
        where: {
          id_entity: { [Op.in]: entityIds },
          rank: display_rank,
          lang: { [Op.in]: ["vie", "eng", "other"] },
        },
        order: [
          ["primary", "DESC"],
          ["id", "ASC"],
        ],
        raw: true,
      }),
      TaxonomyImage.findAll({
        where: { id_entity: { [Op.in]: entityIds }, rank: display_rank },
        order: [
          ["is_background", "DESC"],
          ["createdAt", "DESC"],
        ],
        raw: true,
      }),
    ]);

    const formattedData = rows.map((item) => {
      const itemId = item[idField];
      const itemCommonNames = commonNames.filter(
        (cn) => cn.id_entity === itemId,
      );

      const vieNames = itemCommonNames.filter((cn) => cn.lang === "vie");
      const engNames = itemCommonNames.filter((cn) => cn.lang === "eng");
      const otherNames = itemCommonNames.filter((cn) => cn.lang === "other");

      const extractTopName = (namesArray) => {
        if (namesArray.length === 0) return "";
        const primary = namesArray.find((n) => n.primary === true);
        return primary ? primary.name : namesArray[0].name;
      };

      const finalCommonName =
        extractTopName(vieNames) ||
        extractTopName(engNames) ||
        extractTopName(otherNames) ||
        "";

      const itemImages = taxonomyImages.filter(
        (img) => img.id_entity === itemId,
      );
      const backgroundRecord =
        itemImages.find((img) => img.is_background === true) || itemImages[0];

      let thumbnail = "/default-plant.png";
      let isExternalImage = true;

      if (backgroundRecord) {
        thumbnail = backgroundRecord.url;
        isExternalImage = backgroundRecord.is_external;
      }

      return {
        [idField]: itemId,
        code: item.code || `${codePrefix}-${String(itemId).padStart(4, "0")}`,
        scientific_name: item.scientific_name || "N/A",
        canonical_name: item.canonical_name || item.scientific_name || "N/A",
        common_name: finalCommonName,
        thumbnail: thumbnail,
        is_external_image: isExternalImage,
        current_rank: display_rank,
        image_count: itemImages.length,
        digitized_image_count: itemImages.filter(
          (img) => img.is_external === false,
        ).length,
        view_count: item.view_count || 0,
      };
    });
    // console.log("Formatted Data Sample:", formattedData[0] || "No data");
    return res.json({
      data: formattedData,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit),
      },
    });
  } catch (error) {
    console.error("Error in getSpeciesList Engine:", error);
    return res
      .status(500)
      .json({ error: "Lỗi hệ thống trong quá trình kết xuất dữ liệu." });
  }
};

export const getCompareDataTaxonomy = async (req, res) => {
  try {
    const { ids, rank } = req.body;
    if (!ids)
      return res.status(400).json({ message: "Danh sách ID đối chiếu trống." });

    const idArray = ids;
    const currentRank = rank || "species";

    let targetModel;
    let includeStructures = [];

    // Hỗ trợ bổ sung toàn bộ phân hệ đệ quy ngược cho Variety (Yêu cầu 1.1)
    switch (currentRank) {
      case "phylum":
        targetModel = Phylum;
        break;
      case "class":
        targetModel = Class;
        includeStructures = [{ model: Phylum }];
        break;
      case "order":
        targetModel = Order;
        includeStructures = [{ model: Class, include: [Phylum] }];
        break;
      case "family":
        targetModel = Family;
        includeStructures = [
          { model: Order, include: [{ model: Class, include: [Phylum] }] },
        ];
        break;
      case "genus":
        targetModel = Genus;
        includeStructures = [
          {
            model: Family,
            include: [
              { model: Order, include: [{ model: Class, include: [Phylum] }] },
            ],
          },
          { model: HoSpeciesData },
        ];
        break;
      case "variety":
        targetModel = Variety;
        includeStructures = [
          {
            model: Species,
            include: [
              {
                model: Genus,
                include: [
                  {
                    model: Family,
                    include: [
                      {
                        model: Order,
                        include: [{ model: Class, include: [Phylum] }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          { model: HoSpeciesData },
          { model: MorphologyLeaf },
          { model: MorphologyStem },
          { model: MorphologyFlower },
          { model: MorphologyFruit },
        ];
        break;
      case "species":
      default:
        targetModel = Species;
        includeStructures = [
          {
            model: Genus,
            include: [
              {
                model: Family,
                include: [
                  {
                    model: Order,
                    include: [{ model: Class, include: [Phylum] }],
                  },
                ],
              },
            ],
          },
          { model: HoSpeciesData },
          { model: MorphologyLeafSpecies },
          { model: MorphologyStemSpecies },
          { model: MorphologyFlowerSpecies },
          { model: MorphologyFruitSpecies },
        ];
        break;
    }

    const results = await targetModel.findAll({
      where: { [`${currentRank}_id`]: idArray },
      include: includeStructures,
    });

    const entitiesToQuery = [];
    const ranksChain = [
      "phylum",
      "class",
      "order",
      "family",
      "genus",
      "species",
      "variety",
    ];

    results.forEach((item) => {
      let currentObj = item;
      let rankIndex = ranksChain.indexOf(currentRank);
      entitiesToQuery.push({
        id: currentObj[`${currentRank}_id`],
        rank: currentRank,
        obj: currentObj,
      });

      while (rankIndex > 0) {
        const nextRank = ranksChain[rankIndex - 1];
        const associationKey =
          nextRank.charAt(0).toUpperCase() + nextRank.slice(1);
        if (currentObj[associationKey]) {
          currentObj = currentObj[associationKey];
          entitiesToQuery.push({
            id: currentObj[`${nextRank}_id`],
            rank: nextRank,
            obj: currentObj,
          });
          rankIndex--;
        } else {
          break;
        }
      }
    });

    if (entitiesToQuery.length > 0) {
      const conditions = entitiesToQuery.map((e) => ({
        id_entity: e.id,
        rank: e.rank,
      }));
      const [commonNames, taxonomyImages] = await Promise.all([
        CommonName.findAll({
          where: {
            [Op.or]: conditions,
            lang: { [Op.in]: ["vie", "eng", "other"] },
          },
          order: [
            ["primary", "DESC"],
            ["id", "ASC"],
          ],
          raw: true,
        }),
        TaxonomyImage.findAll({
          where: { [Op.or]: conditions },
          order: [
            ["is_background", "DESC"],
            ["createdAt", "DESC"],
          ],
          raw: true,
        }),
      ]);

      results.forEach((item) => {
        const itemId = item[`${currentRank}_id`];
        const itemImages = taxonomyImages.filter(
          (img) => img.id_entity === itemId && img.rank === currentRank,
        );
        const bg =
          itemImages.find((img) => img.is_background === true) || itemImages[0];
        if (bg) {
          if (item.setDataValue) {
            item.setDataValue("thumbnail", bg.url);
            item.setDataValue("is_external_image", bg.is_external || false);
          } else {
            item.thumbnail = bg.url;
            item.is_external_image = bg.is_external || false;
          }
        }
      });

      entitiesToQuery.forEach((e) => {
        const itemCommonNames = commonNames.filter(
          (cn) => cn.id_entity === e.id && cn.rank === e.rank,
        );
        const extractTopName = (arr) =>
          arr.length === 0
            ? ""
            : arr.find((n) => n.primary === true)?.name || arr[0].name;
        const finalCommonName =
          extractTopName(itemCommonNames.filter((cn) => cn.lang === "vie")) ||
          extractTopName(itemCommonNames.filter((cn) => cn.lang === "eng")) ||
          extractTopName(itemCommonNames.filter((cn) => cn.lang === "other")) ||
          "";

        if (e.obj.setDataValue)
          e.obj.setDataValue("common_name", finalCommonName);
        else e.obj.common_name = finalCommonName;
      });
    }

    return res.status(200).json(results);
  } catch (error) {
    console.error("Lỗi xảy ra tại API getCompareTaxonomyData:", error);
    return res.status(500).json({ message: "Lỗi máy chủ nội bộ." });
  }
};
