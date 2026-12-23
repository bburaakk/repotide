/* The basics: swiping, pausing, seeking, saving, reading, sharing and filtering */
import { check, goTo, launch, repos, trimmed, wait } from './harness.mjs';

const { browser, page, log } = await launch({ stored: { queue: repos.slice(0, 8).map(trimmed), hintShown: 1 } });
const run = code => page.evaluate(code);
await wait(1500);
check('starts with the stored queue', await run(() => current.repo.fullName) === 'vitejs/vite');

/* README player */
await goTo(page, 2); await wait(9000);
check('the README scrolls by itself', await run(() => current.player.position()) > 60);
await page.touchscreen.tap(200, 260); await wait(500);
const pausedAt = await run(() => current.player.scroll.currentTime); await wait(900);
check('a tap pauses it', Math.abs(await run(() => current.player.scroll.currentTime) - pausedAt) < 1 && await run(() => !current.el.querySelector('.paused').hidden));
await page.touchscreen.tap(200, 260); await wait(1500);
check('another tap resumes it', await run(() => current.player.scroll.currentTime) > pausedAt + 500);
const bar = await run(() => { const box = current.el.querySelector('.seek').getBoundingClientRect(); return { x: box.left, y: box.top + 13, width: box.width }; });
await page.mouse.move(bar.x + 40, bar.y); await page.mouse.down(); await page.mouse.move(bar.x + bar.width / 2, bar.y, { steps: 6 }); await page.mouse.up(); await wait(120);
const progress = await run(() => current.player.position() / current.player.distance);
check('dragging the bar seeks', Math.abs(progress - .5) < .06, progress.toFixed(2));

/* Saving */
await page.touchscreen.tap(180, 240); await wait(90); await page.touchscreen.tap(180, 240); await wait(260);
check('a double tap saves', await run(() => saved.length === 1 && saved[0].id === current.repo.id));
await wait(800);
check('a double tap does not pause', await run(() => !current.player.pausedByUser));
for (const index of [3, 6, 7]) { await goTo(page, index); await wait(900); }
check('cards out of sight are unloaded', await run(() => cards.filter(card => card.player).length) <= 3);

/* Reader */
await goTo(page, 2); await wait(900);
await run(() => current.el.querySelector('[data-action=read]').click()); await wait(900);
check('README opens the full text', await run(() => document.querySelector('#reader').classList.contains('open') && document.querySelector('#reader-text').childElementCount > 5));
check('the back button closes one sheet', await run(() => app.back()) === true && await run(() => app.back()) === false);
check('code inside a README never runs', await run(() => window.ATTACKED) === undefined);

/* Links out of the app */
await run(() => { current.el.querySelector('[data-action=share]').click(); current.el.querySelector('[data-action=github]').click(); });
check('Share and GitHub hand over the right addresses', await run(() => left.length === 2 && left[0].startsWith('repoflow://share?text=') && left[1] === 'https://github.com/axios/axios'));

/* Saved list */
await run(() => { for (const card of cards.slice(3, 7)) toggleSaved(card.repo); }); await wait(2000);
await page.click('#open-saved'); await wait(500);
check('the saved list shows every saved repo', await run(() => document.querySelectorAll('.row').length) === 5);
await page.click('.row .icon-button'); await wait(100);
check('a repo can be removed from the list', await run(() => document.querySelectorAll('.row').length === 4 && saved.length === 4));
await run(() => app.back()); await wait(1900);

/* Filter */
await page.click('#open-filter'); await wait(500);
await page.click('#filter-topics button:has-text("Games")'); await page.click('#filter-languages button:text-is("Go")');
await page.click('#filter-apply'); await wait(1800);
check('the filter applies', await run(() => cards.length > 0 && cards.every(card => card.repo.language === 'Go')) && log.searches.at(-1).includes('language:"Go"'));
await page.click('#active-filter'); await wait(1200);
check('the filter can be removed', await run(() => !hasFilter() && document.querySelector('#active-filter').hidden && cards.length > 3));
await run(() => cards[0].el.querySelector('.topics button').click()); await wait(1200);
check('tapping a topic filters by it', log.searches.at(-1).includes('topic:'), log.searches.at(-1));
check('cheats and bought stars stay out', await run(() => ![...cards.map(card => card.repo), ...queue].some(repo => repo.fullName.startsWith('bad/'))));
check('no errors in the console', !log.errors.length, log.errors.join(' | '));
await browser.close();
