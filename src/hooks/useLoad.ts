import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data when the component opens, and again when `load` changes; earlier data stays until the new data arrives.
 * `load` must be a stable function: defined outside the component, or wrapped in useCallback.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    load().then(
      (d) => live && setData(d),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, failed, retry };
}
