// ============================================================
//  MOTOR TOLO 3D — arranque
//  Creado por DevPaul
// ============================================================
import * as THREE from 'three';
import { GameAudio } from './audio.js';
import { InputManager, detectTouch } from './input.js';
import { FX } from './fx.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { loadRiggedAssets } from './rigged.js';
import { roadCenter, roadSlope } from './world.js';
import { RIDERS } from './const.js';
import { clamp, damp } from './utils.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
const touchDevice = detectTouch();
const lowQuality = params.get('low') === '1' || (touchDevice && params.get('low') !== '0');

function setLoading(text) {
  const el = document.getElementById('loadingText');
  if (el && text) el.textContent = text;
}
function hideLoading() {
  document.getElementById('loading')?.classList.add('hidden');
}
function fail(msg) {
  hideLoading();
  const div = document.createElement('div');
  div.style.cssText = 'position:fixed;inset:0;z-index:999;display:grid;place-items:center;background:#070a13;color:#ffb7b2;font:15px monospace;padding:36px;text-align:center';
  div.textContent = msg;
  document.body.appendChild(div);
}

window.addEventListener('error', (e) => console.error(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => console.error(e.reason));

const LOADING_TIPS = [
  'Pegate detrás de un rival para agarrar rebufo y recargar nitro.',
  'Salí del rebufo por un costado para disparar la honda.',
  'El casco te da un escudo azul que absorbe el próximo golpe.',
  'Pasá rozando los autos sin chocarlos: ganás nitro extra.',
  'Los golpes seguidos arman racha x2…x9 y suman más monedas.',
  'En el taller mejorás motor, carrocería y mano dura con monedas.',
  'Si subís el calor con KOs, La Tomba sale a perseguirte.',
  'La Presa de Pavo te devuelve vida; el Pepino pega fuerte.',
];

async function boot() {
  const tipEl = document.getElementById('loadingTip');
  if (tipEl) tipEl.textContent = '💡 ' + LOADING_TIPS[(Math.random() * LOADING_TIPS.length) | 0];
  setLoading('CARGANDO PILOTOS 3D Y MOTOS...');
  try {
    await loadRiggedAssets();
  } catch (e) {
    console.warn('No se pudieron cargar los GLB; se usan pilotos procedurales:', e);
  }
  setLoading('ARMANDO CARRETERAS, MOTORES Y AUDIO...');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: !lowQuality, powerPreference: 'high-performance', alpha: false,
    });
  } catch (err) {
    fail('No se pudo iniciar WebGL. Actualizá la tarjeta gráfica o abrí el juego en Chrome/Edge actualizado.\n\n' + err);
    throw err;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 950);
  camera.position.set(0, 3, 8);

  const audio = new GameAudio();
  const input = new InputManager();
  const fx = new FX(scene);
  document.body.classList.toggle('touch-mode', touchDevice);

  const game = new Game({ scene, camera, audio, input, fx });
  const ui = new UI(game, audio);
  game.ui = ui;
  game.init(lowQuality);

  input.onFirstInput(() => {
    audio.unlock();
    if (lowQuality && audio.ctx) audio.startMusic();
  });
  const unlock = () => { audio.unlock(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  window.addEventListener('touchstart', unlock, { once: true, passive: true });

  // ---------------------------------------------------------
  //  Cámara: persecución en carrera, órbita en el garaje
  // ---------------------------------------------------------
  const camPos = new THREE.Vector3(0, 3.2, 8);
  const camTarget = new THREE.Vector3(0, 1.0, 0);
  const _wantPos = new THREE.Vector3();
  const _wantLook = new THREE.Vector3();
  let fovCur = 64;
  let orbitAngle = 0.7;
  let firstCam = true;

  function updateCamera(dt) {
    const p = game.player;
    if (!p) return;
    const route = game.route;
    const cx = roadCenter(route, p.distance) + p.x;
    const cz = -p.distance;
    if (game.state === 'menu') {
      orbitAngle += dt * 0.24;
      const r = 5.8;
      _wantPos.set(cx + Math.sin(orbitAngle) * r, 2.3 + Math.sin(orbitAngle * 0.7) * 0.2, cz + Math.cos(orbitAngle) * r);
      // desplazamos la mirada a la izquierda para que la moto quede libre del panel
      const dirX = cx - _wantPos.x, dirZ = cz - _wantPos.z;
      const dl = Math.hypot(dirX, dirZ) || 1;
      const rx = -dirZ / dl, rz = dirX / dl;
      const shift = window.innerWidth > 760 ? 2.35 : 0;
      _wantLook.set(cx - rx * shift, 0.95, cz - rz * shift);
      camPos.lerp(_wantPos, firstCam ? 1 : 1 - Math.exp(-4.5 * dt));
      camTarget.lerp(_wantLook, firstCam ? 1 : 1 - Math.exp(-5 * dt));
      fovCur = damp(fovCur, 58, 4, dt);
    } else {
      const slope = roadSlope(route, p.distance);
      const len = Math.sqrt(1 + slope * slope) || 1;
      const tx = slope / len, tz = -1 / len;
      const speedN = clamp(p.speed / 52, 0, 1.3);
      const dist = 6.0 + speedN * 1.8 + (p.boosting ? 0.9 : 0);
      const height = 2.65 + speedN * 0.28 - (p.crashed ? 0.35 : 0);
      _wantPos.set(cx - tx * dist, height, cz - tz * dist);
      _wantLook.set(cx + tx * 10, 1.12, cz + tz * 10);
      if (firstCam) { camPos.copy(_wantPos); camTarget.copy(_wantLook); }
      camPos.x = damp(camPos.x, _wantPos.x, 7.5, dt);
      camPos.y = damp(camPos.y, _wantPos.y, 5.5, dt);
      camPos.z = damp(camPos.z, _wantPos.z, 7.5, dt);
      camTarget.x = damp(camTarget.x, _wantLook.x, 8.5, dt);
      camTarget.y = damp(camTarget.y, _wantLook.y, 6, dt);
      camTarget.z = damp(camTarget.z, _wantLook.z, 8.5, dt);
      const targetFov = 61 + clamp(p.speed / 55, 0, 1.35) * 13 + (p.boosting ? 6 : 0);
      fovCur = damp(fovCur, targetFov, 4.5, dt);
    }
    const shake = game.cameraShake || 0;
    camera.position.copy(camPos);
    if (shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.55;
      camera.position.y += (Math.random() - 0.5) * shake * 0.42;
      camera.position.z += (Math.random() - 0.5) * shake * 0.4;
    }
    camera.lookAt(camTarget.x + (shake ? (Math.random() - 0.5) * shake * 0.3 : 0), camTarget.y, camTarget.z);
    if (Math.abs(camera.fov - fovCur) > 0.02) {
      camera.fov = fovCur;
      camera.updateProjectionMatrix();
    }
    firstCam = false;
  }

  function onResize() {
    const w = window.innerWidth, h = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize);

  // ---------------------------------------------------------
  //  Bucle principal
  // ---------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    game.update(dt);
    ui.update(dt, game);
    audio.update(dt, game.state !== 'paused');
    updateCamera(dt);
    fx.updateNumbers(dt, camera);
    renderer.render(scene, camera);
  }

  // API de depuración y pruebas
  window.__TOLO__ = {
    game, ui, audio, input, fx, scene, renderer, camera, THREE, lowQuality, RIDERS,
    step(seconds = 0.1, dt = 1 / 60) {
      const n = Math.max(1, Math.ceil(seconds / dt));
      for (let i = 0; i < n; i++) {
        game.update(dt);
        ui.update(dt, game);
        audio.update(dt, game.state !== 'paused');
        updateCamera(dt);
        fx.updateNumbers(dt, camera);
      }
    },
    render() {
      updateCamera(0);
      renderer.render(scene, camera);
    },
    updateCamera,
  };

  // primer cuadro
  updateCamera(0);
  renderer.render(scene, camera);
  ui.onMenu();
  setLoading('LISTO');
  hideLoading();
  renderer.setAnimationLoop(frame);
}

boot().catch((err) => {
  console.error(err);
  fail('No se pudo iniciar MOTOR TOLO 3D:\n\n' + (err?.stack || err));
});
