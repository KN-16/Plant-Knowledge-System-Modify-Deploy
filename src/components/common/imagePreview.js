export const PLACEHOLDER = "/default-plant.png";

export function resolvePublicImage(source, backendOrigin) {
  if (typeof source !== "string" || !source.trim()) return PLACEHOLDER;
  if (/^https?:\/\//i.test(source)) return source;
  if (/^\/?uploads\//.test(source)) {
    return (backendOrigin || "").replace(/\/$/, "") + "/" + source.replace(/^\//, "");
  }
  if (source.startsWith("/") && !source.startsWith("//")) return source;
  return PLACEHOLDER;
}

export function isRemoteImage(src) {
  if (!/^https?:\/\//i.test(src) || !URL.canParse(src)) return false;
  const currentOrigin = window.location.origin;
  const backendOrigin = new URL(import.meta.env.VITE_BACKEND_URL || currentOrigin, currentOrigin).origin;
  const url = new URL(src);
  return url.origin !== currentOrigin && url.origin !== backendOrigin;
}

export function getLightboxImage(src, image, alt) {
  const visibleSource = image?.complete && image.naturalWidth > 0 ? image.currentSrc : undefined;
  const placeholder = new URL(PLACEHOLDER, window.location.origin).href;
  return { src, alt, previewSrc: visibleSource === placeholder ? undefined : visibleSource };
}

export function getBackendImageSource(source, width) {
  const apiUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
  return `${apiUrl}/public/image-preview?${new URLSearchParams({ src: source, width })}`;
}

const imageSizes = {
  icon: { widths: [60, 120], sizes: "48px" },
  card: { widths: [250, 330, 500, 960], sizes: "(max-width: 575px) 94vw, (max-width: 991px) 45vw, 320px" },
  cover: { widths: [330, 500, 960], sizes: "(max-width: 767px) 94vw, 420px" },
  about: { widths: [330, 500, 960], sizes: "(max-width: 575px) 94vw, 500px" },
};

const compactWidths = {
  icon: [60],
  card: [250, 330],
  cover: [330, 500],
  about: [330, 500],
};

const optimizedWidths = {
  icon: { normal: [120], compact: [120] },
  card: { normal: [360, 640], compact: [360] },
  cover: { normal: [640, 960], compact: [640] },
  about: { normal: [640, 960], compact: [640] },
};

function responsivePreview(variants, sizes, loading) {
  return {
    src: variants[0][0],
    srcSet: variants.length > 1
      ? variants.map(([variant, width]) => `${variant} ${width}w`).join(", ")
      : undefined,
    sizes: loading === "lazy" ? `auto, ${sizes}` : sizes,
  };
}

export function getBackendImagePreview(source, preview, loading, compact) {
  const settings = imageSizes[preview];
  if (!settings || !/^https?:\/\//i.test(source)) return null;

  const widths = optimizedWidths[preview][compact ? "compact" : "normal"];
  const variants = widths.map((width) => [getBackendImageSource(source, width), width]);
  return responsivePreview(variants, settings.sizes, loading);
}

const iNaturalistHosts = new Set([
  "static.inaturalist.org",
  "inaturalist-open-data.s3.amazonaws.com",
  "inaturalist-open-data.s3.us-east-1.amazonaws.com",
]);

function iNaturalistPreview(url, preview, compact) {
  const match = url.pathname.match(/^(\/photos\/\d+\/)(square|small|medium|large|original)(\.[a-z0-9]+)$/i);
  if (!match) return null;

  const [, path, sourceSize, extension] = match;
  const variants = ["square", "small", "medium", "large", "original"];
  const preferred = {
    icon: ["square", "small"],
    card: ["small", "medium"],
    cover: ["medium", "large"],
    about: ["medium", "large"],
  }[preview];
  const [standard, retina] = preferred.map(
    (size) => variants[Math.min(variants.indexOf(size), variants.indexOf(sourceSize.toLowerCase()))],
  );
  const src = new URL(path + standard + extension, url).href;
  const highDensity = new URL(path + retina + extension, url).href;
  return {
    src,
    srcSet: compact || highDensity === src ? undefined : `${src} 1x, ${highDensity} 2x`,
    provider: true,
  };
}

function widthVariant(url, width) {
  const variant = new URL(url);
  const path = variant.pathname;

  if (variant.hostname === "images.unsplash.com") {
    variant.searchParams.set("w", width);
    variant.searchParams.set("q", "75");
    variant.searchParams.set("auto", "format");
  } else if (
    variant.hostname === "api.gbif.org" &&
    /^\/v1\/image\/cache\/(?:\d+x\/)?occurrence\/\d+\/media\/[a-f0-9]+$/i.test(path)
  ) {
    variant.pathname = path.replace(/cache\/(?:\d+x\/)?/, `cache/${width}x/`);
  } else if (
    variant.hostname === "upload.wikimedia.org" &&
    /^\/wikipedia\/commons\/thumb\/.*\/\d+px-[^/]+$/i.test(path)
  ) {
    variant.pathname = path.replace(/\/\d+px-([^/]+)$/, `/${width}px-$1`);
  } else {
    return null;
  }

  return variant.href;
}

export function getImagePreview(src, preview, loading, compact = false) {
  const settings = imageSizes[preview];
  if (!settings || !/^https?:\/\//i.test(src)) return { src };

  let url;
  try {
    url = new URL(src);
  } catch {
    return { src };
  }

  if (iNaturalistHosts.has(url.hostname) && !url.search) {
    return iNaturalistPreview(url, preview, compact) || { src };
  }
  if (url.search && url.hostname !== "images.unsplash.com") return { src };

  const widths = compact ? compactWidths[preview] : settings.widths;
  const variants = widths.map((width) => [widthVariant(url, width), width]);
  if (!variants[0][0]) return { src };

  return { ...responsivePreview(variants, settings.sizes, loading), provider: true };
}
