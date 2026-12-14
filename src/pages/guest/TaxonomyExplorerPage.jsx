import { useLocale } from "../../i18n/useLocale";
import useBotanicalTerms from "../../i18n/useBotanicalTerms";
import PublicLoading from "../../components/common/PublicLoading";
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Spinner,
  Alert,
  Form,
} from "react-bootstrap";
import {
  FaProjectDiagram,
  FaSearch,
  FaRedo,
  FaExclamationTriangle,
  FaInfoCircle,
} from "react-icons/fa";
import publicService from "../../services/publicService";
import SmartSelect from "../../components/common/SmartSelect";
import TaxonomyTreeView from "../../components/common/TaxonomyTreeView";
import { Helmet } from "react-helmet-async";

const TaxonomyExplorerPage = () => {
  const { t } = useLocale();
  const backendUrl =
    import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

  // Master Data nạp từ API lưu trữ cố định một lần duy nhất
  const [smartSelectOptions, setSmartSelectOptions] = useState({
    phylum: [],
    class: [],
    order: [],
    family: [],
    genus: [],
    species: [],
  });

  const [filters, setFilters] = useState({
    phylum_option: null,
    class_option: null,
    order_option: null,
    family_option: null,
    genus_option: null,
    species_option: null,
  });

  const [treeData, setTreeData] = useState(null);
  const [orphanData, setOrphanData] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);
  const [rawTerms, setUIMapping] = useState({});
  const uiMapping = useBotanicalTerms(rawTerms);
  const [initialLoading, setInitialLoading] = useState(true);

  // Xác định Node sâu nhất làm điểm nhấn Highlight đồ họa cây
  const [focusedNode, setFocusedNode] = useState({ level: null, id: null });

  useEffect(() => {
    let current = true;
    publicService.getUIEnumMapping().then((mapping) => {
      if (current) setUIMapping(mapping);
    }).catch(() => {});
    publicService.getTaxonomyTreeSmartSelectOptions().then((data) => {
      if (current) setSmartSelectOptions(data);
    }).catch(() => {
      if (current) setFetchError(true);
    }).finally(() => {
      if (current) setInitialLoading(false);
    });
    return () => { current = false; };
  }, []);

  // ────────────────────────────────────────────────────────────────────────
  // TOÁN TỬ HIỆU NĂNG CAO: Tự động lọc mảng con đồng bộ dựa vào lựa chọn cha
  // Sử dụng useMemo loại bỏ hoàn toàn 100% rủi ro re-render lặp vô hạn gây lag UI
  // ────────────────────────────────────────────────────────────────────────
  const filteredOptions = useMemo(() => {
    const {
      phylum_option,
      class_option,
      order_option,
      family_option,
      genus_option,
    } = filters;

    return {
      class: phylum_option
        ? smartSelectOptions.class.filter(
            (c) => c.phylum_id === phylum_option.value,
          )
        : smartSelectOptions.class,
      order: class_option
        ? smartSelectOptions.order.filter(
            (o) => o.class_id === class_option.value,
          )
        : phylum_option
          ? smartSelectOptions.order.filter(
              (o) => o.phylum_id === phylum_option.value,
            )
          : smartSelectOptions.order,
      family: order_option
        ? smartSelectOptions.family.filter(
            (f) => f.order_id === order_option.value,
          )
        : class_option
          ? smartSelectOptions.family.filter(
              (f) => f.class_id === class_option.value,
            )
          : phylum_option
            ? smartSelectOptions.family.filter(
                (f) => f.phylum_id === phylum_option.value,
              )
            : smartSelectOptions.family,
      genus: family_option
        ? smartSelectOptions.genus.filter(
            (g) => g.family_id === family_option.value,
          )
        : order_option
          ? smartSelectOptions.genus.filter(
              (g) => g.order_id === order_option.value,
            )
          : class_option
            ? smartSelectOptions.genus.filter(
                (g) => g.class_id === class_option.value,
              )
            : smartSelectOptions.genus,
      species: genus_option
        ? smartSelectOptions.species.filter(
            (s) => s.genus_id === genus_option.value,
          )
        : family_option
          ? smartSelectOptions.species.filter(
              (s) => s.family_id === family_option.value,
            )
          : smartSelectOptions.species,
    };
  }, [filters, smartSelectOptions]);

  const handleFilterReset = () => {
    request.current?.abort();
    setIsFetching(false);
    setFetchError(false);
    setFilters({
      phylum_option: null,
      class_option: null,
      order_option: null,
      family_option: null,
      genus_option: null,
      species_option: null,
    });
    setTreeData(null);
    setOrphanData(null);
    setFocusedNode({ level: null, id: null });
  };

  const handleExtractTree = async () => {
    request.current?.abort();
    const current = new AbortController();
    request.current = current;
    setIsFetching(true);
    setFetchError(false);
    try {
      const params = {};
      let nodeLevel = null;
      let nodeId = null;

      // Xác định cấp độ lọc sâu nhất của người dùng
      if (filters.species_option) {
        params.species_id = filters.species_option.value;
        nodeLevel = "species";
        nodeId = filters.species_option.value;
      } else if (filters.genus_option) {
        params.genus_id = filters.genus_option.value;
        nodeLevel = "genus";
        nodeId = filters.genus_option.value;
      } else if (filters.family_option) {
        params.family_id = filters.family_option.value;
        nodeLevel = "family";
        nodeId = filters.family_option.value;
      } else if (filters.order_option) {
        params.order_id = filters.order_option.value;
        nodeLevel = "order";
        nodeId = filters.order_option.value;
      } else if (filters.class_option) {
        params.class_id = filters.class_option.value;
        nodeLevel = "class";
        nodeId = filters.class_option.value;
      } else if (filters.phylum_option) {
        params.phylum_id = filters.phylum_option.value;
        nodeLevel = "phylum";
        nodeId = filters.phylum_option.value;
      }

      setFocusedNode({ level: nodeLevel, id: nodeId });
      const response = await publicService.getTaxonomyTree(params, current.signal);
      if (current.signal.aborted) return;

      setTreeData(response.tree);
      setOrphanData(response.orphans);
    } catch {
      if (!current.signal.aborted) setFetchError(true);
    } finally {
      if (!current.signal.aborted) setIsFetching(false);
    }
  };

  // Kiểm tra xem người dùng có đang để trống bộ lọc không khoanh vùng không
  const isFiltersEmpty =
    !filters.phylum_option &&
    !filters.class_option &&
    !filters.order_option &&
    !filters.family_option &&
    !filters.genus_option &&
    !filters.species_option;

  if (initialLoading)
    return <PublicLoading label={t("Đang tải sơ đồ…")} className="public-loading-page" data-guest-route-loading />;

  return (
    <div className="bg-light min-vh-100 py-4 font-sans">
      <Helmet>
        <title>{t("PlantDB | Đồ họa sơ đồ phân loại")}</title>
        <meta
          name="description"
          content="Hệ thống trực quan hóa cây phân loại thực vật đa cấp từ Ngành đến Biến thể loài."
        />
      </Helmet>
      <Container fluid className="px-3 px-xl-5">
        <div className="text-center mb-4">
          <h2 className="fw-bolder text-success d-flex align-items-center justify-content-center">
            <FaProjectDiagram className="me-3" /> {t("Sơ Đồ Phả Hệ Phân Loại Học Thực Vật")}</h2>
          <p className="text-muted mx-auto mb-0" style={{ maxWidth: "750px" }}>{t("Hệ thống tự động biên dịch, đồng bộ hình ảnh tư liệu chuẩn hóa và tái lập bản đồ quan hệ huyết thống thực vật từ tầng cao Ngành xuống từng dạng Biến thể nội loài.")}</p>
        </div>

        <Row className="g-4">
          <Col lg={4} xl={3}>
            {/* KHỐI ĐIỀU KHIỂN TRA CỨU CHUYÊN SÂU */}
            <Card
              className="border-0 shadow-sm rounded-4 sticky-top border-top border-4 border-success"
              style={{ top: "24px" }}
            >
              <Card.Body className="p-3">
                <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                  <h6 className="fw-bold mb-0 text-dark">{t("Khoanh vùng trích xuất")}</h6>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    className="rounded-pill px-2.5 py-0.5 fw-bold"
                    onClick={handleFilterReset}
                    style={{ fontSize: "0.75rem" }}
                  >
                    <FaRedo size={10} className="me-1" /> {t("Làm mới")}</Button>
                </div>

                <div className="d-flex flex-column gap-2.5">
                  <Form.Group>
                    <Form.Label className="small fw-bolder text-muted mb-1">{t("1. Ngành Thực vật (Phylum)")}</Form.Label>
                    <SmartSelect
                      placeholder={t("Tất cả Ngành...")}
                      options={smartSelectOptions.phylum}
                      value={filters.phylum_option}
                      isNewable={false}
                      isNullable={true}
                      onChange={(opt) =>
                        setFilters((prev) => ({
                          ...prev,
                          phylum_option: opt.value ? opt : null,
                          class_option: null,
                          order_option: null,
                          family_option: null,
                          genus_option: null,
                          species_option: null,
                        }))
                      }
                    />
                  </Form.Group>

                  <Form.Group>
                    <Form.Label className="small fw-bolder text-muted mb-1">{t("2. Lớp Thực vật (Class)")}</Form.Label>
                    <SmartSelect
                      placeholder={t("Chọn Lớp...")}
                      options={filteredOptions.class}
                      value={filters.class_option}
                      isNewable={false}
                      isNullable={true}
                      onChange={(opt) => {
                        setFilters((prev) => ({
                          ...prev,
                          class_option: opt.value ? opt : null,
                          order_option: null,
                          family_option: null,
                          genus_option: null,
                          species_option: null,
                        }));
                        if (opt.value)
                          setFilters((prev) => ({
                            ...prev,
                            phylum_option:
                              smartSelectOptions.phylum.find(
                                (p) => p.value === opt.phylum_id,
                              ) || prev.phylum_option,
                          }));
                      }}
                    />
                  </Form.Group>

                  <Form.Group>
                    <Form.Label className="small fw-bolder text-muted mb-1">{t("3. Bộ Thực vật (Order)")}</Form.Label>
                    <SmartSelect
                      placeholder={t("Chọn Bộ...")}
                      options={filteredOptions.order}
                      value={filters.order_option}
                      isNewable={false}
                      isNullable={true}
                      onChange={(opt) => {
                        setFilters((prev) => ({
                          ...prev,
                          order_option: opt.value ? opt : null,
                          family_option: null,
                          genus_option: null,
                          species_option: null,
                        }));
                        if (opt.value) {
                          const parentCls = smartSelectOptions.class.find(
                            (c) => c.value === opt.class_id,
                          );
                          setFilters((prev) => ({
                            ...prev,
                            class_option: parentCls || prev.class_option,
                            phylum_option:
                              smartSelectOptions.phylum.find(
                                (p) => p.value === opt.phylum_id,
                              ) || prev.phylum_option,
                          }));
                        }
                      }}
                    />
                  </Form.Group>

                  <Form.Group>
                    <Form.Label className="small fw-bolder text-muted mb-1">{t("4. Họ Thực vật (Family)")}</Form.Label>
                    <SmartSelect
                      placeholder={t("Chọn Họ...")}
                      options={filteredOptions.family}
                      value={filters.family_option}
                      isNewable={false}
                      isNullable={true}
                      onChange={(opt) => {
                        setFilters((prev) => ({
                          ...prev,
                          family_option: opt.value ? opt : null,
                          genus_option: null,
                          species_option: null,
                        }));
                        if (opt.value) {
                          const parentOrd = smartSelectOptions.order.find(
                            (o) => o.value === opt.order_id,
                          );
                          const parentCls = smartSelectOptions.class.find(
                            (c) => c.value === opt.class_id,
                          );
                          setFilters((prev) => ({
                            ...prev,
                            order_option: parentOrd || prev.order_option,
                            class_option: parentCls || prev.class_option,
                            phylum_option:
                              smartSelectOptions.phylum.find(
                                (p) => p.value === opt.phylum_id,
                              ) || prev.phylum_option,
                          }));
                        }
                      }}
                    />
                  </Form.Group>

                  <Form.Group>
                    <Form.Label className="small fw-bolder text-muted mb-1">{t("5. Chi Thực vật (Genus)")}</Form.Label>
                    <SmartSelect
                      placeholder={t("Chọn Chi...")}
                      options={filteredOptions.genus}
                      value={filters.genus_option}
                      isNewable={false}
                      isNullable={true}
                      onChange={(opt) => {
                        setFilters((prev) => ({
                          ...prev,
                          genus_option: opt.value ? opt : null,
                          species_option: null,
                        }));
                        if (opt.value) {
                          const parentFam = smartSelectOptions.family.find(
                            (f) => f.value === opt.family_id,
                          );
                          const parentOrd = smartSelectOptions.order.find(
                            (o) => o.value === opt.order_id,
                          );
                          const parentCls = smartSelectOptions.class.find(
                            (c) => c.value === opt.class_id,
                          );
                          setFilters((prev) => ({
                            ...prev,
                            family_option: parentFam || prev.family_option,
                            order_option: parentOrd || prev.order_option,
                            class_option: parentCls || prev.class_option,
                            phylum_option:
                              smartSelectOptions.phylum.find(
                                (p) => p.value === opt.phylum_id,
                              ) || prev.phylum_option,
                          }));
                        }
                      }}
                    />
                  </Form.Group>

                  <Form.Group className="mb-2">
                    <Form.Label className="small fw-bolder text-muted mb-1">{t("6. Loài Thực vật (Species)")}</Form.Label>
                    <SmartSelect
                      placeholder={t("Chọn Loài...")}
                      options={filteredOptions.species}
                      value={filters.species_option}
                      isNewable={false}
                      isNullable={true}
                      onChange={(opt) => {
                        if (opt.value) {
                          const parentGen = smartSelectOptions.genus.find(
                            (g) => g.value === opt.genus_id,
                          );
                          const parentFam = smartSelectOptions.family.find(
                            (f) => f.value === opt.family_id,
                          );
                          setFilters({
                            species_option: opt,
                            genus_option: parentGen || null,
                            family_option: parentFam || null,
                            order_option: parentGen?.order_id
                              ? smartSelectOptions.order.find(
                                  (o) => o.value === parentGen.order_id,
                                )
                              : null,
                            class_option: parentGen?.class_id
                              ? smartSelectOptions.class.find(
                                  (c) => c.value === parentGen.class_id,
                                )
                              : null,
                            phylum_option: parentGen?.phylum_id
                              ? smartSelectOptions.phylum.find(
                                  (p) => p.value === parentGen.phylum_id,
                                )
                              : null,
                          });
                        } else {
                          setFilters((prev) => ({
                            ...prev,
                            species_option: null,
                          }));
                        }
                      }}
                    />
                  </Form.Group>
                </div>

                {isFiltersEmpty && (
                  <Alert
                    variant="warning"
                    className="p-2.5 border-0 rounded-3 mt-3 mb-2 small d-flex align-items-start gap-2 text-dark bg-warning bg-opacity-25 animate-pulse"
                  >
                    <FaExclamationTriangle
                      className="text-warning flex-shrink-0 mt-0.5"
                      size={13}
                    />
                    <div style={{ fontSize: "0.78rem", lineHeight: "1.35" }}>
                      <strong>{t("Lưu ý hiệu năng:")}</strong> {t("Bạn đang không giới hạn vùng lọc. Việc hiển thị toàn bộ cây dữ liệu hệ thống có thể gây trễ hiển thị cục bộ trên trình duyệt. Khuyên dùng chọn tối thiểu một")} <b>{t("Họ")}</b> {t("hoặc")} <b>{t("Bộ")}</b>.
                    </div>
                  </Alert>
                )}

                <Button
                  variant="success"
                  className="w-100 rounded-pill fw-bold shadow-sm py-2 mt-2 d-flex align-items-center justify-content-center"
                  onClick={handleExtractTree}
                  disabled={isFetching}
                >
                  {isFetching ? (
                    <Spinner size="sm" className="me-2" />
                  ) : (
                    <FaSearch className="me-2" />
                  )}{" "}{t("Trích xuất Sơ đồ Cây")}</Button>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={8} xl={9}>
              {fetchError && <Alert variant="warning" role="alert">{t("Tải sơ đồ thất bại. Vui lòng thử lại.")}</Alert>}
            {/* VÙNG THỂ HIỆN ĐỒ HỌA CÂY PHẢ HỆ */}
            {treeData ? (
              <div className="animation-fade-in">
                <TaxonomyTreeView key={focusedNode.level + ':' + focusedNode.id}
                  treeData={treeData}
                  orphanData={orphanData}
                  focusedLevel={focusedNode.level}
                  focusedId={focusedNode.id}
                  backendUrl={backendUrl}
                  uiMapping={uiMapping}
                />
              </div>
            ) : (
              <Card className="border-0 shadow-sm rounded-4 text-center py-5 bg-white border-dashed-success">
                <Card.Body className="p-5">
                  <div
                    className="rounded-circle bg-success bg-opacity-10 d-flex align-items-center justify-content-center mx-auto mb-3"
                    style={{ width: "60px", height: "60px" }}
                  >
                    <FaInfoCircle className="text-success" size={24} />
                  </div>
                  <h5 className="fw-bold text-dark mb-2">{t("Hệ thống sẵn sàng trích xuất")}</h5>
                  <p
                    className="text-muted small mx-auto mb-0"
                    style={{ maxWidth: "480px" }}
                  >{t("Thiết lập cấu trúc khoanh vùng phả hệ thực vật mong muốn ở bảng điều khiển bên trái, sau đó nhấn nút \"Trích xuất Sơ đồ Cây\" để khởi dựng giao diện phả hệ.")}</p>
                </Card.Body>
              </Card>
            )}
          </Col>
        </Row>
      </Container>

      <style>{`
                .border-dashed-success { border: 2px dashed #198754 !important; border-opacity: 0.3 !important; }
                .animation-fade-in { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
                @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
                .animate-pulse { animation: pulse 2s infinite; }
                @keyframes pulse { 0% { opacity: 0.95; } 50% { opacity: 1; } 100% { opacity: 0.95; } }
            `}</style>
    </div>
  );
};

export default TaxonomyExplorerPage;
