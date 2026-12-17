#!/usr/bin/env bash
# ============================================================
#  MOTOR TOLO 3D — empaquetador APK para Android
#  Crea apk/MOTOR-TOLO-3D.apk sin Android Studio ni Gradle.
#  Requiere: Android SDK (build-tools + platform), JDK y Python 3.
# ============================================================
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"

pick_latest() {
  local dir="$1"
  [ -d "$dir" ] || return 0
  ls -1 "$dir" | sort -V | tail -n 1
}

BT_VERSION="$(pick_latest "$SDK/build-tools")"
PLATFORM_VERSION="$(pick_latest "$SDK/platforms")"
BT="$SDK/build-tools/$BT_VERSION"
PLATFORM="$SDK/platforms/$PLATFORM_VERSION"
JAR="$PLATFORM/android.jar"
AAPT="$BT/aapt"
D8="$BT/d8"
ZIPALIGN="$BT/zipalign"
APKSIGNER="$BT/apksigner"

for f in "$AAPT" "$D8" "$ZIPALIGN" "$APKSIGNER" "$JAR"; do
  if [ ! -e "$f" ]; then
    echo "Falta $f" >&2
    echo "Instalá Android SDK build-tools y platform con sdkmanager." >&2
    exit 1
  fi
done

echo "SDK: $SDK"
echo "Build tools: $BT_VERSION"
echo "Platform: $PLATFORM_VERSION"

BUILD="$ROOT/android/build"
rm -rf "$BUILD"
mkdir -p "$BUILD/assets/css" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$BUILD/out"

cp "$ROOT/index.html" "$BUILD/assets/index.html"
cp "$ROOT/game.bundle.js" "$BUILD/assets/game.bundle.js"
cp "$ROOT/css/estilo.css" "$BUILD/assets/css/estilo.css"

echo "[1/6] Generando R.java..."
"$AAPT" package -f -m \
  -J "$BUILD/gen" \
  -M "$ROOT/android/AndroidManifest.xml" \
  -S "$ROOT/android/res" \
  -I "$JAR"

echo "[2/6] Compilando Java..."
{
  find "$BUILD/gen" -name '*.java'
  find "$ROOT/android/src/com/devpaul/motortolo" -name '*.java'
} > "$BUILD/sources.txt"
javac -source 8 -target 8 -Xlint:-options -classpath "$JAR" -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "[3/6] Generando classes.dex..."
jar cf "$BUILD/classes.jar" -C "$BUILD/classes" .
"$D8" --min-api 24 --lib "$JAR" --output "$BUILD/dex" "$BUILD/classes.jar"

echo "[4/6] Empaquetando recursos y assets..."
"$AAPT" package -f \
  -M "$ROOT/android/AndroidManifest.xml" \
  -S "$ROOT/android/res" \
  -A "$BUILD/assets" \
  -I "$JAR" \
  -F "$BUILD/out/base.apk"

python3 - "$BUILD/out/base.apk" "$BUILD/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(dex, 'classes.dex')
PY

echo "[5/6] Alineando y firmando..."
"$ZIPALIGN" -f 4 "$BUILD/out/base.apk" "$BUILD/out/aligned.apk"

KS="${MOTOR_RELEASE_STORE:-$ROOT/android/motor-release.keystore}"
KS_ALIAS="${MOTOR_RELEASE_ALIAS:-motortolo}"
KS_PASS="${MOTOR_RELEASE_PASS:-motor-tolo-2026}"
KS_KEYPASS="${MOTOR_RELEASE_KEYPASS:-$KS_PASS}"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -v \
    -keystore "$KS" \
    -alias "$KS_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_KEYPASS" \
    -dname "CN=MOTOR TOLO 3D, O=DevPaul, C=CO" >/dev/null 2>&1
  echo "Keystore release creado: $KS"
fi

mkdir -p "$ROOT/apk"
"$APKSIGNER" sign \
  --ks "$KS" \
  --ks-key-alias "$KS_ALIAS" \
  --ks-pass "pass:$KS_PASS" \
  --key-pass "pass:$KS_KEYPASS" \
  --out "$ROOT/apk/MOTOR-TOLO-3D.apk" \
  "$BUILD/out/aligned.apk"

echo "[6/6] Verificando APK..."
"$APKSIGNER" verify --verbose --print-certs "$ROOT/apk/MOTOR-TOLO-3D.apk" | head -n 16
"$AAPT" dump badging "$ROOT/apk/MOTOR-TOLO-3D.apk" | head -n 5
ls -lh "$ROOT/apk/MOTOR-TOLO-3D.apk"
echo "APK listo: apk/MOTOR-TOLO-3D.apk"
