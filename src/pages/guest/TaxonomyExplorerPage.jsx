import { useEffect, useState } from "react";
import { Button, Container, Form } from "react-bootstrap";
import { FaChevronRight, FaExternalLinkAlt, FaProjectDiagram, FaSearch } from "react-icons/fa";
import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "react-router-dom";
import PublicLoading from "../../components/common/PublicLoading";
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
        aria-label={t("Tên cây, danh pháp hoặc mã")} placeholder={t("Tên cây, danh pháp hoặc mã")}
        onChange={(event) => setSearch(event.target.value)} />
      <Button type="submit" variant="success" aria-label={t("Tìm trong sơ đồ")}>
        <FaSearch aria-hidden="true" />
      </Button>
    </Form>
  );
}

function TaxonomyBranch({ result, atRoot, page, pageLocation }) {
  const { t, commonName, number } = useLocale();
  const current = result.trail.at(-1);

  return (
    <>
      <nav className="taxonomy-trail" aria-label={t("Đường dẫn phân loại")}>
        <ol>
          <li>{!atRoot ? <Link to="?">{t("Gốc sơ đồ")}</Link> : (
            <span aria-current="page">{t("Gốc sơ đồ")}</span>
          )}</li>
          {result.trail.map((node) => (
            <li key={node.rank}>
              <FaChevronRight aria-hidden="true" />
              {node === current ? <span aria-current="page">{node.scientific_name}</span> : (
                <Link to={branchLocation(node)}>{node.scientific_name}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <div className="taxonomy-branch-heading">
        <div>
          {current && <span className="taxonomy-branch-rank">{t(taxonomyRanks[current.rank].label)}</span>}
          <h2>{current?.scientific_name || t("Các mục phân loại")}</h2>
          {current?.missingParent && <span className="text-muted small">{t("Khuyết liên kết cấp cha")}</span>}
        </div>
        {current && <Button as={Link} to={detailLocation(current)} variant="outline-success" size="sm">
          {t("Xem chi tiết")}
        </Button>}
      </div>
      {result.nodes.length > 0 ? (
        <ul className="taxonomy-branch-rows">
          {result.nodes.map((node) => {
            const { label, Icon } = taxonomyRanks[node.rank];
            const isLeaf = node.rank === "variety";
            const familiarName = commonName(node);
            return (
              <li key={node.id} className="taxonomy-branch-row">
                <Link className="taxonomy-branch-link" to={isLeaf ? detailLocation(node) : branchLocation(node)}>
                  <Icon className="taxonomy-branch-icon" aria-hidden="true" />
                  <span className="taxonomy-branch-name">
                    <span className="taxonomy-branch-rank">{t(label)}</span>
                    <strong className={["genus", "species", "variety"].includes(node.rank) ? "fst-italic" : undefined}>
                      {node.scientific_name}
                    </strong>
                    {familiarName && <span className="text-muted small">{familiarName}</span>}
                    {node.missingParent && <span className="text-muted small">{t("Khuyết liên kết cấp cha")}</span>}
                  </span>
                  {!isLeaf && <FaChevronRight className="taxonomy-branch-chevron" aria-hidden="true" />}
                </Link>
                {!isLeaf && <Link className="taxonomy-branch-detail" to={detailLocation(node)}
                  aria-label={t("Xem chi tiết {0}", [node.scientific_name])} title={t("Xem chi tiết")}>
                  <FaExternalLinkAlt aria-hidden="true" />
                </Link>}
              </li>
            );
          })}
        </ul>
      ) : <p className="taxonomy-branch-empty">{t(current ? "Nhánh này chưa có mục con." : "Không tìm thấy mục phân loại.")}</p>}
      {(page > 1 || result.hasMore) && (
        <nav className="taxonomy-branch-pagination" aria-label={t("Phân trang sơ đồ")}>
          {page > 1 && <Button as={Link} to={pageLocation(page - 1)} variant="outline-success" size="sm">{t("Trang trước")}</Button>}
          <span>{t("Trang {0}", [number(page)])}</span>
          {result.hasMore && <Button as={Link} to={pageLocation(page + 1)} variant="outline-success" size="sm">{t("Trang sau")}</Button>}
        </nav>
      )}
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
        {current?.result && <TaxonomyBranch result={current.result} atRoot={!selectedRank} page={page}
          pageLocation={pageLocation} />}
      </section>
    </Container>
  );
}
