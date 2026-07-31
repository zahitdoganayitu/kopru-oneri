import { recommend } from './recommend.js';
import { createCatalog } from './catalog.js';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          },
        });
      }

      const catalog = createCatalog(env);

      if (url.pathname === '/api/search' && request.method === 'GET') {
        const q = url.searchParams.get('q') || '';
        const medium = url.searchParams.get('medium') || 'film';
        if (q.trim().length < 2) return json({ results: [] });
        if (!['book', 'film', 'series'].includes(medium)) {
          return json({ results: [], error: 'bad_medium' }, 400);
        }
        const results = await catalog.search({ query: q.trim(), medium });
        return json({ results });
      }

      if (url.pathname === '/api/recommend' && request.method === 'POST') {
        let body;
        try {
          body = await request.json();
        } catch {
          return json({ results: [], error: 'bad_json' }, 400);
        }
        const out = await recommend(
          {
            source: body.source,
            targetMedium: body.targetMedium,
            limit: body.limit,
          },
          {
            tmdb: catalog.tmdb,
            wikidata: catalog.wikidata,
            openLibrary: catalog.openLibrary,
          },
        );
        return json(out);
      }

      return json({ error: 'not_found' }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('No assets', { status: 404 });
  },
};
