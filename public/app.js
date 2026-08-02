const $ = (sel) => document.querySelector(sel);

const titleEl = $('#title');
const goBtn = $('#go');
const statusEl = $('#status');
const resultsEl = $('#results');
const suggestionsEl = $('#suggestions');

const MEDIUM_TR = { book: 'Kitap', film: 'Film', series: 'Dizi' };
const CONF_TR = {
  cok_yakin: 'Çok yakın',
  yakin: 'Yakın',
  bir_sans: 'Bir şans',
};
const MATCH_TR = {
  adaptation: 'Uyarlama',
  same_universe: 'Aynı evren',
  same_creator: 'Aynı yaratıcı',
  creator_influence: 'Etki hattı',
  thematic_sibling: 'Tema kardeşi',
  tonal_sibling: 'Ton kardeşi',
  structure_sibling: 'Yapı kardeşi',
  utopia_dystopia_adjacent: 'Ütopya–distopya komşusu',
  worldbuilding_kin: 'Dünya kurumu akrabası',
};

function selected(name) {
  return document.querySelector(`input[name="${name}"]:checked`)?.value;
}

function setStatus(msg) {
  statusEl.textContent = msg || '';
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function syncBridge() {
  const from = MEDIUM_TR[selected('sourceMedium')];
  const to = MEDIUM_TR[selected('targetMedium')];
  const bridge = $('#bridge');
  if (!bridge) return;
  bridge.querySelector('.bridge-from').textContent = from;
  bridge.querySelector('.bridge-to').textContent = to;
  bridge.classList.toggle('same', from === to);
}

document
  .querySelectorAll('input[name="sourceMedium"], input[name="targetMedium"]')
  .forEach((el) => el.addEventListener('change', syncBridge));
syncBridge();

let searchTimer;
titleEl.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const q = titleEl.value.trim();
  if (q.length < 2) {
    suggestionsEl.hidden = true;
    suggestionsEl.innerHTML = '';
    return;
  }
  searchTimer = setTimeout(async () => {
    try {
      const medium = selected('sourceMedium');
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&medium=${medium}`);
      const data = await res.json();
      const items = data.results || [];
      if (!items.length) {
        suggestionsEl.hidden = true;
        return;
      }
      suggestionsEl.innerHTML = items
        .slice(0, 6)
        .map(
          (it) =>
            `<li><button type="button" data-title="${escapeHtml(it.title)}" data-id="${escapeHtml(it.id || '')}">${escapeHtml(it.title)}${it.year ? ` · ${it.year}` : ''}</button></li>`,
        )
        .join('');
      suggestionsEl.hidden = false;
    } catch {
      suggestionsEl.hidden = true;
    }
  }, 280);
});

suggestionsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-title]');
  if (!btn) return;
  titleEl.value = btn.dataset.title;
  titleEl.dataset.id = btn.dataset.id || '';
  suggestionsEl.hidden = true;
});

async function runRecommend() {
  const title = titleEl.value.trim();
  if (!title) {
    setStatus('Henüz bir şey yazmadın. Beğendiğin bir başlık yeter.');
    resultsEl.innerHTML = `<p class="empty">Boş köprü. Bir başlık yaz, karşıya geçelim.</p>`;
    return;
  }

  goBtn.disabled = true;
  setStatus('Köprü aranıyor…');
  resultsEl.innerHTML = `<div class="loading" aria-hidden="true"><span class="pulse"></span><span>İzler peşinde</span></div>`;
  suggestionsEl.hidden = true;

  try {
    const res = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: {
          title,
          medium: selected('sourceMedium'),
          id: titleEl.dataset.id || undefined,
          provider: titleEl.dataset.id ? 'tmdb' : undefined,
        },
        targetMedium: selected('targetMedium'),
        limit: 7,
      }),
    });
    const data = await res.json();
    const list = data.results || [];

    if (!list.length) {
      setStatus(
        data.error === 'not_found'
          ? 'Buna yakın bir şey bulamadım. Başlığı biraz değiştir.'
          : 'Şu an öneri gelmedi. Bir daha dene.',
      );
      resultsEl.innerHTML = `<p class="empty">Bu tarafta kimse yok. Başka bir başlık dene.</p>`;
      return;
    }

    setStatus('işte bunlar');
    resultsEl.innerHTML = list
      .map((r) => {
        const conf = CONF_TR[r.confidence] || 'Yakın';
        const match = MATCH_TR[r.match_type] || r.match_type;
        const year = r.year ? `<span class="year">${escapeHtml(String(r.year))}</span>` : '';
        const img = r.cover
          ? `<img class="cover" src="${escapeHtml(r.cover)}" alt="" loading="lazy" width="68" height="102">`
          : '';
        return `<article class="rec">
          ${img}
          <div class="rec-body">
            <p class="reason"><span class="reason-label">Neden · </span>${escapeHtml(r.reason || 'Bağ net değil ama yakın duruyor.')}</p>
            <div class="rec-meta">
              <h2 class="rec-title">${escapeHtml(r.title)}${year ? ` ${year}` : ''}</h2>
              <span class="badge">${MEDIUM_TR[r.medium] || r.medium}</span>
              <span class="badge match-label">${escapeHtml(match)}</span>
              <span class="badge conf-${escapeHtml(r.confidence || 'yakin')}">${escapeHtml(conf)}</span>
            </div>
          </div>
        </article>`;
      })
      .join('');
  } catch {
    setStatus('Şu an öneri gelmedi. Bir daha dene.');
    resultsEl.innerHTML = `<p class="empty">Bu tarafta kimse yok. Başka bir başlık dene.</p>`;
  } finally {
    goBtn.disabled = false;
  }
}

goBtn.addEventListener('click', runRecommend);
titleEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runRecommend();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
