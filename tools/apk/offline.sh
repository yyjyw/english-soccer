# Called after defining CACHE, W, get and mvn. Each build contains one Android ABI.
ABI=${ABI:-arm64-v8a}
case "$ABI" in arm64-v8a|armeabi-v7a|x86_64|x86) ;; *) echo "Unsupported ABI $ABI" >&2; exit 1;; esac
get english.zip 30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498 \
  https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
get vosk75.aar ab2f8b91ac8051561aa325546b35fed9a68b36b8121bac5c6fb927525c4adfad \
  $(mvn com/alphacephei/vosk-android/0.3.75/vosk-android-0.3.75.aar)
get jna518.aar 7f053e3ec99e14dd71259c82c1c8a02738d64a13c31226b2acc170f3060951e0 \
  $(mvn net/java/dev/jna/jna/5.18.1/jna-5.18.1.aar)
mkdir -p "$W/extra/lib/$ABI" "$W/extra/assets/licenses"
cp tools/apk/*.txt "$W/extra/assets/licenses/"
unzip -q "$CACHE/english.zip" -d "$W"
mv "$W/vosk-model-small-en-us-0.15" "$W/extra/assets/english-model"
unzip -p "$CACHE/vosk75.aar" classes.jar > "$W/vosk.jar"
unzip -p "$CACHE/jna518.aar" classes.jar > "$W/jna.jar"
unzip -p "$CACHE/vosk75.aar" "jni/$ABI/libvosk.so" > "$W/extra/lib/$ABI/libvosk.so"
unzip -p "$CACHE/jna518.aar" "jni/$ABI/libjnidispatch.so" > "$W/extra/lib/$ABI/libjnidispatch.so"
