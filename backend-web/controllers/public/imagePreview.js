import { QueryTypes } from "sequelize";
import { LRUCache } from "lru-cache";
import sharp from "sharp";
import sequelize from "../../config/database.js";
import { downloadPublicImage, parsePublicImageUrl } from "../../utils/downloadPublicImage.js";

const sizes = new Set([120, 360, 640, 960]);
const rasterFormats = new Set(["jpeg", "png", "webp", "gif", "tiff", "heif"]);
const cache = new LRUCache({
  maxSize: 96 * 1024 * 1024,
  sizeCalculation: (buffer) => buffer.length,
  ttl: 24 * 60 * 60 * 1000,
});
const misses = new LRUCache({ max: 1024, ttl: 60_000 });
const inFlight = new Map();
const waiting = [];
let active = 0;

function schedule(work) {
  return new Promise((resolve, reject) => {
    const start = () => {
      active += 1;
      work().then(resolve, reject).finally(() => {
        active -= 1;
        waiting.shift()?.();
      });
    };
    if (active < 6) start();
    else waiting.push(start);
  });
}

function findImage(source) {
  return sequelize.query(
    `SELECT EXISTS (SELECT 1 FROM taxonomy_images WHERE url = $source AND is_external)
         OR EXISTS (SELECT 1 FROM plant_images WHERE url = $source)
         OR EXISTS (SELECT 1 FROM book_images WHERE url = $source AND is_external) AS present`,
    { bind: { source }, type: QueryTypes.SELECT, plain: true },
  );
}

async function createPreview(source, url, width) {
  const { present } = await findImage(source);
  if (!present) return { status: 404 };

  try {
    const input = await downloadPublicImage(url);
    const image = sharp(input, { limitInputPixels: 140_000_000 });
    const { format, width: sourceWidth, height: sourceHeight } = await image.metadata();
    // JPEG can be downsampled during decoding, including large herbarium scans.
    if (!rasterFormats.has(format) ||
        (format !== "jpeg" && sourceWidth * sourceHeight > 32_000_000)) {
      return { status: 415 };
    }
    const buffer = await image
      .autoOrient()
      .resize({ width, height: Math.round(width * 1.35), fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
    return { buffer };
  } catch {
    return { status: 502 };
  }
}

function sendImage(res, image) {
  return res.type("image/webp").set("Cache-Control", "public, max-age=86400").send(image);
}

export async function getImagePreview(req, res, next) {
  const { src, width: requestedWidth } = req.query;
  const width = Number(requestedWidth);
  const url = parsePublicImageUrl(src);
  if (!url || typeof requestedWidth !== "string" || !sizes.has(width)) return res.sendStatus(400);

  const key = `${width}:${src}`;
  const cached = cache.get(key);
  if (cached) return sendImage(res, cached);

  const previousStatus = misses.get(key);
  if (previousStatus) return res.sendStatus(previousStatus);

  let request = inFlight.get(key);
  if (!request) {
    if (inFlight.size >= 30) return res.status(503).set("Retry-After", "2").end();
    request = schedule(async () => {
      const result = await createPreview(src, url, width);
      if (result.buffer) cache.set(key, result.buffer);
      else misses.set(key, result.status);
      return result;
    }).finally(() => inFlight.delete(key));
    inFlight.set(key, request);
  }

  try {
    const { buffer, status } = await request;
    return buffer ? sendImage(res, buffer) : res.sendStatus(status);
  } catch (error) {
    return next(error);
  }
}
