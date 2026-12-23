/* Temel hareketler: kaydırma, durdurma, sarma, kaydetme, README, filtre */
import { baslat, bekle, ok, repolar } from './ortak.mjs';
const kir = r => ({ id: r.id, ad: r.full_name, isim: r.name, sahip: r.owner.login, avatar: r.owner.avatar_url, acik: r.description, yildiz: r.stargazers_count, dallar: r.forks_count, dil: r.language || '', konu: r.topics, acilis: r.created_at, itis: r.pushed_at });
const ilk = repolar.slice(0, 10).map(kir);
const git = (p, n) => p.evaluate(n => { const a = document.querySelector('#akis'); a.scrollTo({ top: n * a.clientHeight, behavior: 'instant' }); }, n);
{ // 1: açık tema, gerçek README'ler, film akışı
  const { t, p, gunluk } = await baslat({ tema: 'acik', depo: { kuyruk: ilk, ipucu: 1 } });
  await bekle(1500);
  ok('açılışta saklanan kuyruk gösterildi', await p.evaluate(() => aktif.repo.ad) === 'vitejs/vite');
  await p.screenshot({ path: 'a1.png' });
  await git(p, 2); await bekle(9000);
  const y1 = await p.evaluate(() => [aktif.film.yer(), aktif.film.D, aktif.film.iz.length]);
  ok('README kendi kendine akıyor', y1[0] > 60, y1.map(Math.round).join());
  await p.screenshot({ path: 'a2.png' });
  await p.touchscreen.tap(200, 260); await bekle(500);
  // film görsellerde kısa süre bekler; o yüzden yere değil, zamana bakılır
  const y2 = await p.evaluate(() => aktif.film.a.currentTime); await bekle(900);
  const y3 = await p.evaluate(() => aktif.film.a.currentTime);
  ok('dokununca duruyor', Math.abs(y3 - y2) < 1 && await p.evaluate(() => !aktif.el.querySelector('.dur').hidden), [y2, y3].map(Math.round).join());
  await p.screenshot({ path: 'a3.png' });
  await p.touchscreen.tap(200, 260); await bekle(1500);
  ok('tekrar dokununca sürüyor', await p.evaluate(() => aktif.film.a.currentTime) > y3 + 500);
  // sürükleme
  const b = await p.evaluate(() => { const r = aktif.el.querySelector('.cubuk').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  await p.mouse.move(b[0] + 40, b[1] + 13); await p.mouse.down(); await p.mouse.move(b[0] + b[2] * .5, b[1] + 13, { steps: 6 }); await p.mouse.up(); await bekle(120);
  const s = await p.evaluate(() => aktif.film.yer() / aktif.film.D);
  ok('çubukla ileri sarılıyor', Math.abs(s - .5) < .06, s.toFixed(2));
  // çift dokunma
  await p.touchscreen.tap(180, 240); await bekle(90); await p.touchscreen.tap(180, 240); await bekle(260);
  await p.screenshot({ path: 'a4.png' });
  ok('iki kez dokununca kaydediyor', await p.evaluate(() => kayitli.length === 1 && kayitli[0].id === aktif.repo.id));
  await bekle(800);
  ok('iki kez dokunma akışı durdurmuyor', await p.evaluate(() => !aktif.film.durdu));
  // kartlar
  for (const [n, ad] of [[3, 'b1'], [6, 'b2'], [7, 'b3']]) { await git(p, n); await bekle(1100); await p.screenshot({ path: ad + '.png' }); }
  const hafiza = await p.evaluate(() => kartlar.filter(k => k.film).length);
  ok('uzaktaki kartlar boşaltılıyor', hafiza <= 3, hafiza);
  // README sayfası
  await git(p, 2); await bekle(900);
  await p.evaluate(() => aktif.el.querySelector('[data-is=oku]').click()); await bekle(900);
  await p.screenshot({ path: 'c1.png' });
  ok('README sayfası açıldı', await p.evaluate(() => document.querySelector('#s-oku').classList.contains('acik') && document.querySelector('#oku-metin').childElementCount > 5));
  ok('geri tuşu sayfayı kapatıyor', await p.evaluate(() => uygulama.geri()) === true && await p.evaluate(() => uygulama.geri()) === false);
  await p.evaluate(() => { window.gidilen = []; disari = u => gidilen.push(u); });
  await p.evaluate(() => aktif.el.querySelector('[data-is=paylas]').click()); await bekle(200);
  await p.evaluate(() => aktif.el.querySelector('[data-is=github]').click()); await bekle(300);
  ok('paylaş ve GitHub adresleri', await p.evaluate(() => gidilen.length === 2 && gidilen[0].startsWith('repoakisi://paylas?metin=') && gidilen[1] === 'https://github.com/axios/axios'));
  // kaydedilenler
  await p.evaluate(() => { for (const k of kartlar.slice(3, 7)) kaydet(k.repo); }); await bekle(2000);
  await p.click('#b-kayit'); await bekle(500); await p.screenshot({ path: 'c2.png' });
  ok('kayıt listesi', await p.evaluate(() => document.querySelectorAll('.satir').length) === 5);
  await p.click('.satir .simge'); await bekle(100);
  ok('listeden çıkarma', await p.evaluate(() => document.querySelectorAll('.satir').length === 4 && kayitli.length === 4));
  await p.evaluate(() => uygulama.geri()); await bekle(1900);
  // filtre
  await p.click('#b-filtre'); await bekle(500);
  await p.click('#f-konu button:has-text("Oyun")'); await p.click('#f-dil button:has-text("Go")'); await bekle(100); await p.screenshot({ path: 'c3.png' });
  await p.click('#f-uygula'); await bekle(1800); await p.screenshot({ path: 'c4.png' });
  ok('filtre uygulandı', await p.evaluate(() => kartlar.every(k => k.repo.dil === 'Go')) && gunluk.arama.at(-1).includes('language:"Go"'), await p.evaluate(() => kartlar.length + ' kart, ' + (sorun && sorun.tur)));
  await p.click('#etkin'); await bekle(1200);
  ok('filtre kaldırıldı', await p.evaluate(() => !suzgecVar() && document.querySelector('#etkin').hidden && kartlar.length > 3));
  await p.evaluate(() => { const b = kartlar[0].el.querySelector('.konular button'); b.click(); }); await bekle(1200);
  ok('konuya dokununca o konu', gunluk.arama.at(-1).includes('topic:'), gunluk.arama.at(-1));
  ok('sahte yıldızlı ve hile repoları yok', await p.evaluate(() => ![...kuyruktaki].length || !kartlar.concat(kuyruk.map(repo => ({ repo }))).some(k => /^bad\//.test(k.repo.ad))));
  ok('README içindeki kod çalışmadı', await p.evaluate(() => window.KOTU) === undefined);
  console.log('konsol:', [...new Set(gunluk.hata)].filter(x => !/404/.test(x)));
  await t.close();
}
