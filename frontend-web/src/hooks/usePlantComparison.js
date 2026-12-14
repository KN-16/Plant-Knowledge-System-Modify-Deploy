import { useEffect, useRef, useState } from "react";

export const maxComparedPlants = 4;

export default function usePlantComparison() {
  const request = useRef(null);
  const [result, setResult] = useState({ items: null, status: null });

  useEffect(() => () => request.current?.abort(), []);

  function close() {
    request.current?.abort();
    setResult({ items: null, status: null });
  }

  async function open(load) {
    request.current?.abort();
    const current = new AbortController();
    request.current = current;
    setResult({ items: null, status: "loading" });
    try {
      const items = await load(current.signal);
      if (!current.signal.aborted) setResult({ items, status: "ready" });
    } catch {
      if (!current.signal.aborted) setResult({ items: null, status: "error" });
    }
  }

  function remove(keep) {
    setResult((previous) => {
      const items = previous.items?.filter(keep) || [];
      return { items, status: items.length ? "ready" : null };
    });
  }

  return { ...result, open, close, remove };
}
