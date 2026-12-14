import { useLocale } from "../../../i18n/useLocale";
import { lazy, Suspense } from "react";
import { Container } from "react-bootstrap";
import PublicLoading from "../../../components/common/PublicLoading";
import useNearViewport from "../../../hooks/useNearViewport";

const TaxonomyCarousel = lazy(() => import("../../../components/common/TaxonomyCarousel"));

export default function LatestPlantsSection({ className, loading, ...carousel }) {
  const { t } = useLocale();
  const [ref, ready] = useNearViewport();
  const spinner = <PublicLoading label={t("Đang tải thư viện…")} className="public-loading-carousel" />;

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
