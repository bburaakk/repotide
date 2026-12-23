# Repo Akışı

GitHub repolarını tam ekran, dikey kaydırarak gezdiren Android uygulaması. Yukarı kaydırınca sıradaki repo gelir, README'si kartın içinde kendi kendine akar.

![Uygulamadan üç ekran: iki repo kartı ve filtre sayfası](ekranlar.png)

*Ekranlardaki avatarlar ve yıldız sayıları örnektir.*

## Kurulum

1. Telefonundan [Releases](https://github.com/bburaakk/repo-flow/releases) sayfasına girip en yeni RepoAkisi.apk dosyasını indir ve aç.
2. Android sorarsa bu kaynaktan yüklemeye izin ver. Uygulama Play Store'dan gelmediği için geliştiriciyi tanımadığını söyleyebilir.

Android 7 ve üstünde çalışır.

## Neler var

- **Dört sekme:** Karışık, Yeni (son günlerde açılıp en çok yıldız toplayanlar), Efsane (tüm zamanların en çok yıldız alanları), Az bilinen.
- **Dokunma:** README'ye bir kez dokununca akış durur, iki kez dokununca repo kaydedilir. Alttaki çubukla README ileri geri sarılır.
- **Filtre:** Konu, programlama dili ya da kendi yazdığın bir kelime.
- **Öğrenen akış:** Kaydettiklerin ve uzun baktıkların akışı sana göre değiştirir.
- **Giriş yok:** GitHub hesabı istemez. Kaydettiklerin telefonunda durur.

## Akış nasıl öğreniyor

Yapay zekâ yok, basit bir puan sistemi var. Her hareket, reponun GitHub konu etiketlerine puan yazar. Programlama dili bu puanın yarısını alır.

| Hareket | Puan |
|---|---|
| Kaydet | +3 |
| README'yi tam açma | +1,5 |
| 15 saniyeden uzun bakma | +1 |
| Azalt | -3 |

Her yeni hareket eski puanları %1,5 düşürür, böylece son ilgin öne geçer. 1,5 puana ulaşan konular Karışık sekmesinde GitHub'da ayrıca aranır. Listelere biraz rastgelelik de katılır ki akış tek konuya sıkışmasın. Kod: [`www/app.js`](www/app.js) içinde `begen`, `ilgiler`, `karisikSec` ve `sirala`.

## Derleme

Android Studio gerekmez. Ubuntu 24.04'te:

```sh
sudo apt install aapt zipalign apksigner dalvik-exchange libandroid-23-java openjdk-21-jdk-headless zip
./derle.sh
```

APK `derle/RepoAkisi.apk` olarak çıkar.

İlk derlemede sana ait bir imza anahtarı üretilir (`anahtar.p12` ve `anahtar.sifre`). İkisini de sakla ve paylaşma: yeni sürümler ancak aynı anahtarla eskisinin üzerine kurulur. `.gitignore` bunları repodan uzak tutar.

## Denemeler

Arayüz, telefon boyutunda bir tarayıcıda taklit GitHub verisiyle denenir:

```sh
cd test
npm install
npx playwright install chromium
npm test
```

## Klasörler

| Yol | İçerik |
|---|---|
| `www/` | Arayüz ve akışın tamamı (HTML, CSS, JavaScript) |
| `src/` | Arayüzü gösteren Android kabuğu (Java) |
| `res/` | Simge, tema, yazılar |
| `taslak/` | Yalnızca derlemede kullanılan boş sınıf |
| `test/` | Tarayıcı denemeleri |

## Hangi adreslere bağlanıyor

- `api.github.com`: repo arama
- `raw.githubusercontent.com`, yedek olarak `cdn.jsdelivr.net`: README'ler
- `avatars.githubusercontent.com`: avatarlar
- README'lerin içindeki görseller kendi adreslerinden yüklenir

GitHub girişsiz aramayı dakikada 10 istekle sınırlar. Uygulama sınıra gelince kısa bir mola kartı gösterir ve kendiliğinden sürer.

## Lisans

Bu projenin kodu [MIT lisansı](LICENSE) ile paylaşılıyor. Aşağıdaki parçalar kendi lisanslarını korur.

### Kullanılan açık kaynak parçalar

[marked](https://github.com/markedjs/marked), [DOMPurify](https://github.com/cure53/DOMPurify), [Archivo](https://github.com/Omnibus-Type/Archivo) yazı tipi, dil renkleri için [linguist](https://github.com/github-linguist/linguist), emoji adları için [gemoji](https://github.com/github/gemoji). Lisans metinleri [`www/lisanslar.txt`](www/lisanslar.txt) dosyasında.

Bu proje GitHub'ın resmî uygulaması değildir.
