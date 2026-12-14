import { useEffect, useState } from "react";
import publicService from "../services/publicService";

export default function usePublicDetail(key, loadRecord, trackView) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [terms, setTerms] = useState({});
  const matched = result?.key === key && result.attempt === attempt ? result : null;

  useEffect(() => {
    let current = true;
    publicService.getUIEnumMapping().then((mapping) => {
      if (current) setTerms(mapping);
    }).catch(() => {});
    return () => { current = false; };
  }, []);

  useEffect(() => {
    const request = new AbortController();
    loadRecord(request.signal).then((data) => {
      if (request.signal.aborted) return;
      setResult({ key, attempt, data });
      trackView();
    }).catch((error) => {
      if (request.signal.aborted) return;
      setResult({ key, attempt, error: error.response?.status === 404 ? "missing" : "unavailable" });
    });
    return () => request.abort();
  }, [key, attempt, loadRecord, trackView]);

  return {
    data: matched?.data,
    error: matched?.error,
    loading: !matched,
    terms,
    retry: () => setAttempt((value) => value + 1),
  };
}
