import { baslat, bekle } from './ortak.mjs';
// Akışta 3. kartı kaydet, sonra kaydır: benzerleri kaçıncı kartta gelmeye başlıyor?
const olc = async (depo, ad) => {
  const { t, p, gunluk } = await baslat({ depo: { ipucu: 1, ...depo } });
  await bekle(1300);
  const git = n => p.evaluate(n => akis.scrollTo({ top: n * akis.clientHeight, behavior: 'instant' }), n);
  await git(2); await bekle(300);
  if (!depo.ilgi) await p.evaluate(() => { aktif.repo.konu = ['game']; kaydet(aktif.repo); });
  let ilk = 0, ilkKart = 0, otuz = 0, sayi = 0, son = 2;
  for (let i = 3; i < 100; i++) {
    await git(i); await bekle(85); son = i;
    const oyun = await p.evaluate(() => aktif.repo && aktif.repo.konu.includes('game'));
    if (oyun) { sayi++; if (!ilkKart) ilkKart = i; if (i < 33) otuz++; }
    if (!ilk && gunluk.arama.some(x => x.startsWith('topic:game'))) ilk = i;
    if (await p.evaluate(() => !aktif.repo)) { await bekle(400); if (await p.evaluate(() => !aktif.repo)) break; }
  }
  console.log(ad, '| benzerlerin arandığı kart:', ilk || 'hiç', '| gezilen kart:', son, '| ilk benzer kart:', ilkKart, '| ilk 30 kartta oyun:', otuz, '| toplam oyun:', sayi, '| arama:', gunluk.arama.length);
  await t.close();
};
for (let i = 0; i < 3; i++) await olc({}, 'aynı oturum');
await olc({ ilgi: { dil: {}, konu: { game: 3 } } }, 'yeniden açılış');
