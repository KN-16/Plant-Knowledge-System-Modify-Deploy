import { useLocale } from "../../../i18n/useLocale";
import useBotanicalTerms from "../../../i18n/useBotanicalTerms";
// VarietyLibraryPage.jsx
import React, { useState, useEffect } from "react";
import {
  Container,
  Row,
  Col,
  Button,
  Form,
} from "react-bootstrap";
import { useSearchParams, useNavigate } from "react-router-dom";
import { FaExchangeAlt, FaSortAmountDown } from "react-icons/fa";
import { Helmet } from "react-helmet-async";
import Swal from "sweetalert2";
import publicService from "../../../services/publicService";
import "./VarietyLibraryPage.css";

import PublicPagination from "../../../components/common/PublicPagination";
import usePlantComparison, { maxComparedPlants } from "../../../hooks/usePlantComparison";
import PublicLoading from "../../../components/common/PublicLoading";
import LibraryResults from "../../../components/common/LibraryResults";
import useLibraryPage from "../../../hooks/useLibraryPage";
import LibraryFilterPanel from "../../../components/common/LibraryFilterPanel";
import LibraryFilterSidebar from "../../../components/common/VarietyLibraryPage/LibraryFilterSidebar";
import VarietyGrid from "../../../components/common/VarietyLibraryPage/VarietyGrid";
import CompareModal from "../../../components/modal/ModalForm/CompareModal";

const VarietyLibraryPage = () => {
  const { t } = useLocale();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const backendUrl =
    import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

  const { data, pagination, loading, error, retry } = useLibraryPage(searchParams, publicService.getVarietiesList);
  const [isFetchFilterOptions, setIsFetchFilterOptions] = useState(true);

  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [rawTerms, setUiMapping] = useState({});
  const uiMapping = useBotanicalTerms(rawTerms);

  const [SmartSelectOptions, setSmartSelectOptions] = useState({});

  const [localGenusOptions, setLocalGenusOptions] = useState([]);
  const [localSpeciesOptions, setLocalSpeciesOptions] = useState([]);

  const [activeSections, setActiveSections] = useState({
    leaf: false,
    stem: false,
    flower: false,
    distribution: false,
  });

  const [filters, setFilters] = useState({
    search: searchParams.get("search") || "",
    sort: searchParams.get("sort") || "image_count_desc",
    limit: searchParams.get("limit") || "12",
  });

  const [compareList, setCompareList] = useState([]);
  const comparison = usePlantComparison();

  useEffect(() => {
    let current = true;
    publicService.getUIEnumMapping().then((mapping) => {
      if (current) setUiMapping(mapping);
    }).catch(() => {});
    Promise.all([
      publicService.getTaxonomyTreeSmartSelectOptions(),
      publicService.fetchProvinces(),
    ]).then(([taxonomy, provinces]) => {
      if (!current) return;
      setSmartSelectOptions({
        ...taxonomy,
        provinces: provinces.map((province) => ({
          value: province.province_id,
          label: province.province_name,
        })),
      });
      setLocalGenusOptions(taxonomy.genus);
      setLocalSpeciesOptions(taxonomy.species);
    }).catch((error) => {
      if (current) console.error("Could not load filter options:", error);
    }).finally(() => {
      if (current) setIsFetchFilterOptions(false);
    });
    return () => { current = false; };
  }, []);

  const handleSortChange = (event) => {
    const params = new URLSearchParams(searchParams);
    params.set("sort", event.target.value);
    params.set("page", "1");
    setFilters((previous) => ({ ...previous, sort: event.target.value }));
    setSearchParams(params);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const applyFilters = () => {
    const activeFilters = { page: 1, sort: filters.sort, limit: filters.limit };
    const groups = {
      leaf: ["leaf_margin", "leaf_type", "leaf_shape", "leaf_arrangement", "leaf_length_min", "leaf_width_min", "petiole_length_min"],
      stem: ["stem_type", "stem_surface", "stem_height_min", "stem_color"],
      flower: ["inflorescence", "flower_color", "flower_petal_count"],
      distribution: ["dist_province_option", "dist_status", "dist_description"],
    };
    const draft = { ...filters };
    for (const [group, fields] of Object.entries(groups)) {
      if (activeSections[group]) activeFilters["has_" + group + "_filter"] = true;
      else for (const field of fields) delete draft[field];
    }
    const options = {
      family_option: "family_id",
      genus_option: "genus_id",
      species_option: "species_id",
      dist_province_option: "dist_province_id",
    };
    for (const [key, value] of Object.entries(draft)) {
      if (Object.hasOwn(options, key)) {
        if (value?.value) activeFilters[options[key]] = value.value;
      } else if (typeof value === "string" && value.trim()) {
        activeFilters[key] = value.trim();
      }
    }
    setSearchParams(activeFilters);
  };

  const resetFilters = () => {
    setFilters({
      search: "",
      sort: "image_count_desc",
      limit: "12",
      species_option: null,
      genus_option: null,
      family_option: null,
      dist_province_option: null,
    });
    setLocalGenusOptions(SmartSelectOptions.genus || []);
    setLocalSpeciesOptions(SmartSelectOptions.species || []);
    setActiveSections({
      leaf: false,
      stem: false,
      flower: false,
      distribution: false,
    });
    setSearchParams({ sort: "image_count_desc", page: 1, limit: 12 });
  };

  const toggleCompare = (plant) => {
    setCompareList((prev) => {
      const isExist = prev.find((item) => item.variety_id === plant.variety_id);
      if (isExist)
        return prev.filter((item) => item.variety_id !== plant.variety_id);
      return prev.length >= maxComparedPlants ? prev : [...prev, plant];
    });
  };

  const handleSortLimitChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));

    const activeFilters = { page: 1 };
    Object.keys(filters).forEach((key) => {
      if (filters[key] && key !== name) activeFilters[key] = filters[key];
    });
    activeFilters[name] = value;
    setSearchParams(activeFilters);
  };

  const openCompareModal = () => {
    const ids = compareList.map((item) => item.variety_id);
    comparison.open((signal) => publicService.getCompareData(ids, signal));
  };

  const handlePageChange = (newPage) => {
    const currentParams = new URLSearchParams(searchParams);
    // 2. Cập nhật tham số page
    currentParams.set("page", newPage);
    setSearchParams(currentParams);
  };

  return (
    <div className="library-wrapper bg-light min-vh-100 font-sans">
      <Helmet>
        <title>{t("PlantDB | Thư viện thực vật")}</title>
        <meta
          name="description"
          content="Khám phá thư viện giống cây trồng đa dạng với hình ảnh chi tiết và thông tin phong phú. Tìm kiếm, so sánh và lựa chọn giống cây phù hợp cho nông nghiệp của bạn."
        />
      </Helmet>
      <Container fluid className="px-3 px-xl-5">
        <Row className="g-4 mt-1 flex-lg-nowrap">
          <Col lg={isSidebarExpanded ? 4 : 3}>
            <LibraryFilterPanel>
              {(close) => (
                isFetchFilterOptions ? (
                  <PublicLoading label={t("Đang tải bộ lọc…")} className="public-loading-filter bg-white rounded-4" />
                ) : (
                  <LibraryFilterSidebar
                    filters={filters}
                    onFilterChange={handleFilterChange}
                    onApply={() => {
                      applyFilters();
                      close();
                    }}
                    onReset={resetFilters}
                    onToggleExpand={() => setIsSidebarExpanded(!isSidebarExpanded)}
                    isExpanded={isSidebarExpanded}
                    uiMapping={uiMapping}
                    activeSections={activeSections}
                    setActiveSections={setActiveSections}
                    SmartSelectOptions={SmartSelectOptions}
                    localGenusOptions={localGenusOptions}
                    localSpeciesOptions={localSpeciesOptions}
                    setLocalGenusOptions={setLocalGenusOptions}
                    setLocalSpeciesOptions={setLocalSpeciesOptions}
                  />
                )
              )}
            </LibraryFilterPanel>
          </Col>

          <Col lg={isSidebarExpanded ? 8 : 9} className="transition-all">
            {/* THANH ĐIỀU KHIỂN SẮP XẾP */}
            <div className="public-library-toolbar d-flex justify-content-between align-items-center gap-2 bg-white p-3 rounded-4 shadow-sm mb-4">
              <span className="text-muted fw-medium">
                {!loading && !error && (
                  <>{t("Tìm thấy")} <strong className="text-success">{pagination.total || data.length}</strong> {t("kết quả phù hợp")}</>
                )}
              </span>
              <div className="public-library-sort d-flex align-items-center w-auto">
                <FaSortAmountDown className="text-success me-2 flex-shrink-0" />
                <span className="text-muted small fw-bold me-2 d-none d-sm-block text-nowrap">{t("Sắp xếp:")}</span>
                <Form.Select
                  size="sm"
                  className="border-success border-opacity-25 rounded-pill shadow-none px-3 py-1 bg-light fw-medium"
                  aria-label={t("Sắp xếp")}
                  value={filters.sort}
                  onChange={handleSortChange}
                  style={{ width: "200px", cursor: "pointer" }}
                >
                  <option value="createdAt_desc">{t("Mới nhất - Cũ nhất")}</option>
                  <option value="name_asc">{t("Tên hiển thị (A - Z)")}</option>
                  <option value="name_desc">{t("Tên hiển thị (Z - A)")}</option>
                  <option value="view_count_desc">{t("Lượt xem (Cao - Thấp)")}</option>
                  <option value="view_count_asc">{t("Lượt xem (Thấp - Cao)")}</option>
                  <option value="image_count_desc">{t("Kho sưu tập hình ảnh (Lớn - Nhỏ)")}</option>
                  <option value="image_count_asc">{t("Kho sưu tập hình ảnh (Nhỏ - Lớn)")}</option>
                </Form.Select>
                <span className="text-muted small fw-bold ms-2 d-none d-sm-block">{t("Hiển thị:")}</span>
                <Form.Select
                  size="sm"
                  name="limit"
                  aria-label={t("Số kết quả mỗi trang")}
                  className="ms-2 border-success border-opacity-25 rounded-pill shadow-none px-3 bg-light fw-medium"
                  value={filters.limit}
                  onChange={handleSortLimitChange}
                  style={{ width: "80px", cursor: "pointer" }}
                >
                  <option value="12">12</option>
                  <option value="24">24</option>
                  <option value="48">48</option>
                </Form.Select>
              </div>
            </div>

            <LibraryResults
              loading={loading}
              error={error}
              retry={retry}
              expanded={isSidebarExpanded}
            >
              <VarietyGrid
                data={data}
                compareList={compareList}
                onToggleCompare={toggleCompare}
                onNavigate={(id) => navigate(`/varieties/${id}`)}
                backendUrl={backendUrl}
                isExpanded={isSidebarExpanded}
              />

              {/* PHÂN TRANG */}
              {!loading && !error && (
                <PublicPagination page={pagination.page} totalPages={pagination.totalPages}
                  onChange={handlePageChange} />
              )}
            </LibraryResults>
          </Col>
        </Row>
      </Container>

      {compareList.length > 0 && (
        <div className="public-compare-actions position-fixed bottom-0 end-0 m-4 z-3 d-flex align-items-center gap-2 animation-slide-up">
          {/* NÚT XÓA SẠCH (CLEAR ALL) - DESIGN TRÒN MINIMALIST SANG TRỌNG */}
          <Button
            variant="white"
            className="bg-white rounded-circle shadow-lg border border-light p-0 d-flex align-items-center justify-content-center text-muted hover-text-danger transition-all"
            style={{ width: "50px", height: "50px" }}
            onClick={() => {
              setCompareList([]);
              comparison.close();
            }}
            aria-label={t("Xóa toàn bộ danh sách so sánh")}
          >
            <span
              style={{
                fontSize: "1.4rem",
                fontWeight: "300",
                marginTop: "-2px",
              }}
            >
              &times;
            </span>
          </Button>

          {/* NÚT ĐIỀU HƯỚNG MA TRẬN SO SÁNH CHÍNH */}
          <Button
            variant="success"
            size="lg"
            className="rounded-pill shadow-lg fw-bold px-4 d-flex align-items-center justify-content-center"
            style={{
              height: "50px",
              fontSize: "0.88rem",
              letterSpacing: "0.2px",
            }}
            onClick={openCompareModal}
            disabled={comparison.status === "loading"}
          >
            <FaExchangeAlt className="me-2" size={13} /> {t("So sánh {0}/{1}", [compareList.length, maxComparedPlants])}
          </Button>
        </div>
      )}

      {comparison.status === "loading" && (
        <div className="public-comparison-status">
          <PublicLoading label={t("Đang tải dữ liệu so sánh…")} />
        </div>
      )}
      {comparison.status === "error" && (
        <div role="alert" className="public-comparison-status alert alert-warning d-flex gap-2 align-items-center">
          {t("Tải dữ liệu so sánh thất bại.")}
          <Button variant="outline-warning" size="sm" onClick={openCompareModal}>{t("Thử lại")}</Button>
        </div>
      )}

      <CompareModal
        show={comparison.status === "ready"}
        onHide={() => comparison.close()}
        compareData={comparison.items || []}
        onRemoveItem={(item) => {
          toggleCompare(item);
          comparison.remove((p) => p.variety_id !== item.variety_id);
        }}
        backendUrl={backendUrl}
        uiMapping={uiMapping}
      />
    </div>
  );
};

export default VarietyLibraryPage;
