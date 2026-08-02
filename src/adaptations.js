/** Curated cross-media adaptation map. */

/** @returns {{ title: string, medium: string, provider: string }[]} */
export function searchCurated(query, medium, limit = 8) {
  const q = normalizeTitle(query);
  if (!q || q.length < 2) return [];
  const out = [];
  const seen = new Set();
  function add(title, med) {
    if (medium && med !== medium) return;
    const key = normalizeTitle(title) + '|' + med;
    if (seen.has(key)) return;
    if (!(normalizeTitle(title).includes(q) || q.includes(normalizeTitle(title)))) return;
    seen.add(key);
    out.push({ title, medium: med, provider: 'curated', id: key });
  }
  for (const e of ADAPTATIONS) {
    for (const t of e.titles) add(t, e.medium);
    for (const link of e.links) add(link.title, link.medium);
  }
  return out.slice(0, limit);
}

export function normalizeTitle(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titlesMatch(a, b) {
  const x = normalizeTitle(a);
  const y = normalizeTitle(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // short aliases (BB, ST…) only exact — avoid "gibberish".includes("bb")
  if (x.length < 4 || y.length < 4) return false;
  return x.includes(y) || y.includes(x);
}

/** @returns {{ title: string, medium: string, match_type: string, reason_tr: string }[]} */
export function findAdaptations(sourceTitle, sourceMedium, targetMedium) {
  const hits = ADAPTATIONS.filter((e) => e.titles.some((t) => titlesMatch(t, sourceTitle)));
  const preferred = hits.filter((e) => e.medium === sourceMedium);
  const pool = preferred.length ? preferred : hits;
  const out = [];
  const seen = new Set();
  for (const e of pool) {
    for (const link of e.links) {
      if (link.medium !== targetMedium) continue;
      const key = normalizeTitle(link.title) + '|' + link.medium;
      if (seen.has(key)) continue;
      if (titlesMatch(link.title, sourceTitle) && link.medium === sourceMedium) continue;
      seen.add(key);
      out.push({ ...link });
      if (out.length >= 7) return out;
    }
  }
  return out;
}

const L = (title, medium, match_type, reason_tr) => ({ title, medium, match_type, reason_tr });

const ADAPTATIONS = [
  {
    titles: [
      'The Lord of the Rings',
      'Lord of the Rings',
      'Yüzüklerin Efendisi',
      'The Fellowship of the Ring',
      'Yüzük Kardeşliği',
    ],
    medium: 'book',
    links: [
      L(
        'The Lord of the Rings: The Fellowship of the Ring',
        'film',
        'adaptation',
        'Tolkien’in Orta Dünya’sı; Jackson’ın üçlemesi buradan açılıyor.',
      ),
    ],
  },
  {
    titles: [
      'The Lord of the Rings: The Fellowship of the Ring',
      'The Fellowship of the Ring',
      'Yüzüklerin Efendisi: Yüzük Kardeşliği',
      'Lord of the Rings',
      'Yüzüklerin Efendisi',
    ],
    medium: 'film',
    links: [
      L('The Lord of the Rings', 'book', 'adaptation', 'Filmin kökü: üç ciltlik destanın ilk halkası.'),
    ],
  },
  {
    titles: ['Blade Runner', 'Bıçak Sırtı'],
    medium: 'film',
    links: [
      L(
        'Do Androids Dream of Electric Sheep?',
        'book',
        'adaptation',
        'Dick’in romanı; yağmurlu Los Angeles buradan doğdu.',
      ),
    ],
  },
  {
    titles: [
      'Do Androids Dream of Electric Sheep?',
      'Do Androids Dream of Electric Sheep',
      'Androidler Elektrikli Koyun Düşler mi',
    ],
    medium: 'book',
    links: [L('Blade Runner', 'film', 'adaptation', 'Romanın sinema yüzü; replicant’lar ve neon gece.')],
  },
  {
    titles: ['The Witcher', 'Witcher', 'The Witcher 3', 'Cadı', 'The Last Wish', 'Son Dilek'],
    medium: 'book',
    links: [L('The Witcher', 'series', 'adaptation', 'Geralt’ın dünyası; kitaplar ve oyunlar diziye aktı.')],
  },
  {
    titles: ['The Witcher', 'Witcher', 'Cadı'],
    medium: 'series',
    links: [L('The Witcher', 'book', 'adaptation', 'Dizinin omurgası Sapkowski’nin öyküleri.')],
  },
  {
    titles: ['Pride and Prejudice', 'Pride & Prejudice', 'Aşk ve Gurur', 'Gurur ve Önyargı'],
    medium: 'book',
    links: [
      L('Pride & Prejudice', 'film', 'adaptation', 'Austen’ın baloları ve yanlış anlamaları perdeye indi.'),
    ],
  },
  {
    titles: ['Pride & Prejudice', 'Pride and Prejudice', 'Aşk ve Gurur'],
    medium: 'film',
    links: [L('Pride and Prejudice', 'book', 'adaptation', 'Elizabeth ve Darcy’nin asıl evi: roman.')],
  },
  {
    titles: ['Cowboy Bebop'],
    medium: 'series',
    links: [
      L(
        'Cowboy Bebop: The Movie',
        'film',
        'same_universe',
        'Aynı mürettebat, aynı caz; tek bir sinema macerası.',
      ),
    ],
  },
  {
    titles: ["Cowboy Bebop: The Movie", "Cowboy Bebop: Knockin' on Heaven's Door", 'Cowboy Bebop'],
    medium: 'film',
    links: [L('Cowboy Bebop', 'series', 'same_universe', 'Filmin geldiği yer: 26 bölümlük efsane anime.')],
  },
  {
    titles: ['Arrival', 'Geliş'],
    medium: 'film',
    links: [
      L('Story of Your Life', 'book', 'adaptation', 'Chiang’ın öyküsü; dil ve zamanın düğümü buradan.'),
    ],
  },
  {
    titles: ['Story of Your Life', 'Hayatının Öyküsü'],
    medium: 'book',
    links: [L('Arrival', 'film', 'adaptation', 'Öykünün perde hali; heptapod’lar ve anı.')],
  },
  {
    titles: ['The Last of Us'],
    medium: 'book',
    links: [
      L('The Last of Us', 'series', 'adaptation', 'Oyunun duygusu diziye taşındı; Joel ve Ellie yolu.'),
    ],
  },
  {
    titles: ['The Last of Us'],
    medium: 'series',
    links: [
      L('The Last of Us', 'book', 'adaptation', 'Dizi, oyunun hikâyesini ekrana taşıyor.'),
    ],
  },
  {
    titles: ['Dune', 'Dune: Part One', 'Dune Part Two', 'Kumul'],
    medium: 'film',
    links: [L('Dune', 'book', 'adaptation', 'Filmin kaynağı: Arrakis’in epik romanı.')],
  },
  {
    titles: ['Dune', 'Arrakis', 'Kumul'],
    medium: 'book',
    links: [
      L('Dune', 'film', 'adaptation', 'Herbert’ın çölü; baharat, evler ve kehanet.'),
      L('Foundation', 'series', 'worldbuilding_kin', 'İmparatorluk, kehanet ve büyük ölçekli siyaset.'),
      L('The Expanse', 'series', 'thematic_sibling', 'Kaynak kıtlığı, sınıf, koloniler.'),
    ],
  },
  {
    titles: ['Fight Club', 'Dövüş Kulübü'],
    medium: 'film',
    links: [L('Fight Club', 'book', 'adaptation', 'Palahniuk’un romanı; sabun, öfke ve çift benlik.')],
  },
  {
    titles: ['Fight Club', 'Dövüş Kulübü'],
    medium: 'book',
    links: [L('Fight Club', 'film', 'adaptation', 'Romanın kült sinema uyarlaması.')],
  },
  {
    titles: ['The Hunger Games', 'Hunger Games', 'Açlık Oyunları'],
    medium: 'book',
    links: [L('The Hunger Games', 'film', 'adaptation', 'Katniss’in arenası; kitap panayırdan perdeye.')],
  },
  {
    titles: ['The Hunger Games', 'Açlık Oyunları'],
    medium: 'film',
    links: [L('The Hunger Games', 'book', 'adaptation', 'Üçlemenin ilk cildi; oyunların yazılı hali.')],
  },
  {
    titles: ["The Handmaid's Tale", "Handmaid's Tale", 'Damızlık Kızın Öyküsü'],
    medium: 'book',
    links: [
      L("The Handmaid's Tale", 'series', 'adaptation', 'Atwood’un distopyası; kırmızı pelerinler ekranda.'),
    ],
  },
  {
    titles: ["The Handmaid's Tale", 'Damızlık Kızın Öyküsü'],
    medium: 'series',
    links: [L("The Handmaid's Tale", 'book', 'adaptation', 'Dizinin kökü: Gilead’ın romanı.')],
  },
  {
    titles: ['Black Mirror', 'Kara Ayna'],
    medium: 'series',
    links: [
      L(
        'Exhalation',
        'book',
        'thematic_sibling',
        'Chiang’ın öyküleri; teknoloji ve vicdanın sessiz kıvrımları.',
      ),
      L(
        'The Circle',
        'book',
        'utopia_dystopia_adjacent',
        'Şeffaflık cenneti mi, panoptik cehennem mi — aynı gerilim.',
      ),
      L('Klara and the Sun', 'book', 'thematic_sibling', 'Yapay bir bakış; insanlık ve sevgi sınavı.'),
    ],
  },
  {
    titles: ['Spirited Away', 'Sen to Chihiro no Kamikakushi', 'Ruhların Kaçışı'],
    medium: 'film',
    links: [
      L('Princess Mononoke', 'film', 'same_creator', 'Miyazaki yine; orman ruhları ve insan hırsı.'),
      L(
        "Howl's Moving Castle",
        'book',
        'worldbuilding_kin',
        'Jones’un romanı; büyülü kale ve başka bir Ghibli bağı.',
      ),
      L("Pan's Labyrinth", 'film', 'tonal_sibling', 'Çocuk gözü, karanlık masal; eşiklerin ötesi.'),
    ],
  },
  {
    titles: ['Inception', 'Başlangıç'],
    medium: 'film',
    links: [
      L('Paprika', 'film', 'creator_influence', 'Rüya içinde rüya; Kon’un zihin labirenti — Nolan hattı.'),
      L('Primer', 'film', 'structure_sibling', 'Zaman düğümü, düşük bütçe; aklını zorlayan yapı.'),
      L(
        'Eternal Sunshine of the Spotless Mind',
        'film',
        'tonal_sibling',
        'Bellek silme, aşk ve zihnin kırılgan odaları.',
      ),
      L('Ubik', 'book', 'thematic_sibling', 'Gerçeklik katmanları; Dick’in zihin kırılması.'),
      L('The Lathe of Heaven', 'book', 'thematic_sibling', 'Rüyalar dünyayı yeniden yazar.'),
    ],
  },
  {
    titles: ['Interstellar', 'Yıldızlararası'],
    medium: 'film',
    links: [
      L('Contact', 'film', 'thematic_sibling', 'Uzay, bilim ve insan ölçeği.'),
      L("Anathem", 'book', 'thematic_sibling', 'Zaman, kozmos ve düşünce manastırları.'),
      L('The Three-Body Problem', 'book', 'worldbuilding_kin', 'Büyük ölçekli bilimkurgu; fizik ve kader.'),
    ],
  },
  {
    titles: ['The Matrix', 'Matrix', 'Matris'],
    medium: 'film',
    links: [
      L('Dark City', 'film', 'tonal_sibling', 'Simüle dünya, uyanış, noir bilimkurgu.'),
      L('Neuromancer', 'book', 'creator_influence', 'Siberuzayın klasik romanı; Matrix’in köklerinden.'),
      L('Westworld', 'series', 'thematic_sibling', 'Simülasyon, özgür irade, uyanan bilinç.'),
    ],
  },
  {
    titles: ['Breaking Bad'],
    medium: 'series',
    links: [
      L('Better Call Saul', 'series', 'same_universe', 'Aynı Albuquerque; Saul’un yolu geriye doğru açılıyor.'),
      L('El Camino: A Breaking Bad Movie', 'film', 'same_universe', 'Jesse’nin kaçışı; dizi kapandıktan sonra bir nefes.'),
      L('Ozark', 'series', 'thematic_sibling', 'Aile, suç ve yavaş zehirlenme — benzer gerilim.'),
      L('No Country for Old Men', 'book', 'tonal_sibling', 'Kader, şiddet ve ahlaki boşluk; soğuk bir Amerika.'),
    ],
  },
  {
    titles: ['Stranger Things', 'Tuhaf İşler'],
    medium: 'series',
    links: [
      L('IT', 'book', 'thematic_sibling', 'Küçük kasaba, çocuklar ve alttan gelen korku.'),
      L('Super 8', 'film', 'tonal_sibling', '80’ler, bisiklet, gizli kayıt — Spielberg kokusu.'),
      L('Dark', 'series', 'structure_sibling', 'Zaman düğümü, kasaba sırları; daha karanlık bir labirent.'),
    ],
  },
  {
    titles: ['Harry Potter', "Harry Potter and the Philosopher's Stone", 'Harry Potter ve Felsefe Taşı'],
    medium: 'book',
    links: [
      L("Harry Potter and the Philosopher's Stone", 'film', 'adaptation', 'Büyülü dünyanın perde kapısı.'),
      L('The Magicians', 'series', 'thematic_sibling', 'Büyü okulu, ama daha kırık ve yetişkin.'),
      L('His Dark Materials', 'series', 'worldbuilding_kin', 'Paralel dünyalar, kader ve isyan.'),
    ],
  },
  {
    titles: ['1984', 'Nineteen Eighty-Four', 'Bin Dokuz Yüz Seksen Dört'],
    medium: 'book',
    links: [
      L('Fahrenheit 451', 'book', 'utopia_dystopia_adjacent', 'Kitaplar yanıyor; düşünce yine yasak.'),
      L('Brave New World', 'book', 'utopia_dystopia_adjacent', 'Başka bir distopya; kontrolün tatlı yüzü.'),
      L("The Handmaid's Tale", 'series', 'utopia_dystopia_adjacent', 'Beden, dil ve iktidar; yakın bir korku.'),
      L('Brazil', 'film', 'tonal_sibling', 'Bürokratik kabus; absürt ve boğucu.'),
    ],
  },
  {
    titles: ['Sherlock', 'Sherlock Holmes'],
    medium: 'series',
    links: [
      L('A Study in Scarlet', 'book', 'adaptation', 'Holmes’un yazılı kökü; ilk dava.'),
      L('Elementary', 'series', 'thematic_sibling', 'Modern Holmes; başka bir şehir, aynı zihin.'),
      L('Mindhunter', 'series', 'tonal_sibling', 'Zihin okuma, soğuk analiz, av ve avcı.'),
    ],
  },
  {
    titles: ['Parasite', 'Gisaengchung', 'Parazit'],
    medium: 'film',
    links: [
      L('Snowpiercer', 'film', 'same_creator', 'Bong Joon-ho yine; sınıf, kapalı sistem, isyan.'),
      L('Burning', 'film', 'tonal_sibling', 'Kore gerilimi; zenginle yoksulun sessiz çarpışması.'),
      L('Squid Game', 'series', 'thematic_sibling', 'Yoksulluk, oyun ve acımasız merdiven.'),
    ],
  },
  {
    titles: ['Whiplash'],
    medium: 'film',
    links: [
      L('Black Swan', 'film', 'tonal_sibling', 'Mükemmellik saplantısı; sanatın karanlık bedeli.'),
      L('Sound of Metal', 'film', 'tonal_sibling', 'Ritim, kimlik, kayıp — kulak ve ego sınavı.'),
      L("The Queen's Gambit", 'series', 'thematic_sibling', 'Dahi, disiplin ve yıkıcı hırs.'),
    ],
  },
  {
    titles: ['Severance', 'Kopuş'],
    medium: 'series',
    links: [
      L('The Truman Show', 'film', 'thematic_sibling', 'Hayatın bölünmesi; sahne mi, hapishane mi.'),
      L('Eternal Sunshine of the Spotless Mind', 'film', 'tonal_sibling', 'Bellek bölünmesi; kimlik hangi tarafta.'),
      L('Brave New World', 'book', 'utopia_dystopia_adjacent', 'Mutlu kölelik; iş ve benlik ayrılmış dünya.'),
    ],
  },
  {
    titles: ['The Bear'],
    medium: 'series',
    links: [
      L('Kitchen Confidential', 'book', 'thematic_sibling', 'Mutfağın kaos hali; gerçek mutfak dili.'),
      L('Chef', 'film', 'tonal_sibling', 'Yemek, aile ve yeniden başlama.'),
      L('Boiling Point', 'film', 'tonal_sibling', 'Tek plan, baskı, mutfak yangını.'),
    ],
  },
  {
    titles: ['Mad Men'],
    medium: 'series',
    links: [
      L('Revolutionary Road', 'book', 'tonal_sibling', 'Amerikan rüyasının çatlak yüzü.'),
      L('The Apartment', 'film', 'tonal_sibling', 'Ofis, yalnızlık ve ahlak gri bölge.'),
      L('Succession', 'series', 'thematic_sibling', 'İktidar, aile, performans; modern bir taht oyunu.'),
    ],
  },
];
