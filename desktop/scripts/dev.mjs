// Starts the app Vite dev server (if port 5173 isn't already serving), builds
// desktop's main/preload bundles, and launches Electron with --dev so `npm start`
// runs the full desktop app in dev mode with a single command.

import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEV_URL = 'http://localhost:5173';
const desktopDir = fileURLToPath(new URL('..', import.meta.url));
const appDir = fileURLToPath(new URL('../../app/', import.meta.url));

async function isDevServerRunning() {
  try {
    const res = await fetch(DEV_URL, { signal: AbortSignal.timeout(500) });
    return res.ok || res.status < 500;
  } catch {
    return false;
  }
}

let viteServer = null;
if (!(await isDevServerRunning())) {
  const vitePath = createRequire(`${appDir}package.json`).resolve('vite');
  const { createServer } = await import(pathToFileURL(vitePath).href);
  viteServer = await createServer({ root: appDir, configFile: `${appDir}vite.config.ts` });
  await viteServer.listen();
  viteServer.printUrls();
}

const build = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: desktopDir, stdio: 'inherit' });
if (build.status !== 0) {
  await viteServer?.close();
  process.exit(build.status ?? 1);
}

const electronBin = createRequire(`${desktopDir}package.json`)('electron');
const electron = spawn(electronBin, ['.', '--dev'], { cwd: desktopDir, stdio: 'inherit' });

const shutdown = async (code = 0) => {
  if (!electron.killed && electron.exitCode === null) electron.kill();
  await viteServer?.close();
  process.exit(code);
};

process.on('SIGINT', () => void shutdown(0));
process.on('SIGTERM', () => void shutdown(0));
electron.on('error', (err) => {
  console.error(err);
  void shutdown(1);
});
electron.on('exit', (code) => {
  void viteServer?.close().finally(() => process.exit(code ?? 0));
});
