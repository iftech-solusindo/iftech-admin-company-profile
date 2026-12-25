"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/request";

/** Loads a GET endpoint, and again every `interval` ms while the tab is visible. */
export function useApi<T>(url: string, interval?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const result = await api<T>(url);
      if (request !== latest.current) return;
      setData(result);
      setError("");
    } catch (problem) {
      if (request !== latest.current) return;
      setError(errorMessage(problem));
    }
    setLoading(false);
  }, [url]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the response arrives
    load();
    if (!interval) return;

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, interval);
    return () => clearInterval(timer);
  }, [load, interval]);

  const reload = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  return { data, setData, error, loading, reload };
}
