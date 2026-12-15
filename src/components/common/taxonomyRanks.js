import {
  FaLayerGroup, FaLeaf, FaPagelines, FaSeedling, FaSitemap, FaSpa, FaTree,
} from "react-icons/fa";

export const rankGroups = [
  {
    heading: "Đơn vị mẫu vật và cấp loài",
    ranks: [
      ["variety", "Biến thể", "Danh mục Biến thể / Giống cây", FaSeedling],
      ["species", "Loài", "Danh mục Loài thực vật", FaLeaf],
    ],
  },
  {
    heading: "Hệ thống phân loại thực vật",
    ranks: [
      ["genus", "Chi", "Danh mục Chi thực vật", FaSpa],
      ["family", "Họ", "Danh mục Họ thực vật", FaTree],
      ["order", "Bộ", "Danh mục Bộ thực vật", FaPagelines],
      ["class", "Lớp", "Danh mục Lớp thực vật", FaLayerGroup],
      ["phylum", "Ngành", "Danh mục Ngành thực vật", FaSitemap],
    ],
  },
];

export const taxonomyRanks = Object.fromEntries(rankGroups.flatMap(({ ranks }) =>
  ranks.map(([rank, label, , Icon]) => [rank, { label, Icon }]),
));
