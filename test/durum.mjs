/* Sınır durumları: internet yok, GitHub sınırı, biten filtre, öğrenme */
import { baslat, bekle, ok, repolar } from './ortak.mjs';
const git = (p, n) => p.evaluate(n => { const a = document.querySelector('#akis'); a.scrollTo({ top: n * a.clientHeight, behavior: 'instant' }); }, n);
{ // uzun gezinti: istek sayısı, tekrar, sıra
  const { t, p, gunluk } = await baslat({ tema: 'koyu', depo: { ipucu: 1 } });
  await bekle(1500); const gor = [];
  for (let i = 0; i < 60; i++) { gor.push(await p.evaluate(() => aktif.repo ? aktif.repo.ad : 'DURUM ' + (sorun && sorun.tur))); await git(p, i + 1); await bekle(150); }
  ok('60 kaydırmada tekrar yok', new Set(gor.filter(x => !x.startsWith('DURUM'))).size === gor.filter(x => !x.startsWith('DURUM')).length, `${gor.filter(x => x.startsWith('DURUM')).length} durum kartı, ${gunluk.arama.length} arama`);
  console.log(gunluk.arama.join('\n')); console.log([...new Set(gunluk.hata)].filter(x => !/404/.test(x)));
  await t.close();
}
{ // filtre: hepsi bitene dek
  const { t, p, gunluk } = await baslat({ depo: { ipucu: 1, filtre: { dil: '', konu: 'nadir-konu', kelime: '' } } });
  await bekle(1600); let i = 0;
  while (i < 60 && await p.evaluate(() => !!aktif.repo)) { await git(p, ++i); await bekle(140); }
  ok('filtre bitince durum kartı', await p.evaluate(() => sorun && sorun.tur) === 'bitti', `${i} repo, beklenen ${repolar.filter(r => r.topics.includes('nadir-konu')).length}, ${gunluk.arama.length} arama`);
  await t.close();
}
{ // Efsane sırası
  const { t, p } = await baslat({ depo: { ipucu: 1, mod: 'efsane' } });
  await bekle(1500);
  const y = await p.evaluate(() => kartlar.map(k => k.repo.yildiz).concat(kuyruk.map(r => r.yildiz)));
  ok('Efsane yıldıza göre sıralı', y.every((v, i) => !i || y[i - 1] >= v), y.slice(0, 5).join());
  await t.close();
}
{ // bağlantı yok, sonra geri gelir
  const { t, p, ayar } = await baslat({ tema: 'koyu', en: 360, boy: 640, kenar: [24, 48, 0], ayar: { ag: true } });
  await bekle(1200); await p.screenshot({ path: 'd1.png' });
  ok('bağlantı yok kartı', await p.evaluate(() => sorun && sorun.tur) === 'ag');
  ayar.ag = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await bekle(1800); await p.screenshot({ path: 'd2.png' });
  ok('bağlantı gelince akış başlıyor', await p.evaluate(() => !!aktif.repo));
  await git(p, 1); await bekle(900); await p.screenshot({ path: 'd3.png' });
  await t.close();
}
{ // GitHub sınırı
  const { t, p, ayar } = await baslat({ ayar: { yavas: true } });
  await bekle(1200); await p.screenshot({ path: 'd4.png' });
  ok('sınır kartı geri sayıyor', /saniye/.test(await p.evaluate(() => document.querySelector('.durum .aciklama').textContent)), await p.evaluate(() => document.querySelector('.durum .aciklama').textContent));
  ayar.yavas = false; await bekle(10500);
  ok('süre dolunca kendiliğinden sürüyor', await p.evaluate(() => !!aktif.repo));
  await t.close();
}
{ // README yok + hareket azaltma
  const { t, p } = await baslat({ hareket: 'reduce', ayar: { readmeYok: true }, depo: { ipucu: 1 } });
  await bekle(1800); await p.screenshot({ path: 'd5.png' });
  ok('README yoksa söylüyor', /README dosyası yok/.test(await p.evaluate(() => aktif.el.querySelector('.rulo').textContent)));
  await t.close();
}
{ // ham sunucu sınırı: jsDelivr'e geçer
  const { t, p, gunluk } = await baslat({ ayar: { hamSinir: true }, depo: { ipucu: 1, mod: 'yeni' } });
  await bekle(2200); await p.evaluate(() => { const i = kartlar.findIndex(k => /^owner/.test(k.repo.ad)); akis.scrollTo({ top: i * akis.clientHeight, behavior: 'instant' }); }); await bekle(1500); await p.screenshot({ path: 'd6.png' });
  ok('GitHub dosya sınırında yedekten okuyor', await p.evaluate(() => aktif.el.querySelector('.rulo').childElementCount > 5 && !!aktif.el.querySelector('.rulo img')), gunluk.cdn + ' yedek istek');
  await t.close();
}
{ // farklı adlı README
  const { t, p } = await baslat({ ayar: { readmeYok: true, rst: true }, depo: { ipucu: 1 } });
  await bekle(1800);
  ok('README.rst okunuyor', /Çok güzel bir proje/.test(await p.evaluate(() => aktif.el.querySelector('.rulo').textContent)));
  await t.close();
}
{ // öğrenme ve Azalt
  const { t, p, gunluk } = await baslat({ depo: { ipucu: 1, ilgi: { dil: {}, konu: { game: 6 } } } });
  await bekle(1500); for (let i = 1; i < 25; i++) { await git(p, i); await bekle(120); }
  ok('ilgi alanı akışa giriyor', gunluk.arama.some(x => x.startsWith('topic:game')), await p.evaluate(() => JSON.stringify(ilgi.konu)));
  const once = await p.evaluate(() => [aktif.repo.ad, aktif.repo.konu[0], ilgi.konu[aktif.repo.konu[0]] || 0]);
  await p.evaluate(() => aktif.el.querySelector('[data-is=azalt]').click()); await bekle(900);
  ok('Azalt puanı düşürüp sıradakine geçiyor', await p.evaluate(o => aktif.repo.ad !== o[0] && (ilgi.konu[o[1]] || 0) < o[2], once), once.join());
  await t.close();
}
{ // yazarak konu arama ve klavye payı
  const { t, p, gunluk } = await baslat({ depo: { ipucu: 1 } });
  await bekle(1300); await p.click('#b-filtre'); await bekle(400); await p.fill('#f-kelime', 'chess'); await p.evaluate(() => uygulama.kenar(36, 24, 300)); await bekle(100); await p.screenshot({ path: 'd7.png' });
  await p.press('#f-kelime', 'Enter'); await bekle(1200);
  ok('yazılan konu aranıyor', gunluk.arama.some(x => / chess \|/.test(x)), gunluk.arama.at(-1));
  await p.evaluate(() => { document.querySelector('#b-filtre').click(); document.querySelector('#f-lisans').click(); }); await bekle(700);
  ok('lisans sayfası', /Christopher Jeffrey/.test(await p.evaluate(() => document.querySelector('#oku-metin').textContent)));
  ok('iki sayfa üst üste, geri sırayla kapatıyor', await p.evaluate(() => [uygulama.geri(), yigin.length, uygulama.geri(), yigin.length].join()) === 'true,1,true,0');
  await t.close();
}
{ // meraklı ilk dakika: her şeye dokunan biri sınıra takılmamalı
  const { t, p, gunluk } = await baslat({});
  await bekle(1200); const say = [gunluk.arama.length];
  for (const m of ['yeni', 'efsane', 'cevher', 'karisik']) { await p.click(`[data-mod=${m}]`); await bekle(700); for (let i = 1; i < 6; i++) { await git(p, i); await bekle(120); } say.push(gunluk.arama.length); }
  for (const k of ['Oyun', 'Android', 'Terminal']) { await p.click('#b-filtre'); await bekle(350); await p.click(`#f-konu button:has-text("${k}")`); await p.click('#f-uygula'); await bekle(900); say.push(gunluk.arama.length); }
  ok('ilk dakikada her sekme ve üç filtre sınıra takılmadan açılıyor', !gunluk.asim && await p.evaluate(() => !!aktif.repo), 'arama sayısı: ' + say.join(' '));
  await t.close();
}
{ // sınıra takılınca elde repo varken akış durmamalı
  const { t, p, ayar } = await baslat({ depo: { ipucu: 1 } });
  await bekle(1500); ayar.yavas = true; let n = 0;
  for (let i = 1; i < 90; i++) { await git(p, i); await bekle(90); if (await p.evaluate(() => !!aktif.repo)) n = i; else break; }
  ok('elde repo varken durmuyor, bitince mola kartı', n > 30 && await p.evaluate(() => sorun && sorun.tur) === 'yavas', n + ' kart gezildi');
  ayar.yavas = false; await bekle(9500);
  ok('moladan sonra sürüyor', await p.evaluate(() => !!aktif.repo));
  await t.close();
}
{ // anlamsız etiketler öğrenilmiyor
  const { t, p } = await baslat({ depo: { ipucu: 1 } });
  await bekle(1300); await p.evaluate(() => { aktif.repo.konu = ['hacktoberfest', 'open-source', 'music']; kaydet(aktif.repo); });
  ok('boş etiketlere puan yazılmıyor', await p.evaluate(() => Object.keys(ilgi.konu).join()) === 'music');
  await t.close();
}
