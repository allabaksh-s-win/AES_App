# AES Empowers mobile app

One Capacitor codebase for Android (Google Play) first and iOS (App Store) later.

- **App name:** AES Empowers
- **App ID:** `com.aesempowers.app`
- **What is inside:** the public AES website only (home, about, education,
  services, AES Ventures, CSR, updates, podcast, contact, privacy, ClassSy).
  The admin is **not** in the app.
- **Publishing:** Super Admin/Admin log in on the **web admin**
  (https://aesempowers-website.amplify.app/admin.html) and publish changes
  there — Website content and Updates & news. The app reflects published
  changes automatically (next section), no app update needed. The app footer's
  "Staff Login" link simply opens that web admin in the phone's browser.
- **Backend:** unchanged. Lead/enquiry forms call the live backend in
  `js/config.js`, so app enquiries land in the same Leads CRM as website ones.
- Pages are **bundled into the app** (not loaded from the website), so the app
  opens fast and works offline for reading; forms and fresh content need
  internet. Only structural page/layout changes need a new app build;
  content/news changes published in the web admin do not.

## How web-published changes reach the app

`js/cms.js` (already used by the website) runs on every page load in the app:

1. It instantly applies the last fetched content from `localStorage`
   (`aes_cms_v1`) so pages render fast/offline, over the bundled defaults.
2. It then fetches **live** from the backend (`js/backend-shim.js` +
   `js/config.js`): all `site_content` key/values (text, numbers, photos
   edited in Admin → Website content) and, on the Updates page, `posts`
   where `published = true`, newest first (Admin → Updates & news).
3. Fresh values replace the cached ones and are re-cached.

On top of that, the app copy injects `js/app-refresh.js`: when the app
returns to the foreground (resume / page re-shown, throttled to 30s) it calls
`AES_CMS.refresh()` — the same live fetch — so a change published on the web
while the app was open in the background appears without restarting the app
or shipping an update. There is no HTTP cache in this path (backend API
calls), so no cache-busting is needed; the only stale window is the instant
cache-first paint before the live fetch returns.

## How the bundle is made

`scripts/sync-www.mjs` copies the public pages, `css/style.css`, the public
`js/` files (`backend-shim`, `config`, `cms`, `cms-fields`, `leads`, `main`)
and `assets/` from the repo root into `mobile/www/` (git-ignored), rewrites
the Staff Login footer link to the live web admin (external browser), injects
`js/app-refresh.js`, and downloads the few images Amplify fetches at build
time (`download-assets.sh` originals) into `www` only. `admin.html`,
`js/admin*.js`, `css/admin.css`, database, migrations, tools, docs, SQL and
the stale root-level duplicate JS files are excluded.

## Get a test APK without installing anything (GitHub Actions)

1. Push this repo to GitHub (the workflow is `.github/workflows/android.yml`).
2. On GitHub: **Actions → "Android app (AES Empowers)" → Run workflow**
   (it also runs automatically when site/mobile files change on `main`).
3. When it finishes, download the **`aes-empowers-debug-apk`** artifact,
   unzip it, and install `app-debug.apk` on an Android phone
   (allow "install unknown apps" for your file manager/browser).
4. The **`aes-empowers-release-aab`** artifact is the Google Play upload file.
   It is only uploadable once signing secrets are set (next section) —
   an unsigned AAB is rejected by Play Console.

## One-time: create the Play upload keystore and add secrets

Do this on your own computer (needs a JDK — Android Studio includes one).
**Keep the keystore file and passwords safe forever**: losing them means you
cannot update the app under the same listing without Google support resetting
the upload key.

```bash
keytool -genkeypair -v \
  -keystore aes-upload.keystore \
  -alias aes-upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

It asks for a keystore password, your name/organisation (AES Edu Marketing
Events Network FZE), city (Dubai) and country code (AE), then a key password
(press Enter to reuse the keystore password).

Then in GitHub: **repo → Settings → Secrets and variables → Actions → New
repository secret**, add four secrets:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | output of `base64 -w0 aes-upload.keystore` (macOS: `base64 -i aes-upload.keystore`) |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password you chose |
| `ANDROID_KEY_ALIAS` | `aes-upload` |
| `ANDROID_KEY_PASSWORD` | key password (same as keystore password if you pressed Enter) |

Re-run the workflow; the release AAB artifact is now signed and uploadable.
Never commit the keystore or passwords to the repo (`mobile/.gitignore`
already blocks `*.keystore` / `keystore.properties`).

For local release builds instead, copy `keystore.properties.example` to
`mobile/keystore.properties`, fill it in, and keep it out of git.

## Publish on Google Play (your Play Console account)

1. Play Console → **Create app**: name "AES Empowers", default language
   English, type App, Free. Accept the declarations.
2. **Release → Testing → Internal testing → Create release**: upload the
   signed `app-release.aab`, add your own email as a tester, install from the
   opt-in link and check: pages load, enquiry form submits (lead appears in
   web admin), a Website-content change and a news post published in the web
   admin appear in the app, Staff Login (footer) opens the web admin in the
   browser.
3. Complete **Store listing** (draft text below), **App content**
   declarations, **Data safety**, and **Privacy policy**:
   `https://aesempowers-website.amplify.app/privacy.html`
4. Promote the release to **Production** and submit for review.
   Note: new personal Play accounts may need a closed test with 12+ testers
   for 14 days before production access — Play Console will tell you if that
   applies to your account. Organisation accounts are exempt.
5. Every update: bump `versionCode` (and `versionName`) in
   `mobile/android/app/build.gradle`, push, download the new signed AAB,
   upload it as a new release. Play rejects a reused `versionCode`.

### Store listing draft

- **Short description (80 chars):**
  `AES Empowers: education, edtech, events and marketing — enquire in one tap.`
- **Full description:**

  > AES Empowers (AES Edu Marketing Events Network FZE) brings our education,
  > edtech, IT services, events and marketing programmes together in one app.
  >
  > Explore our education and ClassSy offerings, read the latest updates,
  > listen to the podcast, and send an enquiry in seconds — our team will
  > contact you back.
  >
  > Content and news are published by the AES team through our web admin and
  > appear in the app automatically.
- **Category:** Education. **Contact email:** use your support email.
- **Graphics:** app icon is in `mobile/resources/icon.png` (1024×1024);
  feature graphic (1024×500) and phone screenshots still need making —
  screenshots can be taken from the internal-testing install.

### Data safety notes (for the Play form)

- The app collects **name, email address and phone/WhatsApp number** only when
  a visitor submits an enquiry form, plus the message/interest they type.
  Purpose: responding to the enquiry (app functionality / customer support).
  It is sent to the AES backend over HTTPS; it is not sold or shared for ads.
- No account or sign-in inside the app (staff use the web admin in a browser).
- No location, contacts, photos, advertising ID or analytics are collected
  by the app itself. Declare data as encrypted in transit, and give the
  privacy policy URL above (it should mention enquiry details and how to
  request deletion — check `privacy.html` covers this before submitting).

## Build locally (optional)

Needs Node 22+, JDK 21 and Android Studio / Android SDK.

```bash
cd mobile
npm install
npm run sync          # bundle site into www + cap sync
npm run open:android  # opens Android Studio; Run ▶ on a device/emulator
# or command line:
cd android && ./gradlew assembleDebug        # debug APK
cd android && ./gradlew bundleRelease        # release AAB (signing as above)
```

## iOS later (your Apple Developer account)

Needs a Mac with Xcode (Apple does not allow iOS builds on Windows/Linux):

```bash
cd mobile
npm install @capacitor/ios
npm run sync:www
npx cap add ios
npx cap sync ios
npm run open:ios
```

In Xcode: select your Apple Developer team, set signing to automatic,
archive (Product → Archive) and upload to App Store Connect with the same
app name / bundle ID `com.aesempowers.app`, privacy policy URL and the
data-collection answers above. Icon/splash sources are in `mobile/resources/`.
Note Apple reviews bundled-website apps strictly (guideline 4.2): enquiry
forms, live published content/news and offline reading help; adding push
notifications for new updates would strengthen the case.

## Changing icon / splash

Sources: `mobile/resources/icon.png` (1024×1024) and `splash.png`
(2732×2732), generated from `assets/images/aes-logo.png` on white with the
brand colour `#c9503a` bar. Android sizes live in
`mobile/android/app/src/main/res/mipmap-*` and `drawable-*/splash.png`;
regenerate them from the sources if the logo changes.
