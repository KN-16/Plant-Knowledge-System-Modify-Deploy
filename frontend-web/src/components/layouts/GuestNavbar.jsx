import { createElement, useRef, useState } from "react";
import { Button, Container, Form, InputGroup, Nav, Navbar, NavDropdown } from "react-bootstrap";
import {
  FaBookOpen, FaGlobe, FaHome, FaLayerGroup, FaLeaf, FaPagelines,
  FaProjectDiagram, FaSearch, FaSeedling, FaSitemap, FaSpa, FaTree,
} from "react-icons/fa";
import { Link, NavLink, createSearchParams, useLocation, useNavigate } from "react-router-dom";
import { useLocale } from "../../i18n/useLocale";

const rankGroups = [
  {
    heading: "Đơn vị mẫu vật và cấp loài",
    ranks: [
      ["variety", "Biến thể", "Danh mục Biến thể / Giống cây", FaSeedling],
      ["species", "Loài", "Danh mục Loài thực vật", FaLeaf],
    ],
  },
  {
    heading: "Hệ thống phân loại thực vật",
    ranks: [
      ["genus", "Chi", "Danh mục Chi thực vật", FaSpa],
      ["family", "Họ", "Danh mục Họ thực vật", FaTree],
      ["order", "Bộ", "Danh mục Bộ thực vật", FaPagelines],
      ["class", "Lớp", "Danh mục Lớp thực vật", FaLayerGroup],
      ["phylum", "Ngành", "Danh mục Ngành thực vật", FaSitemap],
    ],
  },
];

const languages = [["vi", "Tiếng Việt"], ["en", "English"]];

function libraryLocation(displayRank, searchTerm = "") {
  return {
    pathname: "/taxonomy",
    search: createSearchParams({
      display_rank: displayRank,
      ...(searchTerm ? { search: searchTerm } : { sort: "image_count_desc", page: "1", limit: "12" }),
    }).toString(),
  };
}

export default function GuestNavbar() {
  const { language, setLanguage, t } = useLocale();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const input = useRef(null);
  const [search, setSearch] = useState("");
  const [rank, setRank] = useState("species");
  const [expanded, setExpanded] = useState(false);
  const [invalid, setInvalid] = useState(false);

  function submit(event) {
    event.preventDefault();
    const keyword = search.trim();
    if (!keyword) {
      setInvalid(true);
      input.current?.focus();
      return;
    }
    setExpanded(false);
    navigate(libraryLocation(rank, keyword));
  }

  return (
    <Navbar bg="white" expand="lg" expanded={expanded} onToggle={setExpanded}
      className="guest-navbar shadow-sm py-2 sticky-top">
      <Container fluid className="px-2 px-sm-3 px-xl-5">
        <Navbar.Brand as={Link} to="/" onClick={() => setExpanded(false)}
          className="d-flex align-items-center text-success fw-bold me-auto me-lg-4">
          <FaLeaf className="me-2" /> PlantDB
        </Navbar.Brand>
        <div className="d-flex align-items-center gap-2 order-lg-last">
          <div className="guest-language" role="radiogroup" aria-label={t("Ngôn ngữ")}>
            <FaGlobe className="guest-language-icon" aria-hidden="true" />
            {languages.map(([value, label]) => (
              <span key={value}>
                <input className="btn-check" type="radio" name="guest-language" id={`guest-language-${value}`}
                  value={value} checked={language === value} onChange={() => setLanguage(value)} />
                <label htmlFor={`guest-language-${value}`} lang={value}>{label}</label>
              </span>
            ))}
          </div>
          <Navbar.Toggle aria-controls="basic-navbar-nav" label={t("Mở hoặc đóng điều hướng")} />
        </div>
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="gap-1 my-2 my-lg-0 align-items-lg-center">
            <Nav.Link as={NavLink} to="/" end onClick={() => setExpanded(false)}>
              <FaHome className="me-2 opacity-75" />{t("Trang chủ")}
            </Nav.Link>
            <NavDropdown id="library-botanical-dropdown" className="guest-library-dropdown"
              active={pathname.startsWith("/taxonomy") || pathname.startsWith("/varieties")}
              title={<><FaBookOpen className="me-2 opacity-75" aria-hidden="true" />{t("Thư viện Thực vật")}</>}>
              {rankGroups.map(({ heading, ranks }) => (
                <div key={heading} role="group" aria-label={t(heading)}>
                  <NavDropdown.Header aria-hidden="true">{t(heading)}</NavDropdown.Header>
                  {ranks.map(([value, , title, Icon]) => (
                    <NavDropdown.Item key={value} as={Link} to={libraryLocation(value)} onClick={() => setExpanded(false)}>
                      {createElement(Icon, { className: "guest-library-icon", "aria-hidden": true })}
                      <span>{t(title)}</span>
                      {language === "vi" && <small className="text-capitalize" lang="en">{value}</small>}
                    </NavDropdown.Item>
                  ))}
                </div>
              ))}
              <NavDropdown.Divider />
              <NavDropdown.Item as={Link} to="/taxonomy-explorer" onClick={() => setExpanded(false)}>
                <FaProjectDiagram className="guest-library-icon" aria-hidden="true" />
                {t("Sơ đồ phân loại")}
              </NavDropdown.Item>
            </NavDropdown>
          </Nav>
          {pathname !== "/" && (
            <Form noValidate role="search" onSubmit={submit} className="guest-quick-search mx-lg-3 my-2 my-lg-0">
              <InputGroup className="guest-navbar-search">
                <Form.Select value={rank} aria-label={t("Cấp phân loại")} onChange={(event) => setRank(event.target.value)}>
                  {rankGroups.map(({ heading, ranks }) => (
                    <optgroup key={heading} label={t(heading)}>
                      {ranks.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                    </optgroup>
                  ))}
                </Form.Select>
                <Form.Control ref={input} type="search" value={search} maxLength={120} required
                  aria-label={t("Tên cây hoặc danh pháp")} placeholder={t("Tên cây, danh pháp hoặc mã")}
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? "nav-search-error" : undefined}
                  isInvalid={invalid}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setInvalid(false);
                  }}
                />
                <Button type="submit" variant="success" aria-label={t("Tìm kiếm")}>
                  <FaSearch aria-hidden="true" />
                </Button>
              </InputGroup>
              {invalid && <div id="nav-search-error" className="text-danger small mt-1" role="alert">
                {t("Nhập tên cây, danh pháp hoặc mã để tìm kiếm.")}
              </div>}
            </Form>
          )}
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
