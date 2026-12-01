import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/** Keep the loaded key with its value to prevent overwrites during scope changes. */
export function useScopedLocalStorage<T>(key: string | null, fallback: T): [T, Dispatch<SetStateAction<T>>] {
  const read = (scope: string | null): T => {
    if (!scope) return fallback;
    try {
      const raw = localStorage.getItem(scope);
      return raw ? JSON.parse(raw) as T : fallback;
    } catch { return fallback; }
  };
  const [stored, setStored] = useState(() => ({ key, value: read(key) }));
  useEffect(() => {
    if (stored.key !== key) setStored({ key, value: read(key) });
  }, [key, stored.key]);
  useEffect(() => {
    if (!key || stored.key !== key) return;
    try { localStorage.setItem(key, JSON.stringify(stored.value)); } catch { /* Storage may be unavailable. */ }
  }, [key, stored]);
  const value = stored.key === key ? stored.value : read(key);
  const setValue: Dispatch<SetStateAction<T>> = (next) => {
    setStored(previous => {
      const current = previous.key === key ? previous.value : read(key);
      return { key, value: typeof next === "function" ? (next as (value: T) => T)(current) : next };
    });
  };
  return [value, setValue];
}
