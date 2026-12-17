// ============================================================
//  MOTOR TOLO 3D — Build de AppImage portable para Linux x64
//  Requiere APPIMAGETOOL apuntando a appimagetool (o su AppRun extraído)
//  Uso: APPIMAGETOOL=/ruta/appimagetool npm run build:appimage
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TAR = path.join(__dirname, 'MOTOR-TOLO-3D-linux-x64.tar.xz');
const OUT = path.join(__dirname, 'MOTOR-TOLO-3D-x86_64.AppImage');
const WORK = path.join(__dirname, '.stage', 'appimage');
const TOOL = process.env.APPIMAGETOOL || 'appimagetool';

if (!fs.existsSync(TAR)) {
  console.error('Falta linux/MOTOR-TOLO-3D-linux-x64.tar.xz. Corré primero: npm run build:linux');
  process.exit(1);
}
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });
execFileSync('tar', ['-xJf', TAR, '-C', WORK], { stdio: 'inherit' });
const APP = path.join(WORK, 'MOTOR-TOLO-3D.AppDir');
fs.mkdirSync(APP, { recursive: true });
fs.cpSync(path.join(WORK, 'MOTOR-TOLO-3D-linux-x64', 'app'), APP, { recursive: true });
fs.writeFileSync(path.join(APP, 'AppRun'), '#!/usr/bin/env bash\nHERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"\nexec "$HERE/motor-tolo-3d" "$@"\n');
fs.chmodSync(path.join(APP, 'AppRun'), 0o755);
fs.writeFileSync(path.join(APP, 'motor-tolo-3d.desktop'), [
  '[Desktop Entry]', 'Type=Application', 'Name=MOTOR TOLO 3D',
  'Comment=Carrera callejera de motos a golpes — DevPaul',
  'Exec=motor-tolo-3d %U', 'Icon=motor-tolo-3d', 'Terminal=false',
  'Categories=Game;SportsGame;', 'StartupNotify=true', '',
].join('\n'));
fs.copyFileSync(path.join(ROOT, 'windows', 'icon.png'), path.join(APP, 'motor-tolo-3d.png'));
fs.copyFileSync(path.join(ROOT, 'windows', 'icon.png'), path.join(APP, '.DirIcon'));
fs.rmSync(OUT, { force: true });
execFileSync(TOOL, [APP, OUT], { stdio: 'inherit', env: { ...process.env, ARCH: 'x86_64' } });
console.log(`AppImage listo: ${OUT} (${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB)`);
