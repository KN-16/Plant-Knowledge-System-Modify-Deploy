import { useLocale } from "../../i18n/useLocale";
import { useState, useId } from "react";
import { Button, Offcanvas } from "react-bootstrap";
import { FaFilter } from "react-icons/fa";

export default function LibraryFilterPanel({ children, onOpen }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const id = useId();
  const close = () => setOpen(false);

  return (
    <>
      <Button
        variant="outline-success"
        className="d-lg-none w-100 public-filter-trigger"
        aria-controls={id}
        aria-expanded={open}
        onClick={() => {
          onOpen?.();
          setOpen(true);
        }}
      >
        <FaFilter className="me-2" /> {t("Bộ lọc nâng cao")}</Button>
      <Offcanvas
        id={id}
        aria-labelledby={id + "-title"}
        responsive="lg"
        show={open}
        onHide={close}
        className="public-filter-panel"
      >
        <Offcanvas.Header closeButton closeLabel={t("Đóng bộ lọc")}>
          <Offcanvas.Title id={id + "-title"}>{t("Bộ lọc nâng cao")}</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>{children(close)}</Offcanvas.Body>
      </Offcanvas>
    </>
  );
}
