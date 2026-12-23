/* Measures how soon similar repos show up after saving one. Run with: npm run learning */
import { goTo, launch, wait } from './harness.mjs';

for (let round = 1; round <= 3; round++) {
  const { browser, page } = await launch({ stored: { hintShown: 1 } });
  await wait(1300); await goTo(page, 2); await wait(300);
  await page.evaluate(() => { current.repo.topics = ['game']; toggleSaved(current.repo); });
  let first = 0, inThirty = 0;
  for (let swipes = 1; swipes <= 30; swipes++) {
    await goTo(page, 2 + swipes); await wait(100);
    if (await page.evaluate(() => !!current.repo && current.repo.topics.includes('game'))) { inThirty++; first = first || swipes; }
  }
  console.log(`round ${round}: first similar repo after ${first} swipes, ${inThirty} in the first 30`);
  await browser.close();
}
