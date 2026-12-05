import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendRoot, '..');
const distDir = path.join(frontendRoot, 'dist');
const androidAssetsWebappDir = path.join(repoRoot, 'app', 'src', 'main', 'assets', 'webapp');

function ensureExists(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Expected ${label} not found at: ${filePath}`);
  }
}

function main() {
  ensureExists(distDir, 'Vite dist output directory');
  ensureExists(path.join(distDir, 'index.html'), 'built React index.html');

  // Safely clean only the generated webapp assets subfolder inside Android assets
  fs.rmSync(androidAssetsWebappDir, { recursive: true, force: true });
  fs.mkdirSync(androidAssetsWebappDir, { recursive: true });

  fs.cpSync(distDir, androidAssetsWebappDir, { recursive: true });

  const syncedIndex = path.join(androidAssetsWebappDir, 'index.html');
  ensureExists(syncedIndex, 'synced Android WebView index.html');

  const manifestFile = path.resolve(repoRoot, 'app', 'src', 'main', 'AndroidManifest.xml');
  ensureExists(manifestFile, 'AndroidManifest.xml');

  const syncedEntries = fs.readdirSync(androidAssetsWebappDir);
  console.log(
    `[sync-android-assets] Synced ${syncedEntries.length} top-level entries from frontend/dist to app/src/main/assets/webapp/`
  );
}

try {
  main();
} catch (error) {
  console.error(`[sync-android-assets] Error: ${error.message}`);
  process.exit(1);
}
