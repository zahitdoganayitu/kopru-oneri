# Köprü — çapraz medya öneri

Beğendiğin kitap / film / diziden aynı dünyaya, tona veya yaratıcıya yakın öneriler.

**Canlı:** https://capraz-oneri.doganaym22.workers.dev  
**Kod:** https://github.com/zahitdoganayitu/kopru-oneri

**Tamamen ücretsiz.** Ücretli LLM yok. Anahtar zorunlu değil (TMDB isteğe bağlı, ücretsiz).

## Kurulum (yerel)

```bash
npm install
npm run dev
```

Aç: `http://127.0.0.1:8787`

Sıfır ayarla çalışır:
- Kurulu uyarlama grafiği (Dune, Blade Runner, Black Mirror…)
- [Open Library](https://openlibrary.org/) (kitap arama / konu)
- [Wikidata](https://www.wikidata.org/) (uyarlama bağları, film arama)

### İsteğe bağlı (ücretsiz)

Film/dizi araması ve “benzer film” için [TMDB](https://www.themoviedb.org/settings/api) ücretsiz Developer anahtarı:

```bash
cp .dev.vars.example .dev.vars
# TMDB_API_KEY=...
```

```bash
npx wrangler secret put TMDB_API_KEY
npm run deploy
```

## Eval

```bash
npm run eval
```

Kapı: ≥10/12 geçiş ve kritik hata = 0.

## Attribution

Film/dizi zenginleştirmesi (opsiyonel) [TMDB](https://www.themoviedb.org/) — TMDB ile onaylı/ortak değil.
Kitap: [Open Library](https://openlibrary.org/). Bağlar: [Wikidata](https://www.wikidata.org/).
