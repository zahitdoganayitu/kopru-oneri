/** Free catalog: Open Library + Wikidata + TMDB (free key). Cross-media aware. */

import { searchCurated, normalizeTitle } from './adaptations.js';

const TMDB = 'https://api.themoviedb.org/3';
const OL = 'https://openlibrary.org';
const WD = 'https://query.wikidata.org/sparql';
const WD_API = 'https://www.wikidata.org/w/api.php';

const FILM_CLASSES = new Set(['Q11424', 'Q24856', 'Q229390']);
const SERIES_CLASSES = new Set(['Q5398426', 'Q15416']);
const BOOK_CLASSES = new Set(['Q7725634', 'Q47461344', 'Q8261', 'Q571']);

function titlesClose(a, b) {
  const x = normalizeTitle(a);
  const y = normalizeTitle(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const xw = x.split(' ').filter((w) => w.length > 2);
  const yw = y.split(' ').filter((w) => w.length > 2);
  if (!xw.length || !yw.length) return false;
  // single-token source: only near-exact titles
  if (xw.length === 1) {
    return y === xw[0] || y.startsWith(xw[0] + ' ') && yw.length <= 2;
  }
  // multi-token: all source tokens in candidate, candidate not much longer
  if (xw.every((w) => yw.includes(w)) && yw.length <= xw.length + 2) return true;
  const set = new Set(xw);
  const hit = yw.filter((w) => set.has(w)).length;
  return hit >= 2 && hit / xw.length >= 0.75 && yw.length <= xw.length + 3;
}

const BROAD_SUBJECT = new Set([
  'fiction',
  'drama',
  'history',
  'science fiction',
  'fantasy',
  'adventure',
  'comedy',
  'romance',
  'thriller',
  'horror',
  'action',
  'mystery',
  'literature',
  'english',
  'american',
  'novels',
  'film',
  'motion pictures',
  'biography',
  'art history',
  'general',
]);

export function createCatalog(env) {
  const tmdbKey = env.TMDB_API_KEY?.trim() || '';

  async function tmdb(path, params = {}) {
    if (!tmdbKey) return null;
    const url = new URL(TMDB + path);
    url.searchParams.set('api_key', tmdbKey);
    if (params.language == null) params.language = 'tr-TR';
    for (const [k, v] of Object.entries(params)) {
      if (v != null) url.searchParams.set(k, String(v));
    }
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return res.json();
  }

  /** Per-title short summary — never shared boilerplate across results. */
  function summaryReason(sourceTitle, item) {
    const ov = String(item.overview || '').trim().replace(/\s+/g, ' ');
    if (ov.length > 28) {
      let snip = ov.split(/(?<=[.!?…])\s+/)[0] || ov;
      if (snip.length < 28) snip = ov;
      if (snip.length > 155) snip = snip.slice(0, 152).replace(/\s+\S*$/, '') + '…';
      return snip;
    }
    const name = item.title || item.name || 'Bu iş';
    return `${sourceTitle} sevdiysen ${name} yakın durur — benzer tempo ve gerilim.`;
  }

  async function searchTmdb(query, medium) {
    if (!tmdbKey) return [];
    const type = medium === 'series' ? 'tv' : 'movie';
    const data = await tmdb(`/search/${type}`, { query, include_adult: 'false' });
    return (data?.results || []).slice(0, 8).map((r) => ({
      id: String(r.id),
      provider: 'tmdb',
      title: r.title || r.name,
      medium,
      year: (r.release_date || r.first_air_date || '').slice(0, 4) || null,
      cover: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : null,
      overview: r.overview || '',
    }));
  }

  async function searchBooks(query) {
    const url = new URL(OL + '/search.json');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', '8');
    url.searchParams.set('fields', 'key,title,cover_i,first_publish_year,subject,author_name');
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.docs || []).slice(0, 8).map((d) => ({
      id: d.key || d.title,
      provider: 'openlibrary',
      title: d.title,
      medium: 'book',
      year: d.first_publish_year ? String(d.first_publish_year) : null,
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
      subjects: (d.subject || []).filter((s) => typeof s === 'string').slice(0, 12),
    }));
  }

  async function searchWikidata(query, medium) {
    const url = new URL(WD_API);
    url.searchParams.set('action', 'wbsearchentities');
    url.searchParams.set('search', query);
    url.searchParams.set('language', 'en');
    url.searchParams.set('uselang', 'en');
    url.searchParams.set('type', 'item');
    url.searchParams.set('limit', '10');
    url.searchParams.set('format', 'json');
    url.searchParams.set('origin', '*');
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.search || []).map((s) => ({
      id: s.id,
      provider: 'wikidata',
      title: s.label,
      medium,
      year: null,
      cover: null,
      description: s.description || '',
    }));
  }

  function mergeSearch(...lists) {
    const seen = new Set();
    const out = [];
    for (const list of lists) {
      for (const item of list) {
        const key = String(item.title).toLowerCase() + '|' + item.medium;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
        if (out.length >= 8) return out;
      }
    }
    return out;
  }

  async function search({ query, medium }) {
    const local = searchCurated(query, medium);
    if (medium === 'book') return mergeSearch(local, await searchBooks(query));
    const tmdbHits = await searchTmdb(query, medium);
    if (tmdbHits.length) return mergeSearch(local, tmdbHits);
    return mergeSearch(local, await searchWikidata(query, medium));
  }

  async function resolveSourceId({ title, medium, id }) {
    if (id && (medium === 'film' || medium === 'series')) return String(id);
    if (medium === 'book' || !tmdbKey) return null;
    const hits = await searchTmdb(title, medium);
    return hits[0]?.id || null;
  }

  async function getTmdbContext({ title, medium, id }) {
    if (!tmdbKey || medium === 'book') return null;
    const type = medium === 'series' ? 'tv' : 'movie';
    const tmdbId = await resolveSourceId({ title, medium, id });
    if (!tmdbId) return null;
    const [details, kw] = await Promise.all([
      tmdb(`/${type}/${tmdbId}`),
      tmdb(`/${type}/${tmdbId}/keywords`),
    ]);
    const keywords = (kw?.keywords || kw?.results || []).map((k) => k.name).filter(Boolean);
    const keywordIds = (kw?.keywords || kw?.results || []).map((k) => k.id).filter(Boolean);
    const genres = (details?.genres || []).map((g) => g.name).filter(Boolean);
    return { id: tmdbId, type, keywords, keywordIds, genres, title: details?.title || details?.name || title };
  }

  async function similar({ title, medium, targetMedium, id }) {
    if (!tmdbKey) return [];
    const sourceType = medium === 'series' ? 'tv' : 'movie';
    let tmdbId = id;
    if (!tmdbId) {
      const hits = await searchTmdb(title, medium === 'book' ? 'film' : medium);
      if (!hits.length) return [];
      tmdbId = hits[0].id;
    }
    const out = [];
    const targetType = targetMedium === 'series' ? 'tv' : 'movie';

    if (sourceType === targetType) {
      const [rec, sim, details] = await Promise.all([
        tmdb(`/${sourceType}/${tmdbId}/recommendations`),
        tmdb(`/${sourceType}/${tmdbId}/similar`),
        tmdb(`/${sourceType}/${tmdbId}`),
      ]);
      for (const r of [...(rec?.results || []), ...(sim?.results || [])].slice(0, 12)) {
        if ((r.vote_count != null && r.vote_count < 80) || !r.poster_path) continue;
        out.push({
          id: String(r.id),
          provider: 'tmdb',
          title: r.title || r.name,
          medium: targetMedium,
          year: (r.release_date || r.first_air_date || '').slice(0, 4) || null,
          cover: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : null,
          match_type: 'thematic_sibling',
          reason: summaryReason(title, r),
        });
      }
      if (targetMedium === 'film' && details?.belongs_to_collection?.id) {
        const col = await tmdb(`/collection/${details.belongs_to_collection.id}`);
        const colName = details.belongs_to_collection.name || 'seri';
        for (const p of col?.parts || []) {
          if (String(p.id) === String(tmdbId)) continue;
          out.unshift({
            id: String(p.id),
            provider: 'tmdb',
            title: p.title,
            medium: 'film',
            year: (p.release_date || '').slice(0, 4) || null,
            cover: p.poster_path ? `https://image.tmdb.org/t/p/w342${p.poster_path}` : null,
            match_type: 'same_universe',
            reason: `${colName} evreninin devamı; aynı hikâye hattı.`,
          });
        }
      }
      return out;
    }

    // film ↔ series via shared keywords
    const ctx = await getTmdbContext({ title, medium, id: tmdbId });
    const kid = (ctx?.keywordIds || []).slice(0, 4).join('|');
    if (!kid) return out;
    const data = await tmdb(`/discover/${targetType}`, {
      with_keywords: kid,
      sort_by: 'popularity.desc',
      include_adult: 'false',
    });
    for (const r of (data?.results || []).slice(0, 6)) {
      if ((r.vote_count != null && r.vote_count < 80) || !r.poster_path) continue;
      out.push({
        id: String(r.id),
        provider: 'tmdb',
        title: r.title || r.name,
        medium: targetMedium,
        year: (r.release_date || r.first_air_date || '').slice(0, 4) || null,
        cover: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : null,
        match_type: 'tonal_sibling',
        reason: summaryReason(title, r),
      });
    }
    return out;
  }

  /** book → film/series, and screen ↔ screen */
  async function crossMedia({ title, medium, targetMedium, id }) {
    if (!tmdbKey) return [];
    const out = [];

    if (medium === 'book' && (targetMedium === 'film' || targetMedium === 'series')) {
      const hits = await searchTmdb(title, targetMedium);
      for (const h of hits.slice(0, 6)) {
        const hard = titlesClose(h.title, title);
        if (!hard && hits.indexOf(h) > 2) continue;
        out.push({
          ...h,
          match_type: hard ? 'adaptation' : 'thematic_sibling',
          reason: hard
            ? 'Kitabın perde / dizi hali; aynı hikâye, başka biçim.'
            : 'Kitabın ruhuna yakın bir ekran işi; tema örtüşüyor.',
        });
      }
      if (hits[0]) {
        const more = await similar({
          title: hits[0].title,
          medium: targetMedium,
          targetMedium,
          id: hits[0].id,
        });
        for (const m of more.slice(0, 6)) out.push(m);
      }
      return out;
    }

    if (medium !== 'book' && (targetMedium === 'film' || targetMedium === 'series')) {
      return similar({ title, medium, targetMedium, id });
    }

    return out;
  }

  function classOk(ids, targetMedium) {
    if (!ids?.length) return true;
    if (targetMedium === 'book') return ids.some((x) => BOOK_CLASSES.has(x));
    if (targetMedium === 'series') return ids.some((x) => SERIES_CLASSES.has(x));
    if (targetMedium === 'film') return ids.some((x) => FILM_CLASSES.has(x));
    return true;
  }

  async function adaptations({ title, targetMedium }) {
    const esc = title.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const sparql = `
SELECT DISTINCT ?itemLabel ?class WHERE {
  ?src rdfs:label "${esc}"@en.
  { ?item wdt:P144 ?src. } UNION { ?item wdt:P4969 ?src. } UNION { ?src wdt:P144 ?item. } UNION { ?src wdt:P4969 ?item. }
  OPTIONAL { ?item wdt:P31 ?class. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,tr". }
}
LIMIT 20`.trim();
    const url = WD + '?format=json&query=' + encodeURIComponent(sparql);
    const res = await fetch(url, {
      headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'CaprazOneri/1.0 (free; personal)' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const rows = data?.results?.bindings || [];
    const byLabel = new Map();
    for (const row of rows) {
      const label = row.itemLabel?.value;
      if (!label || label === title) continue;
      const classId = row.class?.value?.split('/').pop();
      if (!byLabel.has(label)) byLabel.set(label, []);
      if (classId) byLabel.get(label).push(classId);
    }
    const out = [];
    for (const [label, classes] of byLabel) {
      if (!classOk(classes, targetMedium)) continue;
      out.push({
        title: label,
        medium: targetMedium,
        match_type: 'adaptation',
        reason: 'Kaynağın uyarlaması veya türevi; hikâye bağı net.',
        provider: 'wikidata',
      });
    }
    return out;
  }

  async function olBySubject(sub, skip, out, reason) {
    const url = new URL(OL + '/search.json');
    url.searchParams.set('subject', sub);
    url.searchParams.set('limit', '8');
    url.searchParams.set('fields', 'key,title,cover_i,first_publish_year');
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return;
    const data = await res.json();
    for (const d of data.docs || []) {
      if (!d.title || skip.has(String(d.title).toLowerCase())) continue;
      skip.add(String(d.title).toLowerCase());
      out.push({
        title: d.title,
        medium: 'book',
        match_type: 'tonal_sibling',
        reason,
        provider: 'openlibrary',
        year: d.first_publish_year ? String(d.first_publish_year) : null,
        cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
        id: d.key || d.title,
      });
      if (out.length >= 8) return;
    }
  }

  /** Any source → books via TMDB keywords or OL subjects */
  async function themeBooks({ title, medium, id, existing = [] }) {
    const skip = new Set(existing.map((t) => String(t).toLowerCase()));
    skip.add(String(title).toLowerCase());
    const out = [];
    let subjects = [];

    if (medium === 'film' || medium === 'series') {
      const ctx = await getTmdbContext({ title, medium, id });
      subjects = [...(ctx?.keywords || [])]
        .map((s) => String(s).toLowerCase())
        .filter(
          (s) =>
            s.length > 3 &&
            !BROAD_SUBJECT.has(s) &&
            !['based on novel', 'duringcreditsstinger', 'woman director'].includes(s),
        );
      const same = await searchBooks(title);
      for (const b of same.slice(0, 8)) {
        if (skip.has(String(b.title).toLowerCase())) continue;
        if (!titlesClose(b.title, title)) continue;
        skip.add(String(b.title).toLowerCase());
        out.push({
          ...b,
          match_type: 'adaptation',
          reason: 'Aynı adlı kitap; uyarlamanın yazılı hali.',
        });
      }
    } else {
      const hits = await searchBooks(title);
      subjects = (hits[0]?.subjects || [])
        .map((s) => String(s).toLowerCase())
        .filter((s) => s.length > 3 && !BROAD_SUBJECT.has(s));
      if (!subjects.length && hits[0]?.id?.startsWith('/works/')) {
        try {
          const wr = await fetch(OL + hits[0].id + '.json', { headers: { Accept: 'application/json' } });
          if (wr.ok) {
            const work = await wr.json();
            subjects = (work.subjects || [])
              .map(String)
              .map((s) => s.toLowerCase())
              .filter((s) => s.length > 3 && !BROAD_SUBJECT.has(s))
              .slice(0, 10);
          }
        } catch {
          /* ignore */
        }
      }
    }

    const uniq = [...new Set(subjects)].slice(0, 4);
    for (const sub of uniq) {
      await olBySubject(sub, skip, out, `${sub} üzerinden benzer bir dünya; okuması yakın hissettirir.`);
      if (out.length >= 8) break;
    }
    return out;
  }

  return {
    search,
    tmdb: { similar, crossMedia },
    wikidata: { adaptations },
    openLibrary: { themeBooks },
  };
}
