import { useCallback, useState } from "react";

const targets = new WeakMap();
let observer;

function observe(node, onEnter) {
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      targets.get(entry.target)?.();
      observer.unobserve(entry.target);
      targets.delete(entry.target);
    }
  }, { rootMargin: "300px 0px" });

  targets.set(node, onEnter);
  observer.observe(node);
  return () => {
    targets.delete(node);
    observer.unobserve(node);
  };
}

export default function useNearViewport(enabled = true) {
  const [entered, setEntered] = useState(false);
  const ready = !enabled || entered || typeof IntersectionObserver === "undefined";
  const ref = useCallback((node) => {
    if (node && !ready) return observe(node, () => setEntered(true));
  }, [ready]);

  return [ref, ready];
}
