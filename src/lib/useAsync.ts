import { useCallback, useEffect, useRef, useState } from "react";

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = [], initialData: T | null = null) {
  const [data, setData] = useState<T | null>(initialData);
  const [error, setError] = useState<string | null>(null);
  // Cached content is already usable: don't show a loading state while it refreshes.
  const [loading, setLoading] = useState(initialData === null);
  const errorTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (errorTimeout.current) clearTimeout(errorTimeout.current); }, []);
  const run = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    if (errorTimeout.current) clearTimeout(errorTimeout.current);
    setError(null);
    try { setData(await fn()); } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      errorTimeout.current = setTimeout(() => setError(null), 10000);
    }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  // When a cached snapshot exists, refresh it silently in the background.
  useEffect(() => { void run(initialData === null); }, [run]);
  return { data, error, loading, reload: run };
}
