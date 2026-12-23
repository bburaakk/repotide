/* What happens at the edges: no connection, GitHub's limits, the end of a filter, learning */
import { check, goTo, launch, repos, wait } from './harness.mjs';

const problem = page => page.evaluate(() => problem && problem.kind);
const hasRepo = page => page.evaluate(() => !!current.repo);

{ // a long session
  const { browser, page, log } = await launch({ theme: 'dark', stored: { hintShown: 1 } });
  const names = [];
  await wait(1500);
  for (let i = 0; i < 60; i++) { names.push(await page.evaluate(() => current.repo && current.repo.fullName)); await goTo(page, i + 1); await wait(150); }
  check('60 swipes, no repeats, no waiting', !names.includes(null) && new Set(names).size === names.length, log.searches.length + ' searches');
  await browser.close();
}
{ // a filter with few matches
  const { browser, page } = await launch({ stored: { hintShown: 1, filter: { language: '', topic: 'rare-topic', query: '' } } });
  await wait(1600);
  let count = 0;
  while (count < 60 && await hasRepo(page)) { await goTo(page, ++count); await wait(140); }
  const expected = repos.filter(repo => repo.topics.includes('rare-topic')).length;
  check('a filter shows every match, then ends', await problem(page) === 'end' && count === expected, `${count} of ${expected}`);
  await browser.close();
}
{ // All-time
  const { browser, page } = await launch({ stored: { hintShown: 1, mode: 'top' } });
  await wait(1500);
  const stars = await page.evaluate(() => [...cards.map(card => card.repo), ...queue].map(repo => repo.stars));
  check('All-time goes from the top down', stars.length > 10 && stars.every((value, i) => !i || stars[i - 1] >= value), stars.slice(0, 4).join(', '));
  await browser.close();
}
{ // offline, then back online, on a small phone
  const { browser, page, conditions } = await launch({ theme: 'dark', width: 360, height: 640, insets: [24, 48, 0], conditions: { offline: true } });
  await wait(1200);
  check('says when there is no connection', await problem(page) === 'network');
  conditions.offline = false;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await wait(1800);
  check('continues when the connection returns', await hasRepo(page));
  await browser.close();
}
{ // GitHub's search limit at launch
  const { browser, page, conditions } = await launch({ conditions: { limited: true } });
  await wait(1200);
  const text = await page.evaluate(() => document.querySelector('.status .description').textContent);
  check('counts down when GitHub limits searches', /in \d+ seconds?\./.test(text), text);
  conditions.limited = false;
  await wait(10500);
  check('continues by itself after the break', await hasRepo(page));
  await browser.close();
}
{ // the limit in the middle of a session
  const { browser, page, conditions } = await launch({ stored: { hintShown: 1 } });
  await wait(1500);
  conditions.limited = true;
  let count = 0;
  for (let i = 1; i < 90; i++) { await goTo(page, i); await wait(90); if (await hasRepo(page)) count = i; else break; }
  check('keeps going while it still has repos', count > 30 && await problem(page) === 'limit', count + ' cards');
  await browser.close();
}
{ // a curious first minute
  const { browser, page, log } = await launch();
  await wait(1200);
  for (const mode of ['new', 'top', 'gems', 'mix']) { await page.click(`[data-mode=${mode}]`); await wait(700); for (let i = 1; i < 6; i++) { await goTo(page, i); await wait(120); } }
  for (const topic of ['Games', 'Android', 'Terminal']) { await page.click('#open-filter'); await wait(350); await page.click(`#filter-topics button:has-text("${topic}")`); await page.click('#filter-apply'); await wait(900); }
  check('every tab and three filters fit into the first minute', !log.overLimit && await hasRepo(page), log.searches.length + ' searches');
  await browser.close();
}
{ // READMEs
  let session = await launch({ motion: 'reduce', conditions: { noReadme: true }, stored: { hintShown: 1 } });
  const text = page => page.evaluate(() => current.el.querySelector('.reel').textContent);
  await wait(1800);
  check('says when a repo has no README', /no README/.test(await text(session.page)));
  await session.browser.close();

  session = await launch({ conditions: { noReadme: true, renamedReadme: true }, stored: { hintShown: 1 } });
  await wait(1800);
  check('finds a README with another name', /déjà vu, naïve/.test(await text(session.page)));
  await session.browser.close();

  session = await launch({ conditions: { rawLimited: true }, stored: { hintShown: 1, mode: 'new' } });
  await wait(2500);
  check('falls back to the CDN when raw files are limited', session.log.cdn > 0 && await session.page.evaluate(() => current.el.querySelector('.reel').childElementCount > 5 && !!current.el.querySelector('.reel img')));
  await session.browser.close();
}
{ // learning
  const { browser, page, log } = await launch({ stored: { hintShown: 1, interests: { languages: {}, topics: { game: 6 } } } });
  await wait(1500);
  for (let i = 1; i < 25; i++) { await goTo(page, i); await wait(120); }
  check('learned topics are searched for', log.searches.some(search => search.startsWith('topic:game')));
  const before = await page.evaluate(() => { const topic = current.repo.topics[0]; return { name: current.repo.fullName, topic, points: interests.topics[topic] || 0 }; });
  await page.evaluate(() => current.el.querySelector('[data-action=less]').click()); await wait(900);
  check('Less lowers the score and moves on', await page.evaluate(b => current.repo.fullName !== b.name && (interests.topics[b.topic] || 0) < b.points, before));
  await page.evaluate(() => { current.repo.topics = ['hacktoberfest', 'open-source', 'music']; interests = { languages: {}, topics: {} }; toggleSaved(current.repo); });
  check('topics that say nothing are not learned', await page.evaluate(() => Object.keys(interests.topics).join()) === 'music');
  await browser.close();
}
{ // typing a topic, the keyboard, and stacked sheets
  const { browser, page, log } = await launch({ stored: { hintShown: 1 } });
  await wait(1300);
  await page.click('#open-filter'); await wait(400);
  await page.fill('#filter-query', 'chess');
  await page.evaluate(() => app.insets(36, 24, 300));
  await page.press('#filter-query', 'Enter'); await wait(1200);
  check('a typed topic is searched for', log.searches.some(search => / chess \|/.test(search)), log.searches.at(-1));
  await page.evaluate(() => { document.querySelector('#open-filter').click(); document.querySelector('#licenses').click(); }); await wait(700);
  check('licenses open', /Christopher Jeffrey/.test(await page.evaluate(() => document.querySelector('#reader-text').textContent)));
  check('the back button closes sheets one by one', await page.evaluate(() => [app.back(), openSheets.length, app.back(), openSheets.length].join()) === 'true,1,true,0');
  await browser.close();
}
