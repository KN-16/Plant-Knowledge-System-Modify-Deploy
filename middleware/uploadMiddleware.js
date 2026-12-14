import { randomUUID } from "node:crypto";
import { mkdirSync, promises as fs } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import sharp from "sharp";

const uploadDir = fileURLToPath(new URL("../uploads/images/", import.meta.url));
mkdirSync(uploadDir, { recursive: true });

const extensions = new Map([
  ["image/jpeg", ["jpg", "jpeg"]],
  ["image/png", ["png"]],
  ["image/webp", ["webp"]],
  ["image/gif", ["gif"]],
]);

function invalidImage(message) {
  return Object.assign(new Error(message), { status: 415 });
}

const storage = multer.diskStorage({
  destination: (_req, _file, done) => done(null, uploadDir),
  filename: (_req, file, done) =>
    done(null, `${randomUUID()}.${extensions.get(file.mimetype)[0]}`),
});

export const uploadToDisk = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, fields: 15, fieldSize: 1024 * 1024 },
  fileFilter: (_req, file, done) =>
    extensions.has(file.mimetype)
      ? done(null, true)
      : done(invalidImage("Chọn ảnh JPEG, PNG, WebP hoặc GIF.")),
});

export async function validateUploadedImages(req, _res, next) {
  try {
    for (const file of req.files ?? []) {
      const { format } = await sharp(file.path, { limitInputPixels: 32_000_000 }).metadata();
      if (!extensions.get(file.mimetype).includes(format)) throw invalidImage("Định dạng ảnh không khớp.");
    }
    next();
  } catch {
    next(invalidImage("Không đọc được ảnh hoặc định dạng ảnh không hợp lệ."));
  }
}

export async function deleteImage(url) {
  const filename = typeof url === "string" && url.match(
    /^\/?uploads\/images\/([a-z0-9_-]+\.(?:jpe?g|png|webp|gif))$/i,
  )?.[1];
  if (!filename) return;
  try {
    await fs.unlink(join(uploadDir, filename));
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Could not delete an uploaded image:", error.code);
  }
}
