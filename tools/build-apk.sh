#!/usr/bin/env bash
# 서명된 APK 를 한 번에 만든다:  bash tools/build-apk.sh  →  build/english-soccer-<판>.apk
# 필요한 것: JDK 17 이상, node 20 이상, curl, unzip. 안드로이드 SDK 는 없어도 된다(리눅스, 맥 공용).
# 서명 열쇠는 저장소 밖 KEY_DIR(기본 /home/user/keys)에 둔다. 열쇠를 잃으면 깔린 앱을 업데이트할 수 없다.
set -euo pipefail
cd "$(dirname "$0")/.."
KEY_DIR="${KEY_DIR:-/home/user/keys}"
CACHE="${APK_CACHE:-$HOME/.cache/english-soccer-apk}"
SRC=android/app/src/main
W=build/apk
. <(grep -E '^(versionCode=[0-9]+|versionName=[0-9.]+)$' android/version.properties)
MIN=24
TARGET=35

sha() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
# 이름, sha256, 받을 곳들(앞에서부터 차례로)
get() {
  local f="$CACHE/$1" want="$2" u
  shift 2
  [ -f "$f" ] && [ "$(sha "$f")" = "$want" ] && return
  mkdir -p "$CACHE"
  for u in "$@"; do
    echo "받는 중: $u"
    if curl -fsSL --retry 2 -o "$f.part" "$u" && [ "$(sha "$f.part")" = "$want" ]; then
      mv "$f.part" "$f"
      return
    fi
  done
  rm -f "$f.part"
  echo "문제: $(basename "$f") 를 받지 못했거나 내용이 기록과 다릅니다" >&2
  exit 1
}
mvn() { echo "https://repo.maven.apache.org/maven2/$1" "https://maven-central.storage-download.googleapis.com/maven2/$1"; }

echo "1/5 도구 준비"
get r8.jar e93ac1c06e99ae5dbdcc835bd97bae406f2b4140be3daa523ef71e5a548927fc \
  https://storage.googleapis.com/r8-releases/raw/8.9.35/r8.jar
get apksig.jar 9637078c0016244e4be0941836295365a7e2e5b164c59cb7885783c40460bfee \
  $(mvn com/android/tools/build/apksig/2.3.0/apksig-2.3.0.jar)
get apktool-lib.jar 983773879fd89ede2cd938858e3efce2a90ac1123f6a5140e9d949dcf4464e3e \
  $(mvn org/apktool/apktool-lib/3.0.3/apktool-lib-3.0.3.jar) # 안에 든 aapt2 만 쓴다
get android-35.jar 6c0670454f6fcee9f1b17aa393e81d71bf26e7e6ae7c5777ed3924b062191d5b \
  $(mvn org/robolectric/android-all/15-robolectric-12650502/android-all-15-robolectric-12650502.jar)
case "$(uname -s)" in Darwin) OS=macosx ;; *) OS=linux ;; esac
AAPT2="$CACHE/aapt2-$OS"
[ -x "$AAPT2" ] || { unzip -p "$CACHE/apktool-lib.jar" "prebuilt/$OS/aapt2" >"$AAPT2.part" && chmod +x "$AAPT2.part" && mv "$AAPT2.part" "$AAPT2"; }
ANDROID="$CACHE/android-35.jar"
# android-35.jar 에는 java.* 가 없어 JDK 의 것을 함께 쓴다
JDK="$(java -XshowSettings:properties -version 2>&1 | sed -n 's/^ *java.home = //p')"

echo "2/5 게임 파일 모으기"
node tools/build.mjs --android

echo "3/5 앱 틀과 자바 코드"
rm -rf "$W"
mkdir -p "$W/classes" "$W/dex"
source tools/apk/offline.sh
"$AAPT2" compile --dir "$SRC/res" -o "$W/res.zip"
"$AAPT2" link -I "$ANDROID" --manifest "$SRC/AndroidManifest.xml" -o "$W/base.apk" \
  --min-sdk-version $MIN --target-sdk-version $TARGET --version-code "$versionCode" --version-name "$versionName" \
  --java "$W/gen" "$W/res.zip"
javac -nowarn -Xlint:-options -encoding UTF-8 --release 8 -classpath "$ANDROID:$W/vosk.jar:$W/jna.jar" -d "$W/classes" \
  $(find "$SRC/java" "$W/gen" -name '*.java')
java -cp "$CACHE/r8.jar" com.android.tools.r8.D8 --release --min-api $MIN --lib "$JDK" --lib "$ANDROID" --output "$W/dex" \
  "$W/vosk.jar" "$W/jna.jar" $(find "$W/classes" -name '*.class')

echo "4/5 서명 열쇠"
KEY="$KEY_DIR/english-soccer.p12"
PASS="$KEY_DIR/english-soccer.pass"
if [ ! -f "$KEY" ]; then
  mkdir -p "$KEY_DIR" && chmod 700 "$KEY_DIR"
  case "$(cd "$KEY_DIR" && pwd -P)/" in "$(pwd -P)"/*) echo "문제: 열쇠는 저장소 밖에 두어야 합니다" >&2 && exit 1 ;; esac
  (umask 077 && od -An -N24 -tx1 /dev/urandom | tr -d ' \n' >"$PASS")
  keytool -genkeypair -storetype PKCS12 -keystore "$KEY" -storepass:file "$PASS" -alias soccer \
    -keyalg RSA -keysize 3072 -sigalg SHA256withRSA -validity 12000 -dname "CN=English Soccer" 2>/dev/null
  chmod 600 "$KEY"
  echo "새 열쇠를 만들었습니다: $KEY (비밀번호 파일과 함께 꼭 따로 보관하세요)"
fi

echo "5/5 묶고 서명하고 확인하기"
OUT="build/english-soccer-$versionName.apk"
java -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8 --add-exports java.base/sun.security.x509=ALL-UNNAMED --add-exports java.base/sun.security.pkcs=ALL-UNNAMED \
  -cp "$CACHE/apksig.jar" tools/apk/Pack.java "$W/base.apk" "$W/dex/classes.dex" build/android-web "$OUT" "$KEY" "$PASS" "$W/extra"
"$AAPT2" dump badging "$OUT" | grep -E "^package|^application-label:|^sdkVersion|^targetSdk|permission" || true
permissions=$("$AAPT2" dump permissions "$OUT" | grep -oE 'android\.permission\.[A-Za-z0-9_]+' || true)
if [ "$permissions" != android.permission.RECORD_AUDIO ]; then
  echo "문제: 선택적 말하기용 마이크 외에 다른 권한이 있거나 마이크 권한이 없습니다" >&2
  exit 1
fi
ls -la "$OUT"
