#!/usr/bin/env bash
# La app de Android: bash tools/android/construir.sh → «para probar/<nombre>-V….apk»
# Sin Gradle ni librerías. En Ubuntu: apt install libandroid-23-java aapt dalvik-exchange zipalign apksigner (y Java 21).
# Firma: CLAVE=<archivo> y CLAVE_PASE=<contraseña> para la definitiva. Sin ellas, una de prueba. La clave nunca va en el repositorio.
set -euo pipefail
cd "$(dirname "$0")/../.."
A=tools/android; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
V=$(tr -d '[:space:]' < src/version.txt); N=$(tr -d '\r\n' < $A/nombre.txt); IFS=. read -r a b c d <<< "$V"; CODE=$((a * 1000000 + b * 10000 + c * 100 + d))
node tools/construir.mjs > /dev/null
mkdir -p "$T"/{gen,falta,clases,assets/app,res/values}
cp -r $A/res/. "$T/res/"; cp -r index.html web "$T/assets/app/"
python3 - "$N" > "$T/res/values/nombre.xml" <<'PY'
import sys; from xml.sax.saxutils import escape
print('<?xml version="1.0" encoding="utf-8"?><resources><string name="nombre">%s</string></resources>' % escape(sys.argv[1]).replace("'", "\\'"))
PY
OPC=(-f -M $A/AndroidManifest.xml -S "$T/res" -A "$T/assets" -I "$JAR" --min-sdk-version 29 --target-sdk-version 34 --version-code $CODE --version-name "$V" -0 arsc -0 webp -0 woff2)
aapt package "${OPC[@]}" -m -J "$T/gen" --custom-package app.tdah -F "$T/a.apk"
JC=(javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8)
"${JC[@]}" -bootclasspath "$JAR" -d "$T/falta" $(find $A/falta -name '*.java')
"${JC[@]}" -bootclasspath "$JAR" -cp "$T/falta" -d "$T/clases" $(find $A/java "$T/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/clases"
(cd "$T" && aapt add a.apk classes.dex > /dev/null)
zipalign -p -f 4 "$T/a.apk" "$T/b.apk"
if [ -z "${CLAVE:-}" ]; then CLAVE=$HOME/.android/prueba.keystore; CLAVE_PASE=android; mkdir -p "$(dirname "$CLAVE")"; [ -f "$CLAVE" ] || keytool -genkeypair -keystore "$CLAVE" -storepass android -keypass android -alias app -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Prueba" 2> /dev/null; echo "Firma de prueba"; fi
mkdir -p "para probar"; S="para probar/$(echo "$N" | sed 's/ /-/g')-V$V.apk"
CLAVE_PASE=$CLAVE_PASE apksigner sign --ks "$CLAVE" --ks-pass env:CLAVE_PASE --min-sdk-version 29 --v2-signing-enabled true --v3-signing-enabled true --out "$S" "$T/b.apk"
rm -f "$S.idsig"; apksigner verify --min-sdk-version 29 "$S"; zipalign -c -p 4 "$S"
echo "$S · $(du -h "$S" | cut -f1)"
