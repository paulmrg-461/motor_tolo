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
import { NetManager } from './net.js';
import { loadRiggedAssets } from './rigged.js';
import { loadBikeModels } from './bikeModels.js';
import { roadCenter, roadSlope } from './world.js';
import { RIDERS, WEAPONS, ROUTES } from './const.js';
import { getSplitLayout } from './splitscreen.js';
import { buildCityLayout } from './citymap.js';
import { clamp, damp } from './utils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
  'Las rampas amarillas te hacen volar: saltá baches y autos y aterrizá para ganar nitro.',
  'Pisá las placas azules con flechas: te dan nitro y un impulso automático para adelantar.',
  'Largada perfecta: esperá las 3 luces rojas y acelerá justo antes del ¡YA! para salir con turbo.',
  'En el aire de una rampa, mantené NITRO para girar 360° y aterrizar con TRUCO AÉREO (+18 nitro).',
  'En PC, Linux y Windows podés jugar de a 2, 3 o 4 en PANTALLA DIVIDIDA desde el menú.',
  'En el taller mejorás motor, carrocería, mano dura y nitro con monedas.',
  'Si subís el calor con KOs, La Tomba sale a perseguirte.',
  'La Presa de Pavo te devuelve vida; el Pepino pega fuerte.',
  'En Android podés correr en red por WiFi o Bluetooth: creá una sala y hasta 4 pilotos en la misma carrera.',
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
  try {
    await loadBikeModels();
  } catch (e) {
    console.warn('No se pudieron cargar las motos GLB; se usan motos procedurales:', e);
  }
  setLoading('ARMANDO CARRETERAS, MOTORES Y AUDIO...');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: !lowQuality, powerPreference: 'high-performance', alpha: false, stencil: false, desynchronized: true,
    });
  } catch (err) {
    fail('No se pudo iniciar WebGL. Actualizá la tarjeta gráfica o abrí el juego en Chrome/Edge actualizado.\n\n' + err);
    throw err;
  }
  let basePixelRatio = Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 1.5);
  let resScale = 1;
  function applyRenderScale() {
    const pr = Math.max(0.62, basePixelRatio * resScale);
    if (Math.abs(renderer.getPixelRatio() - pr) < 0.01) return;
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (composer) composer.setPixelRatio(pr);
  }
  renderer.setPixelRatio(basePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  if (!lowQuality) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Las sombras se refrescan a 30 Hz (20 Hz en movil), no en cada frame.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 950);
  camera.position.set(0, 3, 8);

  // Postprocesado (bloom suave) y reflejos de entorno para calidad alta
  let composer = null, bloomPass = null;
  if (!lowQuality) {
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(pr);
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.36, 1.04);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    // MSAA en los render targets del compositor para bordes suaves
    if (composer.renderTarget1) composer.renderTarget1.samples = 4;
    if (composer.renderTarget2) composer.renderTarget2.samples = 4;
  }

  const pmrem = lowQuality ? null : new THREE.PMREMGenerator(renderer);
  if (pmrem) pmrem.compileEquirectangularShader();
  let envRT = null, envRouteId = null;

  function makeEnvTexture(route) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');
    const hex = (v) => '#' + (v >>> 0).toString(16).padStart(6, '0').slice(-6);
    const topC = new THREE.Color(route.sky.top);
    const botC = new THREE.Color(route.sky.bottom);
    const mid = botC.clone().lerp(topC, 0.5);
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, hex(topC.getHex()));
    grad.addColorStop(0.44, hex(mid.getHex()));
    grad.addColorStop(0.52, hex(botC.getHex()));
    grad.addColorStop(0.6, '#3a3b3f');
    grad.addColorStop(1, '#15171c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    const sx = route.night ? 300 : route.weather === 'sunset' ? 760 : 640;
    const sy = route.night ? 185 : route.weather === 'sunset' ? 248 : 160;
    const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, route.weather === 'sunset' ? 190 : 130);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.2, route.night ? 'rgba(170,200,255,0.7)' : route.weather === 'sunset' ? 'rgba(255,190,110,0.8)' : 'rgba(255,245,210,0.75)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 1024, 512);
    // franja de horizonte luminosa y ciudad lejana
    ctx.fillStyle = route.night ? 'rgba(40,60,110,0.25)' : 'rgba(255,210,150,0.22)';
    ctx.fillRect(0, 246, 1024, 34);
    ctx.fillStyle = route.night ? 'rgba(8,12,24,0.8)' : 'rgba(40,42,55,0.55)';
    for (let x = 0; x < 1024; x += 26) {
      const h = 12 + ((x * 17) % 34);
      ctx.fillRect(x, 290 - h, 18, h + 40);
    }
    // luces de ventanas, farolas y neón para que los reflejos tengan vida
    let es = route.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 11);
    const ernd = () => { es = (es * 1664525 + 1013904223) >>> 0; return es / 4294967296; };
    const lightAlpha = route.night ? 0.9 : route.weather === 'sunset' ? 0.62 : 0.35;
    const cols = ['255,214,130', '255,240,210', '120,210,255', '255,120,150', '255,160,80', '160,240,170'];
    for (let i = 0; i < 140; i++) {
      const x = ernd() * 1024, yy = 290 + ernd() * 55;
      const cc = cols[(ernd() * cols.length) | 0];
      ctx.fillStyle = `rgba(${cc},${0.25 + ernd() * lightAlpha * 0.65})`;
      const ww = 2 + ernd() * 7, hh = 2 + ernd() * 6;
      ctx.fillRect(x, yy, ww, hh);
    }
    for (const [nx, col] of [[160, '255,70,90'], [340, '70,210,255'], [560, '255,215,90'], [760, '255,110,190']]) {
      const gg = ctx.createLinearGradient(nx - 50, 0, nx + 50, 0);
      gg.addColorStop(0, `rgba(${col},0)`);
      gg.addColorStop(0.5, `rgba(${col},${route.night ? 0.75 : 0.28})`);
      gg.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = gg;
      ctx.fillRect(nx - 58, 262, 116, 18);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function updateEnvironment(route) {
    if (!pmrem || !route || envRouteId === route.id) return;
    envRouteId = route.id;
    const tex = makeEnvTexture(route);
    const rt = pmrem.fromEquirectangular(tex);
    tex.dispose();
    if (envRT) envRT.dispose();
    envRT = rt;
    scene.environment = rt.texture;
    scene.environmentIntensity = route.night ? 0.5 : route.rain ? 0.72 : 0.82;
    // sombras reales direccionales en PC de calidad alta
    const w = game?.world;
    if (!lowQuality && w?.sun) {
      const sun = w.sun;
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 170;
      sun.shadow.camera.left = -42;
      sun.shadow.camera.right = 42;
      sun.shadow.camera.top = 42;
      sun.shadow.camera.bottom = -42;
      sun.shadow.bias = -0.00022;
      sun.shadow.normalBias = 0.025;
      if (!sun.target.parent) scene.add(sun.target);
    }
    if (!lowQuality && w?.road) w.road.receiveShadow = true;
  }

  const audio = new GameAudio();
  const input = new InputManager();
  const fx = new FX(scene);
  document.body.classList.toggle('touch-mode', touchDevice);

  const game = new Game({ scene, camera, audio, input, fx });
  game.envHook = (route) => updateEnvironment(route);
  const ui = new UI(game, audio);
  game.ui = ui;
  const net = new NetManager(game, ui);
  game.net = net;
  ui.net = net;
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
  let wasSplit = false;
  const splitCameras = [camera];
  const splitStates = [];

  function ensureSplitCamera(i) {
    if (!splitCameras[i]) splitCameras[i] = new THREE.PerspectiveCamera(62, 1, 0.1, 950);
    if (!splitStates[i]) splitStates[i] = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 64, first: true };
    return splitCameras[i];
  }

  function updateSunShadow(p) {
    if (lowQuality || !game.world?.sun?.castShadow || !p) return;
    // La sombra solo se redibuja a 30 Hz (20 movil / 10 menu): actualizamos la
    // luz con la misma cadencia para no recalcular su matriz en cada frame.
    if (!renderer.shadowMap.needsUpdate) return;
    const route = game.route;
    const sun = game.world.sun;
    const px = roadCenter(route, p.distance) + p.x;
    const pz = -p.distance;
    sun.position.set(px - 30, 62, pz + 26);
    if (sun.target) {
      sun.target.position.set(px, 0, pz - 8);
      sun.target.updateMatrixWorld();
    }
  }

  function updateSplitCamera(cam, st, p, dt, rect, idx) {
    const route = game.route;
    const cx = roadCenter(route, p.distance) + p.x;
    const cz = -p.distance;
    const slope = roadSlope(route, p.distance);
    const len = Math.sqrt(1 + slope * slope) || 1;
    const tx = slope / len, tz = -1 / len;
    const speedN = clamp(p.speed / 52, 0, 1.3);
    const air = Math.max(0, p.airY || 0);
    const dist = 6.0 + speedN * 1.8 + (p.boosting ? 0.9 : 0);
    const height = 2.65 + speedN * 0.28 - (p.crashed ? 0.35 : 0) + air * 0.72;
    _wantPos.set(cx - tx * dist, height, cz - tz * dist);
    _wantLook.set(cx + tx * 10, 1.12 + air * 0.48, cz + tz * 10);
    if (st.first) { st.pos.copy(_wantPos); st.target.copy(_wantLook); st.first = false; }
    st.pos.x = damp(st.pos.x, _wantPos.x, 7.5, dt);
    st.pos.y = damp(st.pos.y, _wantPos.y, 5.5, dt);
    st.pos.z = damp(st.pos.z, _wantPos.z, 7.5, dt);
    st.target.x = damp(st.target.x, _wantLook.x, 8.5, dt);
    st.target.y = damp(st.target.y, _wantLook.y, 6, dt);
    st.target.z = damp(st.target.z, _wantLook.z, 8.5, dt);
    const targetFov = 61 + clamp(p.speed / 55, 0, 1.35) * 13 + (p.boosting ? 6 : 0);
    st.fov = damp(st.fov, targetFov, 4.5, dt);
    cam.position.copy(st.pos);
    const shake = game.cameraShake || 0;
    if (shake > 0.001) {
      cam.position.x += (Math.random() - 0.5) * shake * 0.55;
      cam.position.y += (Math.random() - 0.5) * shake * 0.42;
      cam.position.z += (Math.random() - 0.5) * shake * 0.4;
    }
    const hitK = (p.hitReact || 0) > 0 ? Math.min(1, (p.hitReact || 0) * 2.2) : 0;
    if (hitK > 0.01) {
      cam.position.x += (p.knockX || 0) * 0.045 * hitK;
      cam.position.y -= Math.min(0.22, (p.hitPower || 0) * 0.06) * hitK;
    }
    cam.lookAt(st.target.x + (shake ? (Math.random() - 0.5) * shake * 0.3 : 0), st.target.y, st.target.z);
    if (!p.crashed) {
      const hitRollCam = clamp((p.hitRoll || 0) * 0.42 + (p.riderRoll || 0) * 0.28, -0.24, 0.24);
      cam.rotateZ(-(p.steer || 0) * 0.04 * clamp(p.speed / 45, 0, 1) + hitRollCam);
    }
    let projDirty = false;
    if (rect) {
      const aspect = (rect.w * window.innerWidth) / Math.max(1, rect.h * window.innerHeight);
      if (Math.abs(cam.aspect - aspect) > 0.001) { cam.aspect = aspect; projDirty = true; }
    }
    if (Math.abs(cam.fov - st.fov) > 0.02) {
      cam.fov = st.fov;
      projDirty = true;
    }
    if (projDirty) cam.updateProjectionMatrix();
  }

  function updateCamera(dt) {
    const locals = game.localPlayers || [];
    const p = game.player;
    if (!p) return;
    if (locals.length > 1 && game.state !== 'menu') {
      const layout = getSplitLayout(locals.length);
      for (let i = 0; i < locals.length; i++) {
        const cam = ensureSplitCamera(i);
        const st = splitStates[i];
        updateSplitCamera(cam, st, locals[i], dt, layout[i], i);
      }
      updateSunShadow(p);
      wasSplit = true;
      return;
    }
    if (wasSplit) { wasSplit = false; firstCam = true; }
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
      const air = Math.max(0, p.airY || 0);
      const dist = 6.0 + speedN * 1.8 + (p.boosting ? 0.9 : 0);
      const height = 2.65 + speedN * 0.28 - (p.crashed ? 0.35 : 0) + air * 0.72;
      _wantPos.set(cx - tx * dist, height, cz - tz * dist);
      _wantLook.set(cx + tx * 10, 1.12 + air * 0.48, cz + tz * 10);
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
    const hitK = game.state !== 'menu' && (p.hitReact || 0) > 0 ? Math.min(1, (p.hitReact || 0) * 2.2) : 0;
    if (hitK > 0.01) {
      camera.position.x += (p.knockX || 0) * 0.045 * hitK;
      camera.position.y -= Math.min(0.22, (p.hitPower || 0) * 0.06) * hitK;
    }
    camera.lookAt(camTarget.x + (shake ? (Math.random() - 0.5) * shake * 0.3 : 0), camTarget.y, camTarget.z);
    if (game.state !== 'menu' && !p.crashed) {
      const hitRollCam = clamp((p.hitRoll || 0) * 0.42 + (p.riderRoll || 0) * 0.28, -0.24, 0.24);
      camera.rotateZ(-p.steer * 0.04 * clamp(p.speed / 45, 0, 1) + hitRollCam);
    }
    if (Math.abs(camera.fov - fovCur) > 0.02) {
      camera.fov = fovCur;
      camera.updateProjectionMatrix();
    }
    updateSunShadow(p);
    const aspectNow = window.innerWidth / Math.max(1, window.innerHeight);
    if (Math.abs(camera.aspect - aspectNow) > 0.001) {
      camera.aspect = aspectNow;
      camera.updateProjectionMatrix();
    }
    firstCam = false;
  }

  function onResize() {
    const w = window.innerWidth, h = Math.max(1, window.innerHeight);
    basePixelRatio = Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 1.5);
    applyRenderScale();
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(Math.max(0.62, basePixelRatio * resScale));
      composer.setSize(w, h);
      if (composer.renderTarget1) composer.renderTarget1.samples = 4;
      if (composer.renderTarget2) composer.renderTarget2.samples = 4;
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize);

  // ---------------------------------------------------------
  //  Bucle principal
  // ---------------------------------------------------------
  function renderSplitFrame() {
    const locals = game.localPlayers || [];
    if (locals.length <= 1 || game.state === 'menu') return false;
    const W = window.innerWidth, H = Math.max(1, window.innerHeight);
    const rects = getSplitLayout(locals.length);
    renderer.setScissorTest(true);
    renderer.autoClear = false;
    for (let i = 0; i < locals.length; i++) {
      const r = rects[i];
      const vx = Math.floor(r.x * W);
      const vy = Math.floor(H - (r.y + r.h) * H);
      const vw = Math.ceil(r.w * W);
      const vh = Math.ceil(r.h * H);
      renderer.setViewport(vx, vy, vw, vh);
      renderer.setScissor(vx, vy, vw, vh);
      renderer.clear(true, true, true);
      renderer.render(scene, splitCameras[i] || camera);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.autoClear = true;
    return true;
  }

  function renderFrame() {
    if (renderSplitFrame()) return;
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }
  let last = performance.now();
  let perfAcc = 0, perfFrames = 0, perfSlow = 0, shadowAcc = 1;
  let lastGateAt = 0;
  function frame(now) {
    // Electron/escritorio: en menu/garaje y pausa alcanza con 30/15 Hz para no
    // gastar GPU dibujando la escena de fondo a 60 fps.
    const gateState = game.state;
    const gateInterval = gateState === 'menu' ? 1000 / 30 : (gateState === 'paused' ? 1000 / 15 : 0);
    if (gateInterval > 0 && lastGateAt && now - lastGateAt < gateInterval - 1.5) return;
    lastGateAt = now;
    const rawDt = Math.max(0.001, (now - last) / 1000);
    const dt = Math.min(0.05, rawDt);
    last = now;
    if (document.hidden) return;
    if (renderer.shadowMap.enabled) {
      shadowAcc += dt;
      const shadowEvery = lowQuality ? 1 / 20 : (game.state === 'menu' || game.state === 'paused' ? 1 / 10 : 1 / 30);
      if (shadowAcc >= shadowEvery) {
        shadowAcc = 0;
        renderer.shadowMap.needsUpdate = true;
      }
    }
    game.update(dt);
    ui.update(dt, game);
    audio.update(dt, game.state !== 'paused');
    updateCamera(dt);
    const splitNow = (game.localPlayers?.length || 1) > 1 && game.state !== 'menu';
    if (!splitNow) fx.updateNumbers(dt, camera);
    renderFrame();
    // Resolucion dinamica suave: mantiene FPS estables en GPU integradas.
    if (game.state === 'race' || game.state === 'countdown' || game.state === 'finished') {
      perfAcc += rawDt;
      perfFrames++;
      if (rawDt > 0.028) perfSlow++;
      if (perfAcc >= 1.2) {
        const fps = perfFrames / perfAcc;
        const slowRatio = perfSlow / Math.max(1, perfFrames);
        let changed = false;
        if ((fps < 48 || slowRatio > 0.22) && resScale > 0.64) {
          resScale = Math.max(0.62, resScale - 0.1);
          changed = true;
        } else if (fps > 57 && slowRatio < 0.06 && resScale < 1) {
          resScale = Math.min(1, resScale + 0.05);
          changed = true;
        }
        if (changed) applyRenderScale();
        perfAcc = 0; perfFrames = 0; perfSlow = 0;
      }
    } else {
      perfAcc = 0; perfFrames = 0; perfSlow = 0;
    }
  }

  // API de depuración y pruebas
  window.__TOLO__ = {
    game, ui, net, audio, input, fx, scene, renderer, camera, THREE, lowQuality, RIDERS, WEAPONS, ROUTES, buildCityLayout, composer, bloomPass, updateEnvironment,
    splitCameras, getSplitLayout, renderSplitFrame,
    step(seconds = 0.1, dt = 1 / 60) {
      const n = Math.max(1, Math.ceil(seconds / dt));
      for (let i = 0; i < n; i++) {
        game.update(dt);
        ui.update(dt, game);
        audio.update(dt, game.state !== 'paused');
        updateCamera(dt);
        const splitNow = (game.localPlayers?.length || 1) > 1 && game.state !== 'menu';
        if (!splitNow) fx.updateNumbers(dt, camera);
      }
    },
    render() {
      updateCamera(0);
      renderFrame();
    },
    updateCamera,
  };

  // primer cuadro
  updateCamera(0);
  renderFrame();
  ui.onMenu();
  setLoading('LISTO');
  hideLoading();
  renderer.setAnimationLoop(frame);
}

boot().catch((err) => {
  console.error(err);
  fail('No se pudo iniciar MOTOR TOLO 3D:\n\n' + (err?.stack || err));
});
