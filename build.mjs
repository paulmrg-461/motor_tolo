// Build de MOTOR TOLO 3D: embebe modelos .glb y todo el juego en game.bundle.js
import esbuild from 'esbuild';

const debug = process.argv.includes('--debug');
await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: !debug,
  outfile: 'game.bundle.js',
  logLimit: 0,
  loader: { '.glb': 'dataurl' },
});
console.log(debug ? 'Bundle debug listo: game.bundle.js' : 'Bundle listo: game.bundle.js');
