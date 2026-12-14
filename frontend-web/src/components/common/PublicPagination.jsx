import { Pagination } from "react-bootstrap";
import { useLocale } from "../../i18n/useLocale";

export default function PublicPagination({ page, totalPages, onChange }) {
  const { t, number } = useLocale();
  if (totalPages < 2) return null;
  const current = Math.min(page, totalPages);
  const pages = [...new Set([1, current - 1, current, current + 1, totalPages])]
    .filter((value) => value > 0 && value <= totalPages)
    .sort((left, right) => left - right);

  return (
    <nav className="d-flex justify-content-center mt-4" aria-label={t("Phân trang")}>
      <Pagination className="public-pagination shadow-sm">
        <Pagination.Prev label={t("Trang trước")} disabled={current === 1}
          onClick={() => onChange(current - 1)} />
        {pages.map((value, index) => (
          <PaginationItem key={value} active={current === value}
            gap={index > 0 && value - pages[index - 1] > 1}
            activeLabel={t("Trang hiện tại")} label={t("Trang {0}", [number(value)])}
            onClick={() => onChange(value)}>
            {number(value)}
          </PaginationItem>
        ))}
        <Pagination.Next label={t("Trang sau")} disabled={current === totalPages}
          onClick={() => onChange(current + 1)} />
      </Pagination>
    </nav>
  );
}

function PaginationItem({ gap, label, children, ...props }) {
  return (
    <>
      {gap && <Pagination.Ellipsis disabled />}
      <Pagination.Item aria-label={label} {...props}>{children}</Pagination.Item>
    </>
  );
}
