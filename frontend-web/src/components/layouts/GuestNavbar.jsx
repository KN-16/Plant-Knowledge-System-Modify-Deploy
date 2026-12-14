import { useRef, useState } from "react";
import { Button, Container, Form, InputGroup, Nav, Navbar, NavDropdown } from "react-bootstrap";
import { FaBookOpen, FaHome, FaLeaf, FaSearch } from "react-icons/fa";
import { Link, NavLink, createSearchParams, useLocation, useNavigate } from "react-router-dom";
import { useLocale } from "../../i18n/useLocale";

const ranks = [
  ["species", "Loài"],
  ["variety", "Biến thể"],
  ["genus", "Chi"],
  ["family", "Họ"],
  ["order", "Bộ"],
  ["class", "Lớp"],
  ["phylum", "Ngành"],
];

export default function GuestNavbar() {
  const { language, setLanguage, t } = useLocale();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const input = useRef(null);
  const [search, setSearch] = useState("");
  const [rank, setRank] = useState("species");
  const [expanded, setExpanded] = useState(false);
  const [invalid, setInvalid] = useState(false);

  function openLibrary(displayRank, searchTerm = "") {
    setExpanded(false);
    navigate({
      pathname: "/taxonomy",
      search: createSearchParams({
        display_rank: displayRank,
        ...(searchTerm ? { search: searchTerm } : { sort: "image_count_desc", page: "1", limit: "12" }),
      }).toString(),
    });
  }

  function submit(event) {
    event.preventDefault();
    const keyword = search.trim();
    if (!keyword) {
      setInvalid(true);
      input.current?.focus();
      return;
    }
    openLibrary(rank, keyword);
  }

  return (
    <Navbar bg="white" expand="lg" expanded={expanded} onToggle={setExpanded}
      className="guest-navbar shadow-sm py-2 sticky-top">
      <Container fluid className="px-3 px-xl-5">
        <Navbar.Brand as={Link} to="/" onClick={() => setExpanded(false)}
          className="d-flex align-items-center text-success fw-bold me-auto me-lg-4">
          <FaLeaf className="me-2" /> PlantDB
        </Navbar.Brand>
        <div className="d-flex align-items-center gap-2 order-lg-last">
          <Button type="button" variant="outline-success" size="sm" className="guest-language"
            lang={language === "vi" ? "en" : "vi"}
            onClick={() => setLanguage(language === "vi" ? "en" : "vi")}>
            {language === "vi" ? "English" : "Tiếng Việt"}
          </Button>
          <Navbar.Toggle aria-controls="basic-navbar-nav" label={t("Mở hoặc đóng điều hướng")} />
        </div>
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="gap-1 my-2 my-lg-0 align-items-lg-center">
            <Nav.Link as={NavLink} to="/" end onClick={() => setExpanded(false)}>
              <FaHome className="me-2 opacity-75" />{t("Trang chủ")}
            </Nav.Link>
            <NavDropdown id="library-botanical-dropdown"
              active={pathname.startsWith("/taxonomy") || pathname.startsWith("/varieties")}
              title={<><FaBookOpen className="me-2 opacity-75" />{t("Thư viện Thực vật")}</>}>
              {ranks.map(([value, label]) => (
                <NavDropdown.Item key={value} onClick={() => openLibrary(value)}>{t(label)}</NavDropdown.Item>
              ))}
              <NavDropdown.Divider />
              <NavDropdown.Item as={Link} to="/taxonomy-explorer" onClick={() => setExpanded(false)}>
                {t("Sơ đồ phân loại")}
              </NavDropdown.Item>
            </NavDropdown>
          </Nav>
          {pathname !== "/" && (
            <Form noValidate role="search" onSubmit={submit} className="guest-quick-search mx-lg-3 my-2 my-lg-0">
              <InputGroup className="guest-navbar-search">
                <Form.Select value={rank} aria-label={t("Cấp phân loại")} onChange={(event) => setRank(event.target.value)}>
                  {ranks.map(([value, label]) => (
                    <option key={value} value={value}>{t(label)}</option>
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
