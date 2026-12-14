import { Button, Row, Col } from "react-bootstrap";
import PublicLoading from "./PublicLoading";

function getLibraryGridColumns(expanded) {
  return expanded
    ? "row-cols-1 row-cols-sm-2 row-cols-lg-2 row-cols-xl-3"
    : "row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-xl-4";
}

export default function LibraryResults({ loading, error, retry, expanded, children }) {
  return (
    <section data-library-results aria-label="Kết quả tra cứu" aria-busy={loading}>
      {loading ? (
        <>
          <Row className={`g-3 g-md-4 ${getLibraryGridColumns(expanded)}`} aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) => (
              <Col key={index}>
                <div className="public-card-skeleton rounded-4 overflow-hidden">
                  <div className="public-card-skeleton-image" />
                  <div className="public-card-skeleton-footer" />
                </div>
              </Col>
            ))}
          </Row>
          <PublicLoading label="Đang tải kết quả…" className="public-loading-results" />
        </>
      ) : error ? (
        <div className="p-4 text-center bg-white rounded-4" role="alert">
          <p>Tải kết quả thất bại.</p>
          <Button variant="outline-success" onClick={retry}>Thử lại</Button>
        </div>
      ) : children}
    </section>
  );
}
