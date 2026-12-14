import { Op } from "sequelize";
import {
  Phylum,
  Class,
  Order,
  Family,
  Genus,
  Species,
  Variety,
  CommonName,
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

    const conditions = [];
    entitiesConfig.forEach((cfg) => {
      cfg.array.forEach((item) => {
        conditions.push({ id_entity: item[cfg.idField], rank: cfg.rank });
      });
    });

    let commonNames = [];
    if (conditions.length > 0) {
      commonNames = await CommonName.findAll({
        where: {
          [Op.or]: conditions,
          lang: { [Op.in]: ["vie", "eng", "other"] },
        },
        order: [
          ["primary", "DESC"],
          ["id", "ASC"],
        ],
        raw: true,
      });
    }

    const applyCommonNameFallback = (itemId, rank) => {
      const matches = commonNames.filter(
        (cn) => cn.id_entity === itemId && cn.rank === rank,
      );
      const topName = (list) => {
        if (list.length === 0) return "";
        const primary = list.find((n) => n.primary === true);
        return primary ? primary.name : list[0].name;
      };
      return (
        topName(matches.filter((c) => c.lang === "vie")) ||
        topName(matches.filter((c) => c.lang === "eng")) ||
        topName(matches.filter((c) => c.lang === "other")) ||
        ""
      );
    };

    // Format mảng map trả ra cấu trúc chuẩn cho Front-end SmartSelect
    const formatOptions = (list, idField, rank) =>
      list.map((item) => {
        const vName = applyCommonNameFallback(item[idField], rank);
        return {
          value: item[idField],
          label: `${item.scientific_name} ${vName ? "- " + vName : ""}`,
          scientific_name: item.scientific_name,
          vietnamese_name: vName,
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

export const getTaxonomyTree = async (req, res) => {
  try {
    const { phylum_id, class_id, order_id, family_id, genus_id, species_id } =
      req.query;

    // 1. Lọc điều kiện động cho từng cấp
    const wherePhylum = phylum_id ? { phylum_id } : {};
    const whereClass = class_id ? { class_id } : {};
    const whereOrder = order_id ? { order_id } : {};
    const whereFamily = family_id ? { family_id } : {};
    const whereGenus = genus_id ? { genus_id } : {};
    const whereSpecies = species_id ? { species_id } : {};

    // 2. Quét phẳng toàn bộ Database song song nhằm tránh nghẽn luồng dữ liệu liên kết
    const [phyla, classes, orders, families, genera, species, varieties] =
      await Promise.all([
        Phylum.findAll({ where: wherePhylum, raw: true }),
        Class.findAll({ where: whereClass, raw: true }),
        Order.findAll({ where: whereOrder, raw: true }),
        Family.findAll({ where: whereFamily, raw: true }),
        Genus.findAll({ where: whereGenus, raw: true }),
        Species.findAll({ where: whereSpecies, raw: true }),
        Variety.findAll({
          attributes: [
            "variety_id",
            "common_name",
            "variety_name",
            "variant_type",
            "code",
            "species_id",
          ],
          include: [
            {
              model: PlantImage,
              where: { is_background: true },
              required: false,
              limit: 1,
              attributes: ["url"],
            },
          ],
        }),
      ]);

    // 3. Gom tụm toàn bộ ID để xử lý đa ngôn ngữ và kho tư liệu hình ảnh một lần duy nhất
    const entitiesToQuery = [];
    const collector = (array, idField, rank) => {
      array.forEach((item) =>
        entitiesToQuery.push({ id: item[idField], rank }),
      );
    };
    collector(phyla, "phylum_id", "phylum");
    collector(classes, "class_id", "class");
    collector(orders, "order_id", "order");
    collector(families, "family_id", "family");
    collector(genera, "genus_id", "genus");
    collector(species, "species_id", "species");

    let commonNames = [];
    let taxonomyImages = [];
    if (entitiesToQuery.length > 0) {
      const conditions = entitiesToQuery.map((e) => ({
        id_entity: e.id,
        rank: e.rank,
      }));
      [commonNames, taxonomyImages] = await Promise.all([
        CommonName.findAll({
          where: {
            [Op.or]: conditions,
            lang: { [Op.in]: ["vie", "eng", "other"] },
          },
          order: [["primary", "DESC"]],
          raw: true,
        }),
        TaxonomyImage.findAll({
          where: { [Op.or]: conditions },
          order: [["is_background", "DESC"]],
          raw: true,
        }),
      ]);
    }

    // Hàm helper xử lý Fallback tên gọi và ảnh Cover trên RAM
    const enrichNodeData = (item, idField, rank) => {
      const itemId = item[idField];
      const matches = commonNames.filter(
        (cn) => cn.id_entity === itemId && cn.rank === rank,
      );
      const extractTopName = (list) => {
        if (list.length === 0) return "";
        const p = list.find((n) => n.primary === true);
        return p ? p.name : list[0].name;
      };
      const finalCommonName =
        extractTopName(matches.filter((c) => c.lang === "vie")) ||
        extractTopName(matches.filter((c) => c.lang === "eng")) ||
        extractTopName(matches.filter((c) => c.lang === "other")) ||
        "";

      const imgRecord = taxonomyImages.find(
        (img) => img.id_entity === itemId && img.rank === rank,
      );

      return {
        ...item,
        common_name: finalCommonName,
        thumbnail: imgRecord ? imgRecord.url : "/default-plant.png",
        is_external_image: imgRecord ? imgRecord.is_external : true,
      };
    };

    // Làm sạch và gán dữ liệu đa ngôn ngữ / ảnh cho từng node phẳng
    const enrichedPhyla = phyla.map((i) =>
      enrichNodeData(i, "phylum_id", "phylum"),
    );
    const enrichedClasses = classes.map((i) =>
      enrichNodeData(i, "class_id", "class"),
    );
    const enrichedOrders = orders.map((i) =>
      enrichNodeData(i, "order_id", "order"),
    );
    const enrichedFamilies = families.map((i) =>
      enrichNodeData(i, "family_id", "family"),
    );
    const enrichedGenera = genera.map((i) =>
      enrichNodeData(i, "genus_id", "genus"),
    );
    const enrichedSpecies = species.map((i) =>
      enrichNodeData(i, "species_id", "species"),
    );

    const formattedVarieties = varieties.map((v) => ({
      variety_id: v.variety_id,
      common_name: v.common_name,
      variety_name: v.variety_name,
      variant_type: v.variant_type,
      code: v.code,
      species_id: v.species_id,
      thumbnail: v.PlantImages?.[0]?.url || "/default-plant.png",
    }));

    // 4. THUẬT TOÁN ĐÓNG GÓI CÂY PHẢ HỆ VÀ PHÂN LOẠI NODE MỒ CÔI (ORPHAN NODES)
    // Chuẩn bị mảng chứa các thực thể khuyết liên kết cha ở tầng Root
    const orphanClasses = [];
    const orphanOrders = [];
    const orphanFamilies = [];
    const orphanGenera = [];
    const orphanSpecies = [];

    // Lắp ráp từ Loài -> Biến thể
    enrichedSpecies.forEach((sp) => {
      sp.Varieties = formattedVarieties.filter(
        (v) => v.species_id === sp.species_id,
      );
    });

    // Lắp ráp từ Chi -> Loài
    enrichedGenera.forEach((gn) => {
      gn.Species = enrichedSpecies.filter((sp) => sp.genus_id === gn.genus_id);
      // Nếu loài có genus_id không hợp lệ/không khớp, nó sẽ bị sót, ta gom vào danh sách kiểm soát
    });
    const matchedSpeciesIds = enrichedGenera.flatMap((gn) =>
      gn.Species.map((s) => s.species_id),
    );
    enrichedSpecies.forEach((sp) => {
      if (!matchedSpeciesIds.includes(sp.species_id)) {
        sp.isOrphan = true;
        orphanSpecies.push(sp);
      }
    });

    // Lắp ráp từ Họ -> Chi
    enrichedFamilies.forEach((fa) => {
      fa.Genera = enrichedGenera.filter((gn) => gn.family_id === fa.family_id);
    });
    const matchedGenusIds = enrichedFamilies.flatMap((fa) =>
      fa.Genera.map((g) => g.genus_id),
    );
    enrichedGenera.forEach((gn) => {
      if (!matchedGenusIds.includes(gn.genus_id)) {
        gn.isOrphan = true;
        orphanGenera.push(gn);
      }
    });

    // Lắp ráp từ Bộ -> Họ
    enrichedOrders.forEach((ord) => {
      ord.Families = enrichedFamilies.filter(
        (fa) => fa.order_id === ord.order_id,
      );
    });
    const matchedFamilyIds = enrichedOrders.flatMap((ord) =>
      ord.Families.map((f) => f.family_id),
    );
    enrichedFamilies.forEach((fa) => {
      if (!matchedFamilyIds.includes(fa.family_id)) {
        fa.isOrphan = true;
        orphanFamilies.push(fa);
      }
    });

    // Lắp ráp từ Lớp -> Bộ
    enrichedClasses.forEach((cl) => {
      cl.Orders = enrichedOrders.filter((ord) => ord.class_id === cl.class_id);
    });
    const matchedOrderIds = enrichedClasses.flatMap((cl) =>
      cl.Orders.map((o) => o.order_id),
    );
    enrichedOrders.forEach((ord) => {
      if (!matchedOrderIds.includes(ord.order_id)) {
        ord.isOrphan = true;
        orphanOrders.push(ord);
      }
    });

    // Lắp ráp từ Ngành -> Lớp
    enrichedPhyla.forEach((phy) => {
      phy.Classes = enrichedClasses.filter(
        (cl) => cl.phylum_id === phy.phylum_id,
      );
    });
    const matchedClassIds = enrichedPhyla.flatMap((phy) =>
      phy.Classes.map((c) => c.class_id),
    );
    enrichedClasses.forEach((cl) => {
      if (!matchedClassIds.includes(cl.class_id)) {
        cl.isOrphan = true;
        orphanClasses.push(cl);
      }
    });

    return res.status(200).json({
      success: true,
      tree: enrichedPhyla, // Nhánh cây chuẩn mực bắt đầu từ Ngành gốc xuống
      orphans: {
        // Toàn bộ tập dữ liệu khuyết nhánh cha gom riêng để hiển thị nổi bật
        classes: orphanClasses,
        orders: orphanOrders,
        families: orphanFamilies,
        genera: orphanGenera,
        species: orphanSpecies,
      },
    });
  } catch (error) {
    console.error("Lỗi xử lý sinh cấu trúc phả hệ tại getTaxonomyTree:", error);
    return res
      .status(500)
      .json({ message: "Mô tơ máy chủ lỗi xây dựng bản đồ phả hệ." });
  }
};
