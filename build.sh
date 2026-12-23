#!/bin/bash
# Builds the APK: build/RepoFlow.apk
# Needs (Ubuntu 24.04): aapt zipalign apksigner dalvik-exchange libandroid-23-java openjdk-21-jdk-headless zip
set -euo pipefail
cd "$(dirname "$0")"
SDK=${SDK:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEYSTORE=${KEYSTORE:-keystore.p12}          # the signing key and its password never go into the repo
PASSWORD_FILE=${KEYSTORE%.p12}.password

rm -rf build && mkdir -p build/{assets,gen,stubs,classes}
cp -r www build/assets/www
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$SDK"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK" -d build/stubs stubs/android/webkit/*.java
javac -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$SDK" -cp build/stubs -d build/classes $(find src build/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I "$SDK" -0 arsc -0 woff2 -F build/unsigned.apk
(cd build && zip -q -X unsigned.apk classes.dex)
zipalign -f -p 4 build/unsigned.apk build/aligned.apk

if [ ! -f "$KEYSTORE" ]; then
  echo "Creating a signing key: $KEYSTORE (keep it: updates only install over builds signed with the same key)"
  (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$PASSWORD_FILE")
  keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -storepass:file "$PASSWORD_FILE" -alias repoflow \
    -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Repo Flow"
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$PASSWORD_FILE" --ks-key-alias repoflow --min-sdk-version 24 \
  --out build/RepoFlow.apk build/aligned.apk
ls -l build/RepoFlow.apk
