import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const positions = new Map();
const scrollKeys = new Set(["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " "]);

function scrollTo(top) {
  window.scrollTo({ top, behavior: "instant" });
}

function remember(key) {
  if (!positions.has(key) && positions.size >= 100) positions.delete(positions.keys().next().value);
  positions.set(key, window.scrollY);
}

function PublicScroll({ location }) {
  const navigation = useNavigationType();
  const { key, pathname, hash } = location;

  useLayoutEffect(() => {
    const nativeRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = nativeRestoration;
    };
  }, []);

  useLayoutEffect(() => {
    const saved = navigation === "POP" ? positions.get(key) : undefined;
    const library = pathname === "/taxonomy" || pathname === "/varieties";
    let restoring = saved > 0;
    let observer;
    let timeout;

    function stopRestoring() {
      restoring = false;
      observer?.disconnect();
      clearTimeout(timeout);
      remember(key);
    }

    function restore() {
      const resultsReady = !library || document.querySelector('[data-library-results][aria-busy="false"]');
      const routeReady = !document.querySelector("[data-guest-route-loading]");
      if (!resultsReady || !routeReady) return;
      if (document.documentElement.scrollHeight - window.innerHeight >= saved || library) {
        scrollTo(saved);
        stopRestoring();
      }
    }

    function handleScroll() {
      if (!restoring) remember(key);
    }

    function cancelOnScrollInput(event) {
      if (restoring && (event.type !== "keydown" || scrollKeys.has(event.key))) stopRestoring();
    }

    if (restoring) {
      observer = new MutationObserver(restore);
      observer.observe(document.getElementById("root"), {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["aria-busy"],
      });
      // Clamp the saved position if the new page is shorter than it was.
      timeout = setTimeout(() => {
        scrollTo(saved);
        stopRestoring();
      }, 5000);
      restore();
    } else {
      if (!hash) scrollTo(0);
      remember(key);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", cancelOnScrollInput, { passive: true });
    window.addEventListener("touchmove", cancelOnScrollInput, { passive: true });
    window.addEventListener("keydown", cancelOnScrollInput);
    return () => {
      observer?.disconnect();
      clearTimeout(timeout);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", cancelOnScrollInput);
      window.removeEventListener("touchmove", cancelOnScrollInput);
      window.removeEventListener("keydown", cancelOnScrollInput);
    };
  }, [key, pathname, hash, navigation]);

  return null;
}

function AdminScroll({ pathname }) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

export default function ScrollToTop() {
  const location = useLocation();
  if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) {
    return <AdminScroll pathname={location.pathname} />;
  }
  return <PublicScroll location={location} />;
}
