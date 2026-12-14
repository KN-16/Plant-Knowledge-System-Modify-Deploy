import { validationResult } from "express-validator";

export default function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Dữ liệu nhập chưa hợp lệ.",
      errors: errors.array({ onlyFirstError: true }).map(({ path, msg }) => ({
        path,
        msg,
      })),
    });
  }
  next();
}
