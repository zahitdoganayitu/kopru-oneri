/**
 * Cross-media recommendation engine.
 * Curated + Wikidata + Open Library + TMDB cross bridges.
 */

import { findAdaptations, normalizeTitle } from './adaptations.js';

const HARD = new Set(['adaptation', 'same_universe', 'same_creator']);
const SCORE = {
  adaptation: 100,
  same_universe: 90,
  same_creator: 70,
  creator_influence: 55,
  worldbuilding_kin: 45,
  thematic_sibling: 42,
  utopia_dystopia_adjacent: 35,
  structure_sibling: 34,
  tonal_sibling: 30,
};

function confidenceFromType(match_type) {
  if (HARD.has(match_type)) return 'cok_yakin';
  if (SCORE[match_type] >= 35) return 'yakin';
  return 'bir_sans';
}

function dedupeKey(title, medium) {
  return normalizeTitle(title) + '|' + medium;
}

/**
 * @param {{ source: { title: string, medium: string, id?: string, provider?: string }, targetMedium: string, limit?: number }} input
 * @param {{ tmdb?: object, openLibrary?: object, wikidata?: object } | undefined} deps
 */
export async function recommend(input, deps = {}) {
  const title = input?.source?.title?.trim();
  const medium = input?.source?.medium;
  const targetMedium = input?.targetMedium;
  const limit = Math.min(input?.limit ?? 7, 12);

  if (!title || !medium || !targetMedium) {
    return { results: [], error: 'missing_fields' };
  }
  if (!['book', 'film', 'series'].includes(medium) || !['book', 'film', 'series'].includes(targetMedium)) {
    return { results: [], error: 'bad_medium' };
  }

  const seen = new Set();
  const results = [];

  function push(item) {
    if (!item?.title || item.medium !== targetMedium) return;
    const key = dedupeKey(item.title, item.medium);
    if (seen.has(key)) return;
    if (normalizeTitle(item.title) === normalizeTitle(title) && item.medium === medium) return;
    seen.add(key);
    results.push({
      title: item.title,
      medium: item.medium,
      match_type: item.match_type,
      reason: item.reason || item.reason_tr || '',
      confidence: item.confidence || confidenceFromType(item.match_type),
      score: SCORE[item.match_type] ?? 20,
      year: item.year ?? null,
      cover: item.cover ?? null,
      id: item.id ?? null,
      provider: item.provider ?? null,
    });
  }

  // 1) Curated graph
  for (const link of findAdaptations(title, medium, targetMedium)) {
    push(link);
  }

  // 2) Wikidata hard links
  if (deps.wikidata?.adaptations) {
    try {
      const wd = await deps.wikidata.adaptations({ title, medium, targetMedium });
      for (const item of wd || []) push(item);
    } catch {
      /* ignore */
    }
  }

  // 3) TMDB
  // - book → film/series: always (adaptation search)
  // - film → film / series → series: always (similar)
  // - film ↔ series: only if curated/wikidata empty (keyword discover is noisy)
  if (deps.tmdb?.crossMedia && targetMedium !== 'book') {
    const bookToScreen = medium === 'book';
    const sameScreen = medium === targetMedium;
    const crossScreen = medium !== 'book' && medium !== targetMedium;
    const runTmdb = bookToScreen || sameScreen || (crossScreen && results.length === 0);
    if (runTmdb) {
      try {
        const cross = await deps.tmdb.crossMedia({
          title,
          medium,
          targetMedium,
          id: input.source.id,
        });
        for (const item of cross || []) push(item);
      } catch {
        /* ignore */
      }
    }
  }

  // 4) → books soft fill only when empty
  if (deps.openLibrary?.themeBooks && targetMedium === 'book' && results.length === 0) {
    try {
      const themes = await deps.openLibrary.themeBooks({
        title,
        medium,
        id: input.source.id,
        existing: results.map((r) => r.title),
      });
      for (const item of themes || []) push(item);
    } catch {
      /* ignore */
    }
  }

  results.sort((a, b) => {
    const soft = (x) =>
      (SCORE[x.match_type] ?? 20) +
      (x.cover ? 3 : 0) +
      (x.year ? 1 : 0) +
      (HARD.has(x.match_type) ? 5 : 0) -
      (x.match_type === 'tonal_sibling' && x.provider === 'tmdb' ? 4 : 0);
    return soft(b) - soft(a);
  });

  const softCap = 3;
  let softN = 0;
  const sliced = results
    .filter((r) => {
      if (r.match_type === 'tonal_sibling' || r.match_type === 'thematic_sibling') {
        if (++softN > softCap) return false;
      }
      return true;
    })
    .slice(0, limit);

  if (!sliced.length) {
    return { results: [], error: 'not_found' };
  }

  return {
    results: sliced,
    meta: {
      strategy: [
        'curated',
        deps.wikidata ? 'wikidata' : null,
        deps.openLibrary ? 'openlibrary' : null,
        deps.tmdb ? 'tmdb' : null,
      ].filter(Boolean),
    },
  };
}

export { normalizeTitle };
