#!/bin/bash
# APK üretir: derle/RepoAkisi.apk
# Gerekenler (Ubuntu 24.04): aapt zipalign apksigner dalvik-exchange libandroid-23-java openjdk-21-jdk-headless zip
set -euo pipefail
cd "$(dirname "$0")"
SDK=${SDK:-/usr/lib/android-sdk/platforms/android-23/android.jar}
ANAHTAR=${ANAHTAR:-anahtar.p12}      # imza anahtarı ve şifresi repoya girmez
SIFRE=${ANAHTAR%.p12}.sifre

rm -rf derle && mkdir -p derle/{assets,gen,stub,sinif}
cp -r www derle/assets/www
aapt package -f -m -J derle/gen -M AndroidManifest.xml -S res -I "$SDK"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK" -d derle/stub taslak/android/webkit/*.java
javac -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK" -cp derle/stub -d derle/sinif $(find src derle/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=derle/classes.dex derle/sinif
aapt package -f -M AndroidManifest.xml -S res -A derle/assets -I "$SDK" -0 arsc -0 woff2 -F derle/ham.apk
(cd derle && zip -q -X ham.apk classes.dex)
zipalign -f -p 4 derle/ham.apk derle/hizali.apk

if [ ! -f "$ANAHTAR" ]; then
  echo "İmza anahtarı üretiliyor: $ANAHTAR (sakla, sonraki sürümler ancak aynı anahtarla eskisinin üzerine kurulur)"
  (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$SIFRE")
  keytool -genkeypair -keystore "$ANAHTAR" -storetype PKCS12 -storepass:file "$SIFRE" -alias repoakisi \
    -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Repo Akisi"
fi
apksigner sign --ks "$ANAHTAR" --ks-pass "file:$SIFRE" --ks-key-alias repoakisi --min-sdk-version 24 \
  --out derle/RepoAkisi.apk derle/hizali.apk
ls -l derle/RepoAkisi.apk
