"use client";
import { useEffect, useState } from "react";

// Small client-side cache for reference data (cities, sources, roles, menu...).
//
// Lists used to fetch the same record once per row: the Projects page alone
// made over 900 API calls. Identical requests now share one response.
//
// clearApiCache() runs after every save/delete, so changes show immediately.
const TTL_MS = 60 * 1000;
const cache = new Map();

// `path` is relative to NEXT_PUBLIC_API_URL, without a leading slash. (The URL
// already ends in "/"; "api//city" is answered with a redirect, which doubles
// every request.)
export function getCachedJson(path) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.time < TTL_MS) return hit.promise;

  const entry = { time: Date.now() };
  entry.promise = fetch(process.env.NEXT_PUBLIC_API_URL + path)
    .then((response) => {
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return response.json();
    })
    .catch((error) => {
      // Don't keep failures: the next caller tries again
      if (cache.get(path) === entry) cache.delete(path);
      throw error;
    });
  cache.set(path, entry);
  return entry.promise;
}

export function clearApiCache() {
  cache.clear();
}

export function useCachedJson(path, initial = []) {
  const [data, setData] = useState(initial);
  useEffect(() => {
    let cancelled = false;
    getCachedJson(path)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((error) => console.error("Error fetching data:", error));
    return () => {
      cancelled = true;
    };
  }, [path]);
  return data;
}
