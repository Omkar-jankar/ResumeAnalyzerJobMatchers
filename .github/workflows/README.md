# GitHub Actions Workflows (Phase 7)

This directory contains automated CI/CD workflows for **Resume Analyzer and Job Matching System**:

1. `android-debug-apk.yml` — Triggered on `push` to `main` and `workflow_dispatch`. Installs `frontend` dependencies via `npm ci`, runs Vitest unit tests, runs `npm --prefix frontend run sync-android-preview`, runs Android unit tests, builds `app/build/outputs/apk/debug/app-debug.apk`, and uploads artifact **`ResumeAnalyzer-debug-apk`**.
2. `android-release-apk.yml` — Triggered on version tags (`v*.*.*`) and `workflow_dispatch`. Validates all 4 GitHub signing secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`), builds & signs `app/build/outputs/apk/release/app-release.apk`, verifies signature with `apksigner`, uploads **`ResumeAnalyzer-signed-release-apk`**, and creates/updates the GitHub Release on tag pushes.
