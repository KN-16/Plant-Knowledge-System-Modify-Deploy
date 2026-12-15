import { useEffect, useState } from "react";
import { Button, Container, Form } from "react-bootstrap";
import { FaArrowLeft, FaChevronRight, FaExternalLinkAlt, FaProjectDiagram, FaSearch, FaSearchPlus } from "react-icons/fa";
import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "react-router-dom";
import PublicLoading from "../../components/common/PublicLoading";
import PublicImage from "../../components/common/PublicImage";
import ImageLightbox from "../../components/common/ImageLightbox";
import { getLightboxImage, PLACEHOLDER, resolvePublicImage } from "../../components/common/imagePreview";
import TaxonomyRankSelect from "../../components/common/TaxonomyRankSelect";
import { taxonomyRanks } from "../../components/common/taxonomyRanks";
import { useLocale } from "../../i18n/useLocale";
import publicService from "../../services/publicService";
import "../../assets/css/taxonomy-explorer.css";

function branchLocation(node) {
  return "?" + new URLSearchParams({ rank: node.rank, parent_id: node.id });
}

function detailLocation(node) {
  return node.rank === "variety"
    ? `/varieties/${node.id}`
    : `/taxonomy/detail/${node.id}?rank=${node.rank}`;
}

function BranchSearch({ rank, keyword, onSearch }) {
  const { t } = useLocale();
  const [selectedRank, setSelectedRank] = useState(rank);
  const [search, setSearch] = useState(keyword);

  return (
    <Form className="taxonomy-branch-search" role="search" aria-label={t("Tìm trong sơ đồ")}
      onSubmit={(event) => {
        event.preventDefault();
        onSearch({ rank: selectedRank, search: search.trim() });
      }}>
      <TaxonomyRankSelect value={selectedRank} onChange={setSelectedRank} />
      <Form.Control type="search" maxLength={120} value={search}
        aria-label={t("Tên cây, danh pháp hoặc mã")} placeholder={t("Tên hoặc mã")}
        onChange={(event) => setSearch(event.target.value)} />
      <Button type="submit" variant="success" aria-label={t("Tìm trong sơ đồ")}>
        <FaSearch aria-hidden="true" />
      </Button>
    </Form>
  );
}

function TaxonLabel({ node }) {
  const { t, commonName } = useLocale();
  const familiarName = commonName(node);

  return (
    <span className="taxonomy-branch-name">
      <span className="taxonomy-branch-rank">{t(taxonomyRanks[node.rank].label)}</span>
      <strong className={["genus", "species", "variety"].includes(node.rank) ? "fst-italic" : undefined}>
        {node.scientific_name}
      </strong>
      {familiarName && <span className="text-muted small">{familiarName}</span>}
      {node.missingParent && <span className="text-muted small">{t("Khuyết liên kết cấp cha")}</span>}
    </span>
  );
}

function TaxonPhoto({ node, onOpen, showPlaceholder }) {
  const { t } = useLocale();
  const src = resolvePublicImage(node.thumbnail, import.meta.env.VITE_BACKEND_URL);
  if (src === PLACEHOLDER) {
    const { Icon } = taxonomyRanks[node.rank];
    return showPlaceholder ? <span className="taxonomy-node-photo taxonomy-node-placeholder" aria-hidden="true"><Icon /></span> : null;
  }

  const label = t("Phóng to ảnh {0}", [node.scientific_name]);
  return (
    <button type="button" className="taxonomy-node-photo" aria-label={label} title={label}
      onClick={(event) => onOpen(getLightboxImage(src, event.currentTarget.querySelector("img"), node.scientific_name))}>
      <PublicImage src={src} preview="icon" className="taxonomy-node-preview" alt="" />
      <span className="taxonomy-node-zoom" aria-hidden="true"><FaSearchPlus /></span>
    </button>
  );
}

function DetailLink({ node }) {
  const { t } = useLocale();
  return (
    <Link className="taxonomy-branch-detail" to={detailLocation(node)}
      aria-label={t("Xem chi tiết {0}", [node.scientific_name])} title={t("Xem chi tiết")}>
      <FaExternalLinkAlt aria-hidden="true" />
    </Link>
  );
}

function BackToRoot() {
  const { t } = useLocale();
  return <Link className="taxonomy-root-link" to="?"><FaArrowLeft aria-hidden="true" /> {t("Gốc sơ đồ")}</Link>;
}

function TaxonomyTrail({ trail, hasChildren, onOpen }) {
  const { t } = useLocale();
  const disconnected = trail[0]?.missingParent;
  const path = disconnected ? trail : [null, ...trail];

  return (
    <nav aria-label={t("Đường dẫn phân loại")}>
      {disconnected && <BackToRoot />}
      <ol className={hasChildren ? "taxonomy-path taxonomy-path-continues" : "taxonomy-path"}>
        {path.map((node, index) => {
          const active = index === path.length - 1;
          const Icon = node ? taxonomyRanks[node.rank].Icon : FaProjectDiagram;
          const label = node ? <TaxonLabel node={node} /> : t("Gốc sơ đồ");
          return (
            <li key={node?.rank ?? "root"} className="taxonomy-path-step">
              <span className="taxonomy-path-icon"><Icon aria-hidden="true" /></span>
              <div className="taxonomy-path-card">
                {node && <TaxonPhoto node={node} onOpen={onOpen} />}
                {active ? <h2 className="taxonomy-path-current" aria-current="page">{label}</h2> : (
                  <Link className="taxonomy-path-target" to={node ? branchLocation(node) : "?"}>{label}</Link>
                )}
                {active && node && <DetailLink node={node} />}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function TaxonomyBranch({ result, atRoot, page, pageLocation }) {
  const { t, number } = useLocale();
  const [image, setImage] = useState(null);
  const isBranch = atRoot || result.trail.length > 0;

  return (
    <>
      {isBranch ? <TaxonomyTrail trail={result.trail} hasChildren={result.nodes.length > 0} onOpen={setImage} /> : (
        <div className="taxonomy-search-heading">
          <h2>{t("Kết quả tìm kiếm")}</h2>
          <BackToRoot />
        </div>
      )}
      {result.nodes.length > 0 ? (
        <ul className={isBranch ? "taxonomy-branch-rows taxonomy-branch-connected" : "taxonomy-branch-rows"}>
          {result.nodes.map((node) => {
            const isLeaf = node.rank === "variety";
            return (
              <li key={node.id} className="taxonomy-branch-row">
                <div className="taxonomy-child-card">
                  <TaxonPhoto node={node} onOpen={setImage} showPlaceholder />
                  <Link className="taxonomy-branch-link" to={isLeaf ? detailLocation(node) : branchLocation(node)}>
                    <TaxonLabel node={node} />
                    {!isLeaf && <FaChevronRight className="taxonomy-branch-chevron" aria-hidden="true" />}
                  </Link>
                  {!isLeaf && <DetailLink node={node} />}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="taxonomy-branch-empty">{t(isBranch ? "Nhánh này chưa có mục con." : "Không tìm thấy mục phân loại.")}</p>}
      {(page > 1 || result.hasMore) && (
        <nav className="taxonomy-branch-pagination" aria-label={t("Phân trang sơ đồ")}>
          {page > 1 && <Button as={Link} to={pageLocation(page - 1)} variant="outline-success" size="sm">{t("Trang trước")}</Button>}
          <span>{t("Trang {0}", [number(page)])}</span>
          {result.hasMore && <Button as={Link} to={pageLocation(page + 1)} variant="outline-success" size="sm">{t("Trang sau")}</Button>}
        </nav>
      )}
      <ImageLightbox image={image} onHide={() => setImage(null)} />
    </>
  );
}

export default function TaxonomyExplorerPage() {
  const { t } = useLocale();
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const selectedRank = params.get("rank");
  const searchRank = !params.has("parent_id") && Object.hasOwn(taxonomyRanks, selectedRank) ? selectedRank : "species";
  const keyword = params.get("search") || "";
  const page = Number(params.get("page")) || 1;
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const current = response?.query === query && response.attempt === attempt ? response : null;

  useEffect(() => {
    const request = new AbortController();
    publicService.getTaxonomyTree(new URLSearchParams(query), request.signal).then((result) => {
      if (!request.signal.aborted) setResponse({ query, attempt, result });
    }).catch(() => {
      if (!request.signal.aborted) setResponse({ query, attempt, error: true });
    });
    return () => request.abort();
  }, [query, attempt]);

  function pageLocation(nextPage) {
    const updated = new URLSearchParams(query);
    updated.set("page", nextPage);
    return "?" + updated;
  }

  return (
    <Container className="taxonomy-explorer py-4 py-md-5">
      <Helmet><title>{t("Sơ đồ phân loại")} | PlantDB</title></Helmet>
      <header className="taxonomy-explorer-heading">
        <h1><FaProjectDiagram aria-hidden="true" /> {t("Sơ đồ phân loại")}</h1>
        <p>{t("Chọn một nhánh để xem cấp con hoặc tìm trực tiếp theo tên.")}</p>
      </header>
      <BranchSearch key={searchRank + ":" + keyword} rank={searchRank} keyword={keyword} onSearch={setParams} />
      <section className="taxonomy-branch-panel" aria-label={t("Sơ đồ phân loại")}
        aria-busy={!current}>
        {!current && <PublicLoading label={t("Đang tải sơ đồ…")} className="p-4" />}
        {current?.error && (
          <div className="taxonomy-branch-empty">
            <p role="alert">{t("Tải sơ đồ thất bại. Vui lòng thử lại.")}</p>
            <Button variant="outline-success" size="sm" onClick={() => setAttempt(attempt + 1)}>{t("Tải lại")}</Button>
            <Link className="ms-3" to="?">{t("Gốc sơ đồ")}</Link>
          </div>
        )}
        {current?.result && <TaxonomyBranch result={current.result} atRoot={!selectedRank && !keyword} page={page}
          pageLocation={pageLocation} />}
      </section>
    </Container>
  );
}
