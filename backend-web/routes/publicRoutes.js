import express from "express";
import { getImagePreview } from "../controllers/public/imagePreview.js";
import {
  getHomeData,
  checkHealth,
} from "../controllers/public/home.js";
import {
  getPublicVarietiesList,
  getCompareVarieties,
  getVarietyDetail,
  incrementViewCount,
} from "../controllers/public/varieties.js";
import {
  getTaxonomyPageSmartSelectOptions,
  getTaxonomyList,
  getCompareDataTaxonomy,
} from "../controllers/public/taxonomyLibrary.js";
import {
  getTaxonomyDetail,
} from "../controllers/public/taxonomyDetail.js";
import {
  getTaxonomyTreeSmartSelectOptions,
  getTaxonomyTree,
} from "../controllers/public/taxonomyTree.js";
const router = express.Router();

router.get("/home-data", getHomeData);
router.get("/varieties", getPublicVarietiesList);
router.post("/varieties/compare", getCompareVarieties);
router.get("/taxonomy/smart-select-options", getTaxonomyPageSmartSelectOptions);
router.get("/taxonomy", getTaxonomyList);
router.post("/taxonomy/compare", getCompareDataTaxonomy);
router.get("/taxonomy/detail/:id", getTaxonomyDetail);
router.get("/taxonomy-tree", getTaxonomyTree);
router.get(
  "/taxonomy-tree/smart-select-options",
  getTaxonomyTreeSmartSelectOptions,
);
router.get("/health", checkHealth);
router.get("/image-preview", getImagePreview);
router.get("/varieties/:id", getVarietyDetail);
router.post("/varieties/:id/view", incrementViewCount);

export default router;
