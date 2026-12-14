import { indexCommonNames } from "./commonNames.js";
import { Op } from "sequelize";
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
  TaxonomyHistory,
  BookImage,
} from "../../models/index.js";

export const getTaxonomyDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const currentRank = req.query.rank || "species";

    let targetModel;
    let includeStructures = [];
    const idField = `${currentRank}_id`;

    // 1. Cấu hình Eager Loading liên kết ngược phả hệ và hình thái cơ quan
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
          {
            model: HoSpeciesData,
            include: [{ model: BookImage, as: "page_image" }],
          }, // Bổ sung HoSpeciesData cho cấp Genus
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
          {
            model: HoSpeciesData,
            include: [{ model: BookImage, as: "page_image" }],
          },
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
          {
            model: HoSpeciesData,
            include: [{ model: BookImage, as: "page_image" }],
          },
          { model: MorphologyLeafSpecies },
          { model: MorphologyStemSpecies },
          { model: MorphologyFlowerSpecies },
          { model: MorphologyFruitSpecies },
        ];
        break;
    }

    // 2. Thực thi truy vấn Node dữ liệu hiện tại
    const entity = await targetModel.findOne({
      where: { [idField]: id },
      include: includeStructures,
    });

    if (!entity) {
      return res.status(404).json({
        message: "Không tìm thấy hồ sơ dữ liệu thực thể phân loại học.",
      });
    }

    // 🌟 TOÁN TỬ TĂNG VIEW_COUNT THEO PHIÊN (EXPRESS-SESSION TRACKING)
    const dynamicIncrement = req.query.increment === "true";

    if (dynamicIncrement) {
      // Chỉ tăng view khi Frontend báo cáo đây là phiên truy cập mới trong Tab
      await entity.increment("view_count", { by: 1 });
    }

    // 3. Quy quét ID phả hệ mở rộng bao gồm cả nhánh Thứ/Biến thể (Variety)
    const entitiesInChain = [];
    const ranksChain = [
      "phylum",
      "class",
      "order",
      "family",
      "genus",
      "species",
      "variety",
    ];

    let pointer = entity;
    let rankIdx = ranksChain.indexOf(currentRank);
    entitiesInChain.push({
      id: pointer[idField],
      rank: currentRank,
      nodeRef: pointer,
    });

    while (rankIdx > 0) {
      const parentRank = ranksChain[rankIdx - 1];
      const associationAlias =
        parentRank.charAt(0).toUpperCase() + parentRank.slice(1);
      if (pointer[associationAlias]) {
        pointer = pointer[associationAlias];
        entitiesInChain.push({
          id: pointer[`${parentRank}_id`],
          rank: parentRank,
          nodeRef: pointer,
        });
        rankIdx--;
      } else {
        break;
      }
    }

    const queryConditions = entitiesInChain.map((e) => ({
      id_entity: e.id,
      rank: e.rank,
    }));

    // 4. Đồng bộ tải thông tin phụ trợ từ Database
    const [allCommonNames, taxonomyHistory, taxonomyImages] = await Promise.all(
      [
        CommonName.findAll({
          where: { [Op.or]: queryConditions },
          order: [
            ["primary", "DESC"],
            ["id", "ASC"],
          ],
          raw: true,
        }),
        TaxonomyHistory.findAll({
          where: { id_entity: id, rank: currentRank },
          order: [["createdAt", "DESC"]],
          raw: true,
        }),
        TaxonomyImage.findAll({
          where: { id_entity: id, rank: currentRank },
          order: [["is_background", "DESC"]],
          raw: true,
        }),
      ],
    );

    // 5. Gom nhóm CommonNames chuẩn giao diện
    const currentNodeNames = allCommonNames.filter(
      (cn) => cn.id_entity == id && cn.rank === currentRank,
    );
    const groupedCommonNames = {
      vie: currentNodeNames
        .filter((cn) => cn.lang === "vie")
        .map((cn) => ({ name: cn.name, isPrimary: cn.primary })),
      eng: currentNodeNames
        .filter((cn) => cn.lang === "eng")
        .map((cn) => ({ name: cn.name, isPrimary: cn.primary })),
      other: currentNodeNames
        .filter((cn) => cn.lang === "other")
        .map((cn) => ({ name: cn.name, isPrimary: cn.primary })),
    };

    const name = indexCommonNames(allCommonNames);
    for (const { nodeRef, rank, id: nodeId } of entitiesInChain) {
      const common = name(rank, nodeId);
      const english = name(rank, nodeId, ["eng"]);
      if (nodeRef.setDataValue) {
        nodeRef.setDataValue("common_name", common);
        nodeRef.setDataValue("english_name", english);
      } else {
        nodeRef.common_name = common;
        nodeRef.english_name = english;
      }
    }

    return res.status(200).json({
      entity,
      current_rank: currentRank,
      groupedCommonNames,
      taxonomyHistory,
      taxonomyImages,
    });
  } catch (error) {
    console.error("Error in getTaxonomyDetail Engine:", error);
    return res.status(500).json({
      error: "Lỗi hệ thống trong quá trình bóc tách chi tiết phân loại học.",
    });
  }
};

const taxonomyModels = { phylum: Phylum, class: Class, order: Order, family: Family, genus: Genus, species: Species, variety: Variety };

export async function incrementTaxonomyView(req, res, next) {
  try {
    const { rank = "species" } = req.query;
    const model = taxonomyModels[rank];
    await model.increment("view_count", {
      by: 1,
      where: { [rank + "_id"]: req.params.id },
    });
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
}
