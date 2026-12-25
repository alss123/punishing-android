#!/bin/bash
# 重新打包「战双二创」APK
# 依赖（一次性安装）：
#   apt-get install -y openjdk-17-jdk-headless aapt apksigner zipalign android-sdk-platform-23 unzip
#   mkdir -p /tmp/android && cd /tmp/android
#   curl -LO https://dl.google.com/android/repository/build-tools_r35_linux.zip && unzip -q build-tools_r35_linux.zip -d bt
#   curl -LO https://dl.google.com/android/repository/platform-35_r01.zip && unzip -q platform-35_r01.zip -d plat
set -e
cd "$(dirname "$0")"

AJ35="${AJ35:-/tmp/android/plat/android-35/android.jar}"
AJ23="${AJ23:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
D8_JAR="${D8_JAR:-/tmp/android/bt/android-15/lib/d8.jar}"
KEYSTORE="${KEYSTORE:-keystore.jks}"
KEYSTORE_PASS="${KEYSTORE_PASS:-chenkei123}"
KEY_ALIAS="${KEY_ALIAS:-punishing}"
OUT_NAME="${OUT_NAME:-战双二创-v1.19.0.apk}"
OUT_DIR="${OUT_DIR:-/sdcard/Download/DSH-Go}"

rm -rf gen obj dex
mkdir -p gen obj dex

aapt package -f -m -J gen -M AndroidManifest.xml -S res -I "$AJ23"
javac -encoding UTF-8 -source 8 -target 8 -classpath "$AJ35" -d obj $(find src gen -name "*.java")
java -cp "$D8_JAR" com.android.tools.r8.D8 --min-api 26 --lib "$AJ35" --output dex $(find obj -name "*.class")

python3 - <<'PY'
import os, json
root='assets/www'
out={}
for dp,_,fs in os.walk(root):
    for f in fs:
        if f == '_sizes.json': continue
        p=os.path.join(dp,f)
        out[os.path.relpath(p,root).replace(os.sep,'/')]=os.path.getsize(p)
json.dump(out, open(os.path.join(root,'_sizes.json'),'w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
print('sizes', len(out))
PY

aapt package -f -M AndroidManifest.xml -S res -A assets -I "$AJ23" -F app-unsigned.apk -0 webp -0 mp4 \
  --min-sdk-version 26 --target-sdk-version 34 --version-code 20 --version-name 1.19.0
(cd dex && zip -q -j ../app-unsigned.apk classes.dex)
zipalign -f 4 app-unsigned.apk app-aligned.apk
if [ ! -f "$KEYSTORE" ]; then
  echo "keystore not found, generating $KEYSTORE ..."
  keytool -genkeypair -keystore "$KEYSTORE" -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass "$KEYSTORE_PASS" -keypass "$KEYSTORE_PASS" \
    -dname "CN=Punishing Fan App, OU=Fan, O=Fan, C=CN" -storetype PKCS12
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KEYSTORE_PASS" --key-pass "pass:$KEYSTORE_PASS" \
  --ks-key-alias "$KEY_ALIAS" --v2-signing-enabled true --v3-signing-enabled true \
  --min-sdk-version 26 --out app-release.apk app-aligned.apk
apksigner verify app-release.apk
if [ -d "$OUT_DIR" ]; then
  cp app-release.apk "$OUT_DIR/$OUT_NAME"
  echo "OK: $OUT_DIR/$OUT_NAME"
else
  echo "OK: $(pwd)/app-release.apk"
fi
