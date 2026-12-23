'use strict';
/* Repo Flow: browse GitHub repos in a full-screen, vertically scrolling feed. */

const IN_APP = location.hostname === 'appassets.androidplatform.net';   // running inside the Android app
const SVG = 'http://www.w3.org/2000/svg';
const DAY = 864e5, MINUTE = 6e4;

const $ = selector => document.querySelector(selector);
const make = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
};
const icon = (name, className = '') => {
  const svg = document.createElementNS(SVG, 'svg'), use = document.createElementNS(SVG, 'use');
  svg.setAttribute('class', 'icon ' + className);
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
};
const store = {
  get(key, fallback) { try { const json = localStorage.getItem(key); return json == null ? fallback : JSON.parse(json); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },   // when storage is full, changes last for this session
};
const clamp = (min, value, max) => Math.min(max, Math.max(min, value));
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const randomLog = (min, max) => Math.round(Math.exp(Math.log(min) + Math.random() * (Math.log(max) - Math.log(min))));
const pick = list => list[randomInt(0, list.length - 1)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- State ---------- */

const NO_FILTER = { language: '', topic: '', query: '' };

const feed = $('#feed');
let mode = store.get('mode', 'mix');               // mix, new, top or gems
let filter = store.get('filter', NO_FILTER);
let seen = new Set(store.get('seen', []));
let saved = store.get('saved', []);
let interests = store.get('interests', { languages: {}, topics: {} });
let queue = [];                 // repos waiting to become cards
let cards = [];
let queuedIds = new Set();      // repos that entered the feed in this session
let current = null;             // the card on screen
let generation = 0;             // grows when the mode or filter changes, so late responses can be dropped
let cursors = {};               // where each source left off
let reserves = {};              // repos fetched from a source but not queued yet
let blockedUntil = {};          // sources that are out of results or not responding for now

const TOPICS = {
  'AI': ['llm', 'ai', 'machine-learning', 'deep-learning', 'ai-agents', 'rag', 'generative-ai', 'computer-vision'],
  'Games': ['game', 'gamedev', 'game-engine', 'godot', 'emulator', 'unity'],
  'Android': ['android', 'android-app', 'jetpack-compose', 'material-design'],
  'Web': ['frontend', 'react', 'vue', 'css', 'nextjs', 'svelte', 'webapp'],
  'Terminal': ['cli', 'terminal', 'tui', 'command-line', 'shell'],
  'Self-hosted': ['self-hosted', 'selfhosted', 'homelab', 'docker-compose'],
  'Security': ['security', 'cybersecurity', 'pentesting', 'osint', 'privacy'],
  'Data': ['database', 'data-visualization', 'data-science', 'analytics', 'postgresql'],
  'Learning': ['tutorial', 'education', 'learning', 'roadmap', 'interview'],
  'Design': ['design', 'ui', 'icons', 'design-system', 'ui-components', 'animation'],
  'Automation': ['automation', 'workflow', 'web-scraping', 'home-assistant', 'bot'],
  'Hardware': ['hardware', 'arduino', 'raspberry-pi', 'esp32', 'robotics', '3d-printing'],
  'Audio and video': ['audio', 'music', 'video', 'ffmpeg', 'music-player', 'video-editing'],
  'Desktop': ['desktop-app', 'macos', 'windows', 'linux-app', 'electron', 'tauri'],
};
const LANGUAGES = ['Python', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'Java', 'Kotlin', 'Swift', 'C', 'C++', 'C#', 'PHP', 'Ruby', 'Dart', 'Lua', 'Zig', 'Shell', 'HTML', 'CSS', 'Jupyter Notebook'];

/* ---------- Text ---------- */

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function timeAgo(date) {
  const days = Math.round((new Date(date) - Date.now()) / DAY);
  if (days > -1) return 'today';
  if (days > -30) return relative.format(days, 'day');
  if (days > -365) return relative.format(Math.round(days / 30.4), 'month');
  return relative.format(Math.round(days / 365), 'year');
}
function repoAge(date) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(date)) / DAY));
  if (days < 1) return 'created today';
  if (days <= 120) return days === 1 ? '1 day old' : days + ' days old';
  return 'since ' + new Date(date).getFullYear();
}
const withEmoji = text => text.replace(/:([a-z0-9_+-]+):/g, (match, name) => EMOJI[name] || match);

/* ---------- Color: every repo brings the color of its avatar ---------- */

const toLinear = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const toGamma = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
function rgbToOklch(r, g, b) {
  r = toLinear(r); g = toLinear(g); b = toLinear(b);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}
function oklchToRgb(L, C, h) {
  for (; ; C *= .94) {          // lower the chroma until the color fits sRGB
    const a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
    const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
    const s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
      -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    if (C < .004 || rgb.every(v => v > -.0005 && v < 1.0005)) return rgb.map(v => Math.round(toGamma(clamp(0, v, 1))));
  }
}
/* Neither black nor white text reads well on mid tones, so push the lightness to one side. */
function panelColors(L, C, h) {
  if (L > .48 && L < .7) L = L < .58 ? .48 : .7;
  const rgb = oklchToRgb(clamp(.3, L, .88), C < .02 ? C : clamp(.07, C, .18), h);
  const luminance = .2126 * toLinear(rgb[0]) + .7152 * toLinear(rgb[1]) + .0722 * toLinear(rgb[2]);
  return { panel: `rgb(${rgb.join(',')})`, ink: luminance > .1791 ? '#000' : '#fff' };
}
const hexToOklch = hex => { const n = parseInt(hex.slice(1), 16); return rgbToOklch(n >> 16, n >> 8 & 255, n & 255); };
const languageColors = language => {
  const hex = LANGUAGE_COLORS[language];
  return hex && hex.length === 7 ? panelColors(...hexToOklch(hex)) : { panel: '#c9ced6', ink: '#000' };
};
const paint = (el, colors) => { el.style.setProperty('--panel', colors.panel); el.style.setProperty('--ink', colors.ink); };

/* Finds the strongest hue in the avatar. Returns null when the avatar is mostly grey. */
async function avatarColors(img) {
  await img.decode();
  const size = 28, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(img, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size).data;
  const buckets = Array.from({ length: 18 }, () => ({ weight: 0, L: 0, C: 0, cos: 0, sin: 0, count: 0 }));
  let opaque = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 200) continue;
    opaque++;
    const [L, C, h] = rgbToOklch(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (C < .05 || L < .15 || L > .97) continue;
    const bucket = buckets[Math.min(17, Math.floor((h + Math.PI) / (2 * Math.PI) * 18))];
    bucket.weight += C; bucket.L += L * C; bucket.C += C * C; bucket.cos += Math.cos(h) * C; bucket.sin += Math.sin(h) * C;
    bucket.count++;
  }
  const best = buckets.reduce((a, b) => b.weight > a.weight ? b : a);
  if (!opaque || !best.weight || best.count / opaque < .05) return null;
  return panelColors(best.L / best.weight, best.C / best.weight, Math.atan2(best.sin, best.cos));
}

/* ---------- GitHub search ---------- */

/* Without signing in, GitHub allows 10 searches a minute. Its response says how many are left.
   The same search is reused for 10 minutes. Problems are thrown as { kind, wait }. */
const requestTimes = [];
const searchCache = new Map();
let searchOpensAt = 0;
async function search(query, page = 1, sort = 'stars') {
  const now = Date.now();
  let url = 'https://api.github.com/search/repositories?per_page=30&page=' + page + '&q=' + encodeURIComponent(query.replace(/\s+/g, ' ').trim());
  if (sort) url += '&sort=' + sort + '&order=desc';
  const cached = searchCache.get(url);
  if (cached && now - cached.time < 10 * MINUTE) return cached.data;
  if (searchOpensAt > now) throw { kind: 'limit', wait: searchOpensAt - now };
  while (requestTimes.length && now - requestTimes[0] > MINUTE) requestTimes.shift();
  requestTimes.push(now);

  let response;
  try { response = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } }); } catch { throw { kind: 'network' }; }
  const header = name => response.headers.get(name);
  const retryAfter = +header('retry-after'), resetsAt = +header('x-ratelimit-reset');
  const wait = clamp(3e3, retryAfter ? retryAfter * 1000 : resetsAt ? resetsAt * 1000 - Date.now() + 1000 : MINUTE, 62e3);
  if (response.status === 403 || response.status === 429) { searchOpensAt = Date.now() + wait; throw { kind: 'limit', wait }; }
  if (header('x-ratelimit-remaining') === '0') searchOpensAt = Date.now() + wait;
  if (response.status === 422) return { total_count: 0, items: [] };
  if (!response.ok) throw { kind: 'server' };
  let data;
  try { data = await response.json(); } catch { throw { kind: 'network' }; }
  searchCache.set(url, { time: now, data });
  if (searchCache.size > 40) searchCache.delete(searchCache.keys().next().value);
  return data;
}

const daysAgo = days => new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
const hasFilter = () => !!(filter.language || filter.topic || filter.query);
function filterQuery(topic) {
  const parts = ['archived:false'];
  if (filter.language) parts.push(`language:"${filter.language}"`);
  if (filter.query) parts.push(filter.query.replace(/[":<>]/g, ' '));
  else if (topic || filter.topic) parts.push('topic:' + (topic || (TOPICS[filter.topic] ? pick(TOPICS[filter.topic]) : filter.topic)));
  return ' ' + parts.join(' ');
}

const lastPage = {};
async function randomPage(name, query, maxPage, sort = 'stars', firstPage = 0) {
  const read = async pages => {
    const data = await search(query, randomInt(1, clamp(1, pages, maxPage)), sort);
    lastPage[name] = Math.min(33, Math.ceil(data.total_count / 30));
    return data;
  };
  const data = await read(lastPage[name] || firstPage || (hasFilter() ? 2 : maxPage));
  return data.items.length || !data.total_count ? data.items : (await read(lastPage[name])).items;
}

/* ---------- Sources: where the feed gets its repos ---------- */

const SOURCES = {
  /* Repos created recently, most starred first */
  async new() {
    const cursor = cursors.new || (cursors.new = { step: 0, page: 1 }), steps = [10, 30, 90, 240, 500];
    const data = await search(`created:>${daysAgo(steps[cursor.step])} stars:>${hasFilter() ? 10 : 100}` + filterQuery(), cursor.page);
    if (data.items.length < 30 || cursor.page >= 6) { cursor.step++; cursor.page = 1; cursor.done = cursor.step >= steps.length; } else cursor.page++;
    return data.items;
  },
  /* Popular repos from the last few months */
  months: () => randomPage('months', `created:${daysAgo(330)}..${daysAgo(30)} stars:>${hasFilter() ? 40 : 1200}` + filterQuery(), 14),
  /* The most starred repos ever, from the top down */
  async top() {
    const name = 'top:' + JSON.stringify(filter), cursor = cursors.top || (cursors.top = store.get(name, { page: 1, ceiling: 0 }));
    const data = await search((cursor.ceiling ? `stars:200..${cursor.ceiling}` : 'stars:>200') + filterQuery(), cursor.page);
    const last = data.items[data.items.length - 1];
    if (!last || (data.items.length < 30 && cursor.page < 33)) cursor.done = true;
    else if (cursor.page >= 33) { cursor.ceiling = last.stargazers_count; cursor.page = 1; } else cursor.page++;   // search stops at 1000 results
    store.set(name, cursor);
    return data.items;
  },
  classics: () => randomPage('classics', `stars:>${hasFilter() ? 1500 : 25000}` + filterQuery(), 33),
  /* A random slice of well known repos that are still active */
  midsize() {
    const min = randomLog(2000, 22000);
    return randomPage('midsize' + min, `stars:${min}..${Math.round(min * (hasFilter() ? 2 : 1.1))} pushed:>${daysAgo(60)}` + filterQuery(), 3, '');
  },
  /* A random slice of lesser known repos that are still active */
  gems() {
    const min = randomLog(150, 1800);
    return randomPage('gems' + min, `stars:${min}..${Math.round(min * (hasFilter() ? 2.2 : 1.12))} pushed:>${daysAgo(45)}` + filterQuery(), 4, '');
  },
  /* With a filter on: walks through every match, popular pages first */
  async filtered() {
    const cursor = cursors.filtered || (cursors.filtered = { pages: {} });
    const topics = filter.query || !filter.topic ? [''] : TOPICS[filter.topic] || [filter.topic];
    const topic = pick(topics.filter(t => !cursor.pages[t] || cursor.pages[t].length)), pages = cursor.pages[topic];
    const page = pages ? pages.splice(Math.floor(pages.length * Math.random() ** 2), 1)[0] : 1;
    const data = await search((mode === 'gems' ? 'stars:20..1500' : 'stars:>20') + filterQuery(topic), page);
    if (!pages) cursor.pages[topic] = Array.from({ length: Math.max(0, Math.min(33, Math.ceil(data.total_count / 30)) - 1) }, (_, i) => i + 2);
    cursor.done = topics.every(t => cursor.pages[t] && !cursor.pages[t].length);
    return data.items;
  },
};
/* Every learned topic or language is a source of its own, named "interest topic:llm" */
const fetchSource = name => name.startsWith('interest ')
  ? randomPage(name, `${name.slice(9)} stars:>150 pushed:>${daysAgo(200)} archived:false`, 8, 'stars', 1)
  : SOURCES[name]();

const hasReserve = name => !!(reserves[name] && reserves[name].length);
const isExhausted = name => !!(cursors[name] && cursors[name].done && !hasReserve(name));
const isUsable = name => hasReserve(name) || !(isExhausted(name) || blockedUntil[name] > Date.now());
const requestsLastMinute = () => requestTimes.filter(time => Date.now() - time < MINUTE).length;

/* The 8 best topics above 1.5 points and the 3 best languages above 3 points, as [source, weight] */
function interestSources() {
  const best = (scores, min, count) => Object.entries(scores).filter(entry => entry[1] >= min).sort((a, b) => b[1] - a[1]).slice(0, count);
  return [
    ...best(interests.topics, 1.5, 8).map(([topic, points]) => ['interest topic:' + topic, points]),
    ...best(interests.languages, 3, 3).map(([language, points]) => [`interest language:"${language}"`, points / 2]),
  ];
}
function weightedPick(entries) {
  let x = Math.random() * entries.reduce((sum, entry) => sum + entry[1], 0);
  return (entries.find(entry => (x -= entry[1]) < 0) || entries[0] || [])[0];
}

let interestFetched = false;       // at most one new interest search each time the queue is filled
function pickMixSource() {
  /* Prefer what is already fetched: half of the 10 searches a minute are kept for switching tabs and filters. */
  const thrifty = entries => {
    entries = entries.filter(entry => isUsable(entry[0]));
    const ready = entries.filter(entry => hasReserve(entry[0]));
    return ready.length > (requestsLastMinute() < 3 && !hasFilter() ? 2 : 0) ? ready : entries;
  };
  if (hasFilter()) return weightedPick(thrifty([['new', 2], ['filtered', 4]]));
  const learned = interestSources().filter(entry => isUsable(entry[0]));
  if (!interestFetched && requestsLastMinute() < 5) {
    const name = weightedPick(learned);
    if (name && !hasReserve(name)) { interestFetched = true; return name; }
  }
  const ready = learned.filter(entry => hasReserve(entry[0]));
  const name = weightedPick([...thrifty([['new', 4], ['months', 3], ['classics', 2], ['midsize', 3]]), ...(ready.length ? [['interests', 5]] : [])]);
  return name === 'interests' ? weightedPick(ready) : name;
}

/* ---------- Choosing repos ---------- */

/* Keeps cheats, pirated software and adult content out of the feed */
const UNWANTED = /\b(cheats?|aimbot|wallhack|triggerbot|(game|roblox|valorant|fortnite|cs2|csgo|gta|free)[- ]?(hacks?|cheats?|robux)|(roblox|script)[- ]?executor|hwid|spoofer|keygen|cracked|pre-?activated|nulled|warez|(wallet|crypto|nft)[- ]?(drainer|stealer)|nsfw|porn|hentai|e-?hentai|xxx|onlyfans)\b/i;

const trimRepo = repo => ({
  id: repo.id, fullName: repo.full_name, name: repo.name, owner: repo.owner.login, avatar: repo.owner.avatar_url,
  description: withEmoji(repo.description).slice(0, 600), stars: repo.stargazers_count, forks: repo.forks_count, branch: repo.default_branch,
  language: repo.language || '', topics: (repo.topics || []).slice(0, 12), createdAt: repo.created_at, pushedAt: repo.pushed_at,
});
const score = repo => repo.topics.reduce((sum, topic) => sum + (interests.topics[topic] || 0), 0) + (interests.languages[repo.language] || 0) * .5;

function accept(items) {
  const accepted = [];
  for (const item of items) {
    if (!item || !item.owner || !item.description || seen.has(item.id) || queuedIds.has(item.id)) continue;
    if (UNWANTED.test(item.name + ' ' + item.description + ' ' + (item.topics || []).join(' '))) continue;
    if (item.stargazers_count > 300 && item.forks_count < item.stargazers_count * .004) continue;   // likely bought stars
    const repo = trimRepo(item);
    if (score(repo) < -5) continue;
    queuedIds.add(repo.id);
    accepted.push(repo);
  }
  return accepted;
}
/* Random order, with matching interests a little ahead */
const shuffleByInterest = repos => repos.map(repo => [score(repo) * .3 + Math.random() * 3, repo]).sort((a, b) => b[0] - a[0]).map(entry => entry[1]);

/* ---------- Filling the queue ---------- */

let filling = -1, problem = null, lastError = null, retryTimer = 0;
async function fillQueue() {
  if (filling === generation) return;
  const started = filling = generation;
  problem = null;
  interestFetched = false;
  clearTimeout(retryTimer);
  renderStatus();
  try {
    if (mode === 'mix' && !cards.length && !queue.length) {          // first load: two sources at once
      const names = hasFilter() ? ['filtered'] : ['new', weightedPick(interestSources()) || pick(['classics', 'midsize'])];
      const results = await Promise.allSettled(names.map(fetchSource));
      if (started !== generation) return;
      results.forEach((result, i) => { if (result.value) reserves[names[i]] = shuffleByInterest(accept(result.value)); });
      if (results.every(result => result.reason)) throw results[0].reason;
    }
    for (let empty = 0; queue.length < 14; ) {
      const name = mode === 'mix' ? pickMixSource() : mode === 'gems' && hasFilter() ? 'filtered' : mode;
      if (!name || isExhausted(name)) {
        const blocked = Object.keys(blockedUntil).filter(key => !key.startsWith('interest ') && blockedUntil[key] > Date.now()).map(key => blockedUntil[key]);
        if (blocked.length) throw lastError && lastError.kind === 'network' ? lastError : { kind: 'limit', wait: clamp(1e3, Math.min(...blocked) - Date.now(), MINUTE) };
        problem = { kind: 'end' };
        break;
      }
      if (!hasReserve(name)) {
        let items;
        try { items = await fetchSource(name); } catch (error) {
          if (started !== generation) return;
          if (mode !== 'mix' || !Object.keys(reserves).some(hasReserve)) throw error;
          lastError = error;
          blockedUntil[name] = Date.now() + (error && error.wait || 3e4);       // keep going with the other sources
          continue;
        }
        if (started !== generation) return;
        reserves[name] = accept(items);
        if (mode === 'mix' || mode === 'gems') reserves[name] = shuffleByInterest(reserves[name]);
        if (!reserves[name].length) {
          if (name.startsWith('interest ')) blockedUntil[name] = Date.now() + 10 * MINUTE;
          if (++empty >= 7) throw { kind: 'limit', wait: 25e3 };
          continue;
        }
      }
      for (const repo of reserves[name].splice(0, mode === 'mix' ? randomInt(2, 4) : 30)) { repo.source = name; queue.push(repo); }   // small steps blend the sources
      extendFeed();
    }
  } catch (error) {
    if (started !== generation) return;
    problem = error && error.kind ? error : { kind: 'server' };
    if (!(error && error.kind)) console.error(error);
    if (problem.kind === 'limit') { problem.until = Date.now() + problem.wait; retryTimer = setTimeout(fillQueue, problem.wait); }
  } finally {
    if (filling === started) filling = -1;
    if (started === generation) { extendFeed(); renderStatus(); storeQueue(); }
  }
}
/* After learning something new, puts the waiting repos back and queues them again by score. The next two stay in place. */
function reorderQueue() {
  if (mode !== 'mix' || hasFilter() || filling === generation) return;
  for (const repo of queue.splice(2).reverse()) {
    const name = repo.source || 'midsize';
    (reserves[name] || (reserves[name] = [])).unshift(repo);
  }
  for (const name in reserves) reserves[name] = shuffleByInterest(reserves[name].filter(repo => score(repo) >= -5));
  fillQueue();
}
/* The next launch starts with these while new repos load */
function storeQueue() { if (mode === 'mix' && !hasFilter()) store.set('queue', queue.slice(0, 20)); }

/* ---------- Learning ---------- */

const GENERIC_TOPIC = /^(hacktoberfest.*|open-?source|free|library|github|project|code|programming|awesome|awesome-list)$/;   // says nothing about taste
function learn(repo, points) {
  for (const topic in interests.topics) interests.topics[topic] *= .985;
  for (const language in interests.languages) interests.languages[language] *= .985;
  for (const topic of repo.topics.filter(t => !GENERIC_TOPIC.test(t)).slice(0, 8)) interests.topics[topic] = clamp(-6, (interests.topics[topic] || 0) + points, 12);
  if (repo.language) interests.languages[repo.language] = clamp(-6, (interests.languages[repo.language] || 0) + points * .5, 12);
  for (const topic in interests.topics) if (Math.abs(interests.topics[topic]) < .2) delete interests.topics[topic];
  store.set('interests', interests);
  reorderQueue();
}
function markSeen(repo) {
  if (seen.has(repo.id)) return;
  seen.add(repo.id);
  if (seen.size > 6000) seen = new Set([...seen].slice(-5000));
  store.set('seen', [...seen]);
  storeQueue();
}

/* ---------- README ---------- */

const README_LIMIT = 4e5;
const readmeCache = new Map();
let rawLimitedUntil = 0;   // raw.githubusercontent.com refuses too many requests; jsDelivr steps in meanwhile
const rawUrl = (repo, path) => `https://raw.githubusercontent.com/${repo.fullName}/HEAD/${path}`;
const cdnUrl = (repo, path) => `https://cdn.jsdelivr.net/gh/${repo.fullName}@${encodeURIComponent(repo.branch || 'main')}/${path}`;

/* Resolves to the text, null when the file does not exist, or undefined when it cannot be reached */
async function fetchFile(repo, path) {
  for (const host of rawLimitedUntil > Date.now() ? ['cdn', 'raw'] : ['raw', 'cdn']) {
    let response;
    try { response = await fetch(host === 'raw' ? rawUrl(repo, path) : cdnUrl(repo, path)); } catch { continue; }
    if (response.ok) return response.text();
    if (response.status === 404) return null;
    if (host === 'raw' && (response.status === 429 || response.status === 403)) rawLimitedUntil = Date.now() + 10 * MINUTE;
  }
}
/* Resolves to { path, text }, or null when the repo has no README */
function fetchReadme(repo) {
  if (readmeCache.has(repo.id)) return readmeCache.get(repo.id);
  const request = (async () => {
    const text = await fetchFile(repo, 'README.md');
    if (text != null) return { path: 'README.md', text: text.slice(0, README_LIMIT) };
    /* It may have another name; GitHub knows which */
    const response = await fetch(`https://api.github.com/repos/${repo.fullName}/readme`, { headers: { Accept: 'application/vnd.github+json' } });
    if (response.status === 404) return null;
    if (response.ok) {
      const file = await response.json(), bytes = Uint8Array.from(atob(file.content.replace(/\s/g, '')), c => c.charCodeAt(0));
      return { path: file.path, text: new TextDecoder().decode(bytes).slice(0, README_LIMIT) };
    }
    for (const path of ['readme.md', 'README.rst', 'Readme.md', 'README']) {
      const other = await fetchFile(repo, path);
      if (other != null) return { path, text: other.slice(0, README_LIMIT) };
    }
    throw new Error('README ' + response.status);
  })();
  readmeCache.set(repo.id, request);
  request.catch(() => readmeCache.delete(repo.id));
  if (readmeCache.size > 14) readmeCache.delete(readmeCache.keys().next().value);
  return request;
}

const BADGE = /shields\.io|badgen\.net|\bbadges?\b|badge\.(svg|png)|forthebadge|travis-ci|circleci|codecov|coveralls|appveyor|\/workflows\/|snyk\.io|codacy|codeclimate|sonarcloud|gitpod\.io|colab-badge|deploy.*button|button\.svg|opencollective|contrib\.rocks|contributors-img|star-history|repobeats|visitor|hits\.|komarev|ko-?fi|buymeacoffee|producthunt|trendshift|deepwiki|discord(app)?\.com\/api|vercel\.com\/button/i;
const VIDEO_LINK = /^https:\/\/github\.com\/(user-attachments\/assets\/|[^/]+\/[^/]+\/assets\/)[\w/-]+$|\.(mp4|webm|mov)(\?.*)?$/i;

/* Turns a README into safe HTML. On cards it is shortened, and badges and links are dropped. */
function renderReadme(readme, repo, onCard) {
  const result = document.createDocumentFragment();
  let text = readme.text.replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  if (onCard && text.length > 22000) text = text.slice(0, text.lastIndexOf('\n', 22000));
  if (/(^|\/)README$|\.rst$/i.test(readme.path)) { result.append(make('pre', 'plain', text)); return result; }

  const html = marked.parse(text, { gfm: true }).replace(/<input[^>]*type="checkbox"[^>]*>/g, box => /checked/.test(box) ? '☑ ' : '☐ ');
  const clean = DOMPurify.sanitize(html, {
    ADD_TAGS: ['video', 'source', 'picture'],
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'audio', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style', 'class', 'id', 'name', 'autoplay', 'controls', 'background'],
  });
  const doc = new DOMParser().parseFromString(clean, 'text/html'), body = doc.body;   // images do not load here yet
  const dark = document.documentElement.dataset.theme === 'dark';
  const folder = readme.path.includes('/') ? readme.path.slice(0, readme.path.lastIndexOf('/') + 1) : '';

  const resolve = (url, base) => {
    if (!url) return null;
    url = url.trim();
    const fromRoot = url[0] === '/' && url[1] !== '/';
    try {
      const resolved = new URL(fromRoot ? url.slice(1) : url, base + (fromRoot ? '' : folder));
      if (resolved.protocol === 'http:') resolved.protocol = 'https:';
      return resolved.protocol === 'https:' ? resolved : null;
    } catch { return null; }
  };
  const mediaUrl = url => {
    if (/^data:image\//i.test(url || '')) return url;
    const resolved = resolve(url, `https://raw.githubusercontent.com/${repo.fullName}/HEAD/`);
    if (!resolved) return null;
    if (resolved.hostname === 'github.com') resolved.pathname = resolved.pathname.replace(/^(\/[^/]+\/[^/]+)\/blob\//, '$1/raw/');
    if (resolved.hostname === 'raw.githubusercontent.com' && /\.svg$/i.test(resolved.pathname)) resolved.search = '?sanitize=true';
    return resolved.href;
  };
  const makeVideo = url => {
    const video = doc.createElement('video');
    video.src = url;
    for (const attribute of ['muted', 'loop', 'playsinline']) video.setAttribute(attribute, '');
    video.setAttribute('preload', 'metadata');
    if (!onCard) video.setAttribute('controls', '');
    return video;
  };

  for (const picture of body.querySelectorAll('picture')) {
    const img = picture.querySelector('img') || doc.createElement('img');
    const source = [...picture.querySelectorAll('source')].find(s => (s.getAttribute('media') || '').includes(dark ? 'dark' : 'light'));
    if (source && source.getAttribute('srcset')) img.setAttribute('src', source.getAttribute('srcset').trim().split(/[\s,]+/)[0]);
    picture.replaceWith(img);
  }
  for (const img of body.querySelectorAll('img')) {
    const src = img.getAttribute('src') || '', url = mediaUrl(src);
    if (!url || src.endsWith(dark ? '#gh-light-mode-only' : '#gh-dark-mode-only') || (onCard && BADGE.test(src))) { img.remove(); continue; }
    img.src = url;
    img.removeAttribute('srcset');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    if (onCard && img.getAttribute('height') && +img.getAttribute('height') <= 28) img.remove();
  }
  for (const video of body.querySelectorAll('video')) {
    const url = mediaUrl(video.getAttribute('src') || (video.querySelector('source') || video).getAttribute('src'));
    if (url) video.replaceWith(makeVideo(url)); else video.remove();
  }
  for (const link of body.querySelectorAll('a')) {
    const href = link.getAttribute('href') || '';
    if (VIDEO_LINK.test(href) && link.textContent.trim() === href) { link.replaceWith(makeVideo(href)); continue; }
    if (href[0] === '#') { if (onCard) link.removeAttribute('href'); continue; }
    const url = resolve(href, `https://github.com/${repo.fullName}/blob/HEAD/`);
    if (url && !onCard) link.href = url.href; else link.removeAttribute('href');
  }
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    if (node.data.includes(':') && !node.parentElement.closest('pre,code')) node.data = withEmoji(node.data);
  }
  for (const quote of body.querySelectorAll('blockquote')) {          // GitHub alerts such as [!NOTE]
    const paragraph = quote.querySelector('p'), node = paragraph && paragraph.firstChild;
    const alert = node && node.nodeType === 3 && node.data.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
    if (!alert) continue;
    node.data = node.data.slice(alert[0].length);
    const label = doc.createElement('b');
    label.textContent = alert[1][0].toUpperCase() + alert[1].slice(1).toLowerCase() + ': ';
    paragraph.prepend(label);
  }
  for (const table of body.querySelectorAll('table')) { const wrap = doc.createElement('div'); wrap.className = 'table-wrap'; table.replaceWith(wrap); wrap.append(table); }

  if (onCard) {                                                       // drop what the badges left behind
    for (let pass = 0; pass < 3; pass++) for (const el of body.querySelectorAll('a,p,h1,h2,h3,li,ul,sub,span,b,strong,em,center,td,tr,div'))
      if (!el.textContent.trim() && !el.querySelector('img,video,hr')) el.remove();
    while (body.firstElementChild && /^(BR|HR)$/.test(body.firstElementChild.tagName)) body.firstElementChild.remove();
  } else {                                                            // anchors for links inside the README
    const used = {};
    for (const heading of body.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const slug = heading.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
      heading.id = 'h-' + slug + (used[slug] ? '-' + used[slug] : '');
      used[slug] = (used[slug] || 0) + 1;
    }
  }
  while (body.firstChild) result.append(document.adoptNode(body.firstChild));
  for (const video of result.querySelectorAll('video')) video.muted = true;
  return result;
}

/* Media that fails to load gets a second chance and is then removed. On cards, badge-sized images go too. */
function watchMedia(container, onCard) {
  container.addEventListener('error', event => {
    const media = event.target;
    if (media.tagName === 'VIDEO') {                                  // the link may point to an image after all
      const img = make('img');
      img.src = media.src;
      img.referrerPolicy = 'no-referrer';
      media.replaceWith(img);
    } else if (media.tagName === 'IMG') {
      const raw = /^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/HEAD\/([^?]+)/.exec(media.src);
      if (raw && !media.dataset.retried) { media.dataset.retried = 1; media.src = cdnUrl({ fullName: raw[1], branch: container.dataset.branch }, raw[2]); } else media.remove();
    }
  }, true);
  if (onCard) container.addEventListener('load', event => { const img = event.target; if (img.tagName === 'IMG' && img.naturalHeight <= 40 && img.naturalWidth <= 280) img.remove(); }, true);
}

/* ---------- README player: the README scrolls by itself while its card is on screen ---------- */

class ReadmePlayer {
  constructor(card) {
    this.card = card;
    this.view = card.el.querySelector('.player');
    this.reel = card.el.querySelector('.reel');
    this.bar = card.el.querySelector('.seek');
    this.track = [];            // [time, position] pairs
    this.lastPosition = 0;
    this.playing = false;
    this.pausedByUser = false;
    this.observer = new ResizeObserver(() => { clearTimeout(this.timer); this.timer = setTimeout(() => this.build(), 90); });
    this.observer.observe(this.reel);
    this.observer.observe(this.view);
    this.enableSeeking();
  }
  /* A short wait at the top, then a steady speed with stops where images are centered */
  build() {
    const position = this.position(), wasPlaying = this.playing;
    this.cancel();
    const height = this.view.clientHeight, distance = this.distance = Math.max(0, this.reel.offsetHeight - height);
    this.bar.hidden = distance < 12 || !this.reel.childElementCount;
    if (this.bar.hidden) return;

    const stops = [];
    for (const media of this.reel.querySelectorAll('img,video')) {
      if (media.offsetHeight < 110) continue;
      let top = 0;
      for (let node = media; node && node !== this.reel; node = node.offsetParent) top += node.offsetTop;
      const centered = Math.round(Math.min(distance, top + media.offsetHeight / 2 - height / 2));
      const moving = media.tagName === 'VIDEO' || /\.gif(\?|$)/i.test(media.src);
      if (centered > 40 && (!stops.length || centered - stops[stops.length - 1][0] > 60)) stops.push([centered, moving ? 5200 : 2400]);
    }
    const track = this.track = [[0, 0], [2200, 0]];
    let time = 2200, y = 0;
    for (const [stop, wait] of [...stops, [distance, 2600]]) {
      if (stop > y) { time += (stop - y) / 36 * 1000; track.push([time, y = stop]); }     // 36 pixels a second
      track.push([time += wait, y]);
    }
    this.duration = time;
    const options = { duration: time, iterations: Infinity };
    this.scroll = this.reel.animate(track.map(([t, p]) => ({ offset: t / time, transform: `translate3d(0,${-p}px,0)` })), options);
    this.progress = this.bar.firstElementChild.animate(track.map(([t, p]) => ({ offset: t / time, transform: `scaleX(${p / distance})` })), options);
    this.scroll.pause();
    this.progress.pause();
    this.seek(Math.min(position, distance));
    if (wasPlaying) this.play();
  }
  timeAt(position) {
    for (let i = 1; i < this.track.length; i++) {
      const [t0, p0] = this.track[i - 1], [t1, p1] = this.track[i];
      if (position <= p1 && p1 > p0) return t0 + (t1 - t0) * (position - p0) / (p1 - p0);
    }
    return 0;
  }
  position() {
    if (!this.scroll) return this.lastPosition;
    const time = (this.scroll.currentTime || 0) % this.duration;
    for (let i = 1; i < this.track.length; i++) {
      const [t0, p0] = this.track[i - 1], [t1, p1] = this.track[i];
      if (time <= t1) return p0 + (p1 - p0) * (t1 > t0 ? (time - t0) / (t1 - t0) : 0);
    }
    return 0;
  }
  seek(position) { if (this.scroll) this.scroll.currentTime = this.progress.currentTime = position > 0 ? this.timeAt(position) : 0; }
  play() {
    this.playing = true;
    if (this.pausedByUser) return;
    if (this.scroll && !reducedMotion.matches) { this.scroll.play(); this.progress.play(); }
    for (const video of this.reel.querySelectorAll('video')) video.play().catch(() => {});
  }
  hold() {
    this.playing = false;
    if (this.scroll) { this.scroll.pause(); this.progress.pause(); }
    for (const video of this.reel.querySelectorAll('video')) video.pause();
  }
  toggle() {
    this.pausedByUser = !this.pausedByUser;
    const badge = this.card.el.querySelector('.paused');
    badge.hidden = !this.pausedByUser;
    if (!badge.firstChild) badge.append(icon('play'));
    if (this.pausedByUser) { this.hold(); this.playing = true; } else this.play();
  }
  cancel() {
    if (!this.scroll) return;
    this.lastPosition = this.position();
    this.scroll.cancel();
    this.progress.cancel();
    this.scroll = this.progress = null;
  }
  enableSeeking() {
    const bar = this.bar;
    const move = event => { const box = bar.getBoundingClientRect(); this.seek(clamp(0, (event.clientX - box.left) / box.width, 1) * this.distance); };
    const release = () => { if (!bar.classList.contains('dragging')) return; bar.classList.remove('dragging'); if (this.playing) this.play(); };
    bar.addEventListener('pointerdown', event => {
      if (!this.scroll) return;
      bar.setPointerCapture(event.pointerId);
      bar.classList.add('dragging');
      this.scroll.pause();
      this.progress.pause();
      move(event);
    });
    bar.addEventListener('pointermove', event => { if (bar.classList.contains('dragging')) move(event); });
    bar.addEventListener('pointerup', release);
    bar.addEventListener('pointercancel', release);
  }
  destroy() { this.observer.disconnect(); clearTimeout(this.timer); this.hold(); this.cancel(); this.lastPosition = 0; }
}

/* ---------- Cards ---------- */

/* Fits the repo name to the line by changing the width axis of the font, then its size */
const ruler = make('span');
ruler.id = 'ruler';
{ const box = make('div'); box.id = 'ruler-box'; box.append(ruler); document.body.append(box); }
function fitName(el, name) {
  const room = (feed.clientWidth >= 700 ? 640 : feed.clientWidth) - 37;
  ruler.textContent = name;
  const [narrow, normal, wide] = [62, 100, 125].map(stretch => { ruler.style.fontStretch = stretch + '%'; return ruler.getBoundingClientRect().width / 100; });
  let size = Math.min(innerHeight < 680 ? 46 : 58, room / narrow), stretch = 62;
  const twoLines = size < 31;
  if (twoLines) size = 33;
  else {
    const target = room / size;
    stretch = target >= wide ? 125 : target >= normal ? 100 + 25 * (target - normal) / (wide - normal) : 62 + 38 * Math.max(0, target - narrow) / (normal - narrow);
  }
  el.classList.toggle('two-lines', twoLines);
  el.textContent = twoLines ? name.replace(/([-_.])/g, '$1\u200b') : name;
  el.style.fontSize = size.toFixed(1) + 'px';
  el.style.fontStretch = stretch.toFixed(1) + '%';
}
const avatarUrl = (repo, size) => repo.avatar + (repo.avatar.includes('?') ? '&' : '?') + 's=' + size;

const ACTION_ICONS = { save: 'star', read: 'document', share: 'share', github: 'external', less: 'less' };
function createCard(repo) {
  const el = document.importNode($('#card-template').content.firstElementChild, true), card = { el, repo };
  const find = selector => el.querySelector(selector);
  el.card = card;
  el.setAttribute('aria-label', repo.fullName);
  paint(el, languageColors(repo.language));
  const avatar = find('.owner img');
  avatar.crossOrigin = 'anonymous';
  avatar.src = avatarUrl(repo, 72);
  avatarColors(avatar).then(colors => colors && paint(el, colors)).catch(() => {});
  find('.owner-name').textContent = repo.owner;
  find('.age').textContent = repoAge(repo.createdAt);
  fitName(find('.name'), repo.name);
  find('.description').textContent = repo.description;
  find('.description').onclick = event => event.currentTarget.classList.toggle('expanded');

  const stat = (iconName, text, unit) => {
    const span = make('span');
    if (iconName) span.append(icon(iconName, iconName === 'star' ? 'filled' : ''));
    span.append(text);
    if (unit) span.setAttribute('aria-label', text + ' ' + unit);
    return span;
  };
  find('.stats').append(stat('star', compact.format(repo.stars), 'stars'), stat('fork', compact.format(repo.forks), 'forks'));
  if (repo.language) find('.stats').append(stat('', repo.language));
  find('.stats').append(stat('', 'updated ' + timeAgo(repo.pushedAt)));

  for (const topic of repo.topics.slice(0, 6)) {
    const button = make('button', '', '#' + topic);
    button.type = 'button';
    button.onclick = () => applyFilter({ ...NO_FILTER, topic });
    find('.topics').append(button);
  }
  for (const button of el.querySelectorAll('[data-action]')) {
    button.prepend(icon(ACTION_ICONS[button.dataset.action]));
    button.onclick = () => ACTIONS[button.dataset.action](card);
  }
  card.saveButton = find('.save');
  renderSaveButton(card);

  let lastTap = 0, tapTimer = 0;
  find('.player').addEventListener('click', event => {
    const now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapTimer);
      lastTap = 0;
      if (!isSaved(repo)) ACTIONS.save(card);
      showBurst(card, event);
      return;
    }
    lastTap = now;
    tapTimer = setTimeout(() => card.player && card.player.toggle(), 300);
  });
  return card;
}
function showBurst(card, event) {
  if (reducedMotion.matches) return;
  const burst = make('div', 'burst'), box = card.el.getBoundingClientRect();
  burst.style.left = event.clientX - box.left + 'px';
  burst.style.top = event.clientY - box.top + 'px';
  burst.append(icon('star'));
  card.el.append(burst);
  burst.animate([
    { transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: .45 },
    { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'scale(1.25)', opacity: 0 },
  ], { duration: 620, easing: 'ease-out' }).onfinish = () => burst.remove();
}

/* Only the card on screen and its neighbours keep their README in memory */
function prepare(card) {
  if (card.ready) return card.ready;
  const reel = card.el.querySelector('.reel'), player = card.player = new ReadmePlayer(card);
  if (!card.watched) { watchMedia(reel, true); card.watched = true; reel.dataset.branch = card.repo.branch || 'main'; }
  return card.ready = fetchReadme(card.repo).then(readme => {
    if (card.player !== player) return;
    const content = readme && renderReadme(readme, card.repo, true);
    reel.replaceChildren(content && content.childNodes.length ? content : make('p', 'message', 'This repo has no README.'));
    player.build();
  }).catch(() => {
    if (card.player !== player) return;
    reel.replaceChildren(make('p', 'message', "Couldn't load the README."));
    card.ready = null;
  });
}
function unload(card) {
  if (!card.player) return;
  card.player.destroy();
  card.player = card.ready = null;
  card.el.querySelector('.reel').replaceChildren();
  card.el.querySelector('.paused').hidden = true;
}

/* The last card: loading, a problem, or the end of the feed */
const statusCard = { el: document.importNode($('#status-template').content.firstElementChild, true) };
statusCard.el.card = statusCard;
feed.append(statusCard.el);
let countdown = 0;
function renderStatus() {
  clearInterval(countdown);
  const title = statusCard.el.querySelector('.name'), text = statusCard.el.querySelector('.description'), button = statusCard.el.querySelector('.big-button');
  const show = (heading, message, label, action) => {
    title.textContent = heading;
    text.textContent = message;
    button.hidden = !label;
    button.textContent = label || '';
    button.onclick = action || null;
  };
  const kind = problem && problem.kind;
  if (!kind) show('Loading repos', 'Getting new repos from GitHub.');
  else if (kind === 'network') show('No connection', 'Go back online and the feed continues where you left off.', 'Try again', fillQueue);
  else if (kind === 'server') show("GitHub didn't respond", 'This usually passes quickly.', 'Try again', fillQueue);
  else if (kind === 'limit') {
    const tick = () => {
      const seconds = Math.max(1, Math.ceil((problem.until - Date.now()) / 1000));
      show('Short break', `GitHub limits searches per minute. The feed continues by itself in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`);
    };
    tick();
    countdown = setInterval(() => problem && problem.kind === 'limit' ? tick() : clearInterval(countdown), 1000);
  } else if (hasFilter()) show("That's all", "You've seen every repo that matches this filter.", 'Clear filter', () => applyFilter(NO_FILTER));
  else show("That's all", "You've seen every repo in this feed.", 'Start over', () => resetFeed(false));
}

/* ---------- Feed ---------- */

/* Keeps a few cards ready below the current one */
function extendFeed() {
  const index = current && current.repo ? cards.indexOf(current) : cards.length - (cards.length ? 1 : 0);
  const waiting = current === statusCard;
  let first = null;
  while (queue.length && cards.length - index < 6) {
    const card = createCard(queue.shift());
    cards.push(card);
    feed.insertBefore(card.el, statusCard.el);
    cardObserver.observe(card.el);
    first = first || card;
  }
  if (first && waiting) { feed.scrollTo({ top: first.el.offsetTop, behavior: 'instant' }); activate(first); }
  if (cards.length) showHint();
}

let seenTimer = 0;
function activate(card) {
  if (current === card) return;
  if (current && current.repo) leave(current);
  current = card;
  if (!card.repo) { if (filling !== generation && !problem) fillQueue(); return; }
  card.enteredAt = Date.now();
  const index = cards.indexOf(card);
  prepare(card).then(() => { if (current === card && card.player) card.player.play(); });
  if (cards[index + 1]) prepare(cards[index + 1]);
  if (cards[index + 2]) fetchReadme(cards[index + 2].repo).catch(() => {});
  cards.forEach((other, i) => { if (i < index - 1 || i > index + 1) unload(other); });
  clearTimeout(seenTimer);
  seenTimer = setTimeout(() => markSeen(card.repo), 700);
  extendFeed();
  if (queue.length < 8 && !(problem && problem.kind === 'limit')) fillQueue();
}
function leave(card) {
  if (card.player) card.player.hold();
  const seconds = (Date.now() - card.enteredAt) / 1000;
  if (seconds > 15 && seconds < 600) learn(card.repo, 1);
  if (seconds > .4) markSeen(card.repo);
  const hint = $('.hint');
  if (hint) { hint.remove(); store.set('hintShown', 1); }
}
function showHint() {
  if (store.get('hintShown', 0) || $('.hint') || !cards[0]) return;
  const hint = make('div', 'hint');
  for (const [gesture, effect] of [['Swipe up', 'next repo'], ['Tap', 'pause or resume'], ['Double-tap', 'save']]) {
    const line = make('div');
    line.append(make('b', '', gesture + ': '), effect);
    hint.append(line);
  }
  cards[0].el.querySelector('.player').append(hint);
}
const cardObserver = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= .6) activate(entry.target.card);
}, { root: feed, threshold: [.6] });
cardObserver.observe(statusCard.el);

/* ---------- Actions ---------- */

const isSaved = repo => saved.some(other => other.id === repo.id);
function renderSaveButton(card) {
  const on = isSaved(card.repo);
  card.saveButton.classList.toggle('filled', on);
  card.saveButton.setAttribute('aria-pressed', on);
  card.saveButton.lastElementChild.textContent = on ? 'Saved' : 'Save';
}
function toggleSaved(repo) {
  const wasSaved = isSaved(repo);
  saved = wasSaved ? saved.filter(other => other.id !== repo.id) : [repo, ...saved];
  store.set('saved', saved);
  if (!wasSaved) learn(repo, 3);
  for (const card of cards) if (card.repo.id === repo.id) renderSaveButton(card);
  toast(wasSaved ? 'Removed from saved' : 'Saved');
}
let leaveApp = url => { location.href = url; };   // the Android side catches this navigation
function openUrl(url) { if (IN_APP) leaveApp(url); else window.open(url, '_blank', 'noopener'); }
function share(text) {
  if (IN_APP) leaveApp('repoflow://share?text=' + encodeURIComponent(text));
  else if (navigator.share) navigator.share({ text }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Copied'), () => {});
}
const githubUrl = repo => 'https://github.com/' + repo.fullName;
const shareText = repo => `${repo.fullName}: ${repo.description}\n${githubUrl(repo)}`;
const ACTIONS = {
  save: card => toggleSaved(card.repo),
  read: card => openReader(card.repo),
  share: card => share(shareText(card.repo)),
  github: card => openUrl(githubUrl(card.repo)),
  less(card) {
    learn(card.repo, -3);
    toast("You'll see fewer like this");
    const next = card.el.nextElementSibling;
    if (next) feed.scrollTo({ top: next.offsetTop, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  },
};
let toastTimer = 0;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visible'), 1700);
}

/* ---------- Sheets ---------- */

const openSheets = [];
function openSheet(sheet) {
  if (openSheets.includes(sheet)) return;
  openSheets.push(sheet);
  sheet.style.zIndex = 20 + openSheets.length;
  sheet.inert = false;
  sheet.classList.add('open');
  if (current && current.player) current.player.hold();
}
function closeSheet() {
  const sheet = openSheets.pop();
  if (!sheet) return false;
  if (document.activeElement) document.activeElement.blur();
  sheet.classList.remove('open');
  sheet.inert = true;
  if (sheet.id === 'reader') { readerRequest++; for (const video of sheet.querySelectorAll('video')) video.pause(); }
  if (!openSheets.length && current && current.player && !current.player.pausedByUser) current.player.play();
  return true;
}
const closeAllSheets = () => { while (closeSheet()); };
for (const button of document.querySelectorAll('.close')) { button.append(icon('close')); button.onclick = closeSheet; }

/* README */
let readerRequest = 0, readerRepo = null;
watchMedia($('#reader-text'), false);
function showReader(title, forRepo) {
  const text = $('#reader-text');
  $('#reader-title').textContent = title;
  $('#reader-github').hidden = $('#reader-save').hidden = !forRepo;
  text.replaceChildren();
  text.parentElement.scrollTop = 0;
  openSheet($('#reader'));
  return [++readerRequest, text];
}
async function openReader(repo) {
  readerRepo = repo;
  renderReaderSave();
  const [request, text] = showReader(repo.fullName, true);
  text.dataset.branch = repo.branch || 'main';
  text.append(make('p', 'message', 'Loading the README.'));
  learn(repo, 1.5);
  let content;
  try {
    const readme = await fetchReadme(repo);
    content = readme ? renderReadme(readme, repo, false) : make('p', 'message', 'This repo has no README.');
  } catch { content = make('p', 'message', "Couldn't load the README. Check your connection and try again, or open the repo on GitHub."); }
  if (request === readerRequest) text.replaceChildren(content);
}
function renderReaderSave() {
  const button = $('#reader-save'), on = isSaved(readerRepo);
  button.replaceChildren(icon('star'), on ? 'Saved' : 'Save');
  button.classList.toggle('filled', on);
}
$('#reader-save').onclick = () => { toggleSaved(readerRepo); renderReaderSave(); };
$('#reader-github').onclick = () => openUrl(githubUrl(readerRepo));
$('#reader-text').addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link) return;
  event.preventDefault();
  const href = link.getAttribute('href') || '';
  if (href[0] === '#') {
    let slug = href.slice(1);
    try { slug = decodeURIComponent(slug); } catch { /* use it as it is */ }
    const heading = document.getElementById('h-' + slug.toLowerCase());
    if (heading) heading.scrollIntoView();
  } else if (/^https:\/\//.test(href)) openUrl(href);
});

/* Saved repos */
function renderSaved() {
  const list = $('#saved-list');
  list.replaceChildren();
  $('#saved-share').disabled = !saved.length;
  if (!saved.length) list.append(make('p', 'empty-list', 'Nothing saved yet. Double-tap a repo in the feed or tap Save to keep it here.'));
  for (const repo of saved) {
    const row = make('div', 'row'), open = make('button'), avatar = make('img'), text = make('span'), remove = make('button', 'icon-button');
    open.type = remove.type = 'button';
    avatar.src = avatarUrl(repo, 96);
    avatar.alt = '';
    avatar.loading = 'lazy';
    text.append(make('b', '', repo.name), make('small', '', repo.description), make('small', '', compact.format(repo.stars) + ' stars' + (repo.language ? ', ' + repo.language : '')));
    open.append(avatar, text);
    open.onclick = () => openReader(repo);
    remove.append(icon('star'));
    remove.setAttribute('aria-label', 'Remove ' + repo.name + ' from saved');
    remove.onclick = () => { toggleSaved(repo); renderSaved(); };
    row.append(open, remove);
    list.append(row);
  }
}
$('#open-saved').append(icon('star'));
$('#open-saved').onclick = () => { renderSaved(); openSheet($('#saved-sheet')); };
$('#saved-share').onclick = () => share(saved.map(shareText).join('\n\n'));

/* Filter */
let draft = { ...filter };
function renderChoices() {
  for (const [selector, field, names] of [['#filter-topics', 'topic', Object.keys(TOPICS)], ['#filter-languages', 'language', LANGUAGES]]) {
    $(selector).replaceChildren(...names.map(name => {
      const button = make('button', '', name);
      button.type = 'button';
      button.setAttribute('aria-pressed', draft[field] === name);
      button.onclick = () => {
        draft[field] = draft[field] === name ? '' : name;
        if (field === 'topic') { draft.query = ''; $('#filter-query').value = ''; }
        renderChoices();
      };
      return button;
    }));
  }
}
$('#open-filter').append(icon('filter'));
$('#open-filter').onclick = () => {
  draft = { ...filter };
  $('#filter-query').value = filter.query;
  renderChoices();
  $('#filter-sheet .sheet-body').scrollTop = 0;
  openSheet($('#filter-sheet'));
};
$('#filter-query').oninput = event => { draft.query = event.target.value.trim(); if (draft.query && draft.topic) { draft.topic = ''; renderChoices(); } };
$('#filter-query').onkeydown = event => { if (event.key === 'Enter') $('#filter-apply').click(); };
$('#filter-apply').onclick = () => { closeAllSheets(); applyFilter(draft); };
$('#filter-clear').onclick = () => { closeAllSheets(); applyFilter(NO_FILTER); };
$('#reset').onclick = () => { closeAllSheets(); resetFeed(true); toast('Feed reset'); };
$('#licenses').onclick = async () => {
  const [, text] = showReader('Open source licenses', false);
  try { text.replaceChildren(make('pre', 'plain', await (await fetch('licenses.txt')).text())); } catch { /* leave it empty */ }
};

/* ---------- Modes and filters ---------- */

const filterLabel = () => [filter.query || (filter.topic && (TOPICS[filter.topic] ? filter.topic : '#' + filter.topic)), filter.language].filter(Boolean).join(', ');
function renderHeader() {
  for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === mode);
  const active = $('#active-filter'), label = filterLabel();
  active.hidden = !label;
  active.replaceChildren(label, icon('close'));
  active.setAttribute('aria-label', 'Remove filter: ' + label);
  $('#modes').scrollLeft = 0;
}
$('#active-filter').onclick = () => applyFilter(NO_FILTER);
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => {
    if (button.dataset.mode === mode) { if (cards[0]) feed.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    mode = button.dataset.mode;
    store.set('mode', mode);
    restart();
  };
}
function applyFilter({ language, topic, query }) {
  const next = { language, topic, query }, changed = JSON.stringify(next) !== JSON.stringify(filter);
  filter = next;
  store.set('filter', filter);
  if (changed) restart();
}
function resetFeed(everything) {
  seen = new Set();
  store.set('seen', []);
  if (everything) { interests = { languages: {}, topics: {} }; store.set('interests', interests); }
  try { for (const key of Object.keys(localStorage)) if (key.startsWith('top:')) localStorage.removeItem(key); } catch { /* nothing to remove */ }
  store.set('queue', []);
  restart();
}
function restart() {
  generation++;
  clearTimeout(retryTimer);
  clearTimeout(seenTimer);
  for (const card of cards) { unload(card); cardObserver.unobserve(card.el); card.el.remove(); }
  cards = []; queue = []; queuedIds = new Set(); cursors = {}; reserves = {}; blockedUntil = {}; problem = null;
  for (const name in lastPage) delete lastPage[name];
  current = statusCard;
  feed.scrollTop = 0;
  renderHeader();
  renderStatus();
  if (mode === 'mix' && !hasFilter()) {
    queue = store.get('queue', []).filter(repo => repo && repo.id && !seen.has(repo.id));      // show something right away
    queue.forEach(repo => queuedIds.add(repo.id));
    if (queue.length) extendFeed();
  }
  fillQueue();
}

/* ---------- Android ---------- */

window.app = {
  insets(top, bottom, keyboard) {
    const style = document.documentElement.style;
    style.setProperty('--inset-top', top + 'px');
    style.setProperty('--inset-bottom', bottom + 'px');
    style.setProperty('--keyboard', keyboard + 'px');
  },
  theme(name) { document.documentElement.dataset.theme = name; },
  back: closeSheet,
};
document.addEventListener('visibilitychange', () => {
  if (!current || !current.player || openSheets.length) return;
  if (document.hidden) current.player.hold();
  else { current.enteredAt = Date.now(); if (!current.player.pausedByUser) current.player.play(); }
});
addEventListener('online', () => { if (problem && problem.kind === 'network') fillQueue(); });
let lastWidth = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  for (const card of cards) fitName(card.el.querySelector('.name'), card.repo.name);
  if (current && current.repo) feed.scrollTo({ top: current.el.offsetTop, behavior: 'instant' });
});

const params = new URLSearchParams(location.search);
app.insets(+params.get('top') || 0, +params.get('bottom') || 0, 0);
app.theme(params.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
current = statusCard;
renderHeader();
renderStatus();
Promise.race([document.fonts.load('800 100px Archivo'), new Promise(resolve => setTimeout(resolve, 1200))]).then(restart, restart);
