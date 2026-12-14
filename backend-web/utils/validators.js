import { body } from "express-validator";

const passwordLength = (minimum) => (value) =>
  typeof value === "string" &&
  value.length >= minimum &&
  Buffer.byteLength(value, "utf8") <= 72;

export const loginValidator = [
  body("identifier").isString().bail().trim().isLength({ min: 1, max: 254 })
    .withMessage("Nhập tên đăng nhập hoặc email hợp lệ."),
  body("password").custom(passwordLength(1)).withMessage("Nhập mật khẩu hợp lệ."),
];

export const passwordChangeValidator = [
  body("old_password").custom(passwordLength(1)).withMessage("Nhập mật khẩu hiện tại."),
  body("new_password").custom(passwordLength(8))
    .withMessage("Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte."),
];

export const profileValidator = [
  body("full_name").optional().isString().bail().trim().isLength({ min: 1, max: 100 }),
  body("phone_number").optional({ values: "null" }).isString().bail().trim().isLength({ max: 20 }),
  body("address").optional({ values: "null" }).isString().bail().trim().isLength({ max: 255 }),
];
