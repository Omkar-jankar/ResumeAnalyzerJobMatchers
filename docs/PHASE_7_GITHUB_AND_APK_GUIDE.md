# Phase 7 Guide – Android WebView, GitHub Setup, Automated APK & Releases

## 1. Android WebView Architecture & Dual Loading Modes
The Android Gradle module at `app/` hosts the React application inside a hardened Jetpack Compose `WebView` (`MainActivity.kt`, `ResumeAnalyzerWebApp.kt`, `WebAppConfig.kt`):

- **Mode A — `local_assets` (Default for AI Studio Preview & Offline Demo):**
  - Bundles `frontend/dist/` inside `app/src/main/assets/webapp/` via `npm --prefix frontend run sync-android-preview`.
  - Intercepts requests on `https://appassets.androidplatform.net/` with SPA fallback to `index.html`.
- **Mode B — `production` (Hosted HTTPS Web Application):**
  - Configured at build time via Gradle properties or environment variables:
    ```sh
    ./gradlew :app:assembleRelease -PWEBAPP_MODE=production -PWEBAPP_PRODUCTION_URL=https://your-hosted-frontend-domain.com
    ```
  - Strictly enforces `https://` with non-local hostnames (rejects `http://`, `localhost`, and `127.0.0.1`), opens external `https://`, `mailto:`, and `tel:` links outside the WebView, blocks `javascript:` / untrusted schemes, and sets `android:usesCleartextTraffic="false"`.
  - Both mobile WebView users and desktop browsers connect to the exact same deployed React app -> deployed Flask REST API -> online SQL Server database (`ResumeAnalyzerDB`).

---

## 2. GitHub Repository Push Guide

1. **Create a new empty repository on GitHub** (do **not** add a duplicate `README` or `.gitignore` on GitHub since the project already contains them).
2. From the root project folder on your computer, initialize (if not already initialized) and verify `.gitignore` protects secrets:
   ```powershell
   git status
   ```
   Confirm `.env`, `frontend/node_modules/`, `frontend/dist/`, `backend/venv/`, `backend/uploads/*`, and `*.jks` / `*.keystore` are **not** listed as untracked/staged files.
3. Add your GitHub repository remote (replace `<YOUR_GITHUB_USERNAME>` and `<YOUR_REPO_NAME>` with your real repository details):
   ```powershell
   git add .
   git commit -m "Complete Phases 1-7: Full stack + Android WebView + GitHub Actions APK CI/CD"
   git branch -M main
   git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/<YOUR_REPO_NAME>.git
   git push -u origin main
   ```

---

## 3. Generate Upload Keystore & Configure GitHub Signing Secrets

Never commit `.jks` or `.keystore` files or passwords into Git. Generate an upload keystore locally:

```powershell
keytool -genkeypair -v `
  -keystore release-upload-key.jks `
  -alias upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

Encode the `.jks` file to Base64 (one single line without line breaks):

- **Windows PowerShell:**
  ```powershell
  [Convert]::ToBase64String([IO.File]::ReadAllBytes("release-upload-key.jks")) | Set-Clipboard
  ```
- **Linux / macOS:**
  ```bash
  base64 -w 0 release-upload-key.jks
  ```

In your GitHub repository, open **Settings -> Secrets and variables -> Actions -> Repository secrets** and add:

| Secret Name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 string of `release-upload-key.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password chosen during `keytool` setup |
| `ANDROID_KEY_ALIAS` | Key alias (e.g., `upload`) |
| `ANDROID_KEY_PASSWORD` | Key password chosen during `keytool` setup |

*(Optional for Hosted Production Mode)* Under **Settings -> Secrets and variables -> Actions -> Variables**, set:
- `WEBAPP_PRODUCTION_URL` = `https://<your-deployed-react-domain>`

---

## 4. Automated Workflows

1. **Debug APK Workflow (`.github/workflows/android-debug-apk.yml`)**
   - Triggers automatically on every push to `main` or manually via **Actions -> Android Debug APK Build -> Run workflow**.
   - Runs `npm ci`, `npm test`, `npm --prefix frontend run sync-android-preview`, Android tests, and `./gradlew :app:assembleDebug`.
   - Uploads **`ResumeAnalyzer-debug-apk`** containing `app/build/outputs/apk/debug/app-debug.apk`.

2. **Signed Release APK & GitHub Release Workflow (`.github/workflows/android-release-apk.yml`)**
   - Triggers when you push a version tag (`v1.0.0`, `v1.1.0`, `v1.2.0`):
     ```powershell
     git tag v1.0.0
     git push origin v1.0.0
     ```
   - Verifies all 4 signing secrets exist (fails explicitly if missing; never creates a fake release).
   - Builds and signs `app/build/outputs/apk/release/app-release.apk`, verifies signature via `apksigner verify --print-certs`, uploads artifact **`ResumeAnalyzer-signed-release-apk`**, and publishes a **GitHub Release** attaching `ResumeAnalyzer-v1.0.0-release.apk`.

---

## 5. Downloading & Installing the APK on Android

### Downloading
- **From GitHub Actions (Debug or Manual Release run):** Open **Actions** tab -> click the latest green workflow run -> scroll to **Artifacts** -> download `ResumeAnalyzer-debug-apk` or `ResumeAnalyzer-signed-release-apk` and unzip it.
- **From GitHub Releases (Tagged Versions):** Open the **Releases** page on GitHub -> download `ResumeAnalyzer-vX.Y.Z-release.apk` directly onto your Android phone or computer.

### Installing & Updating on Android
1. On your Android device, transfer or download the `.apk` file and tap it in the **Files** / **Downloads** app.
2. When prompted, allow **Install unknown apps** for your file manager/browser.
3. Tap **Install**, then **Open**.
4. **Updating an existing installation:** Always keep the same `applicationId` (`com.aistudio.resumeanalyzer.rajm01`) and the **same signing key** across upgrades, and increment the tag/version (`v1.0.0` -> `v1.1.0` automatically increments `versionCode`). Installing a signed release APK over a debug APK (or vice-versa) will fail with an Android signature mismatch error — uninstall the debug build first before switching to the signed release build.

### Debug APK vs Signed Release APK
- **Debug APK (`app-debug.apk`):** Signed with Android's ephemeral debug key, debuggable, ideal for QA testing without configuring release keystore secrets.
- **Signed Release APK (`app-release.apk`):** Signed with your private upload key from GitHub Secrets, non-debuggable, verified with `apksigner`, safe for public distribution and version upgrades.
