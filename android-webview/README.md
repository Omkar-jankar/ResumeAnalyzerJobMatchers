# Android WebView Module Location Note

In Phase 2, `android-webview/` was created as a placeholder folder before the root Gradle Android module (`app/`) was integrated with the React production build preview.

To keep a single unified, non-divergent Android codebase that powers both **Google AI Studio Android Preview** and **GitHub Actions automated APK builds (`app/build/outputs/apk/debug/app-debug.apk` and `app-release.apk`)**, the complete Kotlin + Jetpack Compose + WebView implementation is maintained in the root Android module:

- `build.gradle.kts` & `settings.gradle.kts`
- `app/build.gradle.kts`
- `app/src/main/AndroidManifest.xml`
- `app/src/main/java/com/example/MainActivity.kt`
- `app/src/main/java/com/example/ResumeAnalyzerWebApp.kt`
- `app/src/main/java/com/example/WebAppConfig.kt`
- `app/src/main/assets/webapp/` (synced by `npm --prefix frontend run sync-android-preview`)
- `app/src/test/java/com/example/` (JVM unit tests & Robolectric tests)
