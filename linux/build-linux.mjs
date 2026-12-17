// ============================================================
//  MOTOR TOLO 3D — Build de app nativa para Linux x64
//  Empaqueta Electron, arma un lanzador con --no-sandbox y crea
//  un tar.xz portable con instalador para usuario (sin root).
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { packager } from '@electron/packager';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LINUX = __dirname;
const STAGE = path.join(LINUX, '.stage');
const APP_STAGE = path.join(STAGE, 'app');
const OUT = path.join(STAGE, 'out');
const DIST = path.join(STAGE, 'dist', 'MOTOR-TOLO-3D-linux-x64');
const ARCHIVE = path.join(LINUX, 'MOTOR-TOLO-3D-linux-x64.tar.xz');
const APP_NAME = 'MOTOR TOLO 3D';
const APP_VERSION = '1.0.0';
const ELECTRON_VERSION = '32.3.3';

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

async function main() {
  const bundle = path.join(ROOT, 'game.bundle.js');
  if (!fs.existsSync(bundle)) throw new Error('Falta game.bundle.js. Ejecutá primero: npm run build');

  fs.rmSync(STAGE, { recursive: true, force: true });
  fs.mkdirSync(path.join(APP_STAGE, 'www', 'css'), { recursive: true });
  copyFile(path.join(ROOT, 'windows', 'main.cjs'), path.join(APP_STAGE, 'main.cjs'));
  copyFile(path.join(ROOT, 'windows', 'icon.png'), path.join(APP_STAGE, 'icon.png'));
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

  console.log('Empaquetando Electron linux-x64...');
  const appPaths = await packager({
    dir: APP_STAGE,
    out: OUT,
    name: APP_NAME,
    executableName: 'motor-tolo-3d',
    platform: 'linux',
    arch: 'x64',
    electronVersion: ELECTRON_VERSION,
    overwrite: true,
    asar: true,
    prune: true,
    icon: path.join(ROOT, 'windows', 'icon.png'),
    appVersion: APP_VERSION,
    appCopyright: 'Creado por DevPaul',
  });
  const pkgDir = appPaths[0];
  console.log('App empaquetada en:', pkgDir);

  // Recortar locales para achicar el paquete
  const localesDir = path.join(pkgDir, 'locales');
  const keepLocales = new Set(['en-US.pak', 'es.pak', 'es-419.pak']);
  if (fs.existsSync(localesDir)) {
    for (const f of fs.readdirSync(localesDir)) {
      if (!keepLocales.has(f)) fs.rmSync(path.join(localesDir, f), { force: true });
    }
  }
  for (const f of ['resources/default_app.asar']) {
    const p = path.join(pkgDir, f);
    if (fs.existsSync(p)) fs.rmSync(p, { force: true });
  }

  // Lanzador con --no-sandbox para funcionar en cualquier distro sin configurar SUID
  const bin = path.join(pkgDir, 'motor-tolo-3d');
  const binReal = path.join(pkgDir, 'motor-tolo-3d-bin');
  if (fs.existsSync(bin)) fs.renameSync(bin, binReal);
  fs.writeFileSync(bin, `#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
exec "$DIR/motor-tolo-3d-bin" --no-sandbox "$@"
`);
  fs.chmodSync(bin, 0o755);
  fs.chmodSync(binReal, 0o755);
  copyFile(path.join(ROOT, 'LEEME.txt'), path.join(pkgDir, 'LEEME.txt'));
  copyFile(path.join(ROOT, 'LICENSE'), path.join(pkgDir, 'LICENSE'));
  copyFile(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), path.join(pkgDir, 'THIRD_PARTY_NOTICES.md'));

  // Estructura portable con instalador
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  fs.cpSync(pkgDir, path.join(DIST, 'app'), { recursive: true });
  copyFile(path.join(ROOT, 'windows', 'icon.png'), path.join(DIST, 'icon.png'));
  copyFile(path.join(ROOT, 'LEEME.txt'), path.join(DIST, 'LEEME.txt'));
  copyFile(path.join(ROOT, 'LICENSE'), path.join(DIST, 'LICENSE'));
  copyFile(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), path.join(DIST, 'THIRD_PARTY_NOTICES.md'));
  copyFile(path.join(LINUX, 'install.sh'), path.join(DIST, 'install.sh'));
  copyFile(path.join(LINUX, 'uninstall.sh'), path.join(DIST, 'uninstall.sh'));
  fs.chmodSync(path.join(DIST, 'install.sh'), 0o755);
  fs.chmodSync(path.join(DIST, 'uninstall.sh'), 0o755);

  console.log('Comprimiendo tar.xz...');
  fs.rmSync(ARCHIVE, { force: true });
  execFileSync('tar', ['-cJf', ARCHIVE, '-C', path.join(STAGE, 'dist'), 'MOTOR-TOLO-3D-linux-x64'], { stdio: 'inherit' });
  const sizeMb = (fs.statSync(ARCHIVE).size / 1048576).toFixed(1);
  console.log(`Paquete Linux listo: ${ARCHIVE} (${sizeMb} MB)`);

  // Paquete .deb (se arma con ar + tar sin necesitar dpkg-deb)
  try {
    const debRoot = path.join(STAGE, 'deb');
    const debData = path.join(debRoot, 'data');
    const debCtl = path.join(debRoot, 'control');
    fs.rmSync(debRoot, { recursive: true, force: true });
    fs.mkdirSync(path.join(debData, 'opt', 'motor-tolo-3d'), { recursive: true });
    fs.cpSync(pkgDir, path.join(debData, 'opt', 'motor-tolo-3d'), { recursive: true });
    fs.mkdirSync(path.join(debData, 'usr', 'bin'), { recursive: true });
    fs.writeFileSync(path.join(debData, 'usr', 'bin', 'motor-tolo-3d'), '#!/usr/bin/env bash\nexec /opt/motor-tolo-3d/motor-tolo-3d "$@"\n');
    fs.chmodSync(path.join(debData, 'usr', 'bin', 'motor-tolo-3d'), 0o755);
    const debDesktop = '[Desktop Entry]\nType=Application\nName=MOTOR TOLO 3D\nComment=Carrera callejera de motos a golpes — DevPaul\nExec=/opt/motor-tolo-3d/motor-tolo-3d %U\nIcon=motor-tolo-3d\nTerminal=false\nCategories=Game;SportsGame;\nStartupNotify=true\n';
    fs.mkdirSync(path.join(debData, 'usr', 'share', 'applications'), { recursive: true });
    fs.writeFileSync(path.join(debData, 'usr', 'share', 'applications', 'motor-tolo-3d.desktop'), debDesktop);
    fs.mkdirSync(path.join(debData, 'usr', 'share', 'icons', 'hicolor', '512x512', 'apps'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'windows', 'icon.png'), path.join(debData, 'usr', 'share', 'icons', 'hicolor', '512x512', 'apps', 'motor-tolo-3d.png'));
    fs.mkdirSync(debCtl, { recursive: true });
    fs.writeFileSync(path.join(debCtl, 'control'), [
      'Package: motor-tolo-3d',
      'Version: 1.0.0',
      'Section: games',
      'Priority: optional',
      'Architecture: amd64',
      'Maintainer: DevPaul <devpaul@example.com>',
      'Installed-Size: ' + Math.round(fs.statSync(ARCHIVE).size / 1024),
      'Depends: libgtk-3-0, libnss3, libxss1, libasound2, libgbm1, libx11-xcb1, libxcomposite1, libxdamage1, libxrandr2, libatk-bridge2.0-0, libcups2, xdg-utils',
      'Description: MOTOR TOLO 3D - carrera callejera de motos a golpes',
      ' Juego 3D de carrera callejera de motos a golpes, con 4 rutas, 41 pilotos,',
      ' armas, La Tomba, Copa del Barrio y app nativa offline.',
      '',
    ].join('\n'));
    fs.writeFileSync(path.join(debRoot, 'debian-binary'), '2.0\n');
    execFileSync('tar', ['-czf', path.join(debRoot, 'control.tar.gz'), '-C', debCtl, '.']);
    execFileSync('tar', ['-cJf', path.join(debRoot, 'data.tar.xz'), '-C', debData, '.']);
    const debFile = path.join(LINUX, 'motor-tolo-3d_1.0.0_amd64.deb');
    fs.rmSync(debFile, { force: true });
    execFileSync('ar', ['rcs', debFile, 'debian-binary', 'control.tar.gz', 'data.tar.xz'], { cwd: debRoot });
    console.log(`Paquete .deb listo: ${debFile} (${(fs.statSync(debFile).size / 1048576).toFixed(1)} MB)`);
  } catch (err) {
    console.warn('No se pudo generar .deb (opcional):', err.message);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
