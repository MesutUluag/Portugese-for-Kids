import { useEffect, useState } from 'react';
import { resolveWikiArticle } from './wikiImagePolicy';

// Module-level cache: term → URL string (or sentinel when Wikipedia has no image)
// Using a sentinel value so we can distinguish "not yet fetched" from "fetched, no image"
const FETCHED_NO_IMAGE = '__NO_IMAGE__';
const cache: Record<string, string | typeof FETCHED_NO_IMAGE> = {};

export function useWikiImage(term: string, category?: string): string | null {
  const keyword = resolveWikiArticle(term, category);

  // Derive stable initial value from cache so we never call setUrl unnecessarily on mount
  const initialUrl = (() => {
    if (!keyword) return null;
    const cached = cache[term];
    if (cached === undefined) return null;
    return cached === FETCHED_NO_IMAGE ? null : cached;
  })();

  const [url, setUrl] = useState<string | null>(initialUrl);

  useEffect(() => {
    if (!keyword) {
      setUrl(null);
      return;
    }

    // Immediately resolve from cache (or reset to null) so callers never see a stale URL
    // from a previous term while the new fetch is in-flight.
    if (term in cache) {
      const resolved = cache[term] === FETCHED_NO_IMAGE ? null : (cache[term] as string);
      setUrl(resolved);
      return;
    }

    // Term not yet cached — reset to null immediately so the consumer shows a loading state
    setUrl(null);

    let cancelled = false;

    fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(keyword)}`,
      { headers: { Accept: 'application/json' } },
    )
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        const imgUrl: string | null = data?.thumbnail?.source ?? null;
        cache[term] = imgUrl ?? FETCHED_NO_IMAGE;
        setUrl(imgUrl);
      })
      .catch(() => {
        if (cancelled) return;
        cache[term] = FETCHED_NO_IMAGE;
        setUrl(null);
      });

    return () => { cancelled = true; };
  }, [term, keyword]);

  return keyword ? url : null;
}
