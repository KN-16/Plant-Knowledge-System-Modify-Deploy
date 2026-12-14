import { useEffect, useState } from "react";

const emptyPagination = { page: 1, totalPages: 1, total: 0 };

export default function useLibraryPage(searchParams, loadPage) {
  const query = searchParams.toString();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const matched = result?.query === query && result.attempt === attempt ? result : null;

  useEffect(() => {
    const request = new AbortController();
    const params = Object.fromEntries(new URLSearchParams(query));

    loadPage(params, request.signal).then((response) => {
      if (!request.signal.aborted) setResult({ query, attempt, response });
    }).catch((error) => {
      if (request.signal.aborted) return;
      console.error("Failed to load library results:", error);
      setResult({ query, attempt, error: true });
    });

    return () => request.abort();
  }, [query, attempt, loadPage]);

  return {
    data: matched?.response?.data || [],
    pagination: matched?.response?.pagination || emptyPagination,
    loading: !matched,
    error: Boolean(matched?.error),
    retry: () => setAttempt((previous) => previous + 1),
  };
}
