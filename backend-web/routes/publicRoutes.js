import express from "express";
import { getBotanicalTerms } from "../controllers/public/botanicalTerms.js";
import { validateComparison, validatePublicId, validatePublicQuery } from "../middleware/publicInputs.js";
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
  incrementTaxonomyView,
} from "../controllers/public/taxonomyDetail.js";
import {
  getTaxonomyTreeSmartSelectOptions,
  getTaxonomyTree,
} from "../controllers/public/taxonomyTree.js";
const router = express.Router();

router.get("/home-data", getHomeData);
router.get("/botanical-terms", getBotanicalTerms);
router.get("/varieties", validatePublicQuery, getPublicVarietiesList);
router.post("/varieties/compare", validateComparison, getCompareVarieties);
router.get("/taxonomy/smart-select-options", validatePublicQuery, getTaxonomyPageSmartSelectOptions);
router.get("/taxonomy", validatePublicQuery, getTaxonomyList);
router.post("/taxonomy/compare", validateComparison, getCompareDataTaxonomy);
router.get("/taxonomy/detail/:id", validatePublicId, validatePublicQuery, getTaxonomyDetail);
router.post("/taxonomy/detail/:id/view", validatePublicId, validatePublicQuery, incrementTaxonomyView);
router.get("/taxonomy-tree/branches", validatePublicQuery, getTaxonomyTree);
router.get(
  "/taxonomy-tree/smart-select-options",
  getTaxonomyTreeSmartSelectOptions,
);
router.get("/health", checkHealth);
router.get("/image-preview", getImagePreview);
router.get("/varieties/:id", validatePublicId, validatePublicQuery, getVarietyDetail);
router.post("/varieties/:id/view", validatePublicId, validatePublicQuery, incrementViewCount);

export default router;
