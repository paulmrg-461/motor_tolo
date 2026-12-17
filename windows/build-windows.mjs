// ============================================================
//  MOTOR TOLO 3D — Build de app nativa instalable para Windows
//  Empaqueta Electron (win32 x64), genera app.asar y compila el
//  instalador NSIS (.exe) sin necesitar Wine ni Windows.
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { packager } from '@electron/packager';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WIN = __dirname;
const STAGE = path.join(WIN, '.stage');
const APP_STAGE = path.join(STAGE, 'app');
const OUT = path.join(WIN, '.stage', 'out');
const CACHE = path.join(WIN, '.cache');
const NSIS_URL = 'https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis%402.0.4/nsis-bundle-3.13.tar.gz';
const APP_NAME = 'MOTOR TOLO 3D';
const APP_VERSION = '1.0.0';
const ELECTRON_VERSION = '32.3.3';
const OUT_EXE = path.join(WIN, 'MOTOR-TOLO-3D-Setup.exe');

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else copyFile(s, d);
  }
}

async function ensureNsis() {
  const bundleDir = path.join(CACHE, 'nsis-bundle');
  const wrapper = path.join(bundleDir, 'makensis');
  if (fs.existsSync(wrapper)) return bundleDir;
  fs.mkdirSync(CACHE, { recursive: true });
  const tgz = path.join(CACHE, 'nsis-bundle.tar.gz');
  console.log('Descargando NSIS 3.13...');
  const res = await fetch(NSIS_URL);
  if (!res.ok) throw new Error(`No se pudo descargar NSIS: HTTP ${res.status}`);
  fs.writeFileSync(tgz, Buffer.from(await res.arrayBuffer()));
  fs.rmSync(bundleDir, { recursive: true, force: true });
  fs.mkdirSync(bundleDir, { recursive: true });
  execFileSync('tar', ['-xzf', tgz, '-C', bundleDir, '--strip-components=1'], { stdio: 'inherit' });
  fs.chmodSync(wrapper, 0o755);
  fs.chmodSync(path.join(bundleDir, 'linux', 'x64', 'makensis'), 0o755);
  return bundleDir;
}

async function main() {
  const bundle = path.join(ROOT, 'game.bundle.js');
  if (!fs.existsSync(bundle)) throw new Error('Falta game.bundle.js. Ejecutá primero: npm run build');
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) throw new Error('Falta index.html');

  // 1. Staging de la app Electron
  fs.rmSync(STAGE, { recursive: true, force: true });
  fs.mkdirSync(path.join(APP_STAGE, 'www', 'css'), { recursive: true });
  copyFile(path.join(WIN, 'main.cjs'), path.join(APP_STAGE, 'main.cjs'));
  copyFile(path.join(WIN, 'icon.ico'), path.join(APP_STAGE, 'icon.ico'));
  copyFile(path.join(WIN, 'icon.png'), path.join(APP_STAGE, 'icon.png'));
  copyFile(path.join(ROOT, 'index.html'), path.join(APP_STAGE, 'www', 'index.html'));
  copyFile(path.join(ROOT, 'game.bundle.js'), path.join(APP_STAGE, 'www', 'game.bundle.js'));
  copyFile(path.join(ROOT, 'css', 'estilo.css'), path.join(APP_STAGE, 'www', 'css', 'estilo.css'));
  copyFile(path.join(ROOT, 'LICENSE'), path.join(APP_STAGE, 'LICENSE'));
  copyFile(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), path.join(APP_STAGE, 'THIRD_PARTY_NOTICES.md'));
  fs.writeFileSync(path.join(APP_STAGE, 'package.json'), JSON.stringify({
    name: 'motor-tolo-3d',
    productName: APP_NAME,
    version: APP_VERSION,
    description: 'MOTOR TOLO 3D — carrera callejera de motos a golpes. Creado por DevPaul.',
    main: 'main.cjs',
    author: 'DevPaul',
    license: 'MIT',
  }, null, 2));

  // 2. Empaquetar Electron para Windows x64
  console.log('Empaquetando Electron win32-x64...');
  const appPaths = await packager({
    dir: APP_STAGE,
    out: OUT,
    name: APP_NAME,
    executableName: APP_NAME,
    platform: 'win32',
    arch: 'x64',
    electronVersion: ELECTRON_VERSION,
    overwrite: true,
    asar: true,
    prune: true,
    icon: path.join(WIN, 'icon.ico'),
    appVersion: APP_VERSION,
    appCopyright: 'Creado por DevPaul',
    win32metadata: {
      CompanyName: 'DevPaul',
      FileDescription: 'MOTOR TOLO 3D — carrera callejera de motos a golpes',
      ProductName: APP_NAME,
      InternalName: APP_NAME,
      OriginalFilename: `${APP_NAME}.exe`,
      ShortcutName: APP_NAME,
    },
  });
  const pkgDir = appPaths[0];
  console.log('App empaquetada en:', pkgDir);

  // 3. Recortar locales innecesarios para achicar el instalador
  const localesDir = path.join(pkgDir, 'locales');
  const keepLocales = new Set(['en-US.pak', 'es.pak', 'es-419.pak']);
  if (fs.existsSync(localesDir)) {
    for (const f of fs.readdirSync(localesDir)) {
      if (!keepLocales.has(f)) fs.rmSync(path.join(localesDir, f), { force: true });
    }
  }
  const defaultAppAsar = path.join(pkgDir, 'resources', 'default_app.asar');
  if (fs.existsSync(defaultAppAsar)) fs.rmSync(defaultAppAsar, { force: true });
  copyFile(path.join(ROOT, 'LEEME.txt'), path.join(pkgDir, 'LEEME.txt'));
  copyFile(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), path.join(pkgDir, 'THIRD_PARTY_NOTICES.md'));

  // 4. Compilar instalador NSIS
  const nsisDir = await ensureNsis();
  console.log('Compilando instalador NSIS...');
  execFileSync(path.join(nsisDir, 'makensis'), [
    '-NOCD',
    `-DAPP_DIR=${pkgDir}`,
    `-DOUTFILE=${OUT_EXE}`,
    `-DICON=${path.join(WIN, 'icon.ico')}`,
    `-DLICENSE_FILE=${path.join(ROOT, 'LICENSE')}`,
    path.join(WIN, 'installer.nsi'),
  ], { stdio: 'inherit', env: { ...process.env, NSISDIR: path.join(nsisDir, 'windows') } });

  const sizeMb = (fs.statSync(OUT_EXE).size / 1048576).toFixed(1);
  console.log(`Instalador listo: ${OUT_EXE} (${sizeMb} MB)`);
  console.log(`App desempaquetada: ${pkgDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
