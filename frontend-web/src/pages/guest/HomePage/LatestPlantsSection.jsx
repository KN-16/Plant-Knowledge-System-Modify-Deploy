import { lazy, Suspense } from "react";
import { Container, Spinner } from "react-bootstrap";
import useNearViewport from "../../../hooks/useNearViewport";

const TaxonomyCarousel = lazy(() => import("../../../components/common/TaxonomyCarousel"));

export default function LatestPlantsSection({ className, loading, ...carousel }) {
  const [ref, ready] = useNearViewport();
  const spinner = (
    <div className="text-center py-5" role="status" aria-label="Đang tải thư viện">
      <Spinner animation="border" variant="success" />
    </div>
  );

  return (
    <section ref={ref} className={`home-carousel-section border-top ${className}`}>
      <Container>
        {ready && (
          <Suspense fallback={spinner}>
            {loading ? spinner : <TaxonomyCarousel {...carousel} />}
          </Suspense>
        )}
      </Container>
    </section>
  );
}
