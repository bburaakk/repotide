/* Runs the app in a phone-sized browser against made-up GitHub data. Nothing here touches the internet. */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const WWW = process.env.WWW || path.resolve(import.meta.dirname, '../www');
const DAY = 864e5;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'retry-after, x-ratelimit-reset, x-ratelimit-remaining' };

/* Optional: put real READMEs into test/readmes (axios.md and so on) to see the app with real text */
const readmeFolder = import.meta.dirname + '/readmes';
const READMES = Object.fromEntries((fs.existsSync(readmeFolder) ? fs.readdirSync(readmeFolder) : []).map(file => [file.replace('.md', ''), fs.readFileSync(readmeFolder + '/' + file, 'utf8')]));
const SAMPLE_README = `<p align="center"><img src="docs/logo.png" width="420" alt="logo"></p>

[![CI](https://github.com/a/b/actions/workflows/ci.yml/badge.svg)](https://github.com/a/b) ![npm](https://img.shields.io/npm/v/x)

# Quick start :rocket:

> [!NOTE]
> Node 20 or newer is required.

A small tool that renders terminal sessions as shareable pages.

![demo](docs/demo.gif)

## Install

\`\`\`sh
npm install --global demo-tool
demo-tool record session.cast --theme light --width 120
\`\`\`

https://github.com/user-attachments/assets/0a1b2c3d-0000-4000-8000-123456789abc

## Features

- [x] Works offline
- [ ] Plugins
- Exports to **SVG**, *GIF* and \`mp4\`

| Option | Default | Meaning |
|---|---|---|
| \`--theme\` | dark | Color theme of the page |
| \`--width\` | 80 | Terminal columns |

[Contributing](CONTRIBUTING.md) and [jump](#install)

<script>window.ATTACKED = 1</script><img src=x onerror="window.ATTACKED = 2"><a href="javascript:window.ATTACKED = 3">x</a>

` + 'More text about how the recorder stores frames and why the output stays small.\n\n'.repeat(12);

/* ---------- Made-up repos, in the shape of GitHub's API ---------- */

export const repos = [];
function addRepo(fullName, description, language, stars, forks, topics, color, readme, ageInDays) {
  const [owner, name] = fullName.split('/'), id = 1000 + repos.length;
  repos.push({
    id, name, full_name: fullName, description, language, topics, stargazers_count: stars, forks_count: forks, default_branch: 'main',
    owner: { login: owner, avatar_url: `https://avatars.githubusercontent.com/u/${id}?v=4` },
    created_at: new Date(Date.now() - ageInDays * DAY).toISOString(), pushed_at: new Date(Date.now() - (repos.length % 9) * 3 * DAY).toISOString(),
    color, readme,
  });
}
addRepo('vitejs/vite', "Next generation frontend tooling. It's fast!", 'TypeScript', 79000, 7100, ['frontend', 'dev-server', 'build-tool', 'hmr'], '#9135ff', 'vite', 2400);
addRepo('mrdoob/three.js', 'JavaScript 3D Library.', 'JavaScript', 110000, 36000, ['3d', 'webgl', 'webgpu', 'canvas', 'virtual-reality'], '#111111', 'three', 5700);
addRepo('axios/axios', 'Promise based HTTP client for the browser and node.js', 'JavaScript', 108000, 11000, ['http-client', 'promise', 'nodejs'], '#5a29e4', 'axios', 4400);
addRepo('sample/x', 'A name with one letter.', 'Go', 1500, 90, ['cli'], '#00add8', '', 40);
addRepo('mermaid-js/mermaid', 'Generation of diagrams like flowcharts or sequence diagrams from text in a similar manner as markdown', 'TypeScript', 85000, 8300, ['diagrams', 'markdown', 'flowchart'], '#ff3670', 'mermaid', 4000);
addRepo('puppeteer/puppeteer', 'JavaScript API for Chrome and Firefox', 'TypeScript', 93000, 9300, ['automation', 'testing', 'web', 'headless-chrome'], '#00d8a2', 'puppeteer', 3000);
addRepo('some-organization-with-long-name/a-really-long-repository-name-that-does-not-fit-on-one-line', 'A very long description that keeps going so that we can see how three lines get clamped on a small phone and what the card does with the rest of the text when it is tapped by a curious reader who wants to see more.', 'Jupyter Notebook', 2345, 210, ['machine-learning', 'deep-learning', 'computer-vision', 'transformers', 'generative-ai', 'llm'], '#f5c400', '', 12);
addRepo('socketio/socket.io', 'Realtime application framework (Node.JS server)', 'TypeScript', 62500, 10100, ['websocket', 'realtime', 'nodejs'], '#808080', 'socket.io', 5400);

const NAMES = ['terminal-recorder', 'pocket-synth', 'self-hosted-photos', 'awesome-robotics', 'tinygrad-notes', 'e-ink-dashboard', 'chess-engine', 'map-tiles', 'offline-wiki', 'voice-notes', 'retro-console', 'zip', 'weather_station_firmware', 'Design-Tokens', 'query-planner'];
const COLORS = ['#d62828', '#2a9d8f', '#e9c46a', '#264653', '#7b2cbf', '#0077b6', '#ff7b00', '#588157', '#c9184a', '#3a5a40', '#8d99ae', '#ffb703', '#4361ee', '#b5179e', '#606c38'];
const LANGUAGES = ['Python', 'TypeScript', 'Rust', 'Go', 'C++', 'Kotlin', 'Swift', null, 'C', 'Shell'];
const TOPICS = ['llm', 'game', 'android', 'cli', 'security', 'music'];
const RELATED = { gamedev: 'game', 'game-engine': 'game', godot: 'game', emulator: 'game', unity: 'game', 'android-app': 'android', 'jetpack-compose': 'android', 'material-design': 'android', terminal: 'cli', tui: 'cli', 'command-line': 'cli', shell: 'cli' };
for (let i = 0; i < 6000; i++) {
  const stars = Math.round(120 * 500 ** ((i * 0.6180339887) % 1));
  addRepo(`owner${i}/${NAMES[i % NAMES.length]}${i >= NAMES.length ? '-' + i : ''}`, `Sample project number ${i} that does one thing well.`, LANGUAGES[i % LANGUAGES.length], stars, 30 + Math.round(stars * .12),
    [TOPICS[i % TOPICS.length], i % 133 ? 'open-source' : 'rare-topic'], COLORS[i % COLORS.length], '', i % 3 ? 5 + (i * 37) % 3000 : 1 + i % 60);
}
addRepo('bad/valorant-aimbot', 'Free Valorant aimbot 2026 undetected', 'C++', 4000, 900, ['cheat'], '#f00', '', 3);
addRepo('bad/fake-stars', 'Totally real project', 'Python', 9000, 4, [], '#f00', '', 3);

function findRepos(query) {
  const match = pattern => (query.match(pattern) || [])[1];
  const language = match(/language:"([^"]+)"/), topic = match(/topic:([\w-]+)/), created = match(/created:>([\d-]+)/), above = match(/stars:>(\d+)/), range = query.match(/stars:(\d+)\.\.(\d+)/);
  return repos.filter(repo => (!language || repo.language === language)
    && (!topic || repo.topics.includes(RELATED[topic] || topic))
    && (!created || repo.created_at.slice(0, 10) > created)
    && (!above || repo.stargazers_count > +above)
    && (!range || (repo.stargazers_count >= +range[1] && repo.stargazers_count <= +range[2])))
    .sort((a, b) => b.stargazers_count - a.stargazers_count);
}

/* ---------- Browser ---------- */

const picture = (width, height, color, text) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${color}"/><circle cx="${width / 2}" cy="${height / 2}" r="${height / 4}" fill="#fff" opacity=".85"/><text x="12" y="${height - 12}" font-size="16" fill="#fff" font-family="sans-serif">${text}</text></svg>`)).png().toBuffer();
const avatar = color => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><rect width="72" height="72" fill="${color}"/><path d="M20 52L36 18l16 34z" fill="#fff"/></svg>`)).png().toBuffer();

/* conditions: offline, limited, noReadme, renamedReadme, rawLimited. They can be changed while the app runs. */
export async function launch({ theme = 'light', width = 412, height = 892, insets = [36, 24, 0], conditions = {}, motion = 'no-preference', stored = {} } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', reducedMotion: motion });
  const page = await context.newPage();
  const log = { errors: [], searches: [], overLimit: 0, cdn: 0 };
  let windowStart = 0, used = 0;
  page.on('pageerror', error => log.errors.push(error.message));
  page.on('console', message => { if (['error', 'warning'].includes(message.type()) && !/404|403|429|ERR_/.test(message.text())) log.errors.push(message.text()); });

  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    const reply = (body, contentType, extra = {}) => route.fulfill({ headers: CORS, contentType, body, ...extra });
    const missing = () => reply('', 'text/plain', { status: 404 });
    const readmeOf = repo => READMES[repo.readme] || SAMPLE_README;
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();

    if (url.host === 'appassets.androidplatform.net') {
      const file = path.join(WWW, decodeURIComponent(url.pathname));
      return fs.existsSync(file) ? route.fulfill({ body: fs.readFileSync(file), contentType: MIME[path.extname(file)] }) : missing();
    }
    if (url.host === 'api.github.com' && url.pathname === '/search/repositories') {
      const query = url.searchParams.get('q'), pageNumber = +url.searchParams.get('page');
      log.searches.push(query + ' | page ' + pageNumber);
      if (conditions.offline) return route.abort('internetdisconnected');
      const now = Date.now();
      if (conditions.limited) return reply('{}', 'application/json', { status: 403, headers: { ...CORS, 'x-ratelimit-reset': String(Math.ceil(now / 1000) + 8) } });
      if (now > windowStart + 60e3) { windowStart = now; used = 0; }                     // the real limit: 10 a minute
      const headers = { ...CORS, 'x-ratelimit-remaining': String(Math.max(0, 9 - used)), 'x-ratelimit-reset': String(Math.ceil((windowStart + 60e3) / 1000)) };
      if (used++ >= 10) { log.overLimit++; return reply('{}', 'application/json', { status: 403, headers }); }
      const found = findRepos(query);
      await wait(60);
      return reply(JSON.stringify({ total_count: found.length, items: found.slice((pageNumber - 1) * 30, pageNumber * 30) }), 'application/json', { headers });
    }
    if (url.host === 'api.github.com' && url.pathname.endsWith('/readme')) {
      if (!conditions.renamedReadme) return missing();
      const content = Buffer.from('Title\n=====\n\nA fine project: déjà vu, naïve.\n').toString('base64').replace(/(.{40})/g, '$1\n');
      return reply(JSON.stringify({ path: 'README.rst', content }), 'application/json');
    }
    if (url.host === 'raw.githubusercontent.com') {
      const [, owner, name, , ...rest] = url.pathname.split('/'), repo = repos.find(r => r.full_name === owner + '/' + name), file = rest.join('/');
      if (conditions.rawLimited) return reply('', 'text/plain', { status: 429 });
      if (/\.(png|gif)$/.test(file)) return reply(await picture(800, /demo/.test(file) ? 460 : 200, repo ? repo.color : '#888', file), 'image/png');
      return repo && file === 'README.md' && !conditions.noReadme ? reply(readmeOf(repo), 'text/plain; charset=utf-8') : missing();
    }
    if (url.host === 'cdn.jsdelivr.net') {
      const match = url.pathname.match(/^\/gh\/([^/]+\/[^@]+)@([^/]+)\/(.+)$/), repo = match && repos.find(r => r.full_name === match[1]);
      log.cdn++;
      if (/\.(png|gif)$/.test(url.pathname)) return reply(await picture(800, 300, '#0a7', 'from the CDN'), 'image/png');
      return repo && match[3] === 'README.md' && !conditions.noReadme ? reply(readmeOf(repo), 'text/plain; charset=utf-8') : missing();
    }
    if (url.host === 'avatars.githubusercontent.com') {
      const repo = repos.find(r => r.owner.avatar_url.includes(url.pathname + '?'));
      return reply(await avatar(repo ? repo.color : '#999'), 'image/png');
    }
    if (route.request().resourceType() === 'image') return reply(await picture(640, 300, '#6b7280', url.host), 'image/png');
    return missing();
  });

  await page.addInitScript(values => { for (const key in values) if (localStorage.getItem(key) == null) localStorage.setItem(key, JSON.stringify(values[key])); }, stored);
  await page.goto('https://appassets.androidplatform.net/index.html?theme=' + theme);
  await page.evaluate(values => app.insets(...values), insets);
  /* Outgoing links are collected instead of followed */
  await page.evaluate(() => { window.left = []; leaveApp = url => left.push(url); });
  return { browser, page, log, conditions };
}

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
export const goTo = (page, index) => page.evaluate(i => { const feed = document.querySelector('#feed'); feed.scrollTo({ top: i * feed.clientHeight, behavior: 'instant' }); }, index);
export const trimmed = repo => ({
  id: repo.id, fullName: repo.full_name, name: repo.name, owner: repo.owner.login, avatar: repo.owner.avatar_url, description: repo.description, stars: repo.stargazers_count,
  forks: repo.forks_count, branch: 'main', language: repo.language || '', topics: repo.topics, createdAt: repo.created_at, pushedAt: repo.pushed_at,
});
export function check(name, passed, detail = '') {
  console.log((passed ? 'ok    ' : 'FAIL  ') + name, detail);
  if (!passed) process.exitCode = 1;
}
