import { useId, useState } from "react";
import { Button, Modal, Spinner } from "react-bootstrap";
import { FaTimes } from "react-icons/fa";
import { useLocale } from "../../i18n/useLocale";
import { getBackendImageSource, isRemoteImage, PLACEHOLDER } from "./imagePreview";
import "./ImageLightbox.css";

function LightboxImage({ src, previewSrc, alt }) {
  const { t } = useLocale();
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const securePage = window.location.protocol === "https:";
  const optimized = isRemoteImage(src) ? getBackendImageSource(src, 960) : undefined;
  const sources = [...new Set([src, optimized, previewSrc])].filter((source) =>
    source && source !== PLACEHOLDER && !(securePage && /^http:\/\//i.test(source)),
  );
  const current = sources[index];

  if (!current) {
    return (
      <div className="image-lightbox-status">
        <p className="mb-0" role="alert">{t("Không tải được ảnh.")}</p>
        {sources.length > 0 && (
          <Button className="mt-3" size="sm" variant="outline-light" onClick={() => {
            setAttempt(attempt + 1);
            setIndex(0);
          }}>{t("Thử lại")}</Button>
        )}
      </div>
    );
  }

  return (
    <>
      {!loaded && <div className="image-lightbox-status" role="status">
        <Spinner size="sm" aria-hidden="true" /> {t("Đang tải ảnh…")}
      </div>}
      <img key={attempt + ":" + current} src={current} alt={alt || t("Ảnh phóng to")}
        className="image-lightbox-image" hidden={!loaded} decoding="async"
        onLoad={() => setLoaded(true)} onError={() => {
          setLoaded(false);
          setIndex(index + 1);
        }} />
      {loaded && current !== src && <p className="image-lightbox-caption">{t("Đang hiển thị bản xem trước.")}</p>}
    </>
  );
}

export default function ImageLightbox({ image, onHide, size = "xl", style }) {
  const { t } = useLocale();
  const titleId = useId();

  return (
    <Modal show={Boolean(image)} onHide={onHide} centered size={size} style={style}
      contentClassName="image-lightbox" aria-labelledby={titleId}>
      <Modal.Header className="image-lightbox-header">
        <Modal.Title id={titleId} as="h2" className="image-lightbox-title">{t("Ảnh phóng to")}</Modal.Title>
        <button type="button" className="image-lightbox-close" aria-label={t("Đóng")} onClick={onHide}>
          <FaTimes aria-hidden="true" />
        </button>
      </Modal.Header>
      <Modal.Body className="image-lightbox-body">
        {image && <LightboxImage key={image.src} {...image} />}
      </Modal.Body>
    </Modal>
  );
}
