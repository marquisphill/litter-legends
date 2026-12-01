# Chat le Tub on Android

This folder turns the web game into an Android app with [Capacitor](https://capacitorjs.com). The game itself still lives in `v2/` (and `3d/`); nothing here changes it. Each build copies the game in fresh.

## How it works

- `scripts/build-www.mjs` copies the game into `app/www`: V2 plus only the sound and music files it names (byte-identical), with the Google Fonts link swapped for the bundled copies in `fonts/` so the app plays offline. `GAME=3d` copies the 3D academy instead.
- `android/` is the Android project Capacitor made. It targets Android API 37 (Google Play needs 36 or higher for new apps).
- `.github/workflows/android.yml` builds on GitHub every time a push touches the game or `app/`. You never need Android Studio.
- Saves stay on the phone (the same browser-style storage the web game uses), separate from the web version's save.

## Try it on your phone

1. Open the repo's **Actions** tab on GitHub, tap the newest **Android app** run, and scroll to **Artifacts**.
2. Download **chat-le-tub-v2-test-app** (or **chat-le-tub-3d-test-app**). You must be signed in to GitHub. It arrives as a .zip; open it in Files and tap the .apk inside.
3. Android asks to allow installs from that app (Chrome or Files). Allow it once.
4. The app shows up as **Chat le Tub** (or **Chat le Tub 3D**). A newer build installs over the old one and keeps the save.

The test app has its own id (`.test` on the end), so it can sit next to the Play Store version later.

## Keep building the game the same way

Change `v2/` (or `3d/`) as usual. The next push to `main` or to this branch builds new test apps by itself. Only change `app/` to change the app shell (icon, name, Android settings).

## The Google Play upload file (.aab)

Google Play needs a signed .aab. The signing key is yours, and it is not in this repo.

1. Make the key once, on your computer (Java's `keytool` comes with Android Studio or any JDK):
   ```
   keytool -genkeypair -v -keystore chat-le-tub-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   Keep the .jks file and both passwords somewhere safe. Losing them means asking Google to reset the upload key.
2. In GitHub: Settings → Secrets and variables → Actions → New repository secret. Add four:
   - `CHAT_UPLOAD_KEYSTORE_BASE64`: the .jks file as base64 (`base64 -w0 chat-le-tub-upload.jks` on Mac/Linux, `certutil -encode` on Windows, then paste without the BEGIN/END lines)
   - `CHAT_UPLOAD_STORE_PASSWORD`, `CHAT_UPLOAD_KEY_ALIAS` (`upload`), `CHAT_UPLOAD_KEY_PASSWORD`
3. The next build also makes **chat-le-tub-play-upload** with the .aab to upload in Play Console. Play App Signing keeps the final app key; yours is the upload key.

## Choices to make before the first Play upload

- **App id** `com.marquisphill.chatletub`: Google Play never lets it change after the first upload.
- **Icon**: a placeholder made from Leek (`python3 scripts/make-icons.py [image]` remakes it from any drawing). `icon/play-icon-512.png` is the 512 × 512 store icon.
- **Version numbers** come from the GitHub run number, so each build is higher than the last, as Google requires.

## Local build (optional)

Needs Node 24, JDK 21 and the Android SDK:
```
cd app && npm ci && node scripts/build-www.mjs && npx cap sync android && cd android && ./gradlew assembleDebug
```
