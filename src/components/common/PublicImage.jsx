import { useEffect, useState, useSyncExternalStore } from "react";
import useNearViewport from "../../hooks/useNearViewport";
import { getBackendImagePreview, getImagePreview, PLACEHOLDER } from "./imagePreview";
import "./PublicImage.css";

const smallScreen = typeof window === "undefined" ? null : window.matchMedia("(max-width: 575px)");

function preferCompactImages() {
  const connection = globalThis.navigator?.connection;
  return Boolean(
    smallScreen?.matches || connection?.saveData ||
    ["slow-2g", "2g", "3g"].includes(connection?.effectiveType),
  );
}

function subscribeToPreviewPreference(callback) {
  const connection = globalThis.navigator?.connection;
  smallScreen?.addEventListener("change", callback);
  connection?.addEventListener("change", callback);
  return () => {
    smallScreen?.removeEventListener("change", callback);
    connection?.removeEventListener("change", callback);
  };
}

export default function PublicImage({ src = PLACEHOLDER, ...props }) {
  const original = src || PLACEHOLDER;
  return <ImageWithFallback key={original} original={original} {...props} />;
}

function isRemoteImage(src) {
  if (!/^https?:\/\//i.test(src) || !URL.canParse(src)) return false;
  const currentOrigin = window.location.origin;
  const backendOrigin = new URL(import.meta.env.VITE_BACKEND_URL || currentOrigin, currentOrigin).origin;
  const url = new URL(src);
  return url.origin !== currentOrigin && url.origin !== backendOrigin;
}

function ImageWithFallback({
  original,
  preview = "card",
  loading = "lazy",
  alt = "",
  className = "",
  style,
  ...props
}) {
  const [failedStage, setFailedStage] = useState(null);
  const [decodedSource, setDecodedSource] = useState(null);
  const [ref, ready] = useNearViewport(loading === "lazy");
  const compact = useSyncExternalStore(subscribeToPreviewPreference, preferCompactImages);

  const direct = getImagePreview(original, preview, loading, compact);
  const hasProviderPreview = direct.provider === true;
  const backend = isRemoteImage(original)
    ? getBackendImagePreview(original, preview, loading, compact)
    : null;
  const useBackend = backend && (failedStage === "provider" || !hasProviderPreview);
  const source = failedStage === "final"
    ? { src: PLACEHOLDER }
    : useBackend
      ? backend
      : direct;
  const { src, srcSet, sizes } = source;
  const imageKey = srcSet || src;
  const isPlaceholder = src === PLACEHOLDER;
  const imageState = isPlaceholder ? "fallback" : decodedSource === imageKey ? "loaded" : "pending";

  useEffect(() => {
    if (failedStage !== "final") return;
    const retry = () => setFailedStage(null);
    window.addEventListener("online", retry, { once: true });
    return () => window.removeEventListener("online", retry);
  }, [failedStage]);

  function handleLoad(event) {
    const image = event.currentTarget;
    const reveal = () => {
      if (image.isConnected && image.naturalWidth > 0) setDecodedSource(imageKey);
    };
    if (typeof image.decode === "function") void image.decode().then(reveal, reveal);
    else reveal();
  }

  function handleError() {
    setDecodedSource(null);
    if (!useBackend && hasProviderPreview && backend) setFailedStage("provider");
    else setFailedStage("final");
  }

  return (
    <span
      ref={ref}
      className={`public-image-frame ${className}`}
      style={style}
      data-image-state={imageState}
    >
      <img
        {...props}
        key={imageKey}
        className="public-image-content"
        alt={alt}
        src={ready && !isPlaceholder ? src : undefined}
        srcSet={ready ? srcSet : undefined}
        sizes={ready && srcSet ? sizes : undefined}
        loading={loading}
        decoding="async"
        onLoad={isPlaceholder ? undefined : handleLoad}
        onError={isPlaceholder ? undefined : handleError}
      />
    </span>
  );
}
