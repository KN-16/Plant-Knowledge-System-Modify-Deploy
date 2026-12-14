import { join } from "node:path";
import sharp from "sharp";

const filenamePattern = /^[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i;
const pending = new Map();

export default function bookPreview(uploadsDirectory) {
  return async (req, res, next) => {
    const { filename } = req.params;
    if (!filenamePattern.test(filename)) return res.sendStatus(404);

    let image = pending.get(filename);
    if (!image) {
      if (pending.size >= 8) return res.sendStatus(503);

      // Coalesce concurrent requests for the same scan.
      const source = join(uploadsDirectory, "books", filename);
      image = sharp(source, { limitInputPixels: 32_000_000 })
        .autoOrient()
        .resize({ width: 240, height: 330, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer()
        .finally(() => pending.delete(filename));
      pending.set(filename, image);
    }

    try {
      const buffer = await image;
      return res.type("image/webp").set("Cache-Control", "public, max-age=86400").send(buffer);
    } catch (error) {
      if (/Input file is missing/.test(error.message)) return res.sendStatus(404);
      return next(error);
    }
  };
}
