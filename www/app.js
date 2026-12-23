'use strict';
/* Repo Akışı: GitHub repolarını tam ekran, dikey kaydırarak gezme. */

const UYG = location.hostname === 'appassets.androidplatform.net';   // Android uygulamasının içindeyiz
const $ = s => document.querySelector(s);
const yap = (etiket, sinif, metin) => {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin != null) e.textContent = metin;
  return e;
};
const SVG = 'http://www.w3.org/2000/svg';
const ikon = (ad, sinif = '') => {
  const s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use');
  s.setAttribute('class', 'ik ' + sinif);
  s.setAttribute('aria-hidden', 'true');
  u.setAttribute('href', '#i-' + ad);
  s.append(u);
  return s;
};
const depo = {
  al(k, v) { try { const j = localStorage.getItem(k); return j == null ? v : JSON.parse(j); } catch { return v; } },
  yaz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* yer yoksa bu oturumla sınırlı kalır */ } },
};
const rast = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const lograst = (a, b) => Math.round(Math.exp(Math.log(a) + Math.random() * (Math.log(b) - Math.log(a))));
const sec = d => d[rast(0, d.length - 1)];
const sessiz = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Durum ---------- */

const akis = $('#akis');
let mod = depo.al('mod', 'karisik');
let filtre = depo.al('filtre', { dil: '', konu: '', kelime: '' });
let gorulen = new Set(depo.al('gorulen', []));
let kayitli = depo.al('kayitli', []);
let ilgi = depo.al('ilgi', { dil: {}, konu: {} });
let kuyruk = [];
let kartlar = [];
let kuyruktaki = new Set();   // bu oturumda akışa giren repolar
let aktif = null;
let nesil = 0;                // mod ya da filtre değişince artar, eski yanıtlar düşer
let imlec = {};               // kaynakların kaldığı yer
let yedek = {};               // kaynaklardan gelip henüz akışa girmeyenler
let engel = {};               // şimdilik yanıt vermeyen ya da biten kaynaklar

const KONULAR = {
  'Yapay zekâ': ['llm', 'ai', 'machine-learning', 'deep-learning', 'ai-agents', 'rag', 'generative-ai', 'computer-vision'],
  'Oyun': ['game', 'gamedev', 'game-engine', 'godot', 'emulator', 'unity'],
  'Android': ['android', 'android-app', 'jetpack-compose', 'material-design'],
  'Web': ['frontend', 'react', 'vue', 'css', 'nextjs', 'svelte', 'webapp'],
  'Terminal': ['cli', 'terminal', 'tui', 'command-line', 'shell'],
  'Kendi sunucunda': ['self-hosted', 'selfhosted', 'homelab', 'docker-compose'],
  'Güvenlik': ['security', 'cybersecurity', 'pentesting', 'osint', 'privacy'],
  'Veri': ['database', 'data-visualization', 'data-science', 'analytics', 'postgresql'],
  'Öğrenme': ['tutorial', 'education', 'learning', 'roadmap', 'interview'],
  'Tasarım': ['design', 'ui', 'icons', 'design-system', 'ui-components', 'animation'],
  'Otomasyon': ['automation', 'workflow', 'web-scraping', 'home-assistant', 'bot'],
  'Donanım': ['hardware', 'arduino', 'raspberry-pi', 'esp32', 'robotics', '3d-printing'],
  'Ses ve video': ['audio', 'music', 'video', 'ffmpeg', 'music-player', 'video-editing'],
  'Masaüstü': ['desktop-app', 'macos', 'windows', 'linux-app', 'electron', 'tauri'],
};
const DILLER = ['Python', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'Java', 'Kotlin', 'Swift', 'C', 'C++', 'C#', 'PHP', 'Ruby', 'Dart', 'Lua', 'Zig', 'Shell', 'HTML', 'CSS', 'Jupyter Notebook'];

/* ---------- Yazım ---------- */

const kisa = new Intl.NumberFormat('tr', { notation: 'compact', maximumFractionDigits: 1 });
const goreli = new Intl.RelativeTimeFormat('tr', { numeric: 'auto' });
function once(tarih) {
  const g = Math.round((new Date(tarih) - Date.now()) / 864e5);
  if (g > -1) return 'bugün';
  if (g > -30) return goreli.format(g, 'day');
  if (g > -365) return goreli.format(Math.round(g / 30.4), 'month');
  return goreli.format(Math.round(g / 365), 'year');
}
function yas(tarih) {
  const d = new Date(tarih), g = Math.max(0, Math.floor((Date.now() - d) / 864e5));
  if (g < 1) return 'bugün açıldı';
  if (g <= 120) return g + ' günlük';
  const y = d.getFullYear();
  const ek = ['', 'den', 'den', 'ten', 'ten', 'ten', 'dan', 'den', 'den', 'dan'][y % 10] || (y % 100 === 20 ? 'den' : 'dan');
  return y + "'" + ek + ' beri';
}

/* ---------- Renk: her repo kendi avatarının rengini getirir ---------- */

const dogrusal = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const egri = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
function oklch(r, g, b) {
  r = dogrusal(r); g = dogrusal(g); b = dogrusal(b);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}
function rgb(L, C, h) {
  for (; ; C *= .94) {
    const a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
    const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
    const s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    const d = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
      -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    if (C < .004 || d.every(v => v > -.0005 && v < 1.0005)) return d.map(v => Math.round(egri(Math.min(1, Math.max(0, v)))));
  }
}
/* Orta tonlarda ne siyah ne beyaz yazı rahat okunur; parlaklığı iki yana iter. */
function zemin(L, C, h) {
  if (L > .48 && L < .7) L = L < .58 ? .48 : .7;
  const d = rgb(Math.min(.88, Math.max(.3, L)), C < .02 ? C : Math.min(.18, Math.max(.07, C)), h);
  const Y = .2126 * dogrusal(d[0]) + .7152 * dogrusal(d[1]) + .0722 * dogrusal(d[2]);
  return { renk: `rgb(${d.join(',')})`, yazi: Y > .1791 ? '#000' : '#fff' };
}
const altiliden = x => { const n = parseInt(x.slice(1), 16); return oklch(n >> 16, n >> 8 & 255, n & 255); };
const dilRengi = dil => DIL_RENK[dil] && DIL_RENK[dil].length === 7 ? zemin(...altiliden(DIL_RENK[dil])) : { renk: '#c9ced6', yazi: '#000' };
const boya = (el, z) => { el.style.setProperty('--renk', z.renk); el.style.setProperty('--yazi', z.yazi); };

async function avatarRengi(img) {
  await img.decode();
  const n = 28, t = document.createElement('canvas');
  t.width = t.height = n;
  const c = t.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0, n, n);
  const p = c.getImageData(0, 0, n, n).data, kova = Array.from({ length: 18 }, () => [0, 0, 0, 0, 0]);
  let dolu = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 200) continue;
    dolu++;
    const [L, C, h] = oklch(p[i], p[i + 1], p[i + 2]);
    if (C < .05 || L < .15 || L > .97) continue;
    const k = kova[Math.min(17, Math.floor((h + Math.PI) / (2 * Math.PI) * 18))];
    k[0] += C; k[1] += L * C; k[2] += C * C; k[3] += Math.cos(h) * C; k[4] += Math.sin(h) * C;
    k.adet = (k.adet || 0) + 1;
  }
  const k = kova.reduce((a, b) => b[0] > a[0] ? b : a);
  if (!dolu || !k[0] || k.adet / dolu < .05) return null;
  return zemin(k[1] / k[0], k[2] / k[0], Math.atan2(k[4], k[3]));
}

/* ---------- GitHub ---------- */

/* Girişsiz arama dakikada 10 istekle sınırlı. Kalan hakkı GitHub'ın yanıtı söyler; aynı arama 10 dakika saklanır. */
const istekler = [];
const sakliArama = new Map();
let aramaAcilis = 0;
async function ara(q, sayfa = 1, sirala = 'stars') {
  const simdi = Date.now();
  let u = 'https://api.github.com/search/repositories?per_page=30&page=' + sayfa + '&q=' + encodeURIComponent(q.replace(/\s+/g, ' ').trim());
  if (sirala) u += '&sort=' + sirala + '&order=desc';
  const eski = sakliArama.get(u);
  if (eski && simdi - eski.t < 6e5) return eski.d;
  if (aramaAcilis > simdi) throw { tur: 'yavas', bekle: aramaAcilis - simdi };
  while (istekler.length && simdi - istekler[0] > 6e4) istekler.shift();
  istekler.push(simdi);
  let r;
  try { r = await fetch(u, { headers: { Accept: 'application/vnd.github+json' } }); } catch { throw { tur: 'ag' }; }
  const bas = k => r.headers.get(k);
  const bekle = +bas('retry-after'), sifir = +bas('x-ratelimit-reset');
  const acilis = Math.min(62e3, Math.max(3e3, bekle ? bekle * 1000 : sifir ? sifir * 1000 - Date.now() + 1000 : 6e4));
  if (r.status === 403 || r.status === 429) { aramaAcilis = Date.now() + acilis; throw { tur: 'yavas', bekle: acilis }; }
  if (bas('x-ratelimit-remaining') === '0') aramaAcilis = Date.now() + acilis;
  if (r.status === 422) return { total_count: 0, items: [] };
  if (!r.ok) throw { tur: 'sunucu' };
  let d;
  try { d = await r.json(); } catch { throw { tur: 'ag' }; }
  sakliArama.set(u, { t: simdi, d });
  if (sakliArama.size > 40) sakliArama.delete(sakliArama.keys().next().value);
  return d;
}

const gun = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const suzgecVar = () => !!(filtre.dil || filtre.konu || filtre.kelime);
function suzgec(konu) {
  const p = ['archived:false'];
  if (filtre.dil) p.push(`language:"${filtre.dil}"`);
  if (filtre.kelime) p.push(filtre.kelime.replace(/[":<>]/g, ' '));
  else if (konu || filtre.konu) p.push('topic:' + (konu || (KONULAR[filtre.konu] ? sec(KONULAR[filtre.konu]) : filtre.konu)));
  return ' ' + p.join(' ');
}
const sonSayfa = {};
async function rastgele(ad, q, ust, sirala = 'stars', ilk = 0) {
  const oku = async n => {
    const d = await ara(q, rast(1, Math.max(1, Math.min(ust, n))), sirala);
    sonSayfa[ad] = Math.min(33, Math.ceil(d.total_count / 30));
    return d;
  };
  const d = await oku(sonSayfa[ad] || ilk || (suzgecVar() ? 2 : ust));
  return d.items.length || !d.total_count ? d.items : (await oku(sonSayfa[ad])).items;
}

const KAYNAK = {
  /* Son haftaların en çok yıldız toplayanları, sırayla */
  async yeni() {
    const c = imlec.yeni || (imlec.yeni = { basamak: 0, sayfa: 1 }), B = [10, 30, 90, 240, 500];
    const d = await ara(`created:>${gun(B[c.basamak])} stars:>${suzgecVar() ? 10 : 100}` + suzgec(), c.sayfa);
    if (d.items.length < 30 || c.sayfa >= 6) { c.basamak++; c.sayfa = 1; c.bitti = c.basamak >= B.length; } else c.sayfa++;
    return d.items;
  },
  aylar: () => rastgele('aylar', `created:${gun(330)}..${gun(30)} stars:>${suzgecVar() ? 40 : 1200}` + suzgec(), 14),
  /* En çok yıldızlılar, yukarıdan aşağı */
  async efsane() {
    const ad = 'efsane:' + JSON.stringify(filtre), c = imlec.efsane || (imlec.efsane = depo.al(ad, { sayfa: 1, tavan: 0 }));
    const d = await ara((c.tavan ? `stars:200..${c.tavan}` : 'stars:>200') + suzgec(), c.sayfa);
    const son = d.items[d.items.length - 1];
    if (!son || (d.items.length < 30 && c.sayfa < 33)) c.bitti = true;
    else if (c.sayfa >= 33) { c.tavan = son.stargazers_count; c.sayfa = 1; } else c.sayfa++;
    depo.yaz(ad, c);
    return d.items;
  },
  klasik: () => rastgele('klasik', `stars:>${suzgecVar() ? 1500 : 25000}` + suzgec(), 33),
  orta() { const a = lograst(2000, 22000); return rastgele('orta' + a, `stars:${a}..${Math.round(a * (suzgecVar() ? 2 : 1.1))} pushed:>${gun(60)}` + suzgec(), 3, ''); },
  cevher() { const a = lograst(150, 1800); return rastgele('cevher' + a, `stars:${a}..${Math.round(a * (suzgecVar() ? 2.2 : 1.12))} pushed:>${gun(45)}` + suzgec(), 4, ''); },
  /* Filtre açıkken eşleşenlerin tamamını dolaşır; çok yıldızlı sayfalar öne gelir */
  async suzgecli() {
    const c = imlec.suzgecli || (imlec.suzgecli = { sayfa: {} });
    const hepsi = filtre.kelime || !filtre.konu ? [''] : KONULAR[filtre.konu] || [filtre.konu];
    const k = sec(hepsi.filter(x => !c.sayfa[x] || c.sayfa[x].length)), l = c.sayfa[k];
    const n = l ? l.splice(Math.floor(l.length * Math.random() ** 2), 1)[0] : 1;
    const d = await ara((mod === 'cevher' ? 'stars:20..1500' : 'stars:>20') + suzgec(k), n);
    if (!l) c.sayfa[k] = Array.from({ length: Math.min(33, Math.ceil(d.total_count / 30)) - 1 }, (_, i) => i + 2);
    c.bitti = hepsi.every(x => c.sayfa[x] && !c.sayfa[x].length);
    return d.items;
  },
};
const dolu = k => !!(yedek[k] && yedek[k].length);
const sonDakika = () => istekler.filter(t => Date.now() - t < 6e4).length;
const getir = k => k.startsWith('sana ') ? rastgele(k, `${k.slice(5)} stars:>150 pushed:>${gun(200)} archived:false`, 8, 'stars', 1) : KAYNAK[k]();

/* Öğrenilenler: 1,5 puanı geçen en iyi 8 konu ve 3 puanı geçen en iyi 3 dil. Her biri ayrı bir kaynak olur. */
function ilgiler() {
  const en = (o, az, n) => Object.entries(o).filter(x => x[1] >= az).sort((a, b) => b[1] - a[1]).slice(0, n);
  return [...en(ilgi.konu, 1.5, 8).map(x => ['sana topic:' + x[0], x[1]]), ...en(ilgi.dil, 3, 3).map(x => [`sana language:"${x[0]}"`, x[1] / 2])];
}
const agirlikli = l => { let x = Math.random() * l.reduce((a, i) => a + i[1], 0); return (l.find(i => (x -= i[1]) < 0) || l[0] || [])[0]; };
const olur = k => dolu(k) || !(tukendi(k) || engel[k] > Date.now());

let ilgiArandi = false;       // her dolduruşta en çok bir yeni ilgi araması
function karisikSec() {
  /* Eldekiler yetiyorsa yeni arama yapma: dakikada 10 hakkın yarısı sekme ve filtre değiştirmeye kalsın */
  const tut = l => { l = l.filter(x => olur(x[0])); const h = l.filter(x => dolu(x[0])); return h.length > (sonDakika() < 3 && !suzgecVar() ? 2 : 0) ? h : l; };
  if (suzgecVar()) return agirlikli(tut([['yeni', 2], ['suzgecli', 4]]));
  const sana = ilgiler().filter(x => olur(x[0]));
  if (!ilgiArandi && sonDakika() < 5) {
    const k = agirlikli(sana);
    if (k && !dolu(k)) { ilgiArandi = true; return k; }
  }
  const s = sana.filter(x => dolu(x[0]));
  const k = agirlikli([...tut([['yeni', 4], ['aylar', 3], ['klasik', 2], ['orta', 3]]), ...(s.length ? [['sana', 5]] : [])]);
  return k === 'sana' ? agirlikli(s) : k;
}
const tukendi = k => !!(imlec[k] && imlec[k].bitti && !dolu(k));

/* Sahte yıldızlı hile/korsan repoları ve yetişkin içerik akışa girmesin */
const ISTENMEYEN = /\b(cheats?|aimbot|wallhack|triggerbot|(game|roblox|valorant|fortnite|cs2|csgo|gta|free)[- ]?(hacks?|cheats?|robux)|(roblox|script)[- ]?executor|hwid|spoofer|keygen|cracked|pre-?activated|nulled|warez|(wallet|crypto|nft)[- ]?(drainer|stealer)|nsfw|porn|hentai|e-?hentai|xxx|onlyfans)\b/i;
const emojile = t => t.replace(/:([a-z0-9_+-]+):/g, (x, k) => EMOJI[k] || x);
const kirp = r => ({
  id: r.id, ad: r.full_name, isim: r.name, sahip: r.owner.login, avatar: r.owner.avatar_url, acik: emojile(r.description).slice(0, 600),
  yildiz: r.stargazers_count, dallar: r.forks_count, dal: r.default_branch, dil: r.language || '', konu: (r.topics || []).slice(0, 12), acilis: r.created_at, itis: r.pushed_at,
});
const puan = r => r.konu.reduce((a, k) => a + (ilgi.konu[k] || 0), 0) + (ilgi.dil[r.dil] || 0) * .5;
function ele(ham) {
  const cikti = [];
  for (const h of ham) {
    if (!h || !h.owner || !h.description || gorulen.has(h.id) || kuyruktaki.has(h.id)) continue;
    if (ISTENMEYEN.test(h.name + ' ' + h.description + ' ' + (h.topics || []).join(' '))) continue;
    if (h.stargazers_count > 300 && h.forks_count < h.stargazers_count * .004) continue;
    const r = kirp(h);
    if (puan(r) < -5) continue;
    kuyruktaki.add(r.id);
    cikti.push(r);
  }
  return cikti;
}
/* Rastgele, ama ilgi alanına girenler biraz önde */
const sirala = d => d.map(r => [puan(r) * .3 + Math.random() * 3, r]).sort((a, b) => b[0] - a[0]).map(x => x[1]);

let dolan = -1, sorun = null, sonHata = null, tekrar = 0;
async function doldur() {
  if (dolan === nesil) return;
  const n = dolan = nesil;
  sorun = null;
  ilgiArandi = false;
  clearTimeout(tekrar);
  durumCiz();
  try {
    if (mod === 'karisik' && !kartlar.length && !kuyruk.length) {        // ilk açılış
      const iki = suzgecVar() ? ['suzgecli'] : ['yeni', agirlikli(ilgiler()) || sec(['klasik', 'orta'])];
      const c = await Promise.allSettled(iki.map(k => getir(k)));
      if (n !== nesil) return;
      c.forEach((x, i) => { if (x.value) yedek[iki[i]] = sirala(ele(x.value)); });
      if (c.every(x => x.reason)) throw c[0].reason;
    }
    for (let bos = 0; kuyruk.length < 14; ) {
      const k = mod === 'karisik' ? karisikSec() : mod === 'cevher' && suzgecVar() ? 'suzgecli' : mod;
      if (!k || tukendi(k)) {
        const g = Object.keys(engel).filter(x => !x.startsWith('sana ') && engel[x] > Date.now()).map(x => engel[x]);
        if (g.length) throw sonHata && sonHata.tur === 'ag' ? sonHata : { tur: 'yavas', bekle: Math.min(6e4, Math.max(1e3, Math.min(...g) - Date.now())) };
        sorun = { tur: 'bitti' };
        break;
      }
      if (!dolu(k)) {
        let ham;
        try { ham = await getir(k); } catch (e) {
          if (n !== nesil) return;
          if (mod !== 'karisik' || !Object.keys(yedek).some(dolu)) throw e;
          sonHata = e;
          engel[k] = Date.now() + (e && e.bekle || 3e4);                // elde repo varken durma, öbür kaynaklardan sürdür
          continue;
        }
        if (n !== nesil) return;
        yedek[k] = ele(ham);
        if (mod === 'karisik' || mod === 'cevher') yedek[k] = sirala(yedek[k]);
        if (!yedek[k].length) { if (k.startsWith('sana ')) engel[k] = Date.now() + 6e5; if (++bos >= 7) throw { tur: 'yavas', bekle: 25e3 }; continue; }
      }
      for (const r of yedek[k].splice(0, mod === 'karisik' ? rast(2, 4) : 30)) { r.kay = k; kuyruk.push(r); }   // karışıkta kaynaklar iç içe geçsin
      uzat();
    }
  } catch (e) {
    if (n !== nesil) return;
    sorun = e && e.tur ? e : { tur: 'sunucu' };
    if (!(e && e.tur)) console.error(e);
    if (sorun.tur === 'yavas') { sorun.bitis = Date.now() + sorun.bekle; tekrar = setTimeout(doldur, sorun.bekle); }
  } finally {
    if (dolan === n) dolan = -1;
    if (n === nesil) { uzat(); durumCiz(); sakla(); }
  }
}
/* Yeni bir şey öğrenilince bekleyen sırayı bozup puana göre yeniden kurar; ilk iki repo yerinde kalır */
function tazele() {
  if (mod !== 'karisik' || suzgecVar() || dolan === nesil) return;
  for (const r of kuyruk.splice(2).reverse()) (yedek[r.kay || 'orta'] || (yedek[r.kay || 'orta'] = [])).unshift(r);
  for (const k in yedek) yedek[k] = sirala(yedek[k].filter(r => puan(r) >= -5));
  doldur();
}
function sakla() { if (mod === 'karisik' && !suzgecVar()) depo.yaz('kuyruk', kuyruk.slice(0, 20)); }

/* ---------- README ---------- */

const okunan = new Map();
const cozucu = new TextDecoder();
let hamSinir = 0;   // raw.githubusercontent.com kısa sürede çok istek alınca durur; o arada jsDelivr kullanılır
const hamAdres = (repo, yol) => `https://raw.githubusercontent.com/${repo.ad}/HEAD/${yol}`;
const cdnAdres = (repo, yol) => `https://cdn.jsdelivr.net/gh/${repo.ad}@${encodeURIComponent(repo.dal || 'main')}/${yol}`;
async function dosya(repo, yol) {          // metin, yoksa null, ulaşılamazsa undefined
  for (const kim of hamSinir > Date.now() ? ['cdn', 'ham'] : ['ham', 'cdn']) {
    let c;
    try { c = await fetch(kim === 'ham' ? hamAdres(repo, yol) : cdnAdres(repo, yol)); } catch { continue; }
    if (c.ok) return c.text();
    if (c.status === 404) return null;
    if (kim === 'ham' && (c.status === 429 || c.status === 403)) hamSinir = Date.now() + 6e5;
  }
}
function okut(repo) {
  if (okunan.has(repo.id)) return okunan.get(repo.id);
  const is = (async () => {
    const m = await dosya(repo, 'README.md');
    if (m != null) return { ad: 'README.md', metin: m.slice(0, 4e5) };
    /* Adı farklıysa doğrusunu GitHub söyler */
    const c = await fetch(`https://api.github.com/repos/${repo.ad}/readme`, { headers: { Accept: 'application/vnd.github+json' } });
    if (c.status === 404) return null;
    if (c.ok) { const j = await c.json(); return { ad: j.path, metin: cozucu.decode(Uint8Array.from(atob(j.content.replace(/\s/g, '')), x => x.charCodeAt(0))).slice(0, 4e5) }; }
    for (const ad of ['readme.md', 'README.rst', 'Readme.md', 'README']) { const t = await dosya(repo, ad); if (t != null) return { ad, metin: t.slice(0, 4e5) }; }
    throw new Error('README ' + c.status);
  })();
  okunan.set(repo.id, is);
  is.catch(() => okunan.delete(repo.id));
  if (okunan.size > 14) okunan.delete(okunan.keys().next().value);
  return is;
}

const ROZET = /shields\.io|badgen\.net|\bbadges?\b|badge\.(svg|png)|forthebadge|travis-ci|circleci|codecov|coveralls|appveyor|\/workflows\/|snyk\.io|codacy|codeclimate|sonarcloud|gitpod\.io|colab-badge|deploy.*button|button\.svg|opencollective|contrib\.rocks|contributors-img|star-history|repobeats|visitor|hits\.|komarev|ko-?fi|buymeacoffee|producthunt|trendshift|deepwiki|discord(app)?\.com\/api|vercel\.com\/button/i;
const VARLIK = /^https:\/\/github\.com\/(user-attachments\/assets\/|[^/]+\/[^/]+\/assets\/)[\w/-]+$|\.(mp4|webm|mov)(\?.*)?$/i;

function belge(oku, repo, kart) {
  const kutu = document.createDocumentFragment();
  let m = oku.metin.replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  if (kart && m.length > 22000) m = m.slice(0, m.lastIndexOf('\n', 22000));
  if (/(^|\/)README$|\.rst$/i.test(oku.ad)) { kutu.append(yap('pre', 'duz', m)); return kutu; }

  const ham = marked.parse(m, { gfm: true }).replace(/<input[^>]*type="checkbox"[^>]*>/g, x => /checked/.test(x) ? '☑ ' : '☐ ');
  const temiz = DOMPurify.sanitize(ham, {
    ADD_TAGS: ['video', 'source', 'picture'],
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'audio', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style', 'class', 'id', 'name', 'autoplay', 'controls', 'background'],
  });
  const d = new DOMParser().parseFromString(temiz, 'text/html'), g = d.body;   // görüntüler henüz yüklenmez
  const klasor = oku.ad.includes('/') ? oku.ad.slice(0, oku.ad.lastIndexOf('/') + 1) : '';
  const adres = (u, kok) => {
    if (!u) return null;
    u = u.trim();
    const kokten = u[0] === '/' && u[1] !== '/';
    try {
      const x = new URL(kokten ? u.slice(1) : u, kok + (kokten ? '' : klasor));
      if (x.protocol === 'http:') x.protocol = 'https:';
      return x.protocol === 'https:' ? x : null;
    } catch { return null; }
  };
  const gorsel = u => {
    if (/^data:image\//i.test(u || '')) return u;
    const x = adres(u, `https://raw.githubusercontent.com/${repo.ad}/HEAD/`);
    if (!x) return null;
    if (x.hostname === 'github.com') x.pathname = x.pathname.replace(/^(\/[^/]+\/[^/]+)\/blob\//, '$1/raw/');
    if (x.hostname === 'raw.githubusercontent.com' && /\.svg$/i.test(x.pathname)) x.search = '?sanitize=true';
    return x.href;
  };
  const koyu = document.documentElement.dataset.tema === 'koyu';

  for (const p of g.querySelectorAll('picture')) {
    const i = p.querySelector('img') || d.createElement('img');
    const s = [...p.querySelectorAll('source')].find(x => (x.media || x.getAttribute('media') || '').includes(koyu ? 'dark' : 'light'));
    if (s && s.getAttribute('srcset')) i.setAttribute('src', s.getAttribute('srcset').trim().split(/[\s,]+/)[0]);
    p.replaceWith(i);
  }
  for (const i of g.querySelectorAll('img')) {
    const ham = i.getAttribute('src') || '';
    const u = gorsel(ham);
    if (!u || ham.endsWith(koyu ? '#gh-light-mode-only' : '#gh-dark-mode-only') || (kart && ROZET.test(ham))) { i.remove(); continue; }
    i.src = u;
    i.removeAttribute('srcset');
    i.loading = 'lazy';
    i.decoding = 'async';
    i.referrerPolicy = 'no-referrer';
    if (kart && i.getAttribute('height') && +i.getAttribute('height') <= 28) i.remove();
  }
  const filmYap = u => {
    const v = d.createElement('video');
    v.src = u;
    for (const a of ['muted', 'loop', 'playsinline']) v.setAttribute(a, '');
    v.setAttribute('preload', 'metadata');
    if (!kart) v.setAttribute('controls', '');
    return v;
  };
  for (const v of g.querySelectorAll('video')) {
    const u = gorsel(v.getAttribute('src') || (v.querySelector('source') || v).getAttribute('src'));
    u ? v.replaceWith(filmYap(u)) : v.remove();
  }
  for (const a of g.querySelectorAll('a')) {
    const h = a.getAttribute('href') || '';
    if (VARLIK.test(h) && a.textContent.trim() === h) { a.replaceWith(filmYap(h)); continue; }
    if (h[0] === '#') { kart ? a.removeAttribute('href') : 0; continue; }
    const x = adres(h, `https://github.com/${repo.ad}/blob/HEAD/`);
    if (x && !kart) a.href = x.href; else a.removeAttribute('href');
  }
  const y = d.createTreeWalker(g, NodeFilter.SHOW_TEXT);
  for (let t; (t = y.nextNode());) {
    if (t.data.includes(':') && !t.parentElement.closest('pre,code')) t.data = emojile(t.data);
  }
  for (const q of g.querySelectorAll('blockquote')) {
    const p = q.querySelector('p'), t = p && p.firstChild;
    const e = t && t.nodeType === 3 && t.data.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
    if (e) { t.data = t.data.slice(e[0].length); const b = d.createElement('b'); b.textContent = e[1][0].toUpperCase() + e[1].slice(1).toLowerCase() + ': '; p.prepend(b); }
  }
  for (const t of g.querySelectorAll('table')) { const k = d.createElement('div'); k.className = 'tablo'; t.replaceWith(k); k.append(t); }
  if (kart) {
    for (let i = 0; i < 3; i++) for (const e of g.querySelectorAll('a,p,h1,h2,h3,li,ul,sub,span,b,strong,em,center,td,tr,div'))
      if (!e.textContent.trim() && !e.querySelector('img,video,hr')) e.remove();
    while (g.firstElementChild && /^(BR|HR)$/.test(g.firstElementChild.tagName)) g.firstElementChild.remove();
  } else {
    const var_ = {};
    for (const h of g.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const k = h.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
      h.id = 'b-' + k + (var_[k] ? '-' + var_[k] : '');
      var_[k] = (var_[k] || 0) + 1;
    }
  }
  while (g.firstChild) kutu.append(document.adoptNode(g.firstChild));
  for (const v of kutu.querySelectorAll('video')) v.muted = true;
  return kutu;
}
/* Yüklenemeyen ya da rozet boyundaki görseller yer kaplamasın */
function gorselGozle(el, kart) {
  el.addEventListener('error', e => {
    const m = e.target;
    if (m.tagName === 'VIDEO') { const i = yap('img'); i.src = m.src; i.referrerPolicy = 'no-referrer'; m.replaceWith(i); }
    else if (m.tagName === 'IMG') {
      const x = /^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/HEAD\/([^?]+)/.exec(m.src);
      if (x && !m.dataset.iki) { m.dataset.iki = 1; m.src = cdnAdres({ ad: x[1], dal: el.dataset.dal }, x[2]); } else m.remove();
    }
  }, true);
  if (kart) el.addEventListener('load', e => { const m = e.target; if (m.tagName === 'IMG' && m.naturalHeight <= 40 && m.naturalWidth <= 280) m.remove(); }, true);
}

/* ---------- Film: README kart açıkken kendi kendine akar ---------- */

class Film {
  constructor(k) {
    this.k = k; this.rulo = k.el.querySelector('.rulo'); this.pencere = k.el.querySelector('.film');
    this.cubuk = k.el.querySelector('.cubuk'); this.y = 0; this.durdu = false; this.iz = [];
    this.goz = new ResizeObserver(() => { clearTimeout(this.b); this.b = setTimeout(() => this.kur(), 90); });
    this.goz.observe(this.rulo); this.goz.observe(this.pencere);
    this.surukle();
  }
  /* Baştaki bekleme, sabit hız, ekrana gelen görsellerde kısa duraklama */
  kur() {
    const y0 = this.yer(), caliyor = this.oynuyor;
    this.iptal();
    const h = this.pencere.clientHeight, D = this.D = Math.max(0, this.rulo.offsetHeight - h);
    if (D < 12 || !this.rulo.childElementCount) { this.cubuk.hidden = true; return; }
    this.cubuk.hidden = false;
    const duraklar = [];
    for (const m of this.rulo.querySelectorAll('img,video')) {
      const e = m.offsetHeight;
      if (e < 110) continue;
      let ust = 0; for (let n = m; n && n !== this.rulo; n = n.offsetParent) ust += n.offsetTop;
      const c = Math.round(Math.min(D, ust + e / 2 - h / 2));
      const sure = m.tagName === 'VIDEO' || /\.gif(\?|$)/i.test(m.src) ? 5200 : 2400;
      if (c > 40 && (!duraklar.length || c - duraklar[duraklar.length - 1][0] > 60)) duraklar.push([c, sure]);
    }
    const iz = this.iz = [[0, 0], [2200, 0]];
    let t = 2200, y = 0;
    for (const [c, s] of [...duraklar, [D, 2600]]) {
      if (c > y) { t += (c - y) / 36 * 1000; iz.push([t, y = c]); }
      iz.push([t += s, y]);
    }
    this.T = t;
    const ayar = { duration: t, iterations: Infinity };
    this.a = this.rulo.animate(iz.map(([z, v]) => ({ offset: z / t, transform: `translate3d(0,${-v}px,0)` })), ayar);
    this.c = this.cubuk.firstElementChild.animate(iz.map(([z, v]) => ({ offset: z / t, transform: `scaleX(${v / D})` })), ayar);
    this.a.pause(); this.c.pause();
    this.git(Math.min(y0, D));
    if (caliyor) this.oynat();
  }
  an(y) { for (let i = 1; i < this.iz.length; i++) { const [t0, y0] = this.iz[i - 1], [t1, y1] = this.iz[i]; if (y <= y1 && y1 > y0) return t0 + (t1 - t0) * (y - y0) / (y1 - y0); } return 0; }
  yer() { if (!this.a) return this.y; const t = (this.a.currentTime || 0) % this.T; for (let i = 1; i < this.iz.length; i++) { const [t0, y0] = this.iz[i - 1], [t1, y1] = this.iz[i]; if (t <= t1) return y0 + (y1 - y0) * (t1 > t0 ? (t - t0) / (t1 - t0) : 0); } return 0; }
  git(y) { if (this.a) this.a.currentTime = this.c.currentTime = y > 0 ? this.an(y) : 0; }
  oynat() { this.oynuyor = true; if (this.a && !this.durdu && !sessiz.matches) { this.a.play(); this.c.play(); } if (!this.durdu) for (const v of this.rulo.querySelectorAll('video')) v.play().catch(() => {}); }
  beklet() { this.oynuyor = false; if (this.a) { this.a.pause(); this.c.pause(); } for (const v of this.rulo.querySelectorAll('video')) v.pause(); }
  degistir() {
    this.durdu = !this.durdu;
    const d = this.k.el.querySelector('.dur');
    d.hidden = !this.durdu;
    if (!d.firstChild) d.append(ikon('oynat'));
    if (this.durdu) { this.beklet(); this.oynuyor = true; } else this.oynat();
  }
  iptal() { if (this.a) { this.y = this.yer(); this.a.cancel(); this.c.cancel(); this.a = this.c = null; } }
  surukle() {
    const c = this.cubuk;
    const tasi = e => { const r = c.getBoundingClientRect(); this.git(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * this.D); };
    c.addEventListener('pointerdown', e => { if (!this.a) return; c.setPointerCapture(e.pointerId); c.classList.add('tut'); this.a.pause(); this.c.pause(); tasi(e); });
    c.addEventListener('pointermove', e => { if (c.classList.contains('tut')) tasi(e); });
    const birak = () => { if (c.classList.contains('tut')) { c.classList.remove('tut'); if (this.oynuyor) this.oynat(); } };
    c.addEventListener('pointerup', birak); c.addEventListener('pointercancel', birak);
  }
  yik() { this.goz.disconnect(); clearTimeout(this.b); this.beklet(); this.iptal(); this.y = 0; }
}

/* ---------- Kartlar ---------- */

/* Ad satırı: yazı tipinin genişlik ekseniyle satıra tam oturur */
const olcer = yap('span'); olcer.id = 'olcer';
{ const o = yap('div'); o.id = 'olcu'; o.append(olcer); document.body.append(o); }
function sigdir(el, metin) {
  const W = (akis.clientWidth >= 700 ? 640 : akis.clientWidth) - 37;
  olcer.textContent = metin;
  const g = [62, 100, 125].map(e => { olcer.style.fontStretch = e + '%'; return olcer.getBoundingClientRect().width / 100; });
  const EN = innerHeight < 680 ? 46 : 58;
  let b = Math.min(EN, W / g[0]), genis = 62;
  const iki = b < 31;
  if (iki) b = 33;
  else { const t = W / b; genis = t >= g[2] ? 125 : t >= g[1] ? 100 + 25 * (t - g[1]) / (g[2] - g[1]) : 62 + 38 * Math.max(0, t - g[0]) / (g[1] - g[0]); }
  el.classList.toggle('iki', iki);
  el.textContent = iki ? metin.replace(/([-_.])/g, '$1\u200b') : metin;
  el.style.fontSize = b.toFixed(1) + 'px';
  el.style.fontStretch = genis.toFixed(1) + '%';
}

const IKON = { oku: 'belge', paylas: 'paylas', github: 'disari', azalt: 'azalt' };
function kartYap(repo) {
  const el = document.importNode($('#t-kart').content.firstElementChild, true), k = { el, repo };
  el._k = k;
  const q = s => el.querySelector(s);
  el.setAttribute('aria-label', repo.ad);
  boya(el, dilRengi(repo.dil));
  const av = q('.sahip img');
  av.crossOrigin = 'anonymous';
  av.src = repo.avatar + (repo.avatar.includes('?') ? '&' : '?') + 's=72';
  avatarRengi(av).then(z => z && boya(el, z)).catch(() => {});
  q('.kim').textContent = repo.sahip;
  q('.yas').textContent = yas(repo.acilis);
  sigdir(q('.ad'), repo.isim);
  q('.aciklama').textContent = repo.acik;
  q('.aciklama').onclick = e => e.currentTarget.classList.toggle('ac');
  const s = (ik, metin, soz) => { const x = yap('span'); if (ik) x.append(ikon(ik, ik === 'yildiz' ? 'dolu' : '')); x.append(metin); if (soz) x.setAttribute('aria-label', metin + ' ' + soz); return x; };
  q('.sayilar').append(s('yildiz', kisa.format(repo.yildiz), 'yıldız'), s('dal', kisa.format(repo.dallar), 'fork'));
  if (repo.dil) q('.sayilar').append(s('', repo.dil));
  q('.sayilar').append(s('', once(repo.itis) + ' güncellendi'));
  for (const t of repo.konu.slice(0, 6)) { const b = yap('button', '', '#' + t); b.type = 'button'; b.onclick = () => suz({ dil: '', konu: t, kelime: '' }); q('.konular').append(b); }
  for (const b of el.querySelectorAll('[data-is]')) { b.prepend(ikon(IKON[b.dataset.is] || 'yildiz')); b.onclick = () => ISLER[b.dataset.is](k); }
  k.kaydetDugme = q('.kaydet');
  kaydetCiz(k);
  let son = 0, z = 0;
  q('.film').addEventListener('click', e => {
    const t = Date.now();
    if (t - son < 300) { clearTimeout(z); son = 0; if (!kayitliMi(repo)) ISLER.kaydet(k); patla(k, e); return; }
    son = t;
    z = setTimeout(() => k.film && k.film.degistir(), 300);
  });
  return k;
}
function patla(k, e) {
  if (sessiz.matches) return;
  const p = yap('div', 'patla'), r = k.el.getBoundingClientRect();
  p.style.left = e.clientX - r.left + 'px'; p.style.top = e.clientY - r.top + 'px';
  p.append(ikon('yildiz'));
  k.el.append(p);
  p.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: .45 }, { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 620, easing: 'ease-out' }).onfinish = () => p.remove();
}

function hazirla(k) {
  if (k.hazir) return k.hazir;
  const rulo = k.el.querySelector('.rulo');
  k.film = new Film(k);
  if (!k.gozlu) { gorselGozle(rulo, true); k.gozlu = true; rulo.dataset.dal = k.repo.dal || 'main'; }
  const film = k.film;
  return k.hazir = okut(k.repo).then(o => {
    if (k.film !== film) return;
    const b = o && belge(o, k.repo, true);
    rulo.replaceChildren(b && b.childNodes.length ? b : yap('p', 'bos', 'Bu reponun README dosyası yok.'));
    film.kur();
  }).catch(() => { if (k.film === film) { rulo.replaceChildren(yap('p', 'bos', 'README yüklenemedi.')); k.hazir = null; } });
}
function bosalt(k) {
  if (!k.film) return;
  k.film.yik(); k.film = null; k.hazir = null;
  k.el.querySelector('.rulo').replaceChildren();
  k.el.querySelector('.dur').hidden = true;
}

const durum = (() => {
  const el = document.importNode($('#t-durum').content.firstElementChild, true), k = { el };
  el._k = k; akis.append(el);
  return k;
})();
let sayac = 0;
function durumCiz() {
  clearInterval(sayac);
  const ad = durum.el.querySelector('.ad'), p = durum.el.querySelector('.aciklama'), b = durum.el.querySelector('.buyuk');
  const yaz = (a, m, d, is) => { ad.textContent = a; p.textContent = m; b.hidden = !d; b.textContent = d || ''; b.onclick = is || null; };
  const t = sorun && sorun.tur;
  if (!t) yaz('Repolar geliyor', "GitHub'dan yeni repolar getiriliyor.");
  else if (t === 'ag') yaz('Bağlantı yok', 'İnternete bağlanınca kaldığın yerden devam edersin.', 'Tekrar dene', doldur);
  else if (t === 'sunucu') yaz('GitHub yanıt vermedi', 'Sorun genelde kısa sürer.', 'Tekrar dene', doldur);
  else if (t === 'yavas') {
    const c = () => yaz('Kısa mola', `GitHub dakikada sınırlı sayıda aramaya izin veriyor. ${Math.max(1, Math.ceil((sorun.bitis - Date.now()) / 1000))} saniye sonra kendiliğinden devam edecek.`);
    c(); sayac = setInterval(() => sorun && sorun.tur === 'yavas' ? c() : clearInterval(sayac), 1000);
  } else if (suzgecVar()) yaz('Hepsi bu kadar', 'Bu filtrede görmediğin repo kalmadı.', 'Filtreyi temizle', () => suz({ dil: '', konu: '', kelime: '' }));
  else yaz('Hepsi bu kadar', 'Bu akışta görmediğin repo kalmadı.', 'Baştan başlat', () => sifirla(false));
}

function uzat() {
  const i = aktif && aktif.repo ? kartlar.indexOf(aktif) : kartlar.length - (kartlar.length ? 1 : 0);
  const durumda = aktif === durum;
  let ilk = null;
  while (kuyruk.length && kartlar.length - i < 6) {
    const k = kartYap(kuyruk.shift());
    kartlar.push(k);
    akis.insertBefore(k.el, durum.el);
    goz.observe(k.el);
    ilk = ilk || k;
  }
  if (ilk && durumda) { akis.scrollTo({ top: ilk.el.offsetTop, behavior: 'instant' }); aktifYap(ilk); }
  if (kartlar.length) ipucuGoster();
}

function aktifYap(k) {
  if (aktif === k) return;
  if (aktif && aktif.repo) ayril(aktif);
  aktif = k;
  if (!k.repo) { if (dolan !== nesil && !sorun) doldur(); return; }
  k.giris = Date.now();
  const i = kartlar.indexOf(k);
  hazirla(k).then(() => { if (aktif === k && k.film) k.film.oynat(); });
  if (kartlar[i + 1]) hazirla(kartlar[i + 1]);
  if (kartlar[i + 2]) okut(kartlar[i + 2].repo).catch(() => {});
  kartlar.forEach((x, j) => { if (j < i - 1 || j > i + 1) bosalt(x); });
  clearTimeout(aktifYap.z);
  aktifYap.z = setTimeout(() => { gor(k.repo); }, 700);
  uzat();
  if (kuyruk.length < 8 && !(sorun && sorun.tur === 'yavas')) doldur();
}
function ayril(k) {
  if (k.film) k.film.beklet();
  const s = (Date.now() - k.giris) / 1000;
  if (s > 15 && s < 600) begen(k.repo, 1);
  if (s > .4) gor(k.repo);
  const h = $('.ipucu'); if (h) { h.remove(); depo.yaz('ipucu', 1); }
}
function gor(r) {
  if (gorulen.has(r.id)) return;
  gorulen.add(r.id);
  if (gorulen.size > 6000) gorulen = new Set([...gorulen].slice(-5000));
  depo.yaz('gorulen', [...gorulen]);
  sakla();
}
const BOS_KONU = /^(hacktoberfest.*|open-?source|free|library|github|project|code|programming|awesome|awesome-list)$/;   // ilgi anlatmayan etiketler
function begen(r, n) {
  for (const k in ilgi.konu) ilgi.konu[k] *= .985;
  for (const k in ilgi.dil) ilgi.dil[k] *= .985;
  for (const t of r.konu.filter(x => !BOS_KONU.test(x)).slice(0, 8)) ilgi.konu[t] = Math.max(-6, Math.min(12, (ilgi.konu[t] || 0) + n));
  if (r.dil) ilgi.dil[r.dil] = Math.max(-6, Math.min(12, (ilgi.dil[r.dil] || 0) + n * .5));
  for (const k in ilgi.konu) if (Math.abs(ilgi.konu[k]) < .2) delete ilgi.konu[k];
  depo.yaz('ilgi', ilgi);
  tazele();
}
function ipucuGoster() {
  if (depo.al('ipucu', 0) || $('.ipucu') || !kartlar[0]) return;
  const d = yap('div', 'ipucu');
  for (const [a, b] of [['Yukarı kaydır', 'sıradaki repo'], ['Dokun', 'durdur, yeniden başlat'], ['İki kez dokun', 'kaydet']]) { const s = yap('div'); s.append(yap('b', '', a + ': '), b); d.append(s); }
  kartlar[0].el.querySelector('.film').append(d);
}

const goz = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && e.intersectionRatio >= .6) aktifYap(e.target._k); }, { root: akis, threshold: [.6] });
goz.observe(durum.el);

/* ---------- Düğmeler ---------- */

const kayitliMi = r => kayitli.some(x => x.id === r.id);
function kaydetCiz(k) {
  const v = kayitliMi(k.repo);
  k.kaydetDugme.classList.toggle('dolu', v);
  k.kaydetDugme.setAttribute('aria-pressed', v);
  k.kaydetDugme.lastElementChild.textContent = v ? 'Kayıtlı' : 'Kaydet';
}
function kaydet(repo) {
  const v = kayitliMi(repo);
  kayitli = v ? kayitli.filter(x => x.id !== repo.id) : [repo, ...kayitli];
  depo.yaz('kayitli', kayitli);
  if (!v) begen(repo, 3);
  for (const k of kartlar) if (k.repo.id === repo.id) kaydetCiz(k);
  bildir(v ? 'Kayıtlardan çıkarıldı' : 'Kaydedildi');
  return !v;
}
let disari = u => { location.href = u; };   // Android tarafı bu gezinmeyi yakalar
function ac(u) { if (UYG) disari(u); else window.open(u, '_blank', 'noopener'); }
function paylas(metin) {
  if (UYG) disari('repoakisi://paylas?metin=' + encodeURIComponent(metin));
  else if (navigator.share) navigator.share({ text: metin }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(metin).then(() => bildir('Kopyalandı'), () => {});
}
const ISLER = {
  kaydet: k => kaydet(k.repo),
  oku: k => okuAc(k.repo),
  paylas: k => paylas(`${k.repo.ad}: ${k.repo.acik}\nhttps://github.com/${k.repo.ad}`),
  github: k => ac('https://github.com/' + k.repo.ad),
  azalt(k) {
    begen(k.repo, -3);
    bildir('Böyleleri daha az çıkacak');
    const s = k.el.nextElementSibling;
    if (s) akis.scrollTo({ top: s.offsetTop, behavior: sessiz.matches ? 'instant' : 'smooth' });
  },
};
let bz = 0;
function bildir(m) { const b = $('#bildirim'); b.textContent = m; b.classList.add('acik'); clearTimeout(bz); bz = setTimeout(() => b.classList.remove('acik'), 1700); }

/* ---------- Sayfalar ---------- */

const yigin = [];
function sayfaAc(s) { if (yigin.includes(s)) return; yigin.push(s); s.style.zIndex = 20 + yigin.length; s.inert = false; s.classList.add('acik'); if (aktif && aktif.film) aktif.film.beklet(); }
function sayfaKapat() {
  const s = yigin.pop();
  if (!s) return false;
  if (document.activeElement) document.activeElement.blur();
  s.classList.remove('acik'); s.inert = true;
  if (s.id === 's-oku') { okuNo++; for (const v of s.querySelectorAll('video')) v.pause(); }
  if (!yigin.length && aktif && aktif.film && !aktif.film.durdu) aktif.film.oynat();
  return true;
}
for (const b of document.querySelectorAll('.kapat')) { b.append(ikon('kapat')); b.onclick = sayfaKapat; }

let okuNo = 0, okuRepo = null;
gorselGozle($('#oku-metin'), false);
async function okuAc(repo) {
  const no = ++okuNo, m = $('#oku-metin');
  okuRepo = repo;
  $('#oku-ad').textContent = repo.ad;
  $('#oku-github').hidden = $('#oku-kaydet').hidden = false;
  okuKaydetCiz();
  m.dataset.dal = repo.dal || 'main';
  m.replaceChildren(yap('p', 'bos', 'README geliyor.'));
  m.parentElement.scrollTop = 0;
  sayfaAc($('#s-oku'));
  begen(repo, 1.5);
  let icerik;
  try { const o = await okut(repo); icerik = o ? belge(o, repo, false) : yap('p', 'bos', 'Bu reponun README dosyası yok.'); }
  catch { icerik = yap('p', 'bos', "README yüklenemedi. İnternetini kontrol edip tekrar dene ya da GitHub'da aç."); }
  if (no === okuNo) m.replaceChildren(icerik);
}
function okuKaydetCiz() { const b = $('#oku-kaydet'), v = kayitliMi(okuRepo); b.replaceChildren(ikon('yildiz'), v ? 'Kayıtlı' : 'Kaydet'); b.classList.toggle('dolu', v); }
$('#oku-kaydet').onclick = () => { kaydet(okuRepo); okuKaydetCiz(); };
$('#oku-github').onclick = () => ac('https://github.com/' + okuRepo.ad);
$('#oku-metin').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  const h = a.getAttribute('href') || '';
  if (h[0] === '#') { let k = h.slice(1); try { k = decodeURIComponent(k); } catch { /* olduğu gibi */ } const b = document.getElementById('b-' + k.toLowerCase()); if (b) b.scrollIntoView(); } else if (/^https:\/\//.test(h)) ac(h);
});

function kayitCiz() {
  const l = $('#kayit-liste');
  l.replaceChildren();
  $('#kayit-paylas').disabled = !kayitli.length;
  if (!kayitli.length) l.append(yap('p', 'bosluk', "Henüz bir şey kaydetmedin. Akışta bir repoya iki kez dokun ya da Kaydet'e bas, burada dursun."));
  for (const r of kayitli) {
    const s = yap('div', 'satir'), a = yap('button'), i = yap('img'), t = yap('span'), x = yap('button', 'simge');
    a.type = x.type = 'button';
    i.src = r.avatar + (r.avatar.includes('?') ? '&' : '?') + 's=96'; i.alt = ''; i.loading = 'lazy';
    t.append(yap('b', '', r.isim), yap('small', '', r.acik), yap('small', '', kisa.format(r.yildiz) + ' yıldız' + (r.dil ? ', ' + r.dil : '')));
    a.append(i, t); a.onclick = () => okuAc(r);
    x.append(ikon('yildiz')); x.setAttribute('aria-label', r.isim + ' kaydını kaldır');
    x.onclick = () => { kaydet(r); kayitCiz(); };
    s.append(a, x); l.append(s);
  }
}
$('#b-kayit').append(ikon('yildiz'));
$('#b-kayit').onclick = () => { kayitCiz(); sayfaAc($('#s-kayit')); };
$('#kayit-paylas').onclick = () => paylas(kayitli.map(r => `${r.ad}: ${r.acik}\nhttps://github.com/${r.ad}`).join('\n\n'));

/* Filtre */
let taslak = { ...filtre };
$('#b-filtre').append(ikon('filtre'));
function secimCiz() {
  for (const [kutu, alan, liste] of [['#f-konu', 'konu', Object.keys(KONULAR)], ['#f-dil', 'dil', DILLER]]) {
    const k = $(kutu);
    k.replaceChildren(...liste.map(ad => {
      const b = yap('button', '', ad); b.type = 'button'; b.setAttribute('aria-pressed', taslak[alan] === ad);
      b.onclick = () => { taslak[alan] = taslak[alan] === ad ? '' : ad; if (alan === 'konu') { taslak.kelime = ''; $('#f-kelime').value = ''; } secimCiz(); };
      return b;
    }));
  }
}
$('#b-filtre').onclick = () => { taslak = { ...filtre }; $('#f-kelime').value = filtre.kelime; secimCiz(); $('#s-filtre .govde').scrollTop = 0; sayfaAc($('#s-filtre')); };
$('#f-kelime').oninput = e => { taslak.kelime = e.target.value.trim(); if (taslak.kelime && taslak.konu) { taslak.konu = ''; secimCiz(); } };
$('#f-kelime').onkeydown = e => { if (e.key === 'Enter') $('#f-uygula').click(); };
$('#f-uygula').onclick = () => { while (sayfaKapat()); suz(taslak); };
$('#f-temizle').onclick = () => { while (sayfaKapat()); suz({ dil: '', konu: '', kelime: '' }); };
$('#f-sifirla').onclick = () => { while (sayfaKapat()); sifirla(true); bildir('Akış sıfırlandı'); };
$('#f-lisans').onclick = async () => {
  const m = $('#oku-metin');
  okuNo++;
  $('#oku-ad').textContent = 'Açık kaynak lisansları';
  $('#oku-github').hidden = $('#oku-kaydet').hidden = true;
  m.replaceChildren(); m.parentElement.scrollTop = 0;
  sayfaAc($('#s-oku'));
  try { m.replaceChildren(yap('pre', 'duz', await (await fetch('lisanslar.txt')).text())); } catch { /* boş kalır */ }
};
const suzgecAdi = () => [filtre.kelime || (filtre.konu && (KONULAR[filtre.konu] ? filtre.konu : '#' + filtre.konu)), filtre.dil].filter(Boolean).join(', ');
$('#etkin').onclick = () => suz({ dil: '', konu: '', kelime: '' });

function ustCiz() {
  for (const b of document.querySelectorAll('[data-mod]')) b.setAttribute('aria-pressed', b.dataset.mod === mod);
  const e = $('#etkin'), a = suzgecAdi();
  e.hidden = !a;
  e.replaceChildren(a, ikon('kapat'));
  e.setAttribute('aria-label', a + ' filtresini kaldır');
  $('#modlar').scrollLeft = 0;
}
for (const b of document.querySelectorAll('[data-mod]')) b.onclick = () => { if (b.dataset.mod !== mod) { mod = b.dataset.mod; depo.yaz('mod', mod); bastan(); } else if (kartlar[0]) akis.scrollTo({ top: 0, behavior: 'smooth' }); };
function suz(f) {
  const degisti = JSON.stringify(f) !== JSON.stringify(filtre);
  filtre = { dil: f.dil, konu: f.konu, kelime: f.kelime };
  depo.yaz('filtre', filtre);
  if (degisti) bastan();
}
function sifirla(hepsi) {
  gorulen = new Set(); depo.yaz('gorulen', []);
  if (hepsi) { ilgi = { dil: {}, konu: {} }; depo.yaz('ilgi', ilgi); }
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('efsane:')) localStorage.removeItem(k); } catch { /* yok */ }
  depo.yaz('kuyruk', []);
  bastan();
}
function bastan() {
  nesil++;
  clearTimeout(tekrar); clearTimeout(aktifYap.z);
  for (const k of kartlar) { bosalt(k); goz.unobserve(k.el); k.el.remove(); }
  kartlar = []; kuyruk = []; kuyruktaki = new Set(); imlec = {}; yedek = {}; engel = {}; sorun = null;
  for (const k in sonSayfa) delete sonSayfa[k];
  aktif = durum;
  akis.scrollTop = 0;
  ustCiz();
  durumCiz();
  if (mod === 'karisik' && !suzgecVar()) {
    kuyruk = depo.al('kuyruk', []).filter(r => r && r.id && !gorulen.has(r.id));   // açılışta beklemeden göster
    kuyruk.forEach(r => kuyruktaki.add(r.id));
    if (kuyruk.length) uzat();
  }
  doldur();
}

/* ---------- Android ile konuşma ---------- */

function temaKoy(t) {
  if (document.documentElement.dataset.tema === t) return;
  document.documentElement.dataset.tema = t;
}
window.uygulama = {
  kenar(ust, alt, klavye) {
    const s = document.documentElement.style;
    s.setProperty('--ust', ust + 'px'); s.setProperty('--alt', alt + 'px'); s.setProperty('--klavye', klavye + 'px');
  },
  tema: temaKoy,
  geri: () => sayfaKapat(),
};
document.addEventListener('visibilitychange', () => {
  if (!aktif || !aktif.film || yigin.length) return;
  if (document.hidden) aktif.film.beklet(); else { aktif.giris = Date.now(); if (!aktif.film.durdu) aktif.film.oynat(); }
});
addEventListener('online', () => { if (sorun && sorun.tur === 'ag') doldur(); });
let en = innerWidth;
addEventListener('resize', () => { if (innerWidth !== en) { en = innerWidth; for (const k of kartlar) sigdir(k.el.querySelector('.ad'), k.repo.isim); if (aktif && aktif.repo) akis.scrollTo({ top: aktif.el.offsetTop, behavior: 'instant' }); } });

const prm = new URLSearchParams(location.search);
uygulama.kenar(+prm.get('ust') || 0, +prm.get('alt') || 0, 0);
temaKoy(prm.get('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik'));
aktif = durum;
ustCiz();
durumCiz();
Promise.race([document.fonts.load('800 100px Archivo'), new Promise(r => setTimeout(r, 1200))]).then(bastan, bastan);
