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

export const getHomeData = async (req, res, next) => {
  try {
    // =========================================================================
    // 1. THỐNG KÊ 8 DANH MỤC ĐẢM BẢO TÍNH TOÀN VẸN PHẢ HỆ (INNER JOIN CHAIN)
    // =========================================================================
    const totalPhyla = await Phylum.count(); // Ngành là gốc, đếm toàn bộ

    const totalClasses = await Class.count({
      include: [{ model: Phylum, required: true }],
    });

    const totalOrders = await Order.count({
      include: [
        {
          model: Class,
          required: true,
          include: [{ model: Phylum, required: true }],
        },
      ],
    });

    const totalFamilies = await Family.count({
      include: [
        {
          model: Order,
          required: true,
          include: [
            {
              model: Class,
              required: true,
              include: [{ model: Phylum, required: true }],
            },
          ],
        },
      ],
    });

    const totalGenera = await Genus.count({
      include: [
        {
          model: Family,
          required: true,
          include: [
            {
              model: Order,
              required: true,
              include: [
                {
                  model: Class,
                  required: true,
                  include: [{ model: Phylum, required: true }],
                },
              ],
            },
          ],
        },
      ],
    });

    const totalSpecies = await Species.count({
      include: [
        {
          model: Genus,
          required: true,
          include: [
            {
              model: Family,
              required: true,
              include: [
                {
                  model: Order,
                  required: true,
                  include: [
                    {
                      model: Class,
                      required: true,
                      include: [{ model: Phylum, required: true }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    const totalVarieties = await Variety.count({
      include: [
        {
          model: Species,
          required: true,
          include: [
            {
              model: Genus,
              required: true,
              include: [
                {
                  model: Family,
                  required: true,
                  include: [
                    {
                      model: Order,
                      required: true,
                      include: [
                        {
                          model: Class,
                          required: true,
                          include: [{ model: Phylum, required: true }],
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

    // Tính toán kho ảnh số hóa nội bộ (Chỉ lấy bản ghi có is_external = false)
    const taxDigitalCount = await TaxonomyImage.count({
      where: { is_external: false },
    });
    const plantDigitalCount = await PlantImage.count();
    const totalDigitalImages = taxDigitalCount + plantDigitalCount;

    // =========================================================================
    // 2. TRUY VẤN 10 LOÀI VÀ 10 BIẾN THỂ MỚI CẬP NHẬT NHẤT (LATEST CAROUSELS)
    // =========================================================================
    const latestSpeciesRows = await Species.findAll({
      attributes: [
        "species_id",
        "scientific_name",
        "canonical_name",
        "view_count",
        "createdAt",
      ],
      order: [
        ["createdAt", "DESC"],
        ["species_id", "DESC"],
      ],
      limit: 10,
    });

    const latestVarietiesRows = await Variety.findAll({
      attributes: [
        "variety_id",
        "scientific_name",
        "canonical_name",
        "view_count",
        "createdAt",
      ],
      order: [
        ["createdAt", "DESC"],
        ["variety_id", "DESC"],
      ],
      limit: 10,
    });

    // =========================================================================
    // 3. THUẬT TOÁN FALLBACK MULTI-LANGUAGE TRÊN RAM (BATCH TRA CỨU TỐI ƯU O(1))
    // =========================================================================
    const speciesIds = latestSpeciesRows.map((s) => s.species_id);
    const varietyIds = latestVarietiesRows.map((v) => v.variety_id);

    const [commonNames, images] = await Promise.all([
      CommonName.findAll({
        where: {
          [Op.or]: [
            { id_entity: { [Op.in]: speciesIds }, rank: "species" },
            { id_entity: { [Op.in]: varietyIds }, rank: "variety" },
          ],
          lang: { [Op.in]: ["vie", "eng", "other"] },
        },
        order: [
          ["primary", "DESC"],
          ["id", "ASC"],
        ],
        raw: true,
      }),
      TaxonomyImage.findAll({
        where: {
          id_entity: { [Op.in]: [...speciesIds, ...varietyIds] },
          rank: {
            [Op.in]: ["species", "variety"],
          },
        },
        raw: true,
        order: [
          ["is_background", "DESC"],
          ["createdAt", "DESC"],
        ],
      }),
    ]);

    const extractCommonName = (id, rank) => {
      const itemNames = commonNames.filter(
        (cn) => cn.id_entity == id && cn.rank === rank,
      );
      const priorityLangs = ["vie", "eng", "other"];

      for (const lang of priorityLangs) {
        const matchedNames = itemNames.filter((cn) => cn.lang === lang);
        if (matchedNames.length > 0) {
          const primaryRecord = matchedNames.find(
            (n) => n.primary === true || n.primary === "true",
          );
          return primaryRecord ? primaryRecord.name : matchedNames[0].name;
        }
      }
      return "";
    };

    const extractImage = (id, rank) => {
      const image = images.filter(
        (img) => img.id_entity == id && img.rank === rank,
      );
      if (image?.length === 0)
        return {
          thumbnail: null,
          image_count: 0,
        };

      return { thumbnail: image[0], image_count: image.length };
    };
    // Định dạng dữ liệu đầu ra cam kết đồng bộ chuẩn cấu trúc Carousel
    const formatSpecies = (rows) =>
      rows.map((s) => {
        const json = s.toJSON();
        const item_image = extractImage(json.species_id, "species");
        return {
          id: json.species_id,
          rank: "species",
          scientific_name: json.scientific_name,
          view_count: json.view_count,
          canonical_name: json.canonical_name || "",
          common_name: extractCommonName(json.species_id, "species"),
          thumbnail: item_image.thumbnail || null,
          image_count: item_image.image_count || 0,
        };
      });

    const formatVarieties = (rows) =>
      rows.map((v) => {
        const json = v.toJSON();
        const item_image = extractImage(json.variety_id, "variety");
        return {
          id: json.variety_id,
          rank: "variety",
          scientific_name: json.scientific_name,
          canonical_name: json.canonical_name || "",
          common_name: extractCommonName(json.variety_id, "variety"),
          thumbnail: item_image.thumbnail || null,
          image_count: item_image.image_count || 0,
        };
      });

    return res.status(200).json({
      stats: {
        totalPhyla,
        totalClasses,
        totalOrders,
        totalFamilies,
        totalGenera,
        totalSpecies,
        totalVarieties,
        totalImages: totalDigitalImages,
      },
      latestSpecies: formatSpecies(latestSpeciesRows),
      latestVarieties: formatVarieties(latestVarietiesRows),
    });
  } catch (error) {
    console.error("Lỗi khi lấy dữ liệu trang chủ tổng hợp:", error);
    next(error);
  }
};

export const checkHealth = (req, res) => {
  return res
    .status(200)
    .json({ success: true, message: "Server is running smoothly." });
};
