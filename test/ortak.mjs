/* Uygulamayı telefon boyutunda bir tarayıcıda, taklit GitHub verisiyle çalıştırır. İnternete çıkmaz. */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import sharp from 'sharp';
const WWW = process.env.WWW || path.resolve(import.meta.dirname, '../www');
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
/* test/readme içine örnek README koyarsan (axios.md gibi) onları kullanır, yoksa DEMO yeter */
const README = Object.fromEntries((fs.existsSync(import.meta.dirname + '/readme') ? fs.readdirSync(import.meta.dirname + '/readme') : []).map(f => [f.replace('.md', ''), fs.readFileSync(import.meta.dirname + '/readme/' + f, 'utf8')]).filter(x => x[1].length > 200));
const DEMO = `<p align="center"><img src="docs/logo.png" width="420" alt="logo"></p>\n\n[![CI](https://github.com/a/b/actions/workflows/ci.yml/badge.svg)](https://github.com/a/b) ![npm](https://img.shields.io/npm/v/x)\n\n# Hızlı başlangıç :rocket:\n\n> [!NOTE]\n> Node 20 or newer is required.\n\nA small tool that renders terminal sessions as shareable pages.\n\n![demo](docs/demo.gif)\n\n## Install\n\n\`\`\`sh\nnpm install --global demo-tool\ndemo-tool record session.cast --theme light --width 120\n\`\`\`\n\nhttps://github.com/user-attachments/assets/0a1b2c3d-0000-4000-8000-123456789abc\n\n## Features\n\n- [x] Works offline\n- [ ] Plugins\n- Exports to **SVG**, *GIF* and \`mp4\`\n\n| Option | Default | Meaning |\n|---|---|---|\n| \`--theme\` | dark | Colour theme of the page |\n| \`--width\` | 80 | Terminal columns |\n\n[Contributing](CONTRIBUTING.md) and [jump](#install)\n\n<script>window.KOTU=1</script><img src=x onerror="window.KOTU=2"><a href="javascript:window.KOTU=3">x</a>\n\n` + 'More text about how the recorder stores frames and why the output stays small.\n\n'.repeat(12);
const D = [
  ['vitejs/vite', 'Next generation frontend tooling. It\'s fast!', 'TypeScript', 79000, 7100, ['frontend', 'dev-server', 'build-tool', 'hmr'], '#9135ff', 'vite', 2400],
  ['mrdoob/three.js', 'JavaScript 3D Library.', 'JavaScript', 110000, 36000, ['3d', 'webgl', 'webgpu', 'canvas', 'virtual-reality'], '#111111', 'three', 5700],
  ['axios/axios', 'Promise based HTTP client for the browser and node.js', 'JavaScript', 108000, 11000, ['http-client', 'promise', 'nodejs'], '#5a29e4', 'axios', 4400],
  ['deneme/x', 'Tek harfli isim.', 'Go', 1500, 90, ['cli'], '#00add8', 'demo', 40],
  ['mermaid-js/mermaid', 'Generation of diagrams like flowcharts or sequence diagrams from text in a similar manner as markdown', 'TypeScript', 85000, 8300, ['diagrams', 'markdown', 'flowchart'], '#ff3670', 'mermaid', 4000],
  ['puppeteer/puppeteer', 'JavaScript API for Chrome and Firefox', 'TypeScript', 93000, 9300, ['automation', 'testing', 'web', 'headless-chrome'], '#00d8a2', 'puppeteer', 3000],
  ['some-organization-with-long-name/a-really-long-repository-name-that-does-not-fit-on-one-line', 'A very long description that keeps going so that we can see how three lines get clamped on a small phone and what the card does with the rest of the text when it is tapped by a curious reader who wants to see more.', 'Jupyter Notebook', 2345, 210, ['machine-learning', 'deep-learning', 'computer-vision', 'transformers', 'generative-ai', 'llm'], '#f5c400', 'demo', 12],
  ['socketio/socket.io', 'Realtime application framework (Node.JS server)', 'TypeScript', 62500, 10100, ['websocket', 'realtime', 'nodejs'], '#808080', 'socket.io', 5400],
  ['juliangarnier/anime', 'JavaScript animation engine', 'JavaScript', 66000, 4400, ['animation', 'svg', 'css'], '#ff4b4b', 'animejs', 3500],
  ['hakimel/reveal.js', 'The HTML Presentation Framework', 'JavaScript', 70500, 17000, ['slides', 'presentation'], '#e8c547', 'reveal.js', 5000],
];
const EK = ['terminal-recorder', 'pocket-synth', 'self-hosted-photos', 'awesome-robotics', 'tinygrad-notes', 'e-ink-dashboard', 'chess-engine', 'map-tiles', 'offline-wiki', 'voice-notes', 'retro-console', 'zip', 'weather_station_firmware', 'Design-Tokens', 'query-planner'];
const RENK = ['#d62828', '#2a9d8f', '#e9c46a', '#264653', '#7b2cbf', '#0077b6', '#ff7b00', '#588157', '#c9184a', '#3a5a40', '#8d99ae', '#ffb703', '#4361ee', '#b5179e', '#606c38'];
const DILLER = ['Python', 'TypeScript', 'Rust', 'Go', 'C++', 'Kotlin', 'Swift', null, 'C', 'Shell'];
export const repolar = [];
const GRUP = { gamedev: 'game', 'game-engine': 'game', godot: 'game', emulator: 'game', unity: 'game', 'android-app': 'android', 'jetpack-compose': 'android', 'material-design': 'android', terminal: 'cli', tui: 'cli', 'command-line': 'cli', shell: 'cli' };
const ekle = (tam, acik, dil, y, f, konu, renk, rd, gun) => {
  const [o, n] = tam.split('/');
  repolar.push({ id: 1000 + repolar.length, name: n, full_name: tam, description: acik, language: dil, stargazers_count: y, forks_count: f, topics: konu, _renk: renk, _rd: rd,
    owner: { login: o, avatar_url: `https://avatars.githubusercontent.com/u/${1000 + repolar.length}?v=4` }, created_at: new Date(Date.now() - gun * 864e5).toISOString(), pushed_at: new Date(Date.now() - (repolar.length % 9) * 864e5 * 3).toISOString(), html_url: 'https://github.com/' + tam, default_branch: 'main' });
};
for (const d of D) ekle(...d);
const YILDIZ = i => Math.round(Math.exp(Math.log(120) + (i * 0.6180339887) % 1 * Math.log(500)));
for (let i = 0; i < 6000; i++) ekle(`owner${i}/${EK[i % EK.length]}${i >= EK.length ? '-' + i : ''}`, `Sample project number ${i} that does one thing well.`, DILLER[i % DILLER.length], YILDIZ(i), 30 + Math.round(YILDIZ(i) * .12), [['llm', 'game', 'android', 'cli', 'security', 'music'][i % 6], i % 133 ? 'open-source' : 'nadir-konu'], RENK[i % RENK.length], 'demo', i % 3 ? 5 + (i * 37) % 3000 : 1 + i % 60);
ekle('bad/valorant-aimbot', 'Free Valorant aimbot 2026 undetected', 'C++', 4000, 900, ['cheat'], '#f00', 'demo', 3);
ekle('bad/fake-stars', 'Totally real project', 'Python', 9000, 4, [], '#f00', 'demo', 3);

const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'retry-after, x-ratelimit-reset, x-ratelimit-remaining' };
const resim = async (w, h, renk, yazi) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${renk}"/><circle cx="${w / 2}" cy="${h / 2}" r="${h / 4}" fill="#fff" opacity=".85"/><text x="12" y="${h - 12}" font-size="16" fill="#fff" font-family="sans-serif">${yazi}</text></svg>`)).png().toBuffer();

export async function baslat({ tema = 'acik', en = 412, boy = 892, kenar = [36, 24, 0], ayar = {}, hareket = 'no-preference', depo } = {}) {
  const t = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
  const c = await t.newContext({ viewport: { width: en, height: boy }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', reducedMotion: hareket });
  const p = await c.newPage();
  const gunluk = { hata: [], arama: [], gecis: [], resim: 0 };
  p.on('pageerror', e => gunluk.hata.push('HATA ' + e.message));
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) gunluk.hata.push(m.type() + ' ' + m.text()); });
  await c.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue();
    if (u.host === 'appassets.androidplatform.net') {
      const f = path.join(WWW, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
      return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TUR[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
    }
    if (u.host === 'api.github.com' && u.pathname === '/search/repositories') {
      gunluk.arama.push(u.searchParams.get('q') + ' | s' + u.searchParams.get('page') + ' ' + (u.searchParams.get('sort') || '-'));
      if (ayar.ag) return r.abort('internetdisconnected');
      if (ayar.yavas) return r.fulfill({ status: 403, headers: { ...CORS, 'x-ratelimit-reset': String(Math.ceil(Date.now() / 1000) + 8) }, contentType: 'application/json', body: '{"message":"API rate limit exceeded"}' });
      const an = Date.now(); if (!gunluk.pencere || an > gunluk.pencere + 60e3) { gunluk.pencere = an; gunluk.sayi = 0; }
      const H = { ...CORS, 'x-ratelimit-remaining': String(Math.max(0, 9 - gunluk.sayi)), 'x-ratelimit-reset': String(Math.ceil((gunluk.pencere + 60e3) / 1000)) };
      if (gunluk.sayi++ >= 10) { gunluk.asim = (gunluk.asim || 0) + 1; return r.fulfill({ status: 403, headers: H, contentType: 'application/json', body: '{}' }); }
      if (ayar.bos) return r.fulfill({ headers: CORS, contentType: 'application/json', body: '{"total_count":0,"items":[]}' });
      const q = u.searchParams.get('q'), s = +u.searchParams.get('page'), dl = (q.match(/language:"([^"]+)"/) || [])[1], tp = (q.match(/topic:([\w-]+)/) || [])[1];
      let l = repolar.filter(x => (!dl || x.language === dl) && (!tp || x.topics.includes(GRUP[tp] || tp)));
      if (q.includes('created:>')) l = l.filter(x => x.created_at.slice(0, 10) > q.match(/created:>([\d-]+)/)[1]);
      const m = q.match(/stars:(\d+)\.\.(\d+)/); if (m) l = l.filter(x => x.stargazers_count >= +m[1] && x.stargazers_count <= +m[2]);
      const b = q.match(/stars:>(\d+)/); if (b) l = l.filter(x => x.stargazers_count > +b[1]);
      l = [...l].sort((a, z) => z.stargazers_count - a.stargazers_count);
      await new Promise(z => setTimeout(z, ayar.gecikme || 60));
      return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ total_count: l.length, items: l.slice((s - 1) * 30, s * 30) }) });
    }
    if (u.host === 'cdn.jsdelivr.net') {
      const m = u.pathname.match(/^\/gh\/([^/]+\/[^@]+)@([^/]+)\/(.+)$/), x = m && repolar.find(z => z.full_name === m[1]);
      gunluk.cdn = (gunluk.cdn || 0) + 1;
      if (/\.(png|gif)$/.test(u.pathname)) return r.fulfill({ headers: CORS, contentType: 'image/png', body: await resim(800, 300, '#0a7', 'cdn ' + m[2]) });
      return x && m[3] === 'README.md' && !ayar.readmeYok ? r.fulfill({ headers: CORS, contentType: 'text/plain; charset=utf-8', body: README[x._rd] || DEMO }) : r.fulfill({ status: 404, headers: CORS, body: '' });
    }
    if (u.host === 'api.github.com' && u.pathname.endsWith('/readme')) {
      return ayar.rst ? r.fulfill({ headers: CORS, contentType: 'application/json', body: JSON.stringify({ path: 'README.rst', content: Buffer.from('Başlık\n======\n\nÇok güzel bir proje, şöyle çalışır.\n').toString('base64').replace(/(.{40})/g, '$1\n') }) }) : r.fulfill({ status: 404, headers: CORS, body: '{}' });
    }
    if (u.host === 'raw.githubusercontent.com') {
      if (ayar.hamSinir) return r.fulfill({ status: 429, headers: CORS, body: '' });
      const [, o, n, , ...yol] = u.pathname.split('/'), x = repolar.find(z => z.full_name === o + '/' + n);
      if (/\.(png|gif|jpg|svg)$/.test(u.pathname)) { gunluk.resim++; return r.fulfill({ headers: CORS, contentType: 'image/png', body: await resim(800, /demo/.test(u.pathname) ? 460 : 200, x ? x._renk : '#888', yol.join('/')) }); }
      if (yol.join('/') !== 'README.md' || !x || ayar.readmeYok) return r.fulfill({ status: 404, headers: CORS, body: '404' });
      return r.fulfill({ headers: CORS, contentType: 'text/plain; charset=utf-8', body: README[x._rd] || DEMO });
    }
    if (u.host === 'avatars.githubusercontent.com') {
      const x = repolar.find(z => z.owner.avatar_url.includes('/' + u.pathname.split('/').pop() + '?'));
      return r.fulfill({ headers: CORS, contentType: 'image/png', body: await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><rect width="72" height="72" fill="${x ? x._renk : '#999'}"/><path d="M20 52L36 18l16 34z" fill="#fff"/></svg>`)).png().toBuffer() });
    }
    if (r.request().isNavigationRequest() && r.request().frame() === p.mainFrame()) { gunluk.gecis.push(u.href); return r.abort('aborted'); }
    if (r.request().resourceType() === 'image') { gunluk.resim++; return r.fulfill({ contentType: 'image/png', body: await resim(640, 300, '#6b7280', u.host) }); }
    return r.fulfill({ status: 404, body: '' });
  });
  p.on('request', q => { if (q.url().startsWith('repoakisi:')) gunluk.gecis.push(q.url()); });
  if (depo) await p.addInitScript(d => { for (const k in d) if (localStorage.getItem(k) == null) localStorage.setItem(k, JSON.stringify(d[k])); }, depo);
  await p.goto('https://appassets.androidplatform.net/index.html?tema=' + tema);
  await p.evaluate(k => uygulama.kenar(...k), kenar);
  return { t, p, gunluk, ayar };
}
export const bekle = ms => new Promise(r => setTimeout(r, ms));
export const ok = (a, s, ek = '') => { console.log((s ? 'TAMAM ' : 'HATA  ') + a, ek); if (!s) process.exitCode = 1; };
