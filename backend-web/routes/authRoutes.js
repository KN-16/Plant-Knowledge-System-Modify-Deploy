import express from "express";
import {
  loginUser,
  refreshToken,
  logoutUser,
  getMe,
  updateMyProfile,
  changeMyPassword,
} from "../controllers/authController.js";

import { loginValidator, passwordChangeValidator, profileValidator } from "../utils/validators.js";

import handleValidationErrors from "../middleware/validationMiddleware.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { requireAuth } from "../middleware/authMiddleware.js";
const router = express.Router();

router.post(
  "/login",
  authLimiter,
  loginValidator,
  handleValidationErrors,
  loginUser,
);
router.post("/refresh", refreshToken);
router.post("/logout", requireAuth, logoutUser);
router.get("/me", requireAuth, getMe);
router.put("/profile", requireAuth, profileValidator, handleValidationErrors, updateMyProfile);
router.put("/change-password", requireAuth, passwordChangeValidator, handleValidationErrors, changeMyPassword);

export default router;
