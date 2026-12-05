import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(process.cwd(), '..');

describe('Phase 7 Android Asset Sync & GitHub Actions Workflows', () => {
  it('syncs frontend production build with valid index.html inside app/src/main/assets/webapp', () => {
    const syncScriptPath = path.join(process.cwd(), 'scripts', 'sync-android-assets.mjs');
    expect(fs.existsSync(syncScriptPath)).toBe(true);

    const syncedIndexPath = path.join(
      repoRoot,
      'app',
      'src',
      'main',
      'assets',
      'webapp',
      'index.html'
    );
    expect(fs.existsSync(syncedIndexPath)).toBe(true);
    const html = fs.readFileSync(syncedIndexPath, 'utf-8');
    expect(html).toContain('<div id="root">');
  });

  it('configures android-debug-apk.yml with required triggers, build steps, and artifact path', () => {
    const debugWorkflowPath = path.join(
      repoRoot,
      '.github',
      'workflows',
      'android-debug-apk.yml'
    );
    expect(fs.existsSync(debugWorkflowPath)).toBe(true);
    const yaml = fs.readFileSync(debugWorkflowPath, 'utf-8');

    expect(yaml).toContain('branches:');
    expect(yaml).toContain('- main');
    expect(yaml).toContain('workflow_dispatch:');
    expect(yaml).toContain('npm ci');
    expect(yaml).toContain('npm test');
    expect(yaml).toContain('npm --prefix frontend run sync-android-preview');
    expect(yaml).toContain('./gradlew');
    expect(yaml).toContain(':app:assembleDebug');
    expect(yaml).toContain('name: ResumeAnalyzer-debug-apk');
    expect(yaml).toContain('path: app/build/outputs/apk/debug/app-debug.apk');
  });

  it('configures android-release-apk.yml with GitHub Secrets signing, validation, and release tags', () => {
    const releaseWorkflowPath = path.join(
      repoRoot,
      '.github',
      'workflows',
      'android-release-apk.yml'
    );
    expect(fs.existsSync(releaseWorkflowPath)).toBe(true);
    const yaml = fs.readFileSync(releaseWorkflowPath, 'utf-8');

    expect(yaml).toContain('- "v*.*.*"');
    expect(yaml).toContain('ANDROID_KEYSTORE_BASE64');
    expect(yaml).toContain('ANDROID_KEYSTORE_PASSWORD');
    expect(yaml).toContain('ANDROID_KEY_ALIAS');
    expect(yaml).toContain('ANDROID_KEY_PASSWORD');
    expect(yaml).toContain(':app:assembleRelease');
    expect(yaml).toContain('apksigner');
    expect(yaml).toContain('app/build/outputs/apk/release/app-release.apk');
    expect(yaml).toContain('softprops/action-gh-release');
    // Ensure no hardcoded signing passwords
    expect(yaml).not.toMatch(/STORE_PASSWORD:\s*["'][^$]/);
    expect(yaml).not.toMatch(/KEY_PASSWORD:\s*["'][^$]/);
  });

  it('hardens .gitignore to exclude keystores, env secrets, virtualenvs, and private uploads', () => {
    const gitignore = fs.readFileSync(path.join(repoRoot, '.gitignore'), 'utf-8');
    expect(gitignore).toContain('frontend/node_modules/');
    expect(gitignore).toContain('frontend/dist/');
    expect(gitignore).toContain('backend/venv/');
    expect(gitignore).toContain('.env');
    expect(gitignore).toContain('backend/uploads/*');
    expect(gitignore).toContain('*.jks');
    expect(gitignore).toContain('*.keystore');
  });
});
