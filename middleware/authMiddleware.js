import jwt from "jsonwebtoken";
import Account from "../models/Account.js";
import asyncHandler from "express-async-handler";

export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return res.status(401).json({ message: "Vui lòng đăng nhập." });

  let accountId;
  try {
    const claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
    accountId = claims.account_id;
    if (!Number.isInteger(accountId) || accountId < 1) throw new Error("Invalid account ID");
  } catch {
    return res.status(401).json({ message: "Phiên đăng nhập đã hết hạn hoặc không hợp lệ." });
  }

  const account = await Account.findByPk(accountId, {
    attributes: ["account_id", "role", "status", "username"],
  });
  if (!account) return res.status(401).json({ message: "Vui lòng đăng nhập." });
  if (account.status !== "active") {
    return res.status(403).json({ message: "Tài khoản đã bị vô hiệu hóa." });
  }

  const { account_id, role, username } = account;
  req.user = { account_id, role, username };
  next();
});
