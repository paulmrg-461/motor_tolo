// ============================================================
//  MOTOR TOLO 3D — motor de carrera y combate callejero
//  Creado por DevPaul
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  RIDERS, ROUTES, DIFFICULTIES, WEAPONS, PICKUP_POOL, SPONSORS,
  FART_PHRASES, RIDER_SIZES, BODY_PROFILES, STORAGE_KEY, COP_CFG,
  UPGRADES, UPGRADE_COSTS, MAX_UPGRADE_LEVEL, CHARGE_TIME, CHARGE_HEAVY,
  CUP_ROUTES, CUP_POINTS, PLAYER_STYLES, NEON_OPTIONS, NEON_BY_ID,
} from './const.js';
import { clamp, damp, rand, randInt, chance, pick, dist2 } from './utils.js';
import {
  buildWorld, roadCenter, roadSlope, roadYaw,
} from './world.js';
import { makeBike, paintBike, makeWeaponModel, makePickupMesh, makePickupFxBatch, makeTrafficCar, createTrafficBatch, makeCopBike, makePotholeMesh, makePotholeBatch, makeCoinMesh, makeCoinBatch, makeRampBatch, makeNitroPadBatch, makeRacerShadowBatch, makeRacerGlowBatch, setBikeNeon } from './bikes.js';
import { BIKE_MODEL_INFO } from './bikeModels.js';
import { LOCAL_PLAYER_COLORS, localPlayerPaletteIndex } from './splitscreen.js';
import { createRider, updateRiderPose, mountWeaponOnRider } from './rider.js';

const NO_INPUT = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
const BOOST_MULT = 1.24;
const BOOST_DRAIN = 30;
const BOOST_REGEN = 7.5;
const ELIM_INTERVAL = 30;
const ZERO_HOME = { x: 0, y: 0.11, z: 0.12 };
const ZERO_POS = { x: 0, y: 0, z: 0 };
// Posición temporal compartida para FX: los métodos de FX copian x/y/z en
// el acto, así evitamos crear un objeto literal por cada chispa/humo.
const _fxPos = { x: 0, y: 0, z: 0 };
function fxPos(x, y, z) { _fxPos.x = x; _fxPos.y = y; _fxPos.z = z; return _fxPos; }

export const BIKE_PALETTES = [
  { name: 'AUTO', auto: true },
  { name: 'ROJO', color: 0xe8352f, accent: 0xffd23f, css: '#ff4b42' },
  { name: 'AZUL', color: 0x2f6df6, accent: 0x38e8ff, css: '#4b8cff' },
  { name: 'VERDE', color: 0x2fa84f, accent: 0xffd23f, css: '#3fbf63' },
  { name: 'MORADO', color: 0x8b5cf6, accent: 0x38e8ff, css: '#9b5cf6' },
  { name: 'NARANJA', color: 0xff8a2a, accent: 0xffffff, css: '#ff8a2a' },
  { name: 'ROSADO', color: 0xff5b8d, accent: 0xffffff, css: '#ff5b8d' },
  { name: 'NEGRO', color: 0x2b2f38, accent: 0xff4b42, css: '#4b5563' },
  { name: 'BLANCO', color: 0xeef2f8, accent: 0x2f6df6, css: '#eef2f8' },
];

function weightedPick(pool) {
  let total = 0;
  for (const [, w] of pool) total += w;
  let r = Math.random() * total;
  for (const [v, w] of pool) {
    r -= w;
    if (r <= 0) return v;
  }
  return pool[0][0];
}

function fmtSplit(sec) {
  const t = Math.max(0, Number(sec) || 0);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

const CHALLENGE_COMBAT = [
  (m) => ({ id: 'kos', icon: '💥', label: `Tumbá a ${1 + m} rival${m ? 'es' : ''}`, target: 1 + m, reward: 55 + m * 15 }),
  (m) => ({ id: 'combo', icon: '🔥', label: `Alcanzá racha x${3 + m}`, target: 3 + m, reward: 50 + m * 15 }),
  (m) => ({ id: 'hits', icon: '👊', label: `Conectá ${6 + m * 4} golpes`, target: 6 + m * 4, reward: 40 + m * 10 }),
  (m) => ({ id: 'weaponsHit', icon: '🪵', label: `Golpeá ${1 + m} ve${m ? 'ces' : 'z'} con objeto`, target: 1 + m, reward: 45 + m * 10 }),
  (m) => ({ id: 'fury', icon: '⚡', label: `Activá FURIA ${1 + m} ve${m ? 'ces' : 'z'}`, target: 1 + m, reward: 50 + m * 10 }),
];
const CHALLENGE_SKILL = [
  (m) => ({ id: 'nearMiss', icon: '💨', label: `Rozá ${2 + m} autos sin chocar`, target: 2 + m, reward: 50 + m * 15 }),
  (m) => ({ id: 'pickups', icon: '🎁', label: `Agarrá ${2 + m} objetos`, target: 2 + m, reward: 45 + m * 10 }),
  (m) => ({ id: 'potholesDodged', icon: '🕳️', label: `Esquivá ${2 + m * 2} baches`, target: 2 + m * 2, reward: 45 + m * 10 }),
  (m) => ({ id: 'topSpeed', icon: '🏎️', label: `Llegá a ${150 + m * 20} km/h`, target: 150 + m * 20, reward: 40 + m * 10 }),
  (m) => ({ id: 'drift', icon: '💫', label: `Derrapá ${3 + m * 2} segundos`, target: 3 + m * 2, reward: 50 + m * 10 }),
  (m) => ({ id: 'jumps', icon: '🛫', label: `Saltá ${1 + m} rampa${m ? 's' : ''}`, target: 1 + m, reward: 55 + m * 10 }),
  (m) => ({ id: 'nitroPads', icon: '⚡', label: `Agarrá ${1 + m} placa${m ? 's' : ''} de nitro`, target: 1 + m, reward: 50 + m * 10 }),
  (m) => ({ id: 'rams', icon: '💥', label: `Embestí ${1 + m} rival${m ? 'es' : ''} con nitro`, target: 1 + m, reward: 55 + m * 10 }),
  (m) => ({ id: 'tricks', icon: '🎪', label: `Hacé ${1 + m} truco${m ? 's' : ''} aéreo${m ? 's' : ''}`, target: 1 + m, reward: 60 + m * 10 }),
];
const CHALLENGE_META = [
  (m) => ({ id: 'finishTop', icon: '🏁', label: `Terminá entre los ${m === 2 ? 2 : 3} primeros`, target: m === 2 ? 2 : 3, reward: 80 + m * 15 }),
  () => ({ id: 'noDeath', icon: '🛡️', label: 'Terminá vivo, sin morir', target: 1, reward: 75 }),
];

const RANKS = [
  { min: 1, name: 'Novato del Barrio', icon: '🛴' },
  { min: 4, name: 'Callejero', icon: '🏍️' },
  { min: 7, name: 'Matón del Barrio', icon: '👊' },
  { min: 10, name: 'Pistolero', icon: '💥' },
  { min: 13, name: 'Leyenda Callejera', icon: '🔥' },
  { min: 17, name: 'Rey del Asfalto', icon: '👑' },
];

function loadRecords(touchDefault = false) {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      const autoTouched = raw.settings?.autoAccelTouched === true;
      const autoAccel = autoTouched ? raw.settings?.autoAccel === true : (raw.settings?.autoAccel === true || !!touchDefault);
      return {
        races: raw.races || 0, wins: raw.wins || 0, kos: raw.kos || 0,
        best: raw.best && typeof raw.best === 'object' ? raw.best : {},
        riderWins: raw.riderWins && typeof raw.riderWins === 'object' ? raw.riderWins : {},
        lastRider: Number.isInteger(raw.lastRider) ? clamp(raw.lastRider, 0, RIDERS.length - 1) : 0,
        lastRoute: ROUTES.some((r) => r.id === raw.lastRoute) ? raw.lastRoute : ROUTES[0].id,
        difficulty: DIFFICULTIES[raw.difficulty] ? raw.difficulty : 'normal',
        palette: Number.isInteger(raw.palette) ? clamp(raw.palette, 0, BIKE_PALETTES.length - 1) : 0,
        bikeChoice: BIKE_MODEL_INFO.some((b) => b.id === raw.bikeChoice) ? raw.bikeChoice : 'auto',
        playerStyle: PLAYER_STYLES[raw.playerStyle] ? raw.playerStyle : 'balanced',
        neon: NEON_BY_ID[raw.neon] ? raw.neon : 'off',
        localPlayers: Number.isInteger(raw.localPlayers) ? clamp(raw.localPlayers, 1, 4) : 1,
        eliminationMode: raw.eliminationMode === true && raw.cupMode !== true && raw.fugaMode !== true,
        fugaMode: raw.fugaMode === true && raw.cupMode !== true && raw.eliminationMode !== true,
        coins: Number.isFinite(raw.coins) ? Math.max(0, Math.floor(raw.coins)) : 0,
        upgrades: {
          engine: Number.isInteger(raw.upgrades?.engine) ? clamp(raw.upgrades.engine, 0, MAX_UPGRADE_LEVEL) : 0,
          armor: Number.isInteger(raw.upgrades?.armor) ? clamp(raw.upgrades.armor, 0, MAX_UPGRADE_LEVEL) : 0,
          weapon: Number.isInteger(raw.upgrades?.weapon) ? clamp(raw.upgrades.weapon, 0, MAX_UPGRADE_LEVEL) : 0,
          nitro: Number.isInteger(raw.upgrades?.nitro) ? clamp(raw.upgrades.nitro, 0, MAX_UPGRADE_LEVEL) : 0,
        },
        settings: {
          music: Number.isFinite(raw.settings?.music) ? clamp(raw.settings.music, 0, 1) : 0.7,
          sfx: Number.isFinite(raw.settings?.sfx) ? clamp(raw.settings.sfx, 0, 1) : 0.85,
          voice: Number.isFinite(raw.settings?.voice) ? clamp(raw.settings.voice, 0, 1) : 0.95,
          subtitles: raw.settings?.subtitles !== false,
          muted: raw.settings?.muted === true,
          autoAccel,
          autoAccelTouched: autoTouched,
        },
        cups: Number.isFinite(raw.cups) ? Math.max(0, Math.floor(raw.cups)) : 0,
        challengesDone: Number.isFinite(raw.challengesDone) ? Math.max(0, Math.floor(raw.challengesDone)) : 0,
        challengeCoins: Number.isFinite(raw.challengeCoins) ? Math.max(0, Math.floor(raw.challengeCoins)) : 0,
        xp: Number.isFinite(raw.xp) ? Math.max(0, Math.floor(raw.xp)) : 0,
        nemesisWins: Number.isFinite(raw.nemesisWins) ? Math.max(0, Math.floor(raw.nemesisWins)) : 0,
        cupMode: raw.cupMode === true || (raw.cup && raw.cup.active === true),
        cup: (raw.cup && raw.cup.active === true && Array.isArray(raw.cup.standings) && raw.cup.standings.length === 6 &&
          Number.isInteger(raw.cup.stage) && raw.cup.stage >= 0 && raw.cup.stage < CUP_ROUTES.length)
          ? {
            ...raw.cup,
            totalStages: CUP_ROUTES.length,
            standings: raw.cup.standings.map((x) => ({ id: String(x.id), name: String(x.name || x.id), isPlayer: !!x.isPlayer, points: Number.isFinite(x.points) ? x.points : 0 })),
            history: Array.isArray(raw.cup.history) ? raw.cup.history : [],
          }
          : null,
      };
    }
  } catch (e) { /* noop */ }
  return {
    races: 0, wins: 0, kos: 0, best: {}, riderWins: {},
    lastRider: 0, lastRoute: ROUTES[0].id, difficulty: 'normal', palette: 0, bikeChoice: 'auto', playerStyle: 'balanced', neon: 'off', localPlayers: 1, eliminationMode: false, fugaMode: false,
    coins: 0, upgrades: { engine: 0, armor: 0, weapon: 0, nitro: 0 },
    settings: { music: 0.7, sfx: 0.85, voice: 0.95, subtitles: true, muted: false, autoAccel: !!touchDefault, autoAccelTouched: false },
    cups: 0, cupMode: false, cup: null, challengesDone: 0, challengeCoins: 0, xp: 0, nemesisWins: 0,
  };
}

export class Game {
  constructor({ scene, camera, audio, input, fx }) {
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.input = input;
    this.fx = fx;
    this.ui = null;
    this.lowQuality = false;
    this.time = 0;
    this.state = 'menu';
    this.pausedFrom = null;
    this.routeId = 'mercayork';
    this.difficulty = 'normal';
    this.riderIndex = 0;
    this.bikePalette = 0;
    this.debugControls = null;
    this.racers = [];
    this.player = null;
    this.pickups = [];
    this.traffic = [];
    this.trafficBatch = null;
    this.coinBatch = null;
    this._coinDummy = null;
    this.pickupFx = null;
    this.pickupBatchRoot = null;
    this._pickupBatchMats = null;
    this._pickupBatchSlots = null;
    this._pickupBatchGeos = [];
    this._pickupBatchDirty = true;
    this._pickupDummy = null;
    this.rampBatch = null;
    this._rampBatchDirty = true;
    this._rampDummy = null;
    this.racerShadowBatch = null;
    this._racerShadowDummy = null;
    this._racerShadowWorld = null;
    this.racerGlowBatch = null;
    this._glowWorld = null;
    this._glowLocal = null;
    this._glowPos = null;
    this.potholeBatch = null;
    this._potholeBatchDirty = true;
    this._coinBatchDirty = true;
    this._potMat = null;
    this._potWorld = null;
    this._potLocal = null;
    this._potColor = null;
    this._potQuat = null;
    this._potPos = null;
    this._potScale = null;
    this.nitroPadBatch = null;
    this._nitroPadBatchDirty = true;
    this._padDummy = null;
    this.potholes = [];
    this.ramps = [];
    this.nitroPads = [];
    this.coinLines = [];
    this.world = null;
    this.records = loadRecords(!!this.input?.touchDevice);
    this.riderIndex = this.records.lastRider || 0;
    this.bikePalette = this.records.palette || 0;
    this.bikeChoice = this.records.bikeChoice || 'auto';
    this.playerStyle = PLAYER_STYLES[this.records.playerStyle] ? this.records.playerStyle : 'balanced';
    this.neonChoice = NEON_BY_ID[this.records.neon] ? this.records.neon : 'off';
    this.difficulty = this.records.difficulty || 'normal';
    this.localPlayersCount = this.input?.touchDevice ? 1 : clamp(this.records.localPlayers || 1, 1, 4);
    this.eliminationMode = !!this.records.eliminationMode && !this.cupMode;
    this.elimTimer = 0;
    this.elimCount = 0;
    this.localPlayers = [];
    this.debugControlsLocal = null;
    this.net = null;
    this.netMode = null; // 'host' | 'client' durante una carrera en red
    this.netMySlot = 0;
    this.netHostSlot = 0;
    this.netRoster = null;
    const savedRoute = ROUTES.find((r) => r.id === this.records.lastRoute);
    this.cupMode = !!this.records.cupMode;
    this.cup = this.records.cup || null;
    this.fugaMode = !!this.records.fugaMode && !this.cupMode && !this.eliminationMode;
    this.fugaLives = 0;
    this.fugaArrested = false;
    if (this.fugaMode) this.localPlayersCount = 1;
    const cupRoute = this.cup?.active ? ROUTES.find((r) => r.id === CUP_ROUTES[this.cup.stage]) : null;
    this.route = cupRoute || savedRoute || ROUTES[0];
    this.routeId = this.route.id;
    this.raceDistance = this.route.length;
    this.countdown = 0;
    this._countNum = 4;
    this.raceTime = 0;
    this.finishOrder = [];
    this.results = null;
    this._resultTimer = 0;
    this._resultShown = false;
    this._lastLeader = null;
    this._lastPlayerRank = 6;
    this._lastNearMiss = -99;
    this._eventFlags = {};
    this._lightningTimer = rand(6, 10);
    this._hornCd = 0;
    this._ambientCd = rand(5, 9);
    this.stats = {
      hits: 0, kos: 0, pickups: 0, topSpeed: 0, crashes: 0, nearMisses: 0, comboMax: 0,
      challengeCoins: 0, challengesDone: 0, splitBonus: 0, furyCount: 0, tramos: 0, potholes: 0, potholesDodged: 0, driftTime: 0, drifts: 0, coinPickups: 0, rutaCoins: 0, jumps: 0, airTime: 0, bestAir: 0, nitroPads: 0, rams: 0, perfectStarts: 0, tricks: 0,
    };
    this.drafting = false;
    this.draftTime = 0;
    this.draftTarget = null;
    this.slingshot = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboMax = 0;
    this.furyTimer = 0;
    this.tramo = 0;
    this.checkpointTimes = [];
    this._splitStartTime = 0;
    this.splitFlash = 0;
    this.challenges = [];
    this.nemesis = null;
    this._nemesisDownByPlayer = false;
    this.nemesisBeaten = false;
    this.finalSprint = false;
    this.autoAccel = !!this.records.settings?.autoAccel;
    this.cop = null;
    this.heat = 0;
    this.copCooldown = 0;
    this._copSirenTimer = 0;
    this._copSide = 1;
    this.cameraShake = 0;
    this.riderWheelSpin = 0;
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._lanes = null;
    this._lanesRoute = null;
    this._lanesN = -1;
    this._lanesHalf = -1;
    this._lanesLeft = null;
    this._lanesRight = null;
    this._localRefs = { front: 0, back: 0, p1: 0 };
    this._sortedBuf = [];
    this._stopCtrl = { accel: false, brake: true, steer: 0, boost: false, punchLeft: false, punchRight: false, punchLeftHeld: false, punchRightHeld: false, horn: false, pause: false, mute: false, restart: false, confirm: false };
    this._oneCtrlArr = [null];
    this._spotOut = { x: 0, distance: 0 };
    this.prepareChallenges();
    this.audio.setVenueAmbience(this.route.id);
    this.applySettings();
  }

  applySettings() {
    const st = this.records.settings || {};
    this.audio.setVolumes(st.music ?? 0.7, st.sfx ?? 0.85, st.voice ?? 0.95);
    this.audio.setMuted(!!st.muted);
    this.autoAccel = st.autoAccel === true;
    this.ui?.syncMute?.();
    this.ui?.syncTouchLayout?.();
  }

  setSetting(key, value) {
    const st = this.records.settings || (this.records.settings = {});
    if (['music', 'sfx', 'voice'].includes(key)) st[key] = clamp(Number(value) || 0, 0, 1);
    else if (key === 'subtitles') st.subtitles = !!value;
    else if (key === 'muted') st.muted = !!value;
    else if (key === 'autoAccel') { st.autoAccel = !!value; st.autoAccelTouched = true; }
    else return false;
    this.saveRecords();
    this.applySettings();
    this.ui?.onSettingChanged?.(key);
    return true;
  }

  // ---------------------------------------------------------
  //  Mundo y racers
  // ---------------------------------------------------------
  init(lowQuality = false) {
    this.lowQuality = lowQuality;
    this.buildWorld();
    this.setupRacers();
    this.resetRaceEntities();
    this.setMenuVisibility();
  }

  buildWorld() {
    if (this.world) this.world.dispose();
    this.scene.fog = new THREE.Fog(
      this.route.sky.fog, this.route.sky.fogNear, this.route.sky.fogFar
    );
    this.scene.background = new THREE.Color(this.route.sky.bottom);
    this.world = buildWorld(this.route, this.lowQuality, this.scene);
    this.audio.setVenueAmbience(this.route.id);
    this.envHook?.(this.route);
  }

  disposeRacer(r) {
    if (!r) return;
    if (r.nameTag?.isRacerTag) this.releaseRacerTag(r.nameTag);
    if (r.tagTex) r.tagTex.dispose?.();
    if (r.tagMat) r.tagMat.dispose?.();
    if (r.heldWeapon) {
      r.heldWeapon.parent?.remove(r.heldWeapon);
      r.heldWeapon = null;
    }
    if (r.group) {
      this.scene.remove(r.group);
      r.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose?.();
      });
    }
  }

  clearRacers() {
    for (const r of this.racers) this.disposeRacer(r);
    if (this.cop) { this.disposeRacer(this.cop); this.cop = null; }
    this.racers = [];
    this.player = null;
    this.localPlayers = [];
  }

  setupRacers() {
    this.clearRacers();
    const route = this.route;
    const lanes = this.laneCenters();
    const grid = [
      { x: lanes[0], d: 0 }, { x: lanes[1], d: 0 }, { x: lanes[2], d: 0 }, { x: lanes[3], d: 0 },
      { x: (lanes[0] + lanes[1]) / 2, d: -4.4 }, { x: (lanes[2] + lanes[3]) / 2, d: -4.4 },
    ];
    const touch = !!this.input?.touchDevice;
    const localN = touch ? 1 : clamp(this.localPlayersCount || 1, 1, 4);
    this.localPlayersCount = localN;
    const playerCfg = RIDERS[this.riderIndex];
    const localCfgs = [playerCfg];
    for (let k = 1; k < RIDERS.length && localCfgs.length < localN; k++) {
      const r = RIDERS[(this.riderIndex + k) % RIDERS.length];
      if (r && !localCfgs.some((x) => x.id === r.id)) localCfgs.push(r);
    }
    const needRivals = 6 - localN;
    const rivals = [];
    for (let k = 1; k < RIDERS.length && rivals.length < needRivals; k++) {
      const r = RIDERS[(this.riderIndex + k * 2) % RIDERS.length];
      if (r && !localCfgs.some((x) => x.id === r.id) && !rivals.some((x) => x.id === r.id)) rivals.push(r);
    }
    for (const r of RIDERS) {
      if (rivals.length >= needRivals) break;
      if (!localCfgs.some((x) => x.id === r.id) && !rivals.some((x) => x.id === r.id)) rivals.push(r);
    }
    const localSlots = [4, 5, 2, 3];
    const rivalSlots = { 1: [0, 1, 2, 3, 5], 2: [0, 1, 2, 3], 3: [0, 1, 3], 4: [0, 1] }[localN];
    const p1Pal = this.bikePalette > 0 ? this.bikePalette : 0;
    const extraPalettes = [2, 3, 5, 6, 7].filter((p) => p !== p1Pal);
    const list = [];
    if (localN === 1) {
      // Orden y grilla históricos para un jugador
      list.push(
        { cfg: rivals[0], isPlayer: false, slot: 0, localIdx: -1 },
        { cfg: rivals[1], isPlayer: false, slot: 1, localIdx: -1 },
        { cfg: rivals[2], isPlayer: false, slot: 2, localIdx: -1 },
        { cfg: rivals[3], isPlayer: false, slot: 3, localIdx: -1 },
        { cfg: playerCfg, isPlayer: true, slot: 4, localIdx: 0 },
        { cfg: rivals[4], isPlayer: false, slot: 5, localIdx: -1 },
      );
    } else {
      rivals.forEach((cfg, i) => list.push({ cfg, isPlayer: false, slot: rivalSlots[i], localIdx: -1 }));
      localCfgs.forEach((cfg, i) => list.push({
        cfg, isPlayer: i === 0, slot: localSlots[i], localIdx: i,
        paletteIdx: i === 0 ? null : extraPalettes[(i - 1) % extraPalettes.length],
      }));
    }
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const racer = this.createRacer(item.cfg, item.isPlayer, i, grid[item.slot], route, this.raceDistance, {
        localIdx: item.localIdx, paletteIdx: item.paletteIdx ?? null, gridSlot: item.slot,
      });
      this.racers.push(racer);
    }
    this.racers.forEach((r, i) => { r.id = i; });
    this.localPlayers = this.racers.filter((r) => r.localIdx >= 0).sort((a, b) => a.localIdx - b.localIdx);
    this.player = this.localPlayers[0] || null;
    const candidates = this.racers.filter((r) => !r.isLocal).sort((a, b) => (b.baseMaxSpeed * b.power) - (a.baseMaxSpeed * a.power) || a.id - b.id);
    this.racers.forEach((r) => { r.isNemesis = false; });
    this.nemesis = candidates[0] || null;
    if (this.nemesis) this.nemesis.isNemesis = true;
    this.placeRacersAtStart();
    this.updateRanks();
    if (this.state === 'menu') this.setMenuVisibility();
  }

  // ---------------------------------------------------------
  //  Carrera en red (anfitrión y clientes)
  // ---------------------------------------------------------
  setupNetRacers(roster, mySlot = 0) {
    this.clearRacers();
    const route = this.route;
    const lanes = this.laneCenters();
    const grid = [
      { x: lanes[0], d: 0 }, { x: lanes[1], d: 0 }, { x: lanes[2], d: 0 }, { x: lanes[3], d: 0 },
      { x: (lanes[0] + lanes[1]) / 2, d: -4.4 }, { x: (lanes[2] + lanes[3]) / 2, d: -4.4 },
    ];
    // Posición en la grilla por número de slot de red (0 = anfitrión).
    const netGridSlots = [4, 0, 1, 2, 3, 5];
    const ordered = roster.slice().sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
    for (let i = 0; i < ordered.length && i < 6; i++) {
      const entry = ordered[i];
      const slot = entry.slot != null ? entry.slot : i;
      const cfg = RIDERS.find((r) => r.id === entry.riderId) || RIDERS[i % RIDERS.length];
      const isMe = slot === mySlot;
      const gslot = netGridSlots[slot] != null ? netGridSlots[slot] : i;
      const isHostControlledRemote = this.netMode === 'host' && !entry.ai && slot !== this.netHostSlot;
      const racer = this.createRacer(cfg, isMe, i, grid[Math.min(gslot, grid.length - 1)], route, this.raceDistance, {
        localIdx: isMe ? 0 : -1,
        gridSlot: gslot,
        netSlot: slot,
        netProfile: {
          bikeChoice: entry.bikeChoice || 'auto',
          style: entry.style || 'balanced',
          neon: entry.neon || 'off',
        },
        netControlled: isHostControlledRemote,
      });
      racer.netSlot = slot;
      racer.netInput = null;
      this.racers.push(racer);
    }
    this.racers.forEach((r, i) => { r.id = i; });
    this.localPlayers = this.racers.filter((r) => r.isLocal).sort((a, b) => a.localIdx - b.localIdx);
    this.player = this.localPlayers[0] || null;
    this.racers.forEach((r) => { r.isNemesis = false; });
    this.nemesis = null;
    this.placeRacersAtStart();
    this.updateRanks();
    if (this.state === 'menu') this.setMenuVisibility();
  }

  startNetRace(config) {
    if (!config || !Array.isArray(config.roster) || !config.roster.length) return false;
    const role = config.role === 'client' ? 'client' : 'host';
    this.netMode = role;
    this.netMySlot = Number(config.mySlot) || 1;
    if (role === 'host') this.netMySlot = Number(config.mySlot) || 0;
    this.netHostSlot = Number(config.hostSlot) || 0;
    this.netRoster = config.roster;
    this.cupMode = false;
    this.eliminationMode = false;
    this.fugaMode = false;
    if (config.routeId && this.routeId !== config.routeId) {
      const route = ROUTES.find((r) => r.id === config.routeId);
      if (route) {
        this.route = route;
        this.routeId = route.id;
        this.raceDistance = route.length;
        this.buildWorld();
      }
    }
    if (config.difficulty && DIFFICULTIES[config.difficulty]) this.difficulty = config.difficulty;
    this.results = null;
    this.resetRaceState();
    this.setupNetRacers(config.roster, this.netMySlot);
    this.placeRacersOnGrid(true);
    this.resetRaceEntities();
    this.state = 'countdown';
    if (this.trafficBatch) {
      this.trafficBatch.root.visible = true;
      this.trafficBatch.sync(this.traffic, false);
    }
    if (this.coinBatch) this.coinBatch.visible = true;
    this.ui?.onRaceStart?.();
    this.ui?.setCountdown?.(3);
    this.ui?.toast?.('¡Abrance la carrera!', 'info');
    this.audio.setVenueAmbience?.(this.route.id);
    this.audio.voice?.venue?.(this.route.id);
    return true;
  }

  netExtrapolate(r, dt) {
    r._netSnapAge = Math.min(0.45, (r._netSnapAge || 0) + dt);
    if (r._netTargetDist != null) {
      r.distance = Math.min(this.raceDistance + 40, r._netTargetDist + (r._netSpeed || 0) * r._netSnapAge);
    }
    if (r._netTargetX != null) {
      r.x += (r._netTargetX - r.x) * Math.min(1, dt * 14);
    }
  }

  netUpdateRemote(r, dt) {
    this.netExtrapolate(r, dt);
    if (r.crashed) this.updateCrashVisual(r, dt);
    else this.updateRacerVisual(r, dt);
  }

  netSyncOwnCrash(r, crashed, dead) {
    if (crashed && !r.crashed) {
      this.beginCrashFall(r, null, { heavy: false, lethal: dead });
    } else if (!crashed && r.crashed) {
      r.crashed = false;
      r.crashTimer = 0;
      r.dead = !!dead;
      r.eliminated = false;
      r.deadT = 0;
      r._deadFinished = false;
      r.crashT = 0;
      r.crashSpeed = 0;
      r.crashYaw = 0;
      r.crashYawVel = 0;
      r.crashDriftX = 0;
      r.airborne = false;
      r.airY = 0;
      r.airVy = 0;
      r.airTime = 0;
      r.airMax = 0;
      r.crashRiderDetached = false;
      this.resetRacerRider(r);
    } else if (crashed && dead) {
      r.dead = true;
    }
  }

  applyNetSnapshot(snap) {
    if (this.netMode !== 'client' || !snap || !Array.isArray(snap.r)) return;
    const now = this.time;
    this._netLastSnapAt = now;
    // Estado de carrera: el anfitrión manda.
    if (snap.st === 'c' && this.state === 'countdown' && typeof snap.cd === 'number') {
      if (Math.abs(this.countdown - snap.cd) > 0.35) this.countdown = Math.max(0, snap.cd);
    } else if (snap.st === 'r' && this.state === 'countdown' && this.countdown > 0.45) {
      // el anfitrión ya largó: adelantamos el final de la cuenta local
      this.countdown = Math.min(this.countdown, 0.35);
    }
    if ((snap.st === 'r' || snap.st === 'f') && this.state === 'race' && typeof snap.tm === 'number') {
      this.raceTime = Math.max(this.raceTime * 0.7 + snap.tm * 0.3, this.raceTime);
    }
    for (let i = 0; i < snap.r.length; i++) {
      const row = snap.r[i];
      if (!Array.isArray(row)) continue;
      const slot = row[0];
      let r = null;
      for (let j = 0; j < this.racers.length; j++) {
        if (this.racers[j].netSlot === slot) { r = this.racers[j]; break; }
      }
      if (!r) continue;
      const dist = Number(row[1]) || 0;
      const x = Number(row[2]) || 0;
      const speed = Number(row[3]) || 0;
      const hp = Number(row[4]);
      const boost = Number(row[5]);
      const flags = Number(row[6]) || 0;
      const finishPlace = Number(row[7]) || 0;
      const finishTime = Number(row[8]) || 0;
      const airY = Number(row[9]) || 0;
      const shield = Number(row[10]) || 0;
      const weapon = row[11] || 'fists';
      const rank = Number(row[12]) || r.rank || 1;
      const boosting = !!(flags & 1);
      const crashed = !!(flags & 2);
      const dead = !!(flags & 4);
      const finished = !!(flags & 8);
      const airborne = !!(flags & 16);
      const drifting = !!(flags & 32);
      const stunned = !!(flags & 64);
      const slowed = !!(flags & 128);
      const eliminated = !!(flags & 1024);

      if (r.isLocal && r.isPlayer) {
        // Jugador local del cliente: predicción local + correcciones del anfitrión.
        if (this.state === 'finished' && r.eliminated) continue;
        const hpBeforeNet = r.hp;
        this.netSyncOwnCrash(r, crashed, dead);
        if (Number.isFinite(hp)) r.hp = Math.max(0, hp);
        if (Number.isFinite(hp) && hp < hpBeforeNet - 0.5 && !crashed) {
          const dmgNet = hpBeforeNet - hp;
          const dirNet = (r.x >= x ? 1 : -1);
          const forceNet = clamp(0.45 + dmgNet / 40, 0.45, 1.85);
          this.triggerHitReaction(r, dirNet, forceNet, { heavy: dmgNet >= 18 });
          if (r.isPlayer) {
            this.cameraShake = Math.max(this.cameraShake, 0.45 + Math.min(0.4, dmgNet / 55));
            this.ui?.hurtFlash?.(0.8 + Math.min(0.5, forceNet * 0.22));
          }
        }
        if (Number.isFinite(boost)) r.boost = boost;
        r.shield = shield;
        if (weapon !== r.weapon) {
          r.weapon = weapon;
          r.uses = Infinity;
          this.attachWeapon(r);
        }
        r.eliminated = eliminated;
        r.finished = finished;
        if (finishPlace) r.finishPlace = finishPlace;
        if (finished) {
          if (finishTime) r.finishTime = finishTime;
          r.distance = Math.max(r.distance, dist);
          r.x = x;
          r.speed = 0;
          if (this.state === 'race') {
            if (finishTime) this.raceTime = finishTime;
            this.finishRace(r, { eliminated: dead });
          }
        } else if (!crashed) {
          const err = dist - r.distance;
          if (Math.abs(err) > 11) {
            r.distance = dist;
            r.x = x;
          } else if (err > 2.2) {
            r.distance += err * 0.16;
            r.x += (x - r.x) * 0.22;
          }
          if (dead) {
            r.dead = true;
            r.eliminated = true;
          }
        } else if (!r.crashed) {
          r.distance = dist;
          r.x = x;
        }
        continue;
      }

      // Rivales / otros humanos: el anfitrión manda y el cliente interpola.
      const hpBeforeNet = r.hp;
      r._netTargetDist = dist;
      r._netTargetX = x;
      r._netSpeed = crashed || finished ? Math.max(0, speed) : speed;
      r._netSnapAge = 0;
      r.distance = dist;
      r.speed = speed;
      if (Number.isFinite(hp)) r.hp = Math.max(0, hp);
      if (Number.isFinite(hp) && hp < hpBeforeNet - 0.5 && !crashed) {
        const dmgNet = hpBeforeNet - hp;
        const dirNet = (r.netSlot % 2 === 0) ? 1 : -1;
        this.triggerHitReaction(r, dirNet, clamp(0.45 + dmgNet / 42, 0.45, 1.7), { heavy: dmgNet >= 18 });
      }
      if (Number.isFinite(boost)) r.boost = boost;
      r.shield = shield;
      r.boosting = boosting;
      r.airborne = airborne;
      if (airborne) { r.airY = airY; r.airTime = Math.max(r.airTime || 0.01, 0.05); }
      else { r.airY = 0; }
      r.drifting = drifting;
      r.stunTimer = stunned ? Math.max(r.stunTimer || 0, 0.25) : 0;
      r.slowTimer = slowed ? Math.max(r.slowTimer || 0, 0.25) : 0;
      r.eliminated = eliminated;
      const wasCrashed = r.crashed;
      this.netSyncOwnCrash(r, crashed, dead);
      if (!crashed) { r.dead = dead; r.crashed = false; }
      if (crashed && !wasCrashed) {
        r.crashTimer = 9;
        r.crashT = 0;
        r.crashSpeed = Math.max(4, speed * 0.7);
      }
      if (crashed) {
        r.crashSpeed = Math.max(0, r.crashSpeed || 0);
        r.dead = dead;
        r.hp = Math.max(0, Number.isFinite(hp) ? hp : r.hp);
      }
      if (weapon !== r.weapon) {
        r.weapon = weapon;
        r.uses = Infinity;
        this.attachWeapon(r);
      }
      r.finished = finished;
      if (finishPlace) r.finishPlace = finishPlace;
      if (finishTime) r.finishTime = finishTime;
      if (rank) r.rank = rank;
    }
    this.updateRanks();
  }

  laneCenters() {
    const route = this.route;
    const n = route.lanes;
    if (this._lanes && this._lanesRoute === route && this._lanesN === n && this._lanesHalf === route.roadHalf) return this._lanes;
    const usable = (route.roadHalf - 1.85) * 2;
    const w = usable / n;
    const start = -(usable / 2) + w / 2;
    const arr = [];
    for (let i = 0; i < n; i++) arr.push(start + i * w);
    this._lanes = arr;
    this._lanesRoute = route;
    this._lanesN = n;
    this._lanesHalf = route.roadHalf;
    this._lanesLeft = n >= 4 ? arr.slice(0, 2) : arr;
    this._lanesRight = n >= 4 ? arr.slice(2) : arr;
    return arr;
  }

  createRacer(cfg, isPlayer, idx, grid, route, raceDistance, opts = {}) {
    const size = RIDER_SIZES[cfg.size] || RIDER_SIZES.normal;
    const body = BODY_PROFILES[cfg.bodyType] || BODY_PROFILES.normal;
    const localIdx = opts.localIdx != null ? opts.localIdx : (isPlayer ? 0 : -1);
    const isLocal = localIdx >= 0;
    const palIdx = opts.paletteIdx != null ? opts.paletteIdx : (isPlayer && this.bikePalette > 0 ? this.bikePalette : 0);
    const palette = palIdx > 0 ? BIKE_PALETTES[palIdx] : null;
    const netProf = opts.netProfile || null;
    const profBike = netProf?.bikeChoice || 'auto';
    const bikeChoiceUsed = netProf ? profBike : (isLocal ? (this.bikeChoice || 'auto') : 'auto');
    const bikeModel = (isLocal || netProf) && bikeChoiceUsed !== 'auto' ? bikeChoiceUsed : cfg.bikeModel;
    const bikeCfg = {
      ...cfg,
      bikeColor: palette && !palette.auto ? palette.color : cfg.bikeColor,
      bikeAccent: palette && !palette.auto ? palette.accent : cfg.bikeAccent,
      bikeModel,
    };
    const group = opts.cop ? makeCopBike(bikeCfg) : makeBike(bikeCfg);
    const bikeInfo = group.userData.bike;
    const neonId = netProf ? (netProf.neon || 'off') : (isLocal ? this.neonChoice : 'off');
    if (isLocal || netProf) setBikeNeon(bikeInfo, NEON_BY_ID[neonId]?.color ?? null);
    const riderMount = createRider(cfg, bikeInfo.fit);
    bikeInfo.lean.add(riderMount);
    riderMount.userData.homePos = riderMount.position.clone();
    const nameTag = isPlayer ? null : this.makeRacerTag(cfg);
    if (nameTag) {
      nameTag.position.set(0, 2.62, 0);
      group.add(nameTag);
    }
    if (route.night && !opts.cop && (isLocal || !this.lowQuality)) {
      if (group.userData.bike.beam) group.userData.bike.beam.visible = true;
      if (group.userData.bike.lightPool) group.userData.bike.lightPool.visible = true;
    }
    if (!this.lowQuality) {
      group.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some((m) => m && m.transparent)) return;
        o.castShadow = true;
      });
    }
    this.scene.add(group);
    const up = this.records?.upgrades || { engine: 0, armor: 0, weapon: 0, nitro: 0 };
    // En carreras en red todos corren con stats base (sin mejoras del taller) para que
    // anfitrión y clientes simulen exactamente la misma moto.
    const allowUpgrades = isLocal && !this.netMode;
    const engineLv = allowUpgrades ? clamp(up.engine || 0, 0, MAX_UPGRADE_LEVEL) : 0;
    const armorLv = allowUpgrades ? clamp(up.armor || 0, 0, MAX_UPGRADE_LEVEL) : 0;
    const weaponLv = allowUpgrades ? clamp(up.weapon || 0, 0, MAX_UPGRADE_LEVEL) : 0;
    const nitroLv = allowUpgrades ? clamp(up.nitro || 0, 0, MAX_UPGRADE_LEVEL) : 0;
    const styleRaw = netProf ? netProf.style : (isLocal ? this.playerStyle : 'balanced');
    const styleId = PLAYER_STYLES[styleRaw] ? styleRaw : 'balanced';
    const bikeDef = (isLocal || netProf)
      ? (BIKE_MODEL_INFO.find((b) => b.id === bikeChoiceUsed) || BIKE_MODEL_INFO[0])
      : null;
    const bmods = bikeDef?.mods || {};
    const maxHp = Math.round((size.hp + body.hp) * (isPlayer ? 1 : 1)) + armorLv * 8 + (bmods.hp || 0);
    const baseMax = 52 * size.speed * body.speed * (1 + engineLv * 0.025) * (bmods.speed || 1);
    const stability = (size.stability ?? 1) * (body.stability ?? 1) * (styleId === 'brawler' ? 1.08 : 1) * (bmods.stability || 1);
    const damageMul = (size.damageTaken ?? 1) * (body.damageTaken ?? 1) * (styleId === 'brawler' ? 0.92 : 1);
    const accelBase = (14.2 +
      (cfg.size === 'small' ? 1.05 : cfg.size === 'big' ? -0.85 : cfg.size === 'tall' ? 0.55 : 0) +
      (cfg.bodyType === 'fat' ? -0.3 : cfg.bodyType === 'thin' ? 0.25 : 0)) * (bmods.accel || 1);
    const racer = {
      id: idx, cfg, full: cfg.full, name: cfg.name, nameShort: (cfg.name || cfg.full || '').split(' ')[0], isPlayer, isLocal, localIdx,
      netSlot: opts.netSlot != null ? opts.netSlot : null,
      netControlled: !!opts.netControlled,
      netInput: null,
      gridSlot: opts.gridSlot ?? idx,
      size: cfg.size, bodyType: cfg.bodyType,
      group, bike: group.userData.bike,
      riderMount, nameTag,
      x: grid.x, distance: grid.d ?? 0, speed: 0,
      steer: 0, lean: 0, bob: rand(0, 6),
      lateralVel: 0, longAccel: 0, susp: 0, suspVel: 0, leanVel: 0, pitchVel: 0, loadGrip: 1, braking: false, airThrottle: 0, throttleState: 0, riderLean: 0, riderLeanVel: 0, wheelie: 0, wallCd: 0, wheelspin: 1,
      maxHp, hp: maxHp, shield: 0,
      baseMaxSpeed: baseMax,
      power: size.power * body.power * (1 + weaponLv * 0.07) * (styleId === 'brawler' ? 1.12 : 1),
      accel: accelBase,
      styleId,
      steerMul: bmods.steer || 1,
      boostMul: styleId === 'speed' ? BOOST_MULT * 1.05 : BOOST_MULT,
      airSteerMul: styleId === 'acrobat' ? 0.5 : 0.35,
      jumpMul: styleId === 'acrobat' ? 1.15 : 1,
      landBonusMul: styleId === 'acrobat' ? 1.25 : 1,
      stability, damageMul,
      weapon: 'fists', uses: Infinity, heldWeapon: null,
      boost: 100, boosting: false,
      nitroLv, boostRegenMul: (1 + nitroLv * 0.12) * (styleId === 'speed' ? 1.15 : 1) * (bmods.nitroRegen || 1), boostDrainMul: Math.max(0.5, 1 - nitroLv * 0.05),
      crashed: false, crashTimer: 0, crashSide: 1,
      crashT: 0, crashSpeed: 0, crashYaw: 0, crashYawVel: 0, crashDriftX: 0,
      crashRiderDetached: false,
      crashRiderVel: new THREE.Vector3(),
      crashRiderSpin: new THREE.Vector3(),
      invuln: isLocal ? 0.8 : 0.4,
      attackCd: 0, attackAnim: 0, attackSide: 0,
      attackCharging: false, attackCharge: 0, chargeSide: 0, _chargeSndCd: 0,
      slowTimer: 0, stunTimer: 0, drifting: false, driftTime: 0, _driftSndCd: 0,
      stagger: 0, dead: false, eliminated: false, deadT: 0, _deadFinished: false, potholeCd: 0,
      airborne: false, airY: 0, airVy: 0, airTime: 0, airMax: 0,
      padTurbo: 0, draftTime: 0, slingshot: 0,
      pitch: 0,
      hitFlash: 0, bumperCd: 0, carCd: 0,
      hitReact: 0, hitPower: 0, hitSide: 1, hitStun: 0, knockX: 0,
      hitRoll: 0, hitRollVel: 0, hitYaw: 0, hitYawVel: 0, hitPitch: 0, hitPitchVel: 0,
      riderRoll: 0, riderRollVel: 0, riderPitch: 0, riderPitchVel: 0,
      riderTwist: 0, riderTwistVel: 0, riderLift: 0, riderLiftVel: 0,
      finished: false, finishPlace: 0, finishTime: 0,
      rank: 1, kos: 0, hits: 0, lowSaid: false,
      combo: 0, comboTimer: 0, comboMax: 0, furyTimer: 0,
      ai: {
        lane: Math.max(0, Math.min(route.lanes - 1, Math.round((grid.x + route.roadHalf) / (route.roadHalf * 2 / route.lanes)))),
        laneTimer: rand(1.2, 2.6),
        targetX: grid.x,
        boostTimer: rand(1, 5),
        attackTimer: rand(0.5, 2),
        aggro: 0.45 + Math.random() * 0.4,
        desireX: grid.x,
        danger: false,
        thinkTimer: 0,
        boostingUntil: 0,
        out: { accel: false, brake: false, steer: 0, boost: false },
      },
      _worldPos: new THREE.Vector3(),
      stats: { hits: 0, kos: 0, pickups: 0 },
    };
    racer.ai.aggro *= DIFFICULTIES[this.difficulty]?.aiAggro || 1;
    return racer;
  }

  ensureRacerTagBatch() {
    if (this.tagBatch) return this._tagBatchApi || (this._tagBatchApi = this._makeTagBatchApi(this.tagBatch));
    const W = 512, H = 256, CAP = 8, CELL = 128;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const pos = new Float32Array(CAP * 3);
    const uv = new Float32Array(CAP * 4);
    const sizes = new Float32Array(CAP);
    const ops = new Float32Array(CAP);
    for (let i = 0; i < CAP; i++) {
      pos[i * 3 + 1] = -999;
      const col = i % 4, row = (i / 4) | 0;
      const u0 = (col * CELL) / W;
      const v1 = 1 - (row * CELL) / H;
      const v0 = 1 - ((row + 1) * CELL) / H;
      uv[i * 4] = u0; uv[i * 4 + 1] = v0;
      uv[i * 4 + 2] = CELL / W; uv[i * 4 + 3] = CELL / H;
    }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const sizeAttr = new THREE.BufferAttribute(sizes, 1);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    const opAttr = new THREE.BufferAttribute(ops, 1);
    opAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('aUvRect', new THREE.BufferAttribute(uv, 4));
    geo.setAttribute('aPointSize', sizeAttr);
    geo.setAttribute('aOpacity', opAttr);
    const mat = new THREE.PointsMaterial({
      map: tex, color: 0xffffff, size: 1, transparent: true, opacity: 1,
      depthWrite: false, depthTest: false, sizeAttenuation: true,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = 'attribute vec4 aUvRect;\nattribute float aPointSize;\nattribute float aOpacity;\nvarying vec4 vUvRect;\nvarying float vTagOpacity;\n' +
        shader.vertexShader
          .replace('gl_PointSize = size;', 'gl_PointSize = size * aPointSize * projectionMatrix[1][1];')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvUvRect = aUvRect;\n\tvTagOpacity = aOpacity;');
      shader.fragmentShader = 'varying vec4 vUvRect;\nvarying float vTagOpacity;\n' + shader.fragmentShader.replace(
        '#include <map_particle_fragment>',
        `vec2 p = vec2( gl_PointCoord.x, 1.0 - gl_PointCoord.y );\n\tif ( p.y < 0.359375 || p.y > 0.640625 ) discard;\n\tvec2 tuv = vUvRect.xy + vec2( p.x, p.y ) * vUvRect.zw;\n\tdiffuseColor *= texture2D( map, tuv );\n\tdiffuseColor.a *= vTagOpacity;`
      );
    };
    mat.customProgramCacheKey = () => 'toloRacerTags';
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 50;
    this.scene.add(points);
    this.tagBatch = {
      W, H, CAP, CELL, canvas, ctx, tex, geo, pos, uv, sizes, ops,
      posAttr, sizeAttr, opAttr, points, mat,
      entries: new Array(CAP).fill(null), used: new Uint8Array(CAP),
    };
    this._tagBatchApi = this._makeTagBatchApi(this.tagBatch);
    return this._tagBatchApi;
  }

  _makeTagBatchApi(batch) {
    const game = this;
    return {
      alloc() {
        let slot = -1;
        for (let i = 0; i < batch.CAP; i++) if (!batch.used[i]) { slot = i; break; }
        if (slot < 0) return null;
        batch.used[slot] = 1;
        const tag = new THREE.Object3D();
        tag.isRacerTag = true;
        tag.slot = slot;
        tag.canvas = document.createElement('canvas');
        tag.canvas.width = 256;
        tag.canvas.height = 72;
        tag.ctx = tag.canvas.getContext('2d');
        tag.opacity = 1;
        tag.sizeWorld = 1.82;
        tag.scale.set(1.82, 0.51, 1);
        batch.entries[slot] = tag;
        return tag;
      },
      release(tag) {
        if (!tag || tag.slot < 0 || tag.slot >= batch.CAP) return;
        if (batch.entries[tag.slot] === tag) {
          batch.entries[tag.slot] = null;
          batch.used[tag.slot] = 0;
          batch.pos[tag.slot * 3 + 1] = -999;
          batch.sizes[tag.slot] = 0;
          batch.ops[tag.slot] = 0;
        }
        tag.slot = -1;
      },
      blit(tag) {
        const slot = tag?.slot;
        if (slot == null || slot < 0) return;
        const col = slot % 4, row = (slot / 4) | 0;
        const tx = col * batch.CELL, ty = row * batch.CELL;
        batch.ctx.clearRect(tx, ty, batch.CELL, batch.CELL);
        batch.ctx.drawImage(tag.canvas, 0, 0, 256, 72, tx, ty + 46, batch.CELL, 36);
        batch.tex.needsUpdate = true;
      },
      sync() {
        const entries = batch.entries;
        let dirty = false;
        for (let s = 0; s < batch.CAP; s++) {
          const tag = entries[s];
          let show = false, px = 0, py = -999, pz = 0, size = 0, op = 0;
          if (tag && tag.visible && tag.parent && tag.parent.visible && tag.parent.parent) {
            const g = tag.parent;
            px = g.position.x + tag.position.x;
            py = g.position.y + tag.position.y;
            pz = g.position.z + tag.position.z;
            size = tag.sizeWorld || tag.scale.x || 1.82;
            op = tag.opacity ?? 1;
            show = true;
          }
          const i = s * 3;
          if (show) {
            if (batch.pos[i] !== px || batch.pos[i + 1] !== py || batch.pos[i + 2] !== pz) {
              batch.pos[i] = px; batch.pos[i + 1] = py; batch.pos[i + 2] = pz; dirty = true;
            }
          } else if (batch.pos[i + 1] !== -999) {
            batch.pos[i + 1] = -999; dirty = true;
          }
          if (batch.sizes[s] !== size) { batch.sizes[s] = size; batch.sizeAttr.needsUpdate = true; }
          if (batch.ops[s] !== op) { batch.ops[s] = op; batch.opAttr.needsUpdate = true; }
        }
        if (dirty) batch.posAttr.needsUpdate = true;
      },
      releaseTag: (tag) => game.releaseRacerTag(tag),
    };
  }

  releaseRacerTag(tag) {
    const api = this._tagBatchApi;
    if (api) api.release(tag);
  }

  makeRacerTag(cfg) {
    const api = this.ensureRacerTagBatch();
    return api.alloc();
  }

  updateRacerTag(racer) {
    const tag = racer?.nameTag;
    if (!tag || !tag.isRacerTag) return;
    const c = tag.canvas;
    const ctx = tag.ctx;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(8,10,16,0.74)';
    roundRect(ctx, 4, 6, 248, 58, 12);
    ctx.fill();
    ctx.strokeStyle = racer.localIdx >= 0 ? LOCAL_PLAYER_COLORS[racer.localIdx] || '#ffd23f' : racer.cfg.bikeColor ? '#' + racer.cfg.bikeColor.toString(16).padStart(6, '0') : '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f4f7ff';
    ctx.font = '900 24px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let nm = (racer.isNemesis ? '★ ' : '') + racer.cfg.name;
    while (ctx.measureText(nm).width > 225 && nm.length > 4) nm = nm.slice(0, -1);
    ctx.fillText(nm, 128, 25);
    const ratio = Math.max(0, racer.hp / racer.maxHp);
    const shieldRatio = racer.shield > 0 ? Math.min(1, racer.shield / 35) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(18, 45, 220, 11);
    ctx.fillStyle = ratio > 0.55 ? '#49e37a' : ratio > 0.28 ? '#ffd23f' : '#ff5545';
    ctx.fillRect(18, 45, 220 * ratio, 11);
    if (shieldRatio > 0) {
      ctx.fillStyle = '#66d9ff';
      ctx.fillRect(18, 45, 220 * shieldRatio, 5);
    }
    if (racer.crashed) {
      ctx.fillStyle = racer.dead ? '#ff8a80' : '#ff5545';
      ctx.font = '900 18px Arial, sans-serif';
      ctx.fillText(racer.dead ? '☠ MUERTO' : 'CAÍDO', 128, 25);
    }
    this._tagBatchApi?.blit(tag);
  }

  placeRacersAtStart() {
    const route = this.route;
    for (const r of this.racers) {
      r.group.position.set(roadCenter(route, r.distance) + r.x, 0, -r.distance);
      r.group.rotation.y = roadYaw(route, r.distance);
      r.bike.lean.rotation.z = 0;
      r.speed = 0;
      if (r.nameTag) this.updateRacerTag(r);
    }
  }

  resetRaceEntities() {
    this.clearPickups();
    this.clearTraffic();
    this.clearPotholes();
    this.clearCoins();
    this.clearRamps();
    this.clearNitroPads();
    this.spawnPickups();
    this.spawnTraffic();
    this.spawnPotholes();
    this.spawnCoins();
    this.spawnRamps();
    this.spawnNitroPads();
    this.prepareChallenges();
  }

  // ---------------------------------------------------------
  //  La Tomba: persecución policial cuando sube el calor
  // ---------------------------------------------------------
  deactivateCop() {
    if (!this.cop) return;
    this.cop.active = false;
    if (this.cop.group) this.cop.group.visible = false;
  }

  createCop() {
    if (this.cop) { this.disposeRacer(this.cop); this.cop = null; }
    const p = this.player;
    const grid = { x: p ? p.x : 0, d: (p ? p.distance : 0) - 34 };
    const cop = this.createRacer(COP_CFG, false, 99, grid, this.route, this.raceDistance, { cop: true });
    cop.isCop = true;
    cop.active = false;
    cop.group.visible = false;
    cop.hp = cop.maxHp = 82;
    cop.ramCd = 0;
    cop.weapon = 'fists';
    cop.uses = Infinity;
    cop.speed = 0;
    this.cop = cop;
    return cop;
  }

  spawnCop() {
    if (!this.player) return;
    if (!this.cop) this.createCop();
    const cop = this.cop, p = this.player;
    cop.active = true;
    cop.group.visible = true;
    cop.crashed = false;
    cop.crashTimer = 0;
    cop.hp = cop.maxHp = 82;
    cop.speed = Math.max(28, p.speed + 9);
    cop.distance = p.distance - 34;
    cop.x = clamp(p.x + rand(-2.2, 2.2), -(this.route.roadHalf - 1.4), this.route.roadHalf - 1.4);
    cop.steer = 0;
    cop.ramCd = 1.1;
    cop.boosting = false;
    cop.attackCd = 0;
    cop.attackAnim = 0;
    cop.attackCharging = false; cop.attackCharge = 0;
    cop.stagger = 0; cop.dead = false; cop.eliminated = false; cop.deadT = 0; cop._deadFinished = false; cop.potholeCd = 0;
    cop.drifting = false; cop.driftTime = 0; cop._driftSndCd = 0;
    cop.lowSaid = false;
    cop.invuln = 0.6;
    this.resetRacerRider(cop);
    this._copSide = chance(0.5) ? 1 : -1;
    cop._sideFlip = this.time + rand(2.4, 4.2);
    this._copSirenTimer = 0;
    if (cop.nameTag) cop.nameTag.visible = true;
    this.updateRacerTag(cop);
    this.audio.siren?.();
    this.audio.commentCop?.(this.time);
    this.ui?.toast?.('🚨 ¡VIENE LA TOMBA!', 'danger');
  }

  updateCop(dt) {
    if (this.netMode) {
      if (this.cop && this.cop.active) this.deactivateCop();
      return;
    }
    if (this.copCooldown > 0) this.copCooldown -= dt;
    if (!this.cop || !this.cop.active) {
      if (this.state === 'race' && this.player && !this.player.finished &&
          (this.fugaMode || this.heat >= 2) && this.copCooldown <= 0) {
        if (this.fugaMode) this.heat = Math.max(3, this.heat || 0);
        this.spawnCop();
      }
      return;
    }
    const cop = this.cop, p = this.player, route = this.route;
    if (!p) return;
    cop.attackCd = Math.max(0, cop.attackCd - dt);
    cop.attackAnim = Math.max(0, cop.attackAnim - dt);
    cop.ramCd = Math.max(0, cop.ramCd - dt);
    cop.invuln = Math.max(0, cop.invuln - dt);
    cop.slowTimer = Math.max(0, (cop.slowTimer || 0) - dt);
    cop.stunTimer = Math.max(0, (cop.stunTimer || 0) - dt);
    cop.potholeCd = Math.max(0, (cop.potholeCd || 0) - dt);
    cop.stagger = Math.max(0, (cop.stagger || 0) - dt * 0.1);
    this.updateHitPhysics(cop, dt);
    if (cop.crashed) {
      this.updateCrashedState(cop, dt);
      return;
    }
    if (this.time > (cop._sideFlip || 0)) {
      cop._sideFlip = this.time + rand(2.6, 4.6);
      this._copSide = -(this._copSide || 1);
    }
    const side = this._copSide;
    const limit = route.roadHalf - 1.15;
    const targetX = clamp(p.x + side * 1.7, -limit, limit);
    const diff = p.distance - cop.distance;
    let targetSpeed = p.speed + clamp(diff * 0.55, -5, 11);
    if (diff > 46) targetSpeed = p.speed + 11;
    else if (diff < -8) targetSpeed = p.speed - 5;
    if (p.crashed) targetSpeed = Math.max(16, p.speed - 4);
    // dificultad: la tomba corre un poco más en duro
    if (this.difficulty === 'duro') targetSpeed *= 1.03;
    else if (this.difficulty === 'facil') targetSpeed *= 0.96;
    if (this.fugaMode) targetSpeed *= 1.035;
    cop.boosting = Math.abs(diff) > 14 && cop.boost > 10;
    if (cop.boosting) cop.boost = Math.max(0, cop.boost - 22 * dt);
    else cop.boost = Math.min(100, cop.boost + 9 * dt);
    if (cop.boosting) targetSpeed *= 1.07;
    cop.speed = damp(cop.speed, clamp(targetSpeed, 0, 68), 1.8, dt);
    cop.distance += cop.speed * dt;
    if (cop.distance > p.distance + 10) cop.distance = p.distance + 10;
    const oldX = cop.x;
    cop.x = damp(cop.x, targetX, 2.3, dt);
    cop.steer = clamp((targetX - cop.x) * 0.7 + ((cop.x - oldX) / Math.max(dt, 0.001)) * 0.045, -1, 1);
    // si se queda muy atrás, pierde el rastro
    if (p.distance - cop.distance > 150) {
      if (this.fugaMode) {
        cop.distance = Math.max(0, p.distance - 12);
        cop.x = clamp(p.x + side * 1.8, -limit, limit);
        cop.speed = Math.max(p.speed + 2, 22);
        cop.ramCd = Math.max(cop.ramCd, 1.0);
        this.ui?.toast?.('🚔 ¡LA TOMBA TE VOLVIÓ A ENCONTRAR!', 'danger');
      } else {
        this.deactivateCop();
        this.copCooldown = 8;
        this.heat = Math.max(0, this.heat - 1);
        this.ui?.toast?.('¡PERDISTE A LA TOMBA!', 'go');
        return;
      }
    }
    // embestida / intento de atrapar
    const dS = Math.abs(p.distance - cop.distance);
    const dX = Math.abs(p.x - cop.x);
    if (!p.crashed && cop.ramCd <= 0 && dS < 2.15 && dX < 2.05) {
      cop.ramCd = 1.35;
      const pushDir = Math.sign(p.x - cop.x) || side;
      p.x = clamp(p.x + pushDir * 0.55, -(route.roadHalf - 0.9), route.roadHalf - 0.9);
      p.speed *= 0.94;
      this.fx.hit(p._worldPos, pushDir);
      this.audio.hit('slap');
      this.audio.commentHit?.(this.time, null, p.cfg.full, 'La Tomba');
      this.cameraShake = Math.max(this.cameraShake, 0.42);
      this.ui?.hurtFlash?.();
      this.damageRacer(p, this.difficulty === 'duro' ? 10 : this.difficulty === 'facil' ? 5 : 7, cop, 'tumba');
    }
    // sirena y luces intermitentes
    this._copSirenTimer -= dt;
    if (this._copSirenTimer <= 0) {
      this._copSirenTimer = 0.95;
      this.audio.siren?.();
    }
    const lights = cop.bike.copLights;
    if (lights) {
      const ph = Math.floor(this.time * 7) % 2 === 0;
      if (lights[0]?.material) lights[0].material.emissiveIntensity = ph ? 2.6 : 0.2;
      if (lights[1]?.material) lights[1].material.emissiveIntensity = ph ? 0.2 : 2.6;
      const glows = cop.bike.copGlows;
      if (glows) {
        if (glows[0]?.material) glows[0].material.opacity = ph ? 0.95 : 0.12;
        if (glows[1]?.material) glows[1].material.opacity = ph ? 0.12 : 0.95;
      }
    }
    cop.bike.flame.visible = cop.boosting && cop.speed > 10;
    this.updateRacerVisual(cop, dt);
  }

  crashCop(cop, attacker, opts = {}) {
    if (!cop || cop.crashed) return;
    this.beginCrashFall(cop, attacker, { ...opts, heavy: true });
    if (attacker?.isPlayer) {
      this.stats.cops = (this.stats.cops || 0) + 1;
      this.advanceChallenge('kos', 1);
      this.heat = this.fugaMode ? Math.max(3, (this.heat || 0) - 1) : Math.max(0, this.heat - 1);
      this.audio.commentCopDown?.(this.time);
      this.audio.commentMomentum?.(attacker.cfg.name, this.time);
      this.ui?.toast?.('🚨 ¡TOMBA AL PISO!', 'ko');
    } else {
      this.audio.commentCopDown?.(this.time);
    }
    if (cop.nameTag) this.updateRacerTag(cop);
  }

  // ---------------------------------------------------------
  //  Pickups, tráfico y tomba
  // ---------------------------------------------------------
  clearPickups() {
    if (this.pickupFx) {
      if (this.pickupFx.parent) this.pickupFx.parent.remove(this.pickupFx);
      const fx = this.pickupFx.userData.fx;
      fx?.dispose?.();
      this.pickupFx = null;
    }
    for (const p of this.pickups) {
      if (p.mesh?.parent) p.mesh.parent.remove(p.mesh);
    }
    this.pickups = [];
    this._pickupBatchDirty = true;
  }

  syncPickupFx() {
    const fx = this.pickupFx;
    if (!fx) return;
    const inst = fx.userData.fx;
    if (!inst) return;
    const dummy = this._pickupDummy || (this._pickupDummy = new THREE.Object3D());
    let idx = 0;
    const max = inst.instanceMatrix.count;
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      const mesh = p.mesh;
      if (!mesh || !mesh.parent || !mesh.visible || idx >= max) continue;
      dummy.position.copy(mesh.position);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      idx++;
    }
    inst.count = idx;
    inst.instanceMatrix.needsUpdate = true;
  }

  _pickupBatchMaterial(mat, uniforms) {
    if (!this._pickupBatchMats) this._pickupBatchMats = new Map();
    let entry = this._pickupBatchMats.get(mat.uuid);
    if (entry) return entry;
    const m = mat.clone();
    if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uSlotMat = uniforms;
      shader.vertexShader = 'uniform mat4 uSlotMat[16];\nattribute float aSlot;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal = mat3( uSlotMat[ int( aSlot + 0.5 ) ] ) * objectNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed = ( uSlotMat[ int( aSlot + 0.5 ) ] * vec4( transformed, 1.0 ) ).xyz;');
    };
    m.customProgramCacheKey = () => 'toloPickupBatch';
    m.needsUpdate = true;
    entry = { mat: m, uniforms };
    this._pickupBatchMats.set(mat.uuid, entry);
    return entry;
  }

  rebuildPickupBatch() {
    if (!this.pickupBatchRoot) {
      this.pickupBatchRoot = new THREE.Group();
      this.pickupBatchRoot.name = 'pickupBatch';
      this.scene.add(this.pickupBatchRoot);
    }
    const root = this.pickupBatchRoot;
    for (const g of this._pickupBatchGeos) g.dispose?.();
    this._pickupBatchGeos.length = 0;
    while (root.children.length) {
      const c = root.children.pop();
      c.geometry?.dispose?.();
    }
    const slots = this._pickupBatchSlots || (this._pickupBatchSlots = {
      value: Array.from({ length: 16 }, () => new THREE.Matrix4().makeScale(0, 0, 0)),
    });
    const buckets = new Map();
    const inv = this._pInv || (this._pInv = new THREE.Matrix4());
    const rel = this._pRel || (this._pRel = new THREE.Matrix4());
    for (let slot = 0; slot < this.pickups.length && slot < 16; slot++) {
      const p = this.pickups[slot];
      if (!p?.mesh || !p.mesh.parent) continue;
      p.mesh.updateMatrixWorld(true);
      inv.copy(p.mesh.matrixWorld).invert();
      p.mesh.traverse((o) => {
        if (!o.isMesh || Array.isArray(o.material)) return;
        const src = o.geometry;
        const mat = o.material;
        if (!src?.attributes?.position || !mat || mat.isShaderMaterial) return;
        o.updateWorldMatrix(true, false);
        rel.multiplyMatrices(inv, o.matrixWorld);
        const g = src.index ? src.toNonIndexed() : src.clone();
        g.applyMatrix4(rel);
        for (const k of Object.keys(g.attributes)) {
          if (k === 'position' || k === 'normal') continue;
          if (k === 'uv' && mat.map) continue;
          if (k === 'color' && mat.vertexColors) continue;
          g.deleteAttribute(k);
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        if (mat.map && !g.attributes.uv) {
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        }
        if (mat.vertexColors && !g.attributes.color) {
          const n = g.attributes.position.count;
          const col = new Float32Array(n * 3); col.fill(1);
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        }
        const n = g.attributes.position.count;
        const as = new Float32Array(n); as.fill(slot);
        g.setAttribute('aSlot', new THREE.BufferAttribute(as, 1));
        let b = buckets.get(mat.uuid);
        if (!b) buckets.set(mat.uuid, b = { mat, geos: [] });
        b.geos.push(g);
      });
    }
    for (const b of buckets.values()) {
      const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
      if (b.geos.length > 1) for (const g of b.geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      this._pickupBatchGeos.push(merged);
      const entry = this._pickupBatchMaterial(b.mat, slots);
      const mesh = new THREE.Mesh(merged, entry.mat);
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      root.add(mesh);
    }
    this._pickupBatchDirty = false;
  }

  syncPickupBatch() {
    if (this._pickupBatchDirty) this.rebuildPickupBatch();
    const slots = this._pickupBatchSlots;
    if (!slots) return;
    const arr = slots.value;
    const max = Math.min(16, arr.length);
    for (let i = 0; i < max; i++) arr[i].makeScale(0, 0, 0);
    for (let i = 0; i < this.pickups.length && i < max; i++) {
      const p = this.pickups[i];
      const mesh = p?.mesh;
      if (!mesh || !mesh.parent || !mesh.visible || !p.active) continue;
      mesh.updateMatrix();
      arr[i].copy(mesh.matrix);
    }
  }

  spawnPickups() {
    const route = this.route;
    const lanes = this.laneCenters();
    const count = this.lowQuality ? 8 : 12;
    let s = 150 + rand(0, 30);
    for (let i = 0; i < count; i++) {
      const type = weightedPick(PICKUP_POOL);
      const x = lanes[randInt(0, lanes.length - 1)] + rand(-0.55, 0.55);
      const mesh = makePickupMesh(type);
      mesh.position.set(roadCenter(route, s) + x, 0, -s);
      mesh.rotation.y = roadYaw(route, s);
      this.scene.add(mesh);
      this.pickups.push({ type, x, distance: s, mesh, active: true, phase: rand(0, 6.28), respawnIn: 0 });
      s += rand(115, 175);
    }
    this._pickupBatchDirty = true;
    this.pickupFx = makePickupFxBatch(count);
    this.scene.add(this.pickupFx);
    this.syncPickupFx();
  }

  localDistances() {
    const out = this._localRefs || (this._localRefs = { front: 0, back: 0, p1: 0 });
    const lp = this.localPlayers && this.localPlayers.length ? this.localPlayers : (this.player ? [this.player] : []);
    if (!lp.length) { out.front = 0; out.back = 0; out.p1 = 0; return out; }
    let front = -Infinity, back = Infinity;
    for (let i = 0; i < lp.length; i++) {
      const d = lp[i].distance || 0;
      if (d > front) front = d;
      if (d < back) back = d;
    }
    out.front = front;
    out.back = back;
    out.p1 = this.player?.distance || 0;
    return out;
  }

  clearTraffic() {
    if (this.trafficBatch) {
      this.trafficBatch.dispose();
      this.trafficBatch = null;
    }
    for (const car of this.traffic) {
      if (car.group?.parent) car.group.parent.remove(car.group);
    }
    this.traffic = [];
  }

  clearPotholes() {
    for (const p of this.potholes) {
      if (p.mesh?.parent) p.mesh.parent.remove(p.mesh);
    }
    this.potholes = [];
    this._potholeBatchDirty = true;
    this.syncPotholeBatch();
  }

  syncPotholeBatch() {
    if (!this.potholeBatch) {
      this.potholeBatch = makePotholeBatch(12);
      this.scene.add(this.potholeBatch);
      this._potholeBatchDirty = true;
    }
    const ub = this.potholeBatch.userData;
    ub.timeUniform.value = this.time;
    ub.ringOpacityUniform.value = 0.42 + 0.32 * (0.5 + 0.5 * Math.sin(this.time * 6.2));
    if (!this._potholeBatchDirty) return;
    this._potholeBatchDirty = false;
    const mesh = ub.mesh;
    const cap = mesh.instanceMatrix.count;
    let np = 0;
    for (let i = 0; i < this.potholes.length; i++) {
      const p = this.potholes[i];
      if (!p.mesh || p.mesh.visible === false || !p.mesh.parent) continue;
      if (np >= cap) break;
      p.mesh.updateMatrix();
      mesh.setMatrixAt(np, p.mesh.matrix);
      ub.deepArr[np] = p.deep ? 1 : 0;
      ub.phaseArr[np] = p.active === false ? -999 : p.distance * 0.03;
      np++;
    }
    mesh.count = np;
    if (np) {
      mesh.instanceMatrix.needsUpdate = true;
      ub.deepAttr.needsUpdate = true;
      ub.phaseAttr.needsUpdate = true;
    }
  }

  randomPotholeX() {
    const route = this.route;
    const lanes = this.laneCenters();
    const lane = lanes[randInt(0, lanes.length - 1)];
    return clamp(lane + rand(-0.95, 0.95), -(route.roadHalf - 2.1), route.roadHalf - 2.1);
  }

  spawnPotholes() {
    const route = this.route;
    // Muy pocos baches por ruta, bien visibles (aro de advertencia) y más justos
    const count = this.lowQuality ? 4 : 6;
    let s = 150;
    for (let i = 0; i < count; i++) {
      const deep = i % 4 === 1;
      const x = this.randomPotholeX();
      const mesh = makePotholeMesh(deep);
      mesh.position.set(roadCenter(route, s) + x, 0, -s);
      mesh.rotation.y = roadYaw(route, s) + rand(-0.22, 0.22);
      this.scene.add(mesh);
      this.potholes.push({ x, distance: s, mesh, deep, radius: deep ? 0.94 : 0.8, active: true, _passedByPlayer: false, _hitPlayer: false });
      s += rand(190, 310);
    }
    this._potholeBatchDirty = true;
    this.syncPotholeBatch();
  }

  clearRamps() {
    this._rampBatchDirty = true;
    if (this.rampBatch) {
      if (this.rampBatch.parent) this.rampBatch.parent.remove(this.rampBatch);
      const ub = this.rampBatch.userData;
      ub.deck?.dispose?.(); ub.sides?.dispose?.(); ub.beacons?.dispose?.();
      this.rampBatch = null;
    }
    for (const r of this.ramps) {
      if (r.mesh?.parent) r.mesh.parent.remove(r.mesh);
    }
    this.ramps = [];
  }

  syncRampBatch() {
    const batch = this.rampBatch;
    if (!batch) return;
    const ub = batch.userData;
    const deck = ub.deck, sides = ub.sides, beacons = ub.beacons;
    if (!deck || !sides || !beacons) return;
    const offsets = ub.beaconOffsets;
    const local = this._rampLocal || (this._rampLocal = new THREE.Matrix4());
    const world = this._rampWorld || (this._rampWorld = new THREE.Matrix4());
    const dummy = this._rampDummy || (this._rampDummy = new THREE.Object3D());
    let idx = 0, bi = 0;
    const maxDeck = deck.instanceMatrix.count, maxB = beacons.instanceMatrix.count;
    const dirty = !!this._rampBatchDirty;
    this._rampBatchDirty = false;
    for (let i = 0; i < this.ramps.length; i++) {
      const ramp = this.ramps[i];
      if (!ramp.mesh || !ramp.mesh.visible || !ramp.active || idx >= maxDeck) continue;
      ramp.mesh.updateMatrix();
      const m = ramp.mesh.matrix;
      if (dirty) {
        deck.setMatrixAt(idx, m);
        sides.setMatrixAt(idx, m);
      }
      for (let b = 0; b < 2 && bi < maxB; b++) {
        const pulse = 0.78 + 0.3 * Math.sin(this.time * 6 + b * 2.2 + ramp.distance * 0.01) + (ramp._pulse || 0) * 0.9;
        dummy.position.set(offsets[b * 3], offsets[b * 3 + 1], offsets[b * 3 + 2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        local.copy(dummy.matrix);
        world.multiplyMatrices(m, local);
        beacons.setMatrixAt(bi++, world);
      }
      idx++;
    }
    if (dirty) {
      deck.count = idx; sides.count = idx;
      deck.instanceMatrix.needsUpdate = true;
      sides.instanceMatrix.needsUpdate = true;
    }
    beacons.count = bi;
    beacons.instanceMatrix.needsUpdate = true;
  }

  randomRampX() {
    const route = this.route;
    const lanes = this.laneCenters();
    const lane = lanes[randInt(0, lanes.length - 1)];
    return clamp(lane + rand(-0.4, 0.4), -(route.roadHalf - 1.9), route.roadHalf - 1.9);
  }

  spawnRamps() {
    const route = this.route;
    const count = this.lowQuality ? 5 : 7;
    let s = 260;
    for (let i = 0; i < count; i++) {
      const x = this.randomRampX();
      const mesh = new THREE.Group();
      mesh.userData.ramp = true;
      mesh.position.set(roadCenter(route, s) + x, 0, -s);
      mesh.rotation.y = roadYaw(route, s);
      mesh.visible = true;
      this.scene.add(mesh);
      this.ramps.push({ x, distance: s, mesh, active: true, _pulse: 0 });
      s += rand(360, 560);
    }
    this.rampBatch = makeRampBatch(count);
    if (!this.lowQuality) {
      const ub = this.rampBatch.userData;
      if (ub.deck) { ub.deck.castShadow = true; ub.deck.receiveShadow = true; }
      if (ub.sides) { ub.sides.castShadow = true; ub.sides.receiveShadow = true; }
    }
    this.scene.add(this.rampBatch);
    this._rampBatchDirty = true;
    this.syncRampBatch();
  }

  launchRamp(r, ramp) {
    if (!r || r.airborne || r.crashed || r.finished) return;
    if ((r.speed || 0) < 10) return;
    r.airborne = true;
    r.airY = 0.02;
    r.airVy = (4.3 + Math.min(3.4, r.speed * 0.09)) * (r.jumpMul || 1);
    r.airTime = 0;
    r.airMax = 0;
    r.trickProgress = 0;
    r.trickDone = false;
    if (ramp) ramp._pulse = 1;
    const px = roadCenter(this.route, r.distance) + r.x;
    if (r.isLocal) {
      this.audio.whoosh?.(0.9);
      this.cameraShake = Math.max(this.cameraShake, 0.22);
      this.fx.sparks(fxPos(px, 0.25, -r.distance + 0.4), 0xffd23f, 10, 6);
      if (r.isPlayer) this.ui?.toast?.('🛫 ¡RAMPA! A VOLAR', 'pickup');
    } else if (chance(0.5)) {
      this.fx.sparks(fxPos(px, 0.25, -r.distance + 0.4), 0xffd23f, 4, 3);
    }
  }

  landRamp(r) {
    const air = r.airTime || 0;
    const height = r.airMax || 0;
    const trick = !!r.trickDone;
    r.airY = 0; r.airVy = 0; r.airTime = 0; r.airborne = false; r.airMax = 0;
    r.trickProgress = 0; r.trickDone = false; r.airThrottle = 0;
    r.suspVel = (r.suspVel || 0) - (2.4 + Math.min(3.2, height * 1.35));
    const px = roadCenter(this.route, r.distance) + r.x;
    if (r.isLocal) {
      const bonus = Math.min(r.styleId === 'acrobat' ? 30 : 22, Math.round((10 + height * 4) * (r.landBonusMul || 1)));
      const trickBonus = trick ? 18 : 0;
      r.boost = Math.min(100, (r.boost || 0) + bonus + trickBonus);
      if (r.isPlayer) {
        this.stats.jumps = (this.stats.jumps || 0) + 1;
        this.stats.airTime = (this.stats.airTime || 0) + air;
        this.stats.bestAir = Math.max(this.stats.bestAir || 0, height);
        this.advanceChallenge('jumps', 1);
        if (trick) {
          this.stats.tricks = (this.stats.tricks || 0) + 1;
          this.advanceChallenge('tricks', 1);
          this.ui?.toast?.(`🎪 ¡TRUCO AÉREO! +${bonus + trickBonus} NITRO`, 'pickup');
        } else {
          this.ui?.toast?.(`🛬 ¡SALTO LIMPIO! +${bonus} NITRO`, 'pickup');
        }
      } else if (trick) {
        this.fx.sparks(fxPos(px, 0.16, -r.distance + 0.3), 0xffd23f, 12, 6);
      }
      this.cameraShake = Math.max(this.cameraShake, 0.32);
      this.audio.bounce?.(0.85);
      this.audio.whoosh?.(0.45);
      this.fx.sparks(fxPos(px, 0.12, -r.distance + 0.3), 0xffd23f, 10, 6);
      this.fx.skidSmoke?.(fxPos(px, 0.05, -r.distance + 0.45));
    } else if (chance(0.4)) {
      this.fx.skidSmoke?.(fxPos(px, 0.04, -r.distance + 0.4));
    }
  }

  updateRamps(dt) {
    const route = this.route;
    const refs = this.localDistances();
    const racing = this.state === 'race';
    const ramps = this.ramps;
    for (let ri = 0; ri < ramps.length; ri++) {
      const ramp = ramps[ri];
      if (!ramp.active) continue;
      if (ramp._pulse > 0) ramp._pulse = Math.max(0, ramp._pulse - dt * 2.2);
      if (racing && ramp.distance < refs.back - 80) {
        if (refs.front < this.raceDistance - 240) {
          const ns = Math.min(this.raceDistance - 110, refs.front + rand(330, 640));
          if (ns > refs.front + 150 && !this._rampClash(ns, ramp)) {
            ramp.distance = ns;
            ramp.x = this.randomRampX();
            ramp.mesh.position.set(roadCenter(route, ns) + ramp.x, 0, -ns);
            ramp.mesh.rotation.y = roadYaw(route, ns);
            this._rampBatchDirty = true;
          }
        } else if (ramp.distance < refs.back - 170) {
          ramp.active = false;
          ramp.mesh.visible = false;
          this._rampBatchDirty = true;
        }
      }
      if (!racing) continue;
      const racers = this.racers;
      for (let rj = 0; rj < racers.length; rj++) {
        const r = racers[rj];
        if (r.crashed || r.finished || r.airborne || r.speed < 10) continue;
        if (Math.abs(r.distance - ramp.distance) <= 1.35 && Math.abs(r.x - ramp.x) <= 1.55) {
          this.launchRamp(r, ramp);
        }
      }
    }
    this.syncRampBatch();
  }

  _rampClash(ns, ramp) {
    for (let i = 0; i < this.ramps.length; i++) {
      const o = this.ramps[i];
      if (o !== ramp && o.active && Math.abs(o.distance - ns) < 45) return true;
    }
    for (let i = 0; i < this.potholes.length; i++) {
      const p = this.potholes[i];
      if (p.active && Math.abs(p.distance - ns) < 8) return true;
    }
    return false;
  }

  _nitroClash(ns, pad) {
    for (let i = 0; i < this.nitroPads.length; i++) {
      const o = this.nitroPads[i];
      if (o !== pad && o.active && Math.abs(o.distance - ns) < 55) return true;
    }
    return false;
  }

  clearNitroPads() {
    this._nitroPadBatchDirty = true;
    if (this.nitroPadBatch) {
      if (this.nitroPadBatch.parent) this.nitroPadBatch.parent.remove(this.nitroPadBatch);
      const ub = this.nitroPadBatch.userData;
      ub.glow?.dispose?.(); ub.plate?.dispose?.(); ub.edges?.dispose?.(); ub.beacons?.dispose?.();
      this.nitroPadBatch = null;
    }
    for (const p of this.nitroPads) {
      if (p.mesh?.parent) p.mesh.parent.remove(p.mesh);
    }
    this.nitroPads = [];
  }

  syncNitroPadBatch() {
    const batch = this.nitroPadBatch;
    if (!batch) return;
    const ub = batch.userData;
    const glow = ub.glow, plate = ub.plate, edges = ub.edges, beacons = ub.beacons;
    if (!glow || !plate || !edges || !beacons) return;
    const offsets = ub.beaconOffsets;
    const local = this._padLocal || (this._padLocal = new THREE.Matrix4());
    const world = this._padWorld || (this._padWorld = new THREE.Matrix4());
    const dummy = this._padDummy || (this._padDummy = new THREE.Object3D());
    let idx = 0, bi = 0;
    const max = glow.instanceMatrix.count, maxB = beacons.instanceMatrix.count;
    const dirty = !!this._nitroPadBatchDirty;
    this._nitroPadBatchDirty = false;
    for (let i = 0; i < this.nitroPads.length; i++) {
      const pad = this.nitroPads[i];
      if (!pad.mesh || !pad.mesh.visible || !pad.active || idx >= max) continue;
      pad.mesh.updateMatrix();
      const m = pad.mesh.matrix;
      if (dirty) {
        glow.setMatrixAt(idx, m);
        plate.setMatrixAt(idx, m);
      }
      for (let b = 0; b < 4 && bi < maxB; b++) {
        const sc = 0.8 + 0.35 * Math.sin(this.time * 7 + b * 1.7 + pad.distance * 0.02);
        dummy.position.set(offsets[b * 3], offsets[b * 3 + 1], offsets[b * 3 + 2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        local.copy(dummy.matrix);
        world.multiplyMatrices(m, local);
        beacons.setMatrixAt(bi++, world);
      }
      idx++;
    }
    if (dirty) {
      glow.count = idx; plate.count = idx;
      glow.instanceMatrix.needsUpdate = true;
      plate.instanceMatrix.needsUpdate = true;
    }
    beacons.count = bi;
    beacons.instanceMatrix.needsUpdate = true;
  }

  randomNitroPadX() {
    const route = this.route;
    const lanes = this.laneCenters();
    const lane = lanes[randInt(0, lanes.length - 1)];
    return clamp(lane + rand(-0.35, 0.35), -(route.roadHalf - 1.9), route.roadHalf - 1.9);
  }

  spawnNitroPads() {
    const route = this.route;
    const count = this.lowQuality ? 4 : 6;
    let s = 220;
    for (let i = 0; i < count; i++) {
      const x = this.randomNitroPadX();
      const mesh = new THREE.Group();
      mesh.userData.nitroPad = true;
      mesh.position.set(roadCenter(route, s) + x, 0, -s);
      mesh.rotation.y = roadYaw(route, s);
      mesh.visible = true;
      this.scene.add(mesh);
      this.nitroPads.push({ x, distance: s, mesh, active: true, respawnIn: 0 });
      s += rand(420, 650);
    }
    this.nitroPadBatch = makeNitroPadBatch(count);
    this.scene.add(this.nitroPadBatch);
    this._nitroPadBatchDirty = true;
    this.syncNitroPadBatch();
  }

  collectNitroPad(racer, pad) {
    if (!racer || racer.crashed || racer.finished || racer.dead) return;
    pad.active = false;
    pad.mesh.visible = false;
    this._nitroPadBatchDirty = true;
    pad.respawnIn = 2.2;
    racer.boost = Math.min(100, (racer.boost || 0) + 34);
    racer.speed = Math.min((racer.speed || 0) + 4.5, (racer.baseMaxSpeed || 52) * 1.12);
    racer.padTurbo = Math.max(racer.padTurbo || 0, 1.0);
    const px = racer._worldPos?.x ?? (roadCenter(this.route, racer.distance) + racer.x);
    const py = racer._worldPos?.y ?? 1.0;
    const pz = racer._worldPos?.z ?? -racer.distance;
    this.fx.sparks(fxPos(px, 0.35, pz + 0.3), 0x38e8ff, 14, 8);
    this.fx.sparks(fxPos(px, py, pz), 0xbff7ff, 6, 5);
    this.audio.whoosh?.(0.8);
    if (racer.isLocal) {
      this.audio.boost?.();
      this.fx.boost?.(fxPos(px, 0.28, pz + 0.7));
    }
    if (racer.isPlayer) {
      this.stats.nitroPads = (this.stats.nitroPads || 0) + 1;
      this.advanceChallenge('nitroPads', 1);
      this.ui?.toast?.('⚡ ¡PLACA DE NITRO! +34 NITRO', 'pickup');
    }
  }

  updateNitroPads(dt) {
    const route = this.route;
    const refs = this.localDistances();
    const racing = this.state === 'race';
    const pads = this.nitroPads;
    for (let pi = 0; pi < pads.length; pi++) {
      const pad = pads[pi];
      if (!pad.active) {
        if (pad.respawnIn > 0) pad.respawnIn = Math.max(0, pad.respawnIn - dt);
        if (pad.respawnIn <= 0 && racing && refs.front < this.raceDistance - 220) {
          const ns = Math.min(this.raceDistance - 100, refs.front + rand(300, 620));
          if (ns > refs.front + 130 && !this._nitroClash(ns, pad)) {
            pad.distance = ns;
            pad.x = this.randomNitroPadX();
            pad.mesh.position.set(roadCenter(route, ns) + pad.x, 0, -ns);
            pad.mesh.rotation.y = roadYaw(route, ns);
            pad.active = true;
            pad.mesh.visible = true;
            this._nitroPadBatchDirty = true;
          }
        }
        continue;
      }
      if (racing && pad.distance < refs.back - 80) {
        if (refs.front < this.raceDistance - 220) {
          const ns = Math.min(this.raceDistance - 100, refs.front + rand(300, 620));
          if (ns > refs.front + 130 && !this._nitroClash(ns, pad)) {
            pad.distance = ns;
            pad.x = this.randomNitroPadX();
            pad.mesh.position.set(roadCenter(route, ns) + pad.x, 0, -ns);
            pad.mesh.rotation.y = roadYaw(route, ns);
            this._nitroPadBatchDirty = true;
          }
        } else if (pad.distance < refs.back - 170) {
          pad.active = false;
          pad.mesh.visible = false;
          this._nitroPadBatchDirty = true;
        }
      }
      if (!racing) continue;
      const racers = this.racers;
      for (let rj = 0; rj < racers.length; rj++) {
        const r = racers[rj];
        if (r.crashed || r.finished || r.dead) continue;
        if (Math.abs(r.distance - pad.distance) <= 1.9 && Math.abs(r.x - pad.x) <= 1.45) {
          this.collectNitroPad(r, pad);
          break;
        }
      }
    }
    this.syncNitroPadBatch();
  }

  clearCoins() {
    this._coinBatchDirty = true;
    if (this.coinBatch) {
      if (this.coinBatch.parent) this.coinBatch.parent.remove(this.coinBatch);
      this.coinBatch.dispose?.();
      this.coinBatch = null;
    }
    for (const line of this.coinLines) {
      for (const c of line.coins) {
        if (c.mesh?.parent) c.mesh.parent.remove(c.mesh);
      }
    }
    this.coinLines = [];
  }

  syncCoinBatch() {
    const batch = this.coinBatch;
    if (!batch) return;
    const ub = batch.userData;
    if (ub?.timeUniform) ub.timeUniform.value = this.time;
    if (!this._coinBatchDirty) return;
    this._coinBatchDirty = false;
    const dummy = this._coinDummy || (this._coinDummy = new THREE.Object3D());
    let idx = 0;
    const max = batch.instanceMatrix.count;
    const lines = this.coinLines;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const coins = line.coins;
      for (let ci = 0; ci < coins.length; ci++) {
        const c = coins[ci];
        if (!c.mesh || !c.mesh.visible || !c.active) continue;
        if (idx >= max) break;
        dummy.position.set(c.mesh.position.x, 0, c.mesh.position.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        batch.setMatrixAt(idx, dummy.matrix);
        if (ub) {
          ub.phaseArr[idx] = c.k * 0.8 + line.distance;
          ub.yOffArr[idx] = 0.78 + (line.pattern === 2 ? Math.sin(c.k * 0.8) * 0.22 : 0);
        }
        idx++;
      }
    }
    batch.count = idx;
    batch.instanceMatrix.needsUpdate = true;
    if (ub?.phaseAttr) { ub.phaseAttr.needsUpdate = true; ub.yOffAttr.needsUpdate = true; }
  }

  spawnCoins() {
    const route = this.route;
    const lanes = this.laneCenters();
    const lineCount = this.lowQuality ? 8 : 11;
    let s = 135 + rand(0, 25);
    let total = 0;
    for (let i = 0; i < lineCount; i++) {
      const laneX = lanes[randInt(0, lanes.length - 1)];
      const count = randInt(3, 5);
      const pattern = randInt(0, 2);
      const line = { x: laneX, distance: s, count, pattern, coins: [] };
      for (let k = 0; k < count; k++) {
        // El mesh liviano guarda posicion/visible para el HUD y los tests;
        // el lote instanciado es el que se dibuja (1 draw call para todas).
        const mesh = makeCoinMesh();
        mesh.visible = true;
        line.coins.push({ mesh, k, active: true, x: 0, distance: s + k * 1.9 });
        total++;
      }
      this.coinLines.push(line);
      s += rand(105, 165);
    }
    this.coinBatch = makeCoinBatch(total);
    this.scene.add(this.coinBatch);
    this._coinBatchDirty = true;
    const menu = this.state === 'menu';
    for (const line of this.coinLines) for (const c of line.coins) c.mesh.visible = !menu && c.active;
  }

  collectCoin(racer, c) {
    racer.boost = Math.min(100, (racer.boost || 0) + 2);
    this.fx.sparks(racer._worldPos, 0xffd23f, 5, 4);
    this.audio.pickup?.();
    if (racer.isPlayer) {
      this.stats.coinPickups = (this.stats.coinPickups || 0) + 1;
      this.stats.rutaCoins = (this.stats.rutaCoins || 0) + 2;
      if (this.stats.coinPickups % 5 === 0) {
        this.ui?.toast?.(`🪙 ${this.stats.coinPickups} MONEDAS · +${this.stats.rutaCoins} 🪙`, 'pickup');
      }
    }
  }

  updateCoins(dt) {
    const route = this.route;
    const player = this.player;
    const refs = this.localDistances();
    const lanes = this.laneCenters();
    const lpList = this.localPlayers && this.localPlayers.length ? this.localPlayers : null;
    const lpCount = lpList ? lpList.length : (player ? 1 : 0);
    const lines = this.coinLines;
    for (let li0 = 0; li0 < lines.length; li0++) {
      const line = lines[li0];
      const coins = line.coins;
      let allCollected = true;
      for (let i = 0; i < line.coins.length; i++) { if (line.coins[i].active) { allCollected = false; break; } }
      if (this.state === 'race' && player && (allCollected || line.distance + line.count * 1.9 < refs.back - 25) && refs.front < this.raceDistance - 200) {
        line.distance = Math.min(this.raceDistance - 70, refs.front + rand(140, 420));
        line.x = lanes[randInt(0, lanes.length - 1)];
        line.pattern = randInt(0, 2);
        for (let i = 0; i < line.coins.length; i++) { const c = line.coins[i]; c.active = true; c.mesh.visible = true; }
        this._coinBatchDirty = true;
      }
      const nearLine = line.distance + line.count * 1.9 >= refs.back - 30 && line.distance <= refs.front + 540;
      if (!nearLine) {
        if (line._near !== false) {
          line._near = false;
          this._coinBatchDirty = true;
          for (let i = 0; i < line.coins.length; i++) {
            const cc = line.coins[i];
            if (cc.active && cc.mesh.visible) cc.mesh.visible = false;
          }
        }
        continue;
      }
      if (line._near !== true) {
        line._near = true;
        this._coinBatchDirty = true;
        for (let i = 0; i < line.coins.length; i++) {
          const cc = line.coins[i];
          if (cc.active && !cc.mesh.visible) cc.mesh.visible = true;
        }
      }
      for (let ci = 0; ci < coins.length; ci++) {
        const c = coins[ci];
        if (!c.active) { if (c.mesh.visible) c.mesh.visible = false; continue; }
        const dist = line.distance + c.k * 1.9;
        const patX = line.pattern === 0 ? 0 : Math.sin(c.k * 0.95) * 0.55;
        const x = clamp(line.x + patX, -(route.roadHalf - 1.25), route.roadHalf - 1.25);
        const y = 0.78 + Math.sin(this.time * 3 + c.k * 0.8 + line.distance) * 0.1 + (line.pattern === 2 ? Math.sin(c.k * 0.8) * 0.22 : 0);
        c.mesh.position.set(roadCenter(route, dist) + x, y, -dist);
        c.mesh.rotation.y += dt * 3.2;
        c.x = x; c.distance = dist;
        if (this.state === 'race') {
          for (let li = 0; li < lpCount; li++) {
            const lr = lpList ? lpList[li] : player;
            if (lr.crashed || lr.finished || lr.dead) continue;
            if (Math.abs(lr.distance - dist) < 1.35 && Math.abs(lr.x - x) < 1.4) {
              c.active = false;
              c.mesh.visible = false;
              this._coinBatchDirty = true;
              this.collectCoin(lr, c);
              break;
            }
          }
        }
      }
    }
    this.syncCoinBatch();
  }

  updateFinalSprint() {
    if (this.finalSprint || !this.player || this.state !== 'race') return;
    const p = this.player;
    if (p.distance < this.raceDistance * 0.92) return;
    this.finalSprint = true;
    if (p.dead || p.eliminated) return;
    p.boost = Math.min(100, (p.boost || 0) + 25);
    this.audio.commentCarryGoal?.(this.time);
    this.audio.boost?.();
    this.fx.sparks(p._worldPos, 0xffb347, 16, 8);
    this.ui?.eventBanner?.('🔥 ¡SPRINT FINAL! A TODO O NADA', 'fury', 2000);
    const racers = this.racers;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      if (r.isPlayer || r.crashed || r.finished) continue;
      r.ai.boostTimer = 0;
      r.ai.boostingUntil = Math.max(r.ai.boostingUntil || 0, this.raceTime + 1.8);
      r.boost = Math.max(r.boost || 0, 65);
    }
  }

  trafficSpot(baseDist, ignore = null, baseX = null, dir = 1) {
    const lanes = this.laneCenters();
    const pool = baseX == null && lanes.length >= 4
      ? (dir < 0 ? (this._lanesLeft || lanes.slice(0, 2)) : (this._lanesRight || lanes.slice(2)))
      : lanes;
    const roadHalf = this.route.roadHalf;
    const hw = ignore?.halfW || 0.95, hl = ignore?.halfL || 2.25;
    const out = this._spotOut || (this._spotOut = { x: 0, distance: 0 });
    for (let attempt = 0; attempt < 10; attempt++) {
      const lane = randInt(0, pool.length - 1);
      const x = clamp(baseX != null ? baseX : pool[lane] + rand(-0.28, 0.28), -(roadHalf - 1.25), roadHalf - 1.25);
      const d = baseDist + attempt * 16 + rand(-8, 8);
      let ok = true;
      for (let i = 0; i < this.traffic.length; i++) {
        const o = this.traffic[i];
        if (!o.active || o === ignore) continue;
        const gapX = (o.halfW || 0.95) + hw + 0.5;
        const gapZ = (o.halfL || 2.25) + hl + 7.5;
        if (Math.abs(o.x - x) < gapX && Math.abs(o.distance - d) < gapZ) { ok = false; break; }
      }
      if (ok) { out.x = x; out.distance = d; return out; }
    }
    out.x = baseX ?? pool[randInt(0, pool.length - 1)];
    out.distance = baseDist + 55;
    return out;
  }

  spawnTraffic() {
    const route = this.route;
    const diff = DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
    const baseCount = route.traffic * diff.traffic;
    const count = Math.max(this.lowQuality ? 9 : 14, Math.round(baseCount * (this.lowQuality ? 1.55 : 2.25)));
    const span = Math.min(1650, count * 52);
    for (let i = 0; i < count; i++) {
      const oncoming = (i % 5) < 2; // ~40% de los autos vienen en sentido contrario
      const dir = oncoming ? -1 : 1;
      let group;
      let info;
      // evitar demasiados taxis: tirada con reintento simple
      for (let tries = 0; tries < 3; tries++) {
        group = makeTrafficCar();
        info = group.userData.carInfo;
        if (info.style !== 'taxi' || Math.random() < 0.5) break;
      }
      const base = 150 + (i / Math.max(1, count)) * span + (oncoming ? 80 : 0);
      const spot = this.trafficSpot(base, null, null, dir);
      const styleSpeed = info.style === 'taxi' ? [19, 28] : info.style === 'pickup' ? [14, 22] : info.style === 'hatch' ? [16, 26] : info.style === 'suv' ? [14, 23] : [15, 25];
      const speed = oncoming ? rand(11, 20) : rand(styleSpeed[0], styleSpeed[1]);
      const car = {
        group, x: spot.x, distance: Math.min(route.length - 90, spot.distance),
        speed, dir, oncoming, active: true,
        halfW: info.halfW, halfL: info.halfL, style: info.style, len: info.len, nearRange: null,
        color: group.userData.carColor ?? 0xffffff,
      };
      this.traffic.push(car);
    }
    this.trafficBatch = createTrafficBatch(this.traffic, this.scene, this.lowQuality);
    this.trafficBatch.sync(this.traffic, this.state === 'menu');
  }

  updatePotholes(dt) {
    const route = this.route;
    const refs = this.localDistances();
    const playerDist = refs.front;
    const holes = this.potholes;
    const racers = this.racers;
    for (let pi = 0; pi < holes.length; pi++) {
      const p = holes[pi];
      if (!p.active) continue;
      const ring = p.mesh?.userData?.ring;
      if (ring) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.2 + p.distance * 0.03);
        ring.material.opacity = 0.42 + 0.32 * pulse;
        const rs = 1 + (pulse - 0.5) * 0.055;
        ring.scale.set(1.28 * rs, 1.52 * rs, 1);
      }
      const pl = this.player;
      if (pl && this.state === 'race' && !p._passedByPlayer && p.distance < pl.distance - 1.1 && p.distance > pl.distance - 6) {
        p._passedByPlayer = true;
        if (!p._hitPlayer && !pl.crashed && !pl.dead) this.advanceChallenge('potholesDodged', 1);
      }
      if (p.distance < refs.back - 70 && this.state === 'race') {
        if (refs.front < this.raceDistance - 260) {
          const ns = Math.min(this.raceDistance - 60, refs.front + rand(220, 520));
          if (ns > refs.front + 90) {
            p.distance = ns;
            p.x = this.randomPotholeX();
            p.mesh.position.set(roadCenter(route, ns) + p.x, 0, -ns);
            p.mesh.rotation.y = roadYaw(route, ns) + rand(-0.25, 0.25);
            p._passedByPlayer = false;
            p._hitPlayer = false;
            this._potholeBatchDirty = true;
          }
        } else if (p.distance < playerDist - 140) {
          p.active = false;
          p.mesh.visible = false;
          this._potholeBatchDirty = true;
        }
      }
      if (!p.active) continue;
      for (let ri = 0; ri < racers.length; ri++) {
        const r = racers[ri];
        if (r.crashed || r.finished || r.potholeCd > 0 || r.airY > 0.45) continue;
        if (Math.abs(r.distance - p.distance) > 1.12 || Math.abs(r.x - p.x) > p.radius) continue;
        if (r.isPlayer) p._hitPlayer = true;
        this.hitPothole(r, p);
      }
    }
    this.syncPotholeBatch();
  }

  hitPothole(r, p) {
    r.potholeCd = 1.35;
    const speed = r.speed || 0;
    const px = roadCenter(this.route, r.distance) + r.x;
    this.fx.sparks(fxPos(px, 0.22, -r.distance + 0.05), 0x9c8b6c, 9, 6);
    this.fx.skidSmoke?.(fxPos(px, 0.05, -r.distance + 0.35));
    // Los baches hondos solo te tiran si vas muy lanzado (o con nitro a fondo);
    // a velocidad normal te frenan fuerte y te sacan de la línea.
    const fall = p.deep
      ? (speed > 36 || (r.boosting && speed > 30))
      : (speed > 40 && chance(0.1 / Math.max(0.72, r.stability || 1)));
    if (fall) {
      if (r.isPlayer) {
        this.cameraShake = Math.max(this.cameraShake, 0.95);
        this.audio.bounce?.(1.15);
        this.audio.skid?.();
        this.ui?.hurtFlash?.();
      } else {
        this.audio.bounce?.(0.9);
      }
      if (r.isPlayer) this.crashRacer(r, null, { heavy: false, charge: 0, lethal: false, pothole: true, toast: '💥 ¡BACHE HONDO! VOLASTE DE LA MOTO' });
      else this.crashRacer(r, null, { heavy: false, charge: 0, lethal: false, pothole: true });
    } else {
      r.speed *= p.deep ? 0.45 : 0.62;
      r.suspVel = (r.suspVel || 0) - (p.deep ? 4.1 : 2.7);
      r.steer = clamp((r.steer || 0) + rand(-0.24, 0.24), -1, 1);
      r.lateralVel = (r.lateralVel || 0) + r.steer * (p.deep ? 2.4 : 1.7);
      if (r.isPlayer) {
        this.cameraShake = Math.max(this.cameraShake, p.deep ? 0.75 : 0.55);
        this.ui?.hurtFlash?.();
        this.audio.skid?.();
        this.audio.bounce?.(p.deep ? 0.95 : 0.85);
        this.stats.potholes = (this.stats.potholes || 0) + 1;
        this.ui?.toast?.(p.deep ? '🕳️ ¡BACHE HONDO! FRENAZO' : '🕳️ ¡BACHE! PERDISTE VELOCIDAD', 'danger');
      }
    }
  }

  // ---------------------------------------------------------
  //  Flujo de partida
  // ---------------------------------------------------------
  resetRaceState() {
    this.raceTime = 0;
    this.finishOrder = [];
    this.results = null;
    this._resultTimer = 0;
    this._resultShown = false;
    this._lastLeader = null;
    this._lastPlayerRank = 6;
    this._eventFlags = {};
    this._lightningTimer = rand(6, 10);
    this._ambientCd = rand(5, 9);
    this.stats = {
      hits: 0, kos: 0, pickups: 0, topSpeed: 0, crashes: 0, nearMisses: 0, comboMax: 0,
      challengeCoins: 0, challengesDone: 0, splitBonus: 0, furyCount: 0, tramos: 0, potholes: 0, potholesDodged: 0, driftTime: 0, drifts: 0, coinPickups: 0, rutaCoins: 0, jumps: 0, airTime: 0, bestAir: 0, nitroPads: 0, rams: 0, perfectStarts: 0, tricks: 0,
    };
    this.drafting = false;
    this.draftTime = 0;
    this.draftTarget = null;
    this.slingshot = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboMax = 0;
    this.furyTimer = 0;
    this.tramo = 0;
    this.checkpointTimes = [];
    this._splitStartTime = 0;
    this.splitFlash = 0;
    this._nemesisDownByPlayer = false;
    this.nemesisBeaten = false;
    this.finalSprint = false;
    this.elimTimer = this.eliminationMode ? ELIM_INTERVAL : 0;
    this.elimCount = 0;
    this.prepareChallenges();
    this.cameraShake = 0;
    this._hornCd = 0;
    this.heat = this.fugaMode ? 3 : 0;
    this.copCooldown = 0;
    this.fugaLives = this.fugaMode ? 3 : 0;
    this.fugaArrested = false;
    this._copSirenTimer = 0;
    this._copSide = 1;
    this.deactivateCop();
    this.countdown = 3.2;
    this._countNum = 4;
  }

  startRace() {
    this.audio.unlock();
    if (this.netMode) {
      this.netMode = null;
      this.netRoster = null;
      this.net?.onRaceLeft?.();
    }
    if (this.state === 'paused') this.state = 'race';
    if (this.cupMode && (!this.cup || !this.cup.active)) this.beginCup();
    else if (this.cup?.active) {
      const want = CUP_ROUTES[this.cup.stage];
      if (this.routeId !== want) this.applyCupStageRoute(this.cup.stage);
    }
    if (this.cupMode) this.ui?.refreshMenu?.();
    this.results = null;
    this.resetRaceState();
    if (!this.player) this.setupRacers();
    // Reiniciar todos los pilotos en la grilla
    this.placeRacersOnGrid(true);
    this.resetRaceEntities();
    this.state = 'countdown';
    this.ui?.onRaceStart?.();
    this.ui?.setCountdown(3);
    this.ui?.toast?.('¡Abrance la carrera!', 'info');
    if (this.eliminationMode) this.ui?.eventBanner?.('💀 ELIMINACIÓN CALLEJERA: cada 30 s vuela el último', 'fury', 2400);
    else if (this.fugaMode) this.ui?.eventBanner?.('🚔 FUGA CALLEJERA: escapá de La Tomba · 3 vidas de fuga', 'fury', 2600);
    else if (this.nemesis) this.ui?.eventBanner?.(`👑 NÉMESIS: ${this.nemesis.cfg.name} · vencelo para +120 🪙 y +80 XP`, 'gold', 2200);
    this.audio.setVenueAmbience(this.route.id);
    this.audio.voice?.venue?.(this.route.id);
    return true;
  }

  syncRacerShadows() {
    let batch = this.racerShadowBatch;
    if (!batch) {
      batch = makeRacerShadowBatch(9);
      this.racerShadowBatch = batch;
      this.scene.add(batch);
    }
    const dummy = this._racerShadowDummy || (this._racerShadowDummy = new THREE.Object3D());
    const world = this._racerShadowWorld || (this._racerShadowWorld = new THREE.Matrix4());
    let idx = 0;
    const max = batch.instanceMatrix.count;
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      if (!r || !r.group || !r.group.parent || !r.group.visible || idx >= max) continue;
      r.group.updateMatrix();
      dummy.position.set(0, 0.016, 0);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      world.multiplyMatrices(r.group.matrix, dummy.matrix);
      batch.setMatrixAt(idx++, world);
    }
    batch.count = idx;
    batch.instanceMatrix.needsUpdate = true;
    this.syncRacerGlows();
    if (this._tagBatchApi) this._tagBatchApi.sync();
    this.syncPickupBatch();
  }

  syncRacerGlows() {
    let batch = this.racerGlowBatch;
    if (!batch) {
      batch = makeRacerGlowBatch(12);
      this.racerGlowBatch = batch;
      this.scene.add(batch);
    }
    const ub = batch.userData;
    const arr = ub.pos;
    const world = this._glowWorld || (this._glowWorld = new THREE.Matrix4());
    const pos = this._glowPos || (this._glowPos = new THREE.Vector3());
    const cap = ub.cap;
    let n = 0;
    for (let i = 0; i < this.racers.length && n < cap; i++) {
      const r = this.racers[i];
      if (!r || !r.group || !r.group.parent || !r.group.visible || !r.bike || !r.bike.lean) continue;
      r.group.updateMatrix();
      r.bike.lean.updateMatrix();
      world.multiplyMatrices(r.group.matrix, r.bike.lean.matrix);
      const hi = n * 3, ti = (cap + n) * 3;
      if (r.bike.headGlow) {
        pos.copy(r.bike.headGlow.position).applyMatrix4(world);
        arr[hi] = pos.x; arr[hi + 1] = pos.y; arr[hi + 2] = pos.z;
      } else arr[hi + 1] = -999;
      if (r.bike.tailGlow) {
        pos.copy(r.bike.tailGlow.position).applyMatrix4(world);
        arr[ti] = pos.x; arr[ti + 1] = pos.y; arr[ti + 2] = pos.z;
      } else arr[ti + 1] = -999;
      n++;
    }
    for (let i = n; i < cap; i++) { arr[i * 3 + 1] = -999; arr[(cap + i) * 3 + 1] = -999; }
    ub.posAttr.needsUpdate = true;
  }

  setMenuVisibility() {
    const menu = this.state === 'menu';
    for (const r of this.racers) {
      if (r.isPlayer) {
        r.group.visible = true;
        if (menu) {
          r.x = 0.15; r.distance = -1.6;
          r.group.position.set(roadCenter(this.route, r.distance) + r.x, 0, -r.distance);
          r.group.rotation.y = roadYaw(this.route, r.distance);
        }
      } else {
        r.group.visible = !menu;
      }
    }
    for (const p of this.pickups) if (p.mesh) p.mesh.visible = !menu;
    if (this.pickupFx) { this.pickupFx.visible = !menu; this.syncPickupFx(); }
    for (const car of this.traffic) if (car.group) car.group.visible = !menu;
    if (this.trafficBatch) this.trafficBatch.root.visible = !menu;
    for (const p of this.potholes) if (p.mesh) p.mesh.visible = !menu;
    this._potholeBatchDirty = true;
    if (this.potholes.length) this.syncPotholeBatch();
    for (const r of this.ramps) if (r.mesh) r.mesh.visible = !menu && r.active;
    for (const p of this.nitroPads) if (p.mesh) p.mesh.visible = !menu && p.active;
    this._rampBatchDirty = true;
    this._nitroPadBatchDirty = true;
    if (this.rampBatch) { this.rampBatch.visible = !menu; this.syncRampBatch(); }
    if (this.nitroPadBatch) { this.nitroPadBatch.visible = !menu; this.syncNitroPadBatch(); }
    for (const line of this.coinLines) for (const c of line.coins) if (c.mesh) c.mesh.visible = !menu && c.active;
    this._coinBatchDirty = true;
    if (this.coinBatch) { this.coinBatch.visible = !menu; this.syncCoinBatch(); }
    if (this.racerShadowBatch) this.syncRacerShadows();
  }

  updateNameTagVisibility(r) {
    const tag = r?.nameTag;
    if (!tag) return;
    const cam = this.camera;
    if (!cam) return;
    const dx = cam.position.x - r.group.position.x;
    const dz = cam.position.z - r.group.position.z;
    const d = Math.hypot(dx, dz);
    const show = d > 8.2;
    tag.visible = show;
    if (show) {
      tag.opacity = clamp((d - 8.2) / 5.5, 0.15, 1);
      const sc = 1 + clamp((d - 14) / 60, -0.25, 0.35);
      tag.sizeWorld = 1.82 * sc;
      tag.scale.set(1.82 * sc, 0.51 * sc, 1);
    }
  }

  resetRacerRider(r) {
    if (!r?.riderMount || !r.bike) return;
    const rm = r.riderMount, lean = r.bike.lean;
    if (rm.parent !== lean) {
      rm.parent?.remove(rm);
      lean.add(rm);
    }
    const hp = rm.userData.homePos || ZERO_HOME;
    rm.position.set(hp.x || 0, hp.y, hp.z);
    rm.rotation.set(0, 0, 0);
    r.crashRiderDetached = false;
    r.crashT = 0; r.crashSpeed = 0; r.crashYaw = 0; r.crashYawVel = 0; r.crashDriftX = 0;
    r.crashRiderVel?.set(0, 0, 0);
    r.crashRiderSpin?.set(0, 0, 0);
    if (r.attackCharging) { r.attackCharging = false; r.attackCharge = 0; r.chargeSide = 0; }
    r.slowTimer = 0; r.stunTimer = 0;
    r.drifting = false; r.driftTime = 0; r._driftSndCd = 0;
    lean.rotation.x = 0; lean.rotation.z = 0; lean.position.y = 0;
    r.pitch = 0;
    this.resetHitReaction(r);
    updateRiderPose(rm, {});
  }

  resetHitReaction(r) {
    if (!r) return;
    r.lean = 0; r.pitch = 0; r.steer = 0;
    r.lateralVel = 0; r.longAccel = 0; r.susp = 0; r.suspVel = 0; r.leanVel = 0; r.pitchVel = 0; r.loadGrip = 1; r.braking = false; r.airThrottle = 0; r.throttleState = 0; r.riderLean = 0; r.riderLeanVel = 0; r.wheelie = 0; r.wallCd = 0; r.wheelspin = 1;
    r.hitReact = 0; r.hitPower = 0; r.hitSide = 1; r.hitStun = 0; r.knockX = 0;
    r.hitRoll = 0; r.hitRollVel = 0; r.hitYaw = 0; r.hitYawVel = 0;
    r.hitPitch = 0; r.hitPitchVel = 0;
    r.riderRoll = 0; r.riderRollVel = 0; r.riderPitch = 0; r.riderPitchVel = 0;
    r.riderTwist = 0; r.riderTwistVel = 0; r.riderLift = 0; r.riderLiftVel = 0;
  }

  // Reacción física al impacto: la moto y el piloto salen sacudidos en la
  // dirección del golpe, con rebote elástico, pérdida breve de control y
  // sacudida de cámara cuando el golpe lo recibe el jugador.
  triggerHitReaction(target, dir, force = 1, opts = {}) {
    if (!target || target.crashed) return;
    dir = dir >= 0 ? 1 : -1;
    const sizeMul = target.size === 'big' ? 0.82 : target.size === 'tall' ? 0.88 : target.size === 'small' ? 1.14 : 1;
    const f = clamp((Number(force) || 0.6) * sizeMul / Math.max(0.72, target.stability || 1), 0.25, 2.4);
    const heavy = !!opts.heavy;
    target.hitReact = Math.max(target.hitReact || 0, 0.42 + Math.min(0.45, f * 0.24));
    target.hitPower = Math.max(target.hitPower || 0, f);
    target.hitSide = dir;
    target.hitStun = Math.max(target.hitStun || 0, opts.stun != null ? opts.stun : (0.09 + f * 0.11));
    target.hitFlash = Math.max(target.hitFlash || 0, opts.flash != null ? opts.flash : 0.34);
    // Impulso lateral: se suma al empujón instantáneo para que el cuerpo
    // siga deslizándose unos centímetros y vuelva de a poco.
    target.knockX = (target.knockX || 0) + dir * (2.2 + f * 1.25) * 0.55;
    target.hitRollVel = (target.hitRollVel || 0) + dir * (2.0 + f * 1.6);
    target.hitYawVel = (target.hitYawVel || 0) + dir * (1.6 + f * 1.25);
    target.hitPitchVel = (target.hitPitchVel || 0) + (heavy ? -1 : 0.55) * (1.2 + f * 1.1);
    target.riderRollVel = (target.riderRollVel || 0) + dir * (2.6 + f * 2.0);
    target.riderPitchVel = (target.riderPitchVel || 0) + (heavy ? 2.1 : 1.15) * (1.3 + f * 1.4);
    target.riderTwistVel = (target.riderTwistVel || 0) - dir * (2.8 + f * 1.8);
    target.riderLiftVel = (target.riderLiftVel || 0) + (heavy ? 1.15 : 0.75) * (1.0 + f);
    if (target.attackCharging) { target.attackCharging = false; target.attackCharge = 0; target.chargeSide = 0; }
    target.attackCd = Math.max(target.attackCd || 0, 0.09 + Math.min(0.12, f * 0.06));
  }

  updateHitPhysics(r, dt) {
    r.hitReact = Math.max(0, (r.hitReact || 0) - dt);
    r.hitStun = Math.max(0, (r.hitStun || 0) - dt);
    r.hitPower = Math.max(0, (r.hitPower || 0) - dt * 2.8);
    if (r.crashed) {
      r.knockX = 0;
      return;
    }
    if (Math.abs(r.knockX || 0) > 0.01) {
      const lim = this.route.roadHalf - 0.78;
      r.x = clamp(r.x + r.knockX * dt, -lim, lim);
      r.knockX *= Math.exp(-4.6 * dt);
    } else r.knockX = 0;
    const h = Math.min(0.04, dt);
    // Resortes amortiguados: pico pronunciado y rebote suave (moto + piloto).
    r.hitRollVel = (r.hitRollVel || 0) + (-72 * (r.hitRoll || 0) - 8.5 * (r.hitRollVel || 0)) * h;
    r.hitRoll = clamp((r.hitRoll || 0) + r.hitRollVel * h, -0.78, 0.78);
    r.hitYawVel = (r.hitYawVel || 0) + (-55 * (r.hitYaw || 0) - 7.5 * (r.hitYawVel || 0)) * h;
    r.hitYaw = clamp((r.hitYaw || 0) + r.hitYawVel * h, -0.62, 0.62);
    r.hitPitchVel = (r.hitPitchVel || 0) + (-82 * (r.hitPitch || 0) - 9 * (r.hitPitchVel || 0)) * h;
    r.hitPitch = clamp((r.hitPitch || 0) + r.hitPitchVel * h, -0.55, 0.55);
    r.riderRollVel = (r.riderRollVel || 0) + (-46 * (r.riderRoll || 0) - 7.4 * (r.riderRollVel || 0)) * h;
    r.riderRoll = clamp((r.riderRoll || 0) + r.riderRollVel * h, -0.88, 0.88);
    r.riderPitchVel = (r.riderPitchVel || 0) + (-58 * (r.riderPitch || 0) - 8 * (r.riderPitchVel || 0)) * h;
    r.riderPitch = clamp((r.riderPitch || 0) + r.riderPitchVel * h, -0.85, 0.9);
    r.riderTwistVel = (r.riderTwistVel || 0) + (-52 * (r.riderTwist || 0) - 7.6 * (r.riderTwistVel || 0)) * h;
    r.riderTwist = clamp((r.riderTwist || 0) + r.riderTwistVel * h, -0.8, 0.8);
    r.riderLiftVel = (r.riderLiftVel || 0) + (-38 * (r.riderLift || 0) - 9 * (r.riderLiftVel || 0)) * h;
    r.riderLift = clamp((r.riderLift || 0) + r.riderLiftVel * h, -0.05, 0.34);
  }

  // Efecto de retroceso de cámara para una moto local (usado por main.js)
  hitCameraRoll(p) {
    return clamp((p?.hitRoll || 0) * 0.42 + (p?.riderRoll || 0) * 0.28, -0.24, 0.24);
  }

  placeRacersOnGrid(resetStats = false) {
    const lanes = this.laneCenters();
    const grid = [
      { x: lanes[0], d: 0 }, { x: lanes[1], d: 0 }, { x: lanes[2], d: 0 }, { x: lanes[3], d: 0 },
      { x: (lanes[0] + lanes[1]) / 2, d: -4.4 }, { x: (lanes[2] + lanes[3]) / 2, d: -4.4 },
    ];
    this.racers.forEach((r, i) => {
      const g = grid[r.gridSlot != null ? r.gridSlot : (r.isPlayer ? 4 : i > 4 ? 5 : i)] || grid[i];
      r.x = g.x; r.distance = g.d;
      r.airborne = false; r.airY = 0; r.airVy = 0; r.airTime = 0; r.airMax = 0; r.padTurbo = 0; r.draftTime = 0; r.slingshot = 0;
      r._startEarly = false; r._startLate = false; r._perfectStart = false;
      r.combo = 0; r.comboTimer = 0; r.comboMax = 0; r.furyTimer = 0;
      r.trickProgress = 0; r.trickDone = false;
      r.speed = 0; r.steer = 0; r.lean = 0;
      r.hp = r.maxHp; r.shield = 0; r.boost = 100; r.boosting = false;
      if (r.heldWeapon) { mountWeaponOnRider(r.riderMount, null); r.heldWeapon = null; }
      r.weapon = 'fists'; r.uses = Infinity;
      r.crashed = false; r.crashTimer = 0; r.invuln = 1.0;
      r.attackCd = 0; r.attackAnim = 0; r.attackSide = 0;
      r.attackCharging = false; r.attackCharge = 0; r.chargeSide = 0; r._chargeSndCd = 0;
      r.stagger = 0; r.dead = false; r.eliminated = false; r.deadT = 0; r._deadFinished = false; r.potholeCd = 0;
      r.drifting = false; r.driftTime = 0; r._driftSndCd = 0;
      this.resetRacerRider(r);
      r.finished = false; r.finishPlace = 0; r.finishTime = 0;
      r.lowSaid = false; r.bumperCd = 0; r.carCd = 0;
      r.ai.targetX = r.x; r.ai.laneTimer = rand(1.0, 2.2); r.ai.boostTimer = rand(1, 4); r.ai.attackTimer = rand(0.6, 2);
      r.stats = { hits: 0, kos: 0, pickups: 0 };
      if (resetStats) { r.kos = 0; r.hits = 0; }
      r.group.visible = true;
      r.bike.lean.rotation.z = 0;
      r.bike.lean.rotation.x = 0;
      r.bike.lean.position.y = 0;
      if (r.heldWeapon) { r.riderMount.userData.heldWeapon?.parent?.remove(r.riderMount.userData.heldWeapon); mountWeaponOnRider(r.riderMount, null); }
      r.group.position.set(roadCenter(this.route, r.distance) + r.x, 0, -r.distance);
      r.group.rotation.y = roadYaw(this.route, r.distance);
      if (r.nameTag) this.updateRacerTag(r);
    });
    this.updateRanks();
  }

  togglePause() {
    if (this.state === 'paused') {
      this.state = this.pausedFrom || 'race';
      this.pausedFrom = null;
      this.ui?.setPaused?.(false);
      this.audio.setEngine(0, false, false);
    } else if (this.state === 'race' || this.state === 'countdown') {
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.ui?.setPaused?.(true);
      this.audio.setEngine(0, false, false);
    }
  }

  toMenu() {
    const hadNet = !!this.netMode;
    this.netMode = null;
    this.netMySlot = 0;
    this.netHostSlot = 0;
    this.netRoster = null;
    if (hadNet || this.net?.inRace) this.net?.onRaceLeft?.();
    if (hadNet) this.ui?.renderNet?.();
    this.state = 'menu';
    this.pausedFrom = null;
    this.results = null;
    this.countdown = 0;
    this.heat = 0;
    this.copCooldown = 0;
    this.drafting = false;
    this.draftTime = 0;
    this.slingshot = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.furyTimer = 0;
    this.splitFlash = 0;
    this.deactivateCop();
    this.placeRacersOnGrid(true);
    this.resetRaceEntities();
    this.setMenuVisibility();
    this.ui?.onMenu?.();
    this.audio.setEngine(0.15, false, true);
  }

  restartRace() {
    this.state = 'menu';
    this.startRace();
  }

  applyCupStageRoute(stage) {
    const id = CUP_ROUTES[stage];
    const route = ROUTES.find((r) => r.id === id) || ROUTES[0];
    this.route = route;
    this.routeId = route.id;
    this.raceDistance = route.length;
    this.records.lastRoute = route.id;
    this.buildWorld();
    this.setupRacers();
    this.resetRaceEntities();
    if (this.state === 'menu') this.setMenuVisibility();
  }

  beginCup() {
    this.applyCupStageRoute(0);
    const standings = this.racers.map((r) => ({
      id: r.cfg.id, name: r.cfg.full, isPlayer: r.isPlayer, points: 0,
    }));
    this.cup = {
      active: true, stage: 0, totalStages: CUP_ROUTES.length,
      riderIndex: this.riderIndex, standings, history: [], completed: false,
    };
    this.cupMode = true;
    this.records.cupMode = true;
    this.records.cup = this.cup;
    this.records.lastRoute = this.routeId;
    this.saveRecords();
  }

  setCupMode(on) {
    if (this.state !== 'menu') return false;
    on = !!on;
    if (!on && this.cup?.active) { this.cup = null; this.records.cup = null; }
    this.eliminationMode = false;
    this.records.eliminationMode = false;
    this.fugaMode = false;
    this.records.fugaMode = false;
    this.cupMode = on;
    this.records.cupMode = on;
    this.records.cup = on ? (this.cup || null) : null;
    // La Copa del Barrio es de un jugador: si había pantalla dividida, vuelve a 1
    if (on && (this.localPlayersCount || 1) > 1) {
      this.localPlayersCount = 1;
      this.records.localPlayers = 1;
      this.setupRacers();
      this.setMenuVisibility();
    }
    this.saveRecords();
    this.ui?.refreshMenu?.();
    this.ui?.toast?.(on ? '🏆 COPA DEL BARRIO: 4 fechas, puntos 10-7-5-3-2-1' : '🎯 MODO AMISTOSO', 'info');
    return true;
  }

  setEliminationMode(on) {
    if (this.state !== 'menu') return false;
    on = !!on;
    if (on) {
      // La eliminación es de un jugador: sale de copa, fuga y pantalla dividida
      this.cupMode = false;
      this.records.cupMode = false;
      this.cup = null;
      this.records.cup = null;
      this.fugaMode = false;
      this.records.fugaMode = false;
    }
    this.eliminationMode = on;
    this.records.eliminationMode = on;
    if (on && (this.localPlayersCount || 1) > 1) {
      this.localPlayersCount = 1;
      this.records.localPlayers = 1;
      this.setupRacers();
      this.setMenuVisibility();
    }
    this.saveRecords();
    this.ui?.refreshMenu?.();
    this.ui?.toast?.(on ? '💀 ELIMINACIÓN CALLEJERA: cada 30 s vuela el último' : '🎯 MODO AMISTOSO', 'info');
    return true;
  }

  setFugaMode(on) {
    if (this.state !== 'menu') return false;
    on = !!on;
    if (on) {
      // La fuga es de un jugador: sale de copa, eliminación y pantalla dividida
      this.cupMode = false;
      this.records.cupMode = false;
      this.cup = null;
      this.records.cup = null;
      this.eliminationMode = false;
      this.records.eliminationMode = false;
    }
    this.fugaMode = on;
    this.records.fugaMode = on;
    if (on && (this.localPlayersCount || 1) > 1) {
      this.localPlayersCount = 1;
      this.records.localPlayers = 1;
      this.setupRacers();
      this.setMenuVisibility();
    }
    this.saveRecords();
    this.ui?.refreshMenu?.();
    this.ui?.toast?.(on ? '🚔 FUGA CALLEJERA: escapá de La Tomba con 3 vidas de fuga' : '🎯 MODO AMISTOSO', 'info');
    return true;
  }

  abandonCup() {
    if (this.state !== 'menu') return false;
    this.cup = null;
    this.cupMode = false;
    this.records.cup = null;
    this.records.cupMode = false;
    this.saveRecords();
    this.ui?.refreshMenu?.();
    this.ui?.toast?.('Copa abandonada · modo amistoso', 'info');
    return true;
  }

  nextCupStage() {
    if (!this.cup || !this.cup.active) return false;
    if (this.cup.stage >= CUP_ROUTES.length - 1) return false;
    this.cup.stage++;
    this.records.cup = this.cup;
    this.saveRecords();
    this.applyCupStageRoute(this.cup.stage);
    this.startRace();
    return true;
  }

  newCup() {
    this.cup = null;
    this.records.cup = null;
    this.cupMode = true;
    this.records.cupMode = true;
    this.saveRecords();
    this.startRace();
    return true;
  }

  autoActionAfterResults() {
    if (this.netMode) return this.toMenu();
    const cupInfo = this.results?.cup;
    if (this.cupMode && cupInfo) {
      if (cupInfo.complete) return this.newCup();
      return this.nextCupStage();
    }
    return this.restartRace();
  }

  selectRider(index) {
    if (this.state !== 'menu' || this.cup?.active) return;
    this.riderIndex = ((index % RIDERS.length) + RIDERS.length) % RIDERS.length;
    this.records.lastRider = this.riderIndex;
    this.saveRecords();
    this.setupRacers();
    this.setMenuVisibility();
    this.prepareChallenges();
    this.ui?.refreshMenu?.();
    this.audio.ui();
  }

  cycleRider(dir = 1) {
    this.selectRider(this.riderIndex + dir);
  }

  selectRoute(id) {
    if (this.state !== 'menu' || this.cupMode) return;
    const route = ROUTES.find((r) => r.id === id);
    if (!route) return;
    this.route = route;
    this.routeId = route.id;
    this.raceDistance = route.length;
    this.records.lastRoute = route.id;
    this.saveRecords();
    this.buildWorld();
    this.setupRacers();
    this.resetRaceEntities();
    this.setMenuVisibility();
    this.ui?.refreshMenu?.();
    this.ui?.toast?.(route.name + ' · ' + route.sub, 'info');
  }

  setLocalPlayers(count) {
    if (this.state !== 'menu' || this.cupMode || this.eliminationMode || this.fugaMode) return false;
    const touch = !!this.input?.touchDevice;
    const n = touch ? 1 : clamp(Math.floor(Number(count) || 1), 1, 4);
    this.localPlayersCount = n;
    this.records.localPlayers = n;
    this.saveRecords();
    this.setupRacers();
    this.setMenuVisibility();
    this.prepareChallenges();
    this.ui?.refreshMenu?.();
    this.audio.ui();
    return true;
  }

  cycleRoute(dir = 1) {
    const idx = ROUTES.findIndex((r) => r.id === this.routeId);
    this.selectRoute(ROUTES[(idx + dir + ROUTES.length) % ROUTES.length].id);
  }

  setDifficulty(id) {
    if (!DIFFICULTIES[id] || this.cup?.active) return;
    this.difficulty = id;
    this.records.difficulty = id;
    this.saveRecords();
    if (this.state === 'menu') this.prepareChallenges();
    this.ui?.refreshMenu?.();
  }

  selectNeon(id) {
    if (!NEON_BY_ID[id]) return false;
    if (this.state !== 'menu' || this.cup?.active) return false;
    this.neonChoice = id;
    this.records.neon = id;
    this.saveRecords();
    const color = NEON_BY_ID[id].color;
    for (const r of this.localPlayers || []) if (r?.bike) setBikeNeon(r.bike, color);
    this.ui?.refreshMenu?.();
    this.audio.ui();
    return true;
  }

  selectPlayerStyle(id) {
    if (!PLAYER_STYLES[id]) return false;
    if (this.state !== 'menu' || this.cup?.active) return false;
    this.playerStyle = id;
    this.records.playerStyle = id;
    this.saveRecords();
    this.setupRacers();
    this.setMenuVisibility();
    this.ui?.refreshMenu?.();
    this.audio.ui();
    return true;
  }

  selectBikeModel(id) {
    if (!BIKE_MODEL_INFO.some((b) => b.id === id)) return false;
    if (this.state !== 'menu' || this.cup?.active) return false;
    this.bikeChoice = id;
    this.records.bikeChoice = id;
    this.saveRecords();
    this.setupRacers();
    this.setMenuVisibility();
    this.ui?.refreshMenu?.();
    this.audio.ui();
    return true;
  }

  selectPalette(idx) {
    this.bikePalette = ((idx % BIKE_PALETTES.length) + BIKE_PALETTES.length) % BIKE_PALETTES.length;
    this.records.palette = this.bikePalette;
    this.saveRecords();
    if (this.state === 'menu') {
      this.setupRacers();
    } else if (this.player) {
      const pal = BIKE_PALETTES[this.bikePalette];
      const c = pal.auto ? this.player.cfg.bikeColor : pal.color;
      const a = pal.auto ? this.player.cfg.bikeAccent : pal.accent;
      paintBike(this.player.group, c, a);
    }
    this.ui?.refreshMenu?.();
    this.audio.ui();
  }

  upgradeCost(track) {
    const lv = this.records.upgrades?.[track] || 0;
    if (lv >= MAX_UPGRADE_LEVEL) return null;
    return UPGRADE_COSTS[lv] || UPGRADE_COSTS[UPGRADE_COSTS.length - 1];
  }

  buyUpgrade(track) {
    if (!UPGRADES[track]) return false;
    const lv = this.records.upgrades?.[track] || 0;
    if (lv >= MAX_UPGRADE_LEVEL) return false;
    const cost = UPGRADE_COSTS[lv];
    if ((this.records.coins || 0) < cost) return false;
    this.records.coins = (this.records.coins || 0) - cost;
    this.records.upgrades[track] = lv + 1;
    this.saveRecords();
    if (this.state === 'menu') {
      this.setupRacers();
      this.setMenuVisibility();
    } else if (this.player) {
      // aplicar en caliente si se compra fuera del menú (no debería, pero por robustez)
      const p = this.player;
      if (track === 'engine') p.baseMaxSpeed *= 1.025;
      else if (track === 'armor') { p.maxHp += 8; p.hp = Math.min(p.maxHp, p.hp + 8); }
      else if (track === 'weapon') p.power *= 1.07;
      else if (track === 'nitro') {
        p.nitroLv = lv + 1;
        p.boostRegenMul = 1 + p.nitroLv * 0.12;
        p.boostDrainMul = Math.max(0.5, 1 - p.nitroLv * 0.05);
      }
    }
    this.ui?.refreshMenu?.();
    return true;
  }

  saveRecords() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.records)); } catch (e) { /* noop */ }
  }

  // ---------------------------------------------------------
  //  Bucle principal
  // ---------------------------------------------------------
  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.net?.tick?.(dt);
    const localN = Math.max(1, this.localPlayers?.length || 1);
    let ctrls;
    if (this.debugControlsLocal) {
      ctrls = Array.from({ length: localN }, (_, i) => ({ ...NO_INPUT, ...(this.debugControlsLocal[i] || {}) }));
    } else if (localN > 1 && !this.debugControls) {
      ctrls = this.input.pollLocal(localN, this._localCtrlOut || (this._localCtrlOut = []));
    } else if (this.debugControls) {
      ctrls = [this.debugControls];
      while (ctrls.length < localN) ctrls.push(NO_INPUT);
    } else if (localN === 1) {
      const one = this._oneCtrlArr || (this._oneCtrlArr = [null]);
      one[0] = this.input.poll(this._ctrlOut || (this._ctrlOut = {}));
      ctrls = one;
    } else {
      const c0 = this.input.poll(this._ctrlOut || (this._ctrlOut = {}));
      ctrls = [c0];
      while (ctrls.length < localN) ctrls.push(NO_INPUT);
    }
    while (ctrls.length < localN) ctrls.push(NO_INPUT);
    const ctrl = ctrls[0];
    let pausePressed = false;
    for (let i = 0; i < ctrls.length; i++) { const pc = ctrls[i]; if (pc && pc.pause) { pausePressed = true; break; } }
    if (this.autoAccel && !this.debugControls && !this.debugControlsLocal && this.state === 'race' && !ctrl.brake) ctrl.accel = true;
    if (this.netMode === 'client' && this.net) this.net.sendLocalControl?.(ctrl);
    if (ctrl.mute) {
      this.audio.toggleMute();
      this.ui?.syncMute?.();
    }
    if (this.state === 'paused') {
      if (pausePressed) this.togglePause();
      this.audio.setEngine(0, false, false);
      this.fx.update(dt);
      this.syncRacerShadows();
      return;
    }
    if (pausePressed && (this.state === 'race' || this.state === 'countdown')) {
      this.togglePause();
      return;
    }
    if (this.state === 'menu') {
      this.updateMenuShowcase(dt);
      this.audio.setEngine(0.12, false, true);
      this.fx.update(dt);
      if (this.world) this.world.update(dt, this.player?.distance || 0, this.camera?.position, this.time);
      this.syncRacerShadows();
      return;
    }
    if (this.state === 'countdown') {
      // Largada perfecta: acelerar en la última fracción antes del ¡YA!
      const localsCd = this.localPlayers && this.localPlayers.length ? this.localPlayers : (this.player ? [this.player] : []);
      for (let i = 0; i < localsCd.length; i++) {
        const r = localsCd[i];
        const c = Array.isArray(ctrls) ? ctrls[r.localIdx] : ctrls;
        if (!c || !c.accel) continue;
        if (this.countdown > 0.75) r._startEarly = true;
        else if (this.countdown > 0.015) r._startLate = true;
      }
      this.countdown -= dt;
      const n = Math.max(0, Math.ceil(this.countdown));
      if (n !== this._countNum) {
        this._countNum = n;
        if (n > 0) {
          this.audio.countdown(n);
          this.ui?.setCountdown(n);
        } else {
          this.audio.countdown(0);
          this.ui?.setCountdown(0);
          this.state = 'race';
          this.audio.voice?.raceStart?.(this.time) || this.audio.commentRaceStart?.(this.time);
          const sp = pick(SPONSORS);
          this.audio.voice?.sponsor?.(sp.line);
          this.ui?.toast?.('¡SE LARGÓ LA CARRERA!', 'go');
          this.applyStartBonuses(ctrls);
        }
      }
      // motor acelerando en neutro
      this.audio.setEngine(0.2 + Math.random() * 0.1, ctrl.accel, true);
      const cdRacers = this.racers;
      for (let i = 0; i < cdRacers.length; i++) this.updateRacerVisual(cdRacers[i], dt);
      this.fx.update(dt);
      if (this.world) this.world.update(dt, this.player?.distance || 0, this.camera?.position, this.time);
      this.syncRacerShadows();
      return;
    }
    if (this.state === 'race') {
      this.raceTime += dt;
      this.updateRace(dt, ctrls);
    } else if (this.state === 'finished') {
      this.raceTime += dt;
      this.updateFinished(dt, ctrls);
    }
    this.fx.update(dt);
    if (this.world) {
      this.world.update(dt, this.player?.distance || 0, this.camera?.position, this.time);
    }
    this.syncRacerShadows();
  }

  applyStartBonuses(ctrls) {
    const list = Array.isArray(ctrls) ? ctrls : [ctrls];
    const locals = this.localPlayers && this.localPlayers.length ? this.localPlayers : (this.player ? [this.player] : []);
    let anyPlayer = false;
    for (let i = 0; i < locals.length; i++) {
      const r = locals[i];
      const c = list[r.localIdx] || list[0];
      if (!c || !c.accel || r.crashed || r.finished) continue;
      if (!(r._startLate && !r._startEarly)) continue;
      r.boost = Math.min(100, (r.boost || 0) + 30);
      r.padTurbo = Math.max(r.padTurbo || 0, 1.5);
      r._perfectStart = true;
      const wx = roadCenter(this.route, r.distance) + r.x;
      this.fx.sparks(fxPos(wx, 0.35, -r.distance + 0.5), 0x38e8ff, 12, 7);
      if (r.isPlayer) {
        anyPlayer = true;
        this.stats.perfectStarts = (this.stats.perfectStarts || 0) + 1;
        this.audio.boost?.();
        this.cameraShake = Math.max(this.cameraShake, 0.16);
        this.ui?.eventBanner?.('🟢 ¡LARGADA PERFECTA! +30 NITRO', 'cyan', 1900);
        this.ui?.toast?.('🟢 ¡LARGADA PERFECTA!', 'pickup');
      }
    }
    if (anyPlayer && this.player) {
      const wx = roadCenter(this.route, this.player.distance) + this.player.x;
      this.fx.sparks(fxPos(wx, 0.3, -this.player.distance + 0.4), 0xbff7ff, 16, 9);
    }
    return anyPlayer;
  }

  updateMenuShowcase(dt) {
    // Las motos se bambolean suavemente en la parrilla.
    const pose = this._menuPose || (this._menuPose = { steer: 0, speedRatio: 0.18, time: 0, phase: 0 });
    const racers = this.racers;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      r.bob += dt * 1.2;
      r.bike.lean.rotation.z = Math.sin(this.time * 0.7 + r.id) * 0.018;
      r.group.position.y = Math.sin(this.time * 1.6 + r.id) * 0.012;
      const ws = r.bike.wheelF, wr = r.bike.wheelR;
      ws.rotation.x -= dt * 0.2;
      wr.rotation.x -= dt * 0.2;
      if (r.isPlayer) {
        pose.steer = Math.sin(this.time * 0.7 + r.id) * 0.35;
        pose.speedRatio = 0.18;
        pose.time = this.time;
        pose.phase = r.id * 1.4;
        updateRiderPose(r.riderMount, pose);
      }
    }
  }

  updateRace(dt, ctrls) {
    const route = this.route;
    const ctrlList = ctrls;
    const ctrlArr = Array.isArray(ctrlList);
    this.furyTimer = Math.max(0, this.furyTimer - dt);
    this.splitFlash = Math.max(0, this.splitFlash - dt);
    // controles de todos los jugadores locales
    const locals = this.localPlayers && this.localPlayers.length ? this.localPlayers : (this.player ? [this.player] : []);
    for (let li = 0; li < locals.length; li++) {
      const r = locals[li];
      const c = ctrlArr ? (ctrlList[r.localIdx] || NO_INPUT) : ctrlList;
      if (this.netMode && r.finished) continue;
      this.updatePlayerAttack(dt, c, r);
      if (c.horn) this.hornBlast(r);
    }
    // En el anfitrión, los jugadores remotos usan los controles recibidos por red.
    if (this.netMode === 'host') {
      for (let ri = 0; ri < this.racers.length; ri++) {
        const r = this.racers[ri];
        if (!r.netControlled) continue;
        const ni = r.netInput || NO_INPUT;
        const c = r._netCtrl || (r._netCtrl = {
          accel: false, brake: false, steer: 0, boost: false,
          punchLeft: false, punchRight: false, punchLeftHeld: false, punchRightHeld: false, horn: false,
        });
        if (r.finished) {
          c.accel = false; c.brake = true; c.steer = 0; c.boost = false;
          c.punchLeft = false; c.punchRight = false; c.punchLeftHeld = false; c.punchRightHeld = false; c.horn = false;
        } else {
          c.accel = !!ni.accel; c.brake = !!ni.brake; c.steer = ni.steer || 0; c.boost = !!ni.boost;
          c.punchLeft = !!ni.punchLeft; c.punchRight = !!ni.punchRight;
          c.punchLeftHeld = !!ni.punchLeftHeld; c.punchRightHeld = !!ni.punchRightHeld;
          c.horn = !!ni.horn;
        }
        r._netAppliedCtrl = c;
        if (!r.crashed && !r.finished) {
          this.updatePlayerAttack(dt, c, r);
          if (c.horn) this.hornBlast(r);
        }
        if (r.netInput) {
          r.netInput.punchLeft = false;
          r.netInput.punchRight = false;
          r.netInput.horn = false;
        }
      }
    }
    this._hornCd = Math.max(0, this._hornCd - dt);
    // rampas de salto y placas de nitro
    this.updateRamps(dt);
    this.updateNitroPads(dt);

    for (let ri = 0; ri < this.racers.length; ri++) {
      const r = this.racers[ri];
      r.attackCd = Math.max(0, r.attackCd - dt);
      r.invuln = Math.max(0, r.invuln - dt);
      r.bumperCd = Math.max(0, r.bumperCd - dt);
      r.carCd = Math.max(0, r.carCd - dt);
      r.slowTimer = Math.max(0, (r.slowTimer || 0) - dt);
      r.stunTimer = Math.max(0, (r.stunTimer || 0) - dt);
      r.potholeCd = Math.max(0, (r.potholeCd || 0) - dt);
      r.stagger = Math.max(0, (r.stagger || 0) - dt * 0.1);
      if (r.attackAnim > 0) r.attackAnim = Math.max(0, r.attackAnim - dt);
      this.updateHitPhysics(r, dt);

      const clientNetRemote = this.netMode === 'client' && !r.isLocal;
      if (r.crashed) {
        if (clientNetRemote) {
          this.netExtrapolate(r, dt);
          this.updateCrashVisual(r, dt);
          continue;
        }
        this.updateCrashedState(r, dt);
        continue;
      }

      let c;
      if (clientNetRemote) {
        // En el cliente, todos los rivales se mueven con las instantáneas del anfitrión.
        this.netExtrapolate(r, dt);
        this.updateRacerVisual(r, dt);
        continue;
      } else if (r.isLocal) {
        c = r.finished ? this._stopCtrl : (ctrlArr ? (ctrlList[r.localIdx] || NO_INPUT) : ctrlList);
      } else if (this.netMode === 'host' && r.netControlled) {
        c = r._netAppliedCtrl || NO_INPUT;
      } else {
        c = this.updateAI(r, dt);
      }
      this.integrateRacer(r, c, dt);
    }

    // la tomba persigue si el calor sube
    this.updateCop(dt);
    // rebufo, honda y racha de combate
    this.updateDraft(dt);
    this.updateCombo(dt);
    // colisiones entre motos
    this.resolveRacerCollisions(dt);
    // tráfico y baches
    this.updateTraffic(dt);
    this.updatePotholes(dt);
    // recoger armas y monedas
    this.updatePickups(dt);
    this.updateCoins(dt);
    // tramos de la ruta larga
    this.updateCheckpoints();
    this.updateFinalSprint();
    // modo eliminación callejera
    if (this.eliminationMode) this.updateElimination(dt);
    // posiciones y meta
    this.updateRanks();
    this.checkRaceContext(dt);
    this.checkFinish();
    this.updateEffects(dt);
  }

  integrateRacer(r, c, dt) {
    const route = this.route;
    const wet = route.rain ? 1 : 0;
    r.wallCd = Math.max(0, (r.wallCd || 0) - dt);
    const diff = DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
    const isAI = !r.isLocal;
    const aiMax = isAI ? r.baseMaxSpeed * diff.aiSpeed : r.baseMaxSpeed;
    // pequeño rubber-band para que la carrera no se rompa
    let rubber = 1;
    if (isAI && this.player) {
      const gap = this.player.distance - r.distance;
      if (gap > 180) rubber = 1.035;
      else if (gap < -220) rubber = 0.97;
    }
    const targetMax = aiMax * rubber;
    const sling = (r.isPlayer ? this.slingshot : r.slingshot) > 0 && !r.crashed;
    const reeling = (r.hitStun || 0) > 0;
    const statusMul = Math.max(0.3, (r.stunTimer > 0 ? 0.5 : 1) * (r.slowTimer > 0 ? 0.66 : 1) * (reeling ? 0.86 : 1));
    const stunned = r.stunTimer > 0;
    const drifting = !!c.brake && Math.abs(c.steer || 0) > 0.35 && r.speed > (18 - 4 * wet) && !stunned && !reeling && !r.crashed && !r.airborne;
    r.drifting = drifting;
    if (drifting) {
      r.driftTime = (r.driftTime || 0) + dt;
      r._driftSndCd = Math.max(0, (r._driftSndCd || 0) - dt);
      if (r.isLocal) {
        r.boost = Math.min(100, (r.boost || 0) + 5 * dt);
        if (r._driftSndCd <= 0) { r._driftSndCd = 0.28; this.audio.skid?.(); }
        if (r.isPlayer) {
          this.stats.driftTime = (this.stats.driftTime || 0) + dt;
          this.advanceChallenge('drift', dt);
        }
      }
    } else {
      if (r.isLocal && (r.driftTime || 0) > 1.0) {
        const bonus = Math.min(14, Math.round((r.driftTime || 0) * 2.2));
        r.boost = Math.min(100, (r.boost || 0) + bonus);
        if (r.isPlayer) {
          this.stats.drifts = (this.stats.drifts || 0) + 1;
          this.ui?.toast?.(`🏎️ ¡DERRAPE! +${bonus} NITRO`, 'pickup');
        }
      }
      r.driftTime = 0;
    }
    const fury = r.isLocal && this.hasFury(r) && !r.crashed;
    // cada humano por separado; el host también lo calcula para los remotos y así coincide con su predicción
    const draft = this.canDraft(r) && this.findDraftLeader(r) ? 1 : 0;
    const capSpeed = targetMax * (sling ? 1.085 : 1) * statusMul * (fury ? 1.06 : 1) * (1 + 0.03 * draft);
    let maxSpeed = capSpeed * (r.boosting ? (r.boostMul || BOOST_MULT) : 1);

    const padBoost = (r.padTurbo || 0) > 0;
    if (r.padTurbo > 0) r.padTurbo = Math.max(0, r.padTurbo - dt);
    if ((c.boost || padBoost) && r.boost > 3 && r.speed > 7 && !stunned) {
      if (!r.boosting) {
        r.boosting = true;
        if (r.isLocal) {
          this.audio.boost();
          this.cameraShake = Math.max(this.cameraShake, 0.25);
          if (r.isPlayer && chance(0.35)) this.audio.commentFart?.(pick(FART_PHRASES));
        }
      }
      const drain = BOOST_DRAIN * (r.isLocal ? (r.boostDrainMul || 1) : 1);
      r.boost = Math.max(0, r.boost - drain * dt);
      if (r.boost <= 0) r.boosting = false;
    } else {
      r.boosting = false;
      const regen = BOOST_REGEN * (r.isLocal ? (r.boostRegenMul || 1) : 1) + (fury ? 9 : 0);
      r.boost = Math.min(100, r.boost + regen * dt);
    }

    // respuesta de acelerador progresiva: el motor no entrega todo de golpe
    const thrTarget = c.accel && !c.brake && !stunned ? 1 : 0;
    r.throttleState = damp(r.throttleState || 0, thrTarget, thrTarget ? 10 : 16, dt);
    const thr = 0.4 + 0.6 * (r.throttleState || 0);
    const speedBefore = r.speed;
    if (r.airborne) {
      // en el aire no hay tracción: mantenemos la inercia del salto
      if (r.speed > maxSpeed) r.speed -= 8 * dt;
    } else if (c.accel && !c.brake && !stunned) {
      // inclinada al límite, la rueda trasera pierde algo de tracción longitudinal
      const leanLoad = clamp(Math.abs(r.lean || 0) / 0.7, 0, 1);
      const acc = (r.boosting ? 26 : r.accel) * (sling ? 1.24 : 1) * statusMul * (1 - 0.14 * leanLoad) * (1 - 0.08 * wet) * thr;
      r.speed += acc * Math.max(0.06, 1 - (r.speed / maxSpeed) * 0.88) * dt;
    } else if (stunned) {
      r.speed -= 9 * dt;
    } else if (c.brake) {
      r.speed -= (drifting ? 11 : 34) * (1 - 0.22 * wet) * dt;
    } else {
      // freno de motor + arrastre: a más velocidad, más retención al soltar gas
      r.speed -= (2.2 + r.speed * r.speed * 0.0018) * dt;
    }
    if (!r.airborne && !r.boosting && r.speed > capSpeed) r.speed -= 16 * dt;
    r.speed = clamp(r.speed, 0, maxSpeed);

    // manejo lateral con inercia real: la moto primero carga el apoyo hacia
    // el lado que dobla y después desliza hasta enderezarse; el agarre baja
    // con la velocidad y en derrape, y en el aire casi no hay corrección.
    // El manillar responde más lento a alta velocidad, como una moto de verdad.
    // malherida (≤30% de vida): el manillar tiembla y cuesta mantener la línea
    const damaged = r.hp > 0 && r.hp <= r.maxHp * 0.3;
    const wobble = damaged ? Math.sin((r.bob || 0) * 8.5 + r.id * 1.7) * 0.26 : 0;
    const targetSteer = clamp(c.steer || 0, -1, 1) * (stunned ? 0.25 : reeling ? 0.42 : 1) + wobble;
    const steerResp = 9.6 - 3.2 * clamp(r.speed / 52, 0, 1);
    r.steer = damp(r.steer, targetSteer, steerResp, dt);
    // al límite del apoyo lateral, el neumático pierde agarre y gira un poco menos
    const leanGripLoss = 1 - 0.07 * clamp(Math.abs(r.lean || 0) / 0.7, 0, 1);
    const lateralTarget = r.steer * (3.45 + r.speed * 0.082) * (drifting ? 1.55 : 1) * (r.steerMul || 1) * leanGripLoss;
    if (r.airborne) {
      // en el aire no hay agarre: la inercia lateral sigue y el manillar solo
      // puede inclinar un poco la moto para corregir la caída.
      r.lateralVel = (r.lateralVel || 0) * Math.exp(-0.35 * dt) + r.steer * 2.2 * (r.airSteerMul ?? 0.35) * dt;
    } else {
      // carga longitudinal real: la transferencia de peso sigue a la
      // aceleración efectiva (acelerar descarga el tren trasero y desliza;
      // frenar carga el delantero y dobla más cerrado).
      const driveAccel = clamp((r.speed - speedBefore) / Math.max(dt, 0.001), -42, 32);
      const accelLoad = clamp(driveAccel / 32, 0, 1);
      const brakeLoad = clamp(-driveAccel / 34, 0, 1);
      const loadGrip = (1 - 0.18 * accelLoad) * (1 + 0.13 * brakeLoad);
      r.loadGrip = loadGrip;
      const gripRate = (drifting ? 4.6 : clamp(9.6 - r.speed * 0.045, 6.8, 9.6)) * loadGrip * (1 - 0.24 * wet) * (damaged ? 0.9 : 1) * (r.wheelie > 0.02 ? 0.92 : 1);
      r.lateralVel = damp(r.lateralVel || 0, lateralTarget, gripRate, dt);
    }
    r.x += r.lateralVel * dt;
    r.braking = !!(c.brake && !c.accel && !r.airborne && r.speed > 6);
    r.airThrottle = r.airborne ? ((c.accel && !c.brake ? 1 : 0) - (c.brake && !c.accel ? 1 : 0)) : 0;

    // deriva por curva: doblar fuerte a velocidad come algo de avance
    if (!r.airborne && r.speed > 4) {
      const scrub = Math.abs(r.lateralVel || 0) * 0.11 + Math.abs(r.steer || 0) * Math.min(1, r.speed / 40) * 0.55;
      r.speed = Math.max(0, r.speed - scrub * dt);
    }

    // transferencia de peso: el cabeceo sale de la aceleración real (hundida
    // al frenar, agachada al acelerar), no de la simple tecla apretada.
    const accelNow = clamp((r.speed - speedBefore) / Math.max(dt, 0.001), -42, 32);
    r.longAccel = damp(r.longAccel || 0, accelNow, 6, dt);
    const pitchTarget = r.airborne ? 0 : clamp((r.longAccel || 0) * 0.0032, -0.115, 0.072) + (r.boosting ? 0.012 : 0);
    // horquilla con resorte propio: se hunde, rebota y se asienta (no un damp seco)
    const pSteps = Math.max(1, Math.ceil(dt / 0.016));
    const ph = dt / pSteps;
    for (let pi = 0; pi < pSteps; pi++) {
      r.pitchVel = (r.pitchVel || 0) + (-115 * ((r.pitch || 0) - pitchTarget) - 14 * (r.pitchVel || 0)) * ph;
      r.pitch = clamp((r.pitch || 0) + r.pitchVel * ph, -0.17, 0.13);
    }
    r.wheelie = r.airborne ? 0 : clamp(((r.longAccel || 0) - 6) * 0.012, 0, 0.06);

    // suspensión: resorte amortiguado que absorbe aterrizajes, baches y golpes.
    const suspSteps = Math.max(1, Math.ceil(dt / 0.016));
    const sh = dt / suspSteps;
    for (let si = 0; si < suspSteps; si++) {
      r.suspVel = (r.suspVel || 0) + (-95 * (r.susp || 0) - 12.5 * (r.suspVel || 0)) * sh;
      r.susp = clamp((r.susp || 0) + r.suspVel * sh, -0.24, 0.16);
    }
    r.wheelspin = (!r.airborne && wet && c.accel && !c.brake && (r.throttleState || 0) > 0.4 && r.speed < 28) ? 1.22 : 1;
    const limit = route.roadHalf - 0.78;
    if (Math.abs(r.x) > limit) {
      const side = Math.sign(r.x);
      r.x = clamp(r.x, -limit, limit);
      const intoWall = Math.max(0, (r.lateralVel || 0) * side);
      const impact = clamp(intoWall / 8, 0, 1);
      if (intoWall > 0) r.lateralVel *= -(0.24 + 0.12 * impact);
      if (r.speed > 8) {
        const px = roadCenter(route, r.distance) + r.x + side * 0.5;
        if (chance(0.55)) this.fx.guardrail(fxPos(px, 0.5, -r.distance), side);
        if (chance(0.2)) this.audio.skid();
        // roce suave contra la baranda vs. golpe seco: éste frena más y sacude
        r.speed *= 1 - (0.003 + 0.012 * impact);
        r.suspVel = (r.suspVel || 0) - (0.85 + impact * 1.2);
        if (impact > 0.45 && (r.wallCd || 0) <= 0) {
          r.wallCd = 0.25;
          r.speed *= 1 - Math.min(0.1, intoWall * 0.012);
          this.fx.guardrail(fxPos(px, 0.5, -r.distance), side);
          this.audio.bounce?.(0.45 + impact * 0.4);
          if (r.isLocal) this.cameraShake = Math.max(this.cameraShake, 0.14 + impact * 0.2);
        }
        if (r.isLocal) this.cameraShake = Math.max(this.cameraShake, 0.16);
      }
    }

    r.distance += r.speed * dt;
    if (r.airborne || r.airY > 0) {
      r.airVy -= 11.5 * dt;
      r.airY += r.airVy * dt;
      r.airTime = (r.airTime || 0) + dt;
      if (r.airY > (r.airMax || 0)) r.airMax = r.airY;
      // Truco aéreo: mantener nitro en el aire para girar 360° y aterrizar con bonus
      if (r.airborne && c.boost && (r.boost || 0) > 1 && r.airY > 0.12 && !r.trickDone) {
        r.trickProgress = Math.min(1, (r.trickProgress || 0) + dt * 1.9);
        if (r.isLocal && chance(dt * 26)) {
          const tx = roadCenter(route, r.distance) + r.x;
          this.fx.sparks(fxPos(tx, 0.45 + r.airY, -r.distance), 0xffd23f, 2, 4);
        }
        if (r.trickProgress >= 1) {
          r.trickDone = true;
          if (r.isLocal) {
            this.audio.whoosh?.(0.6);
            const tx = roadCenter(route, r.distance) + r.x;
            this.fx.sparks(fxPos(tx, 0.5 + r.airY, -r.distance), 0xffd23f, 8, 5);
          }
        }
      }
      if (r.airY <= 0) this.landRamp(r);
    }
    if (r.isLocal) {
      if (r.isPlayer) {
        this.stats.topSpeed = Math.max(this.stats.topSpeed, r.speed * 3.6);
        this.advanceChallenge('topSpeed', Math.round(r.speed * 3.6), true);
      }
      const wx = roadCenter(route, r.distance) + r.x;
      if (r.boosting && chance(0.5)) {
        this.fx.boost(fxPos(wx, 0.25, -r.distance + 0.9));
      }
      if ((r.drifting || (r.speed > 24 && Math.abs(r.steer) > 0.45)) && chance(dt * (r.drifting ? 30 : 16))) {
        this.fx.skidSmoke(fxPos(wx - Math.sign(r.steer) * 0.28, 0.05, -r.distance + 0.55));
      }
      if (r.drifting && chance(dt * 22)) {
        this.fx.sparks(fxPos(wx - Math.sign(r.steer) * 0.26, 0.16, -r.distance + 0.55), 0xffd23f, 1, 3);
      }
    }
    if (r.distance > this.raceDistance + 10 && !r.finished) r.finished = true;
    this.updateRacerVisual(r, dt);
  }

  updateRacerVisual(r, dt) {
    if (r.crashed) { this.updateCrashVisual(r, dt); return; }
    const route = this.route;
    r.bob += dt * 12;
    const cx = roadCenter(route, r.distance);
    const yaw = roadYaw(route, r.distance);
    const speedRatio = clamp(r.speed / 42, 0, 1);
    // vibración de motor + baches suaves a velocidad + sacudida al recibir impacto
    const damaged = r.hp > 0 && r.hp <= r.maxHp * 0.3;
    const vib = (Math.sin(r.bob * 2.3 + r.id) * 0.010 + Math.sin(r.bob * 6.1) * 0.0045) * speedRatio
      + (damaged ? Math.sin(r.bob * 11.3 + r.id) * 0.008 : 0);
    const flashK = Math.max(0, Math.min(1, (r.hitFlash || 0) / 0.34));
    const jitterX = flashK > 0 ? Math.sin((this.time + r.id) * 92) * 0.032 * flashK : 0;
    const jitterRot = flashK > 0 ? Math.sin((this.time + r.id) * 118) * 0.03 * flashK : 0;
    r.group.position.set(cx + r.x + jitterX, 0.02 + vib + (r.airY || 0), -r.distance);
    const trickSpin = r.airborne ? (r.trickProgress || 0) * Math.PI * 2 : 0;
    const slideN = clamp((r.lateralVel || 0) / Math.max(3.2, 3.45 + r.speed * 0.082), -1.4, 1.4);
    r.group.rotation.y = yaw - r.steer * 0.12 - (r.drifting ? slideN * 0.05 : 0) + trickSpin + (r.hitYaw || 0) * 0.34 + jitterRot;
    const b = r.bike;
    const targetLean = -(r.steer * 0.72 + slideN * 0.28) * (0.30 + speedRatio * 0.38) - (r.drifting ? slideN * 0.2 : 0) +
      Math.sin(r.bob * 1.3) * 0.012 * speedRatio;
    // inclinación con inercia propia (resorte ligeramente subamortiguado):
    // la moto entra al apoyo, se pasa un pelín y se asienta en la curva.
    const leanSteps = Math.max(1, Math.ceil(dt / 0.016));
    const lh = dt / leanSteps;
    for (let li = 0; li < leanSteps; li++) {
      r.leanVel = (r.leanVel || 0) + (-82 * ((r.lean || 0) - targetLean) - 13.5 * (r.leanVel || 0)) * lh;
      r.lean = clamp((r.lean || 0) + r.leanVel * lh, -0.88, 0.88);
    }
    b.lean.rotation.z = (r.lean || 0) + (r.hitRoll || 0) * 0.75;
    // caballito con nitro + cabeceo por aceleración/frenada + suspensión al golpe/aterrizar
    const wheelie = (r.boosting && r.speed > 18) ? 0.17 : (r.wheelie || 0);
    const airPitch = r.airborne ? clamp((r.airVy || 0) * 0.03, -0.14, 0.22) + clamp(r.airThrottle || 0, -1, 1) * 0.055 : 0;
    const suspPitch = clamp((r.susp || 0) * 0.35, -0.085, 0.055);
    b.lean.rotation.x = damp(b.lean.rotation.x, wheelie + (r.pitch || 0) + airPitch + suspPitch + (r.hitPitch || 0) * 0.95, 8, dt);
    b.lean.position.y = damp(b.lean.position.y, (wheelie > 0 ? 0.065 : 0) + (r.pitch || 0) * 0.2 + Math.max(0, r.riderLift || 0) * 0.03 + (r.susp || 0) * 0.42, 9, dt);
    if (b.headGlow) b.headGlow.material.opacity = 0.78 + Math.sin(this.time * 9 + r.id) * 0.06;
    if (b.tailGlow) b.tailGlow.material.opacity = 0.65 + (r.boosting ? 0.3 : 0);
    if (b.underglow && b.underglow.visible) {
      const hot = r.boosting || this.hasFury?.(r) ? 0.2 : 0;
      b.underglow.material.opacity = Math.min(0.95, 0.5 + hot + Math.sin(this.time * 5 + r.id) * 0.08);
    }
    const spin = r.speed * dt / 0.34;
    b.wheelF.rotation.x -= spin;
    // frenada fuerte o derrape: la rueda trasera tiende a bloquearse y gira menos
    b.wheelR.rotation.x -= spin * (r.braking ? 0.18 : (r.drifting ? 0.55 : (r.wheelspin || 1)));
    b.wheelF.rotation.y = r.steer * 0.28;
    // chispitas de taser / agua en el rival con estado alterado
    if (r.stunTimer > 0 && chance(dt * 22)) this.fx.sparks(fxPos(cx + r.x, 1.05, -r.distance), 0x66d9ff, 2, 4);
    else if (r.slowTimer > 0 && chance(dt * 12)) this.fx.sparks(fxPos(cx + r.x, 0.9, -r.distance), 0xbfe7ff, 1, 3);
    // rocío de lluvia levanta la rueda trasera en la ruta mojada
    if (route.rain && !this.lowQuality && r.speed > 9 && chance(dt * (r.isPlayer ? 34 : 14))) {
      this.fx.spray(fxPos(cx + r.x - r.steer * 0.18, 0.18, -r.distance + 0.82), r.isPlayer ? 2 : 1, r.speed);
    }
    if (!this.lowQuality && r.hp / r.maxHp < 0.3 && chance(dt * 9)) {
      this.fx.skidSmoke(fxPos(cx + r.x, 0.72, -r.distance + 0.15));
    }
    if (r.isLocal && this.hasFury(r) && chance(dt * 30)) {
      this.fx.sparks(fxPos(cx + r.x, 0.8, -r.distance - 0.25), 0xffb347, 2, 5);
    }
    // Curva de golpe en 3 fases (pequeño amague, latigazo y seguimiento)
    let atkAmt = 0;
    if (r.attackAnim > 0) {
      const t = clamp(1 - r.attackAnim / 0.34, 0, 1);
      if (t < 0.22) atkAmt = 0.16 * (t / 0.22);
      else if (t < 0.58) atkAmt = 0.16 + 0.84 * Math.pow((t - 0.22) / 0.36, 0.55);
      else atkAmt = Math.max(0, 1 - Math.pow((t - 0.58) / 0.42, 1.7));
    }
    // el piloto acompaña la inclinación, se prepara al cargar el golpe y reacciona al impacto
    const rm = r.riderMount;
    if (rm) {
      const home = rm.userData.homePos || ZERO_POS;
      const chargeWind = r.attackCharging ? (r.chargeSide || 1) * 0.22 * (0.28 + 0.72 * (r.attackCharge || 0)) : 0;
      const atkTwist = r.attackAnim > 0 ? -(r.attackSide || 1) * 0.16 * atkAmt : 0;
      // el torso del piloto tiene su propio resorte: acompaña la curva con inercia
      const riderTarget = (-r.steer * 0.17 - slideN * 0.05) * speedRatio + chargeWind;
      const bodySteps = Math.max(1, Math.ceil(dt / 0.016));
      const bh = dt / bodySteps;
      for (let bi = 0; bi < bodySteps; bi++) {
        r.riderLeanVel = (r.riderLeanVel || 0) + (-85 * ((r.riderLean || 0) - riderTarget) - 11.5 * (r.riderLeanVel || 0)) * bh;
        r.riderLean = clamp((r.riderLean || 0) + r.riderLeanVel * bh, -0.8, 0.8);
      }
      rm.rotation.z = (r.riderLean || 0) + (r.riderRoll || 0) * 0.6;
      rm.rotation.x = damp(rm.rotation.x, (r.boosting ? 0.05 : 0) + (r.riderPitch || 0) - clamp((r.longAccel || 0) * 0.0012, -0.022, 0.035), 9, dt);
      rm.rotation.y = damp(rm.rotation.y, atkTwist + (r.riderTwist || 0), 11, dt);
      rm.position.x = damp(rm.position.x, (home.x || 0) + (r.riderRoll || 0) * 0.14, 10, dt);
      rm.position.y = damp(rm.position.y, (home.y || 0) + Math.max(0, r.riderLift || 0) * 0.14, 12, dt);
    }
    const furyFx = r.isLocal && this.hasFury(r) && !r.crashed;
    b.flame.visible = !r.crashed && (r.boosting || furyFx) && r.speed > 8;
    if (b.flame.visible) {
      const s = (0.85 + Math.random() * 0.55) * (furyFx ? 1.2 : 1);
      b.flame.scale.set(s, s, 0.8 + Math.random() * 0.6);
      if (b.flame.material?.color) b.flame.material.color.setHex(furyFx ? 0xff9a3c : 0x66d9ff);
    }
    // pose del piloto: manos en el manubrio, carga y golpe con cada brazo
    if (rm) {
      const pose = r._poseOpts || (r._poseOpts = {});
      pose.attackSide = r.attackSide || 1;
      pose.attackAmt = atkAmt;
      pose.charging = !!r.attackCharging;
      pose.chargeSide = r.chargeSide || 0;
      pose.charge = r.attackCharge || 0;
      pose.weapon = r.weapon;
      pose.steer = r.steer || 0;
      pose.speedRatio = clamp((r.speed || 0) / 42, 0, 1.2);
      pose.time = this.time;
      pose.pitch = r.pitch || 0;
      pose.boosting = !!r.boosting;
      pose.phase = (r.id || 0) * 1.7;
      updateRiderPose(rm, pose);
    }
    if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt * 2.8);
    // casco y accesorios del casco (aro de escudo)
    if (r.shield > 0 && !r.shieldRing) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.035, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.75, depthWrite: false })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.1;
      r.group.add(ring);
      r.shieldRing = ring;
    }
    if (r.shieldRing) {
      r.shieldRing.visible = r.shield > 0;
      if (r.shield > 0) {
        r.shieldRing.rotation.z += dt * 2;
        r.shieldRing.material.opacity = 0.45 + Math.min(0.5, r.shield / 60) + Math.sin(this.time * 8) * 0.08;
      }
    }
    // actualizar health tag si existe
    if (r.nameTag) {
      if (r._tagDirty || Math.abs(r.hp - (r._lastTagHp ?? -1)) > 0.5 || r.shield !== r._lastTagShield || r.crashed !== r._lastTagCrashed || r.weapon !== r._lastTagWeapon) {
        this._tagDirty = false; r._tagDirty = false;
        r._lastTagHp = r.hp; r._lastTagShield = r.shield; r._lastTagCrashed = r.crashed; r._lastTagWeapon = r.weapon;
        this.updateRacerTag(r);
      }
    }
    // posición mundial para efectos
    r._worldPos.set(cx + r.x, 1.15, -r.distance);
    this.updateNameTagVisibility(r);
  }

  updateRanks() {
    const sorted = this._sortedBuf || (this._sortedBuf = []);
    sorted.length = 0;
    for (let i = 0; i < this.racers.length; i++) sorted.push(this.racers[i]);
    if (!this._racerSort) {
      this._racerSort = (a, b) => {
        if (a.finished && b.finished) return a.finishPlace - b.finishPlace;
        if (a.finished) return -1;
        if (b.finished) return 1;
        if (a.dead && b.dead) return (a.finishPlace || 0) - (b.finishPlace || 0) || b.distance - a.distance;
        if (a.dead) return 1;
        if (b.dead) return -1;
        return b.distance - a.distance;
      };
    }
    sorted.sort(this._racerSort);
    for (let i = 0; i < sorted.length; i++) sorted[i].rank = i + 1;
    this.sortedRacers = sorted;
  }

  // ---------------------------------------------------------
  //  Inteligencia artificial de los rivales
  // ---------------------------------------------------------
  updateAI(r, dt) {
    const route = this.route;
    const lanes = this.laneCenters();
    const diff = DIFFICULTIES[this.difficulty] || DIFFICULTIES.normal;
    const ai = r.ai;
    const out = ai.out || (ai.out = { accel: false, brake: false, steer: 0, boost: false });
    if (r.finished) {
      out.accel = false; out.brake = true; out.steer = 0; out.boost = false;
      return out;
    }
    if (r.stunTimer > 0) {
      out.accel = false; out.brake = false; out.steer = 0; out.boost = false;
      return out;
    }
    ai.laneTimer -= dt;
    ai.attackTimer -= dt;
    ai.boostTimer -= dt;
    ai.thinkTimer = (ai.thinkTimer || 0) - dt;

    // Decisiones caras (objetos, tráfico, baches, ataque) a 20 Hz.
    if (ai.thinkTimer <= 0) {
      ai.thinkTimer = 0.05;
      let desiredX = ai.desireX != null ? ai.desireX : ai.targetX;
      if (ai.laneTimer <= 0) {
        ai.laneTimer = rand(1.5, 3.4);
        let lane = randInt(0, lanes.length - 1);
        const maxLane = lanes.length - 1;
        let bestPickup = null, bestPd = 70;
        for (let i = 0; i < this.pickups.length; i++) {
          const p = this.pickups[i];
          if (!p.active) continue;
          const pd = p.distance - r.distance;
          if (pd > 10 && pd < bestPd) {
            const ld = Math.abs(p.x - (lanes[ai.lane] ?? 0));
            if (ld < 5) { bestPd = pd; bestPickup = p; }
          }
        }
        if (bestPickup) {
          let bestI = 0, bd = 999;
          for (let i = 0; i < lanes.length; i++) {
            const dd = Math.abs(lanes[i] - bestPickup.x);
            if (dd < bd) { bd = dd; bestI = i; }
          }
          lane = bestI;
        } else if (chance(0.45)) {
          const p = this.player;
          if (p && !p.crashed && Math.abs(p.distance - r.distance) < 80) {
            let bestI = 0, bd = 999;
            for (let i = 0; i < lanes.length; i++) {
              const dd = Math.abs(lanes[i] - p.x);
              if (dd < bd) { bd = dd; bestI = i; }
            }
            if (ai.aggro > 0.55) lane = bestI;
          }
        }
        ai.lane = clamp(lane, 0, maxLane);
        desiredX = lanes[ai.lane] + rand(-0.4, 0.4);
      }

      let danger = false;
      for (let i = 0; i < this.traffic.length; i++) {
        const car = this.traffic[i];
        if (!car.active) continue;
        const dS = car.distance - r.distance;
        const halfW = car.halfW || 0.95, halfL = car.halfL || 2.25;
        const look = car.dir === -1 ? 60 : 30;
        if (dS > 2 && dS < look + halfL * 3 && Math.abs(car.x - r.x) < halfW + 1.05) { danger = true; break; }
      }
      if (!danger) {
        for (let i = 0; i < this.potholes.length; i++) {
          const p = this.potholes[i];
          if (!p.active) continue;
          const dS = p.distance - r.distance;
          if (dS > 2 && dS < 28 && Math.abs(p.x - r.x) < p.radius + 1.0) { danger = true; break; }
        }
      }
      if (!danger) {
        for (let i = 0; i < this.racers.length; i++) {
          const o = this.racers[i];
          if (o === r || o.crashed) continue;
          const dS = o.distance - r.distance;
          if (dS > 1 && dS < 9 && Math.abs(o.x - r.x) < 1.7 && o.speed < r.speed - 1) { danger = true; break; }
        }
      }
      if (danger) {
        let bestI = 0, bestScore = -1e9;
        for (let i = 0; i < lanes.length; i++) {
          let score = -Math.abs(lanes[i] - r.x) * 0.3 + (Math.abs(lanes[i] - ai.targetX) < 1 ? 1 : 0);
          for (let j = 0; j < this.traffic.length; j++) {
            const car = this.traffic[j];
            if (!car.active) continue;
            const dS = car.distance - r.distance;
            const halfW = car.halfW || 0.95, halfL = car.halfL || 2.25;
            const carLook = car.dir === -1 ? 64 : 34;
            if (dS > 1 && dS < carLook + halfL * 3 && Math.abs(car.x - lanes[i]) < halfW + 1.15) score -= 6;
          }
          for (let j = 0; j < this.potholes.length; j++) {
            const p = this.potholes[j];
            if (!p.active) continue;
            const dS = p.distance - r.distance;
            if (dS > 0.5 && dS < 30 && Math.abs(p.x - lanes[i]) < p.radius + 1.1) score -= 4;
          }
          for (let j = 0; j < this.racers.length; j++) {
            const o = this.racers[j];
            if (o === r || o.crashed) continue;
            const dS = o.distance - r.distance;
            if (dS > 0.5 && dS < 10 && Math.abs(o.x - lanes[i]) < 1.8) score -= 3;
          }
          if (score > bestScore) { bestScore = score; bestI = i; }
        }
        ai.lane = clamp(bestI, 0, lanes.length - 1);
        desiredX = lanes[ai.lane];
        ai.laneTimer = Math.max(ai.laneTimer, 0.65);
      }
      ai.danger = danger;
      ai.desireX = desiredX;

      if (ai.boostTimer <= 0) {
        ai.boostTimer = rand(4, 9);
        if (chance(0.55 * ai.aggro) && !danger && r.boost > 45) {
          ai.boostingUntil = this.raceTime + rand(0.9, 1.8);
        }
      }

      if (r.attackCd <= 0 && ai.attackTimer <= 0 && !danger) {
        let target = null, best = 1e9;
        for (let i = 0; i < this.racers.length; i++) {
          const o = this.racers[i];
          if (o === r || o.crashed || o.finished) continue;
          const dS = o.distance - r.distance;
          const dX = o.x - r.x;
          if (Math.abs(dS) < 2.4 && Math.abs(dX) < 2.5 && Math.abs(dX) > 0.2) {
            const dist = Math.abs(dX) + Math.abs(dS);
            if (dist < best && (o.isPlayer || chance(0.28))) { best = dist; target = o; }
          }
        }
        if (target) {
          ai.attackTimer = rand(0.7, 1.6) / Math.max(0.3, diff.aiAggro);
          if (chance(Math.min(0.95, 0.35 + ai.aggro * 0.6))) {
            this.attemptAttack(r, target.x >= r.x ? 1 : -1);
          }
        } else {
          ai.attackTimer = rand(0.35, 1.0);
        }
      }
    }

    const desiredX2 = ai.desireX != null ? ai.desireX : ai.targetX;
    ai.targetX = damp(ai.targetX, desiredX2, 1.8, dt);
    let steer = clamp((ai.targetX - r.x) * 0.55, -1, 1);
    if (Math.abs(r.x) > route.roadHalf - 1.4) steer = -Math.sign(r.x);
    const useBoost = r.boost > 8 && ai.boostingUntil > this.raceTime && !ai.danger;
    const behindBoost = this.player && this.player.distance - r.distance > 160 && r.boost > 40;
    const accel = r.speed < r.baseMaxSpeed * diff.aiSpeed * 1.02 || r.boosting;
    out.accel = accel;
    out.brake = false;
    out.steer = steer;
    out.boost = useBoost || behindBoost;
    return out;
  }

  // ---------------------------------------------------------
  //  Colisiones, tráfico
  // ---------------------------------------------------------
  resolveRacerCollisions(dt) {
    const list = this.racers;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.crashed || a.airborne) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.crashed || b.airborne) continue;
        const dS = b.distance - a.distance;
        if (Math.abs(dS) > 1.8) continue;
        const dX = b.x - a.x;
        if (Math.abs(dX) > 1.28) continue;
        const push = (1.28 - Math.abs(dX)) * 0.5;
        const dir = dX >= 0 ? 1 : -1;
        const limit = this.route.roadHalf - 0.78;
        const ma = 1 / Math.max(0.55, a.stability || 1);
        const mb = 1 / Math.max(0.55, b.stability || 1);
        const wa = (2 * ma) / (ma + mb);
        const wb = (2 * mb) / (ma + mb);
        a.x = clamp(a.x - dir * push * dt * 3.2 * wa, -limit, limit);
        b.x = clamp(b.x + dir * push * dt * 3.2 * wb, -limit, limit);
        if ((a.bumperCd <= 0 || b.bumperCd <= 0) && Math.abs(a.speed - b.speed) > 4) {
          const fast = a.speed > b.speed ? a : b;
          const slow = fast === a ? b : a;
          slow.speed *= 0.93;
          a.bumperCd = 0.6; b.bumperCd = 0.6;
          // choque lateral real: ambos salen empujados de costado y la suspensión rebota
          const kick = Math.min(3.2, 1.2 + Math.abs(a.speed - b.speed) * 0.05);
          a.lateralVel = (a.lateralVel || 0) - dir * kick * wa;
          b.lateralVel = (b.lateralVel || 0) + dir * kick * wb;
          a.suspVel = (a.suspVel || 0) - 1.1;
          b.suspVel = (b.suspVel || 0) - 1.1;
          if (fast.isPlayer || slow.isPlayer) {
            this.cameraShake = Math.max(this.cameraShake, 0.2);
            this.audio.bounce?.(0.6);
            this.fx.sparks(slow._worldPos, 0xffd23f, 5, 5);
          }
          // Embestida: si el que choca viene con nitro/turbo y le saca ventaja
          const diffSpeed = fast.speed - slow.speed;
          if (fast.isLocal && fast.boosting && diffSpeed > 6) {
            const dmg = Math.max(4, Math.min(22, Math.round(diffSpeed * 0.55 * (fast.power || 1) * (this.hasFury(fast) ? 1.35 : 1))));
            slow.stagger = Math.min(9, (slow.stagger || 0) + 1.0 + dmg * 0.05);
            slow.hitFlash = Math.max(slow.hitFlash || 0, 0.34);
            slow.speed *= 0.9;
            const ramDir = Math.sign(slow.x - fast.x) || 1;
            this.triggerHitReaction(slow, ramDir, clamp(0.5 + dmg / 28, 0.45, 1.7), { heavy: dmg >= 12 });
            this.fx.sparks(slow._worldPos, 0x38e8ff, 9, 6);
            this.audio.hit?.('default', 0.8);
            if (fast.isLocal) {
              if (fast.isPlayer) {
                this.stats.rams = (this.stats.rams || 0) + 1;
                this.advanceChallenge('rams', 1);
                this.ui?.toast?.(`💥 ¡EMBESTIDA! ${slow.cfg.name} -${dmg}`, 'ko');
              }
              this.addCombo(1, fast);
              this.cameraShake = Math.max(this.cameraShake, 0.3);
            }
            this.damageRacer(slow, dmg, fast, 'ram');
          }
        }
      }
    }
  }

  updateTraffic(dt) {
    const route = this.route;
    const refs = this.localDistances();
    const playerDist = refs.front;
    const cars = this.traffic;
    const racers = this.racers;
    for (let ci = 0; ci < cars.length; ci++) {
      const car = cars[ci];
      if (!car.active) continue;
      const dir = car.dir === -1 ? -1 : 1;
      car.dir = dir;
      car.distance += dir * car.speed * dt;
      // reciclar los autos que quedaron atrás para que siempre haya tráfico
      if (car.distance < refs.back - 100 && car.distance < this.raceDistance - 180) {
        const base = refs.front + (dir < 0 ? rand(190, 500) : rand(140, 430));
        const spot = this.trafficSpot(base, car, null, dir);
        if (spot.distance < this.raceDistance - 45 && spot.distance > refs.front + 65) {
          car.distance = spot.distance;
          car.x = spot.x;
          car.speed = dir < 0 ? rand(11, 20) : rand(15, 26);
          car._nearMissedP = false;
        } else if (car.distance < refs.back - 170) {
          car.active = false;
          car.group.visible = false;
          continue;
        }
      }
      if (car.distance > this.raceDistance + 80) { car.active = false; car.group.visible = false; continue; }
      const cx = roadCenter(route, car.distance) + car.x;
      car.group.position.set(cx, 0, -car.distance);
      car.group.rotation.y = roadYaw(route, car.distance) + (dir < 0 ? Math.PI : 0);
      const halfL = car.halfL || 2.25, halfW = car.halfW || 0.95;
      // colisiones con pilotos (en el aire podés saltar el auto)
      for (let ri = 0; ri < racers.length; ri++) {
        const r = racers[ri];
        if (r.crashed || r.carCd > 0 || r.airY > 1.25) continue;
        const dS = r.distance - car.distance;
        const dX = r.x - car.x;
        if (Math.abs(dS) < halfL + 0.62 && Math.abs(dX) < halfW + 0.42) {
          r.carCd = 1.3;
          r.speed *= 0.42;
          r.x = clamp(r.x + (dX >= 0 ? 1 : -1) * 0.7, -(route.roadHalf - 0.9), route.roadHalf - 0.9);
          this.fx.crash(r._worldPos);
          this.audio.crash();
          if (r.isLocal) {
            this.cameraShake = Math.max(this.cameraShake, 0.6);
            this.ui?.hurtFlash?.();
            if (r.isPlayer) this.stats.crashes++;
            if (r.invuln <= 0) this.damageRacer(r, 26, null, 'auto');
          } else if (chance(0.55)) {
            if (r.invuln <= 0) this.damageRacer(r, 16, null, 'auto');
          }
          if (r.invuln <= 0 && r.hp <= 0) this.crashRacer(r, null, { lethal: true, heavy: true });
        }
      }
      // roce con el auto del jugador: premio de nitro sin chocar
      const pl = this.player;
      if (pl && !pl.crashed && !car._nearMissedP) {
        const dS = pl.distance - car.distance;
        const dX = Math.abs(pl.x - car.x);
        const nearEnough = dir < 0
          ? (Math.abs(dS) < 4.6 && pl.speed + car.speed > 18)
          : (dS > 0.8 && dS < 6.5 && pl.speed > car.speed + 8);
        if (nearEnough && dX >= halfW + 0.4 && dX < halfW + 1.6) {
          car._nearMissedP = true;
          this.stats.nearMisses = (this.stats.nearMisses || 0) + 1;
          this.advanceChallenge('nearMiss', 1);
          pl.boost = Math.min(100, pl.boost + 12);
          this.audio.whoosh?.(0.8);
          this.fx.sparks(pl._worldPos, 0xffd23f, 5, 4);
          this.ui?.toast?.('💨 ¡ROCE! +NITRO', 'pickup');
        }
      }
    }
    this.trafficBatch?.sync(this.traffic, this.state === 'menu');
  }

  _anyLocalRacing() {
    const lp = this.localPlayers || [this.player];
    for (let i = 0; i < lp.length; i++) {
      const r = lp[i];
      if (r && !r.finished && !r.dead) return true;
    }
    return false;
  }

  updatePickups(dt) {
    const route = this.route;
    const lanes = this.laneCenters();
    const refs = this.localDistances();
    const playerDist = refs.front;
    const playerRacing = this.state === 'race' && this._anyLocalRacing();
    const pickups = this.pickups;
    const racers = this.racers;
    for (let pi = 0; pi < pickups.length; pi++) {
      const p = pickups[pi];
      if (!p.active) {
        if (p.respawnIn > 0) {
          p.respawnIn -= dt;
          if (p.respawnIn <= 0 && playerRacing && playerDist < this.raceDistance - 240 && !p.mesh?.parent) {
            p.type = weightedPick(PICKUP_POOL);
            p.distance = Math.min(this.raceDistance - 90, playerDist + rand(170, 400));
            p.x = lanes[randInt(0, lanes.length - 1)] + rand(-0.55, 0.55);
            p.mesh = makePickupMesh(p.type);
            p.mesh.position.set(roadCenter(route, p.distance) + p.x, 0, -p.distance);
            p.mesh.rotation.y = roadYaw(route, p.distance);
            p.mesh.visible = true;
            p.phase = rand(0, 6.28);
            this.scene.add(p.mesh);
            p.active = true;
            this._pickupBatchDirty = true;
          }
        }
        continue;
      }
      if (this.state === 'race' && p.distance < refs.back - 110 && playerDist < this.raceDistance - 250) {
        const ns = Math.min(this.raceDistance - 90, playerDist + rand(140, 370));
        if (ns > playerDist + 40) {
          p.distance = ns;
          p.x = lanes[randInt(0, lanes.length - 1)] + rand(-0.55, 0.55);
        }
      }
      p.phase += dt;
      const cx = roadCenter(route, p.distance) + p.x;
      p.mesh.position.set(cx, 0.15 + Math.sin(p.phase * 2.4) * 0.16, -p.distance);
      p.mesh.rotation.y += dt * 1.4;
      for (let ri = 0; ri < racers.length; ri++) {
        const r = racers[ri];
        if (r.crashed || r.finished) continue;
        if (Math.abs(r.distance - p.distance) < 2.3 && Math.abs(r.x - p.x) < 1.65) {
          p.active = false;
          p.mesh.parent?.remove(p.mesh);
          p.respawnIn = 3.5;
          this._pickupBatchDirty = true;
          this.givePickup(r, p);
          break;
        }
      }
    }
    this.syncPickupFx();
  }

  givePickup(racer, pickup) {
    const type = pickup.type;
    const def = WEAPONS[type];
    if (!def) return;
    if (racer.isPlayer) this.advanceChallenge('pickups', 1);
    if (def.heal) {
      racer.hp = Math.min(racer.maxHp, racer.hp + def.heal);
      if (racer.isLocal) this.audio.pickup();
      this.fx.pickup(racer._worldPos);
      if (racer.isLocal) this.audio.commentPickup?.(racer.cfg.full, def.name, this.time, type);
      if (racer.nameTag) this.updateRacerTag(racer);
      return;
    }
    racer.weapon = type;
    racer.uses = def.uses;
    if (def.shield) racer.shield = Math.max(racer.shield, def.shield);
    this.attachWeapon(racer);
    racer.stats.pickups++;
    if (racer.isLocal) {
      this.audio.pickup();
      this.audio.commentPickup?.(racer.cfg.full, def.name, this.time, type);
    }
    if (racer.isPlayer) {
      this.stats.pickups++;
      this.ui?.toast?.(`${def.icon} ${def.name.toUpperCase()} · ${def.uses} USOS`, 'pickup');
    }
    if (racer.nameTag) this.updateRacerTag(racer);
  }

  attachWeapon(racer) {
    if (racer.heldWeapon) {
      mountWeaponOnRider(racer.riderMount, null);
      racer.heldWeapon = null;
    }
    if (racer.weapon && racer.weapon !== 'fists' && !WEAPONS[racer.weapon]?.pickupOnly) {
      const model = makeWeaponModel(racer.weapon);
      mountWeaponOnRider(racer.riderMount, model, 1);
      racer.heldWeapon = model;
    }
  }

  // ---------------------------------------------------------
  //  Golpe cargado (mantener), caídas y físicas de derrape
  // ---------------------------------------------------------
  updatePlayerAttack(dt, ctrl, player = this.player) {
    if (!player) return;
    if (player.crashed || player.finished || this.state !== 'race' || player.stunTimer > 0) {
      if (player.attackCharging) { player.attackCharging = false; player.attackCharge = 0; player.chargeSide = 0; }
      return;
    }
    const legacy = !('punchLeftHeld' in ctrl) && !('punchRightHeld' in ctrl);
    if (legacy) {
      if (ctrl.punchLeft) this.attemptAttack(player, -1, 1, 0);
      if (ctrl.punchRight) this.attemptAttack(player, 1, 1, 0);
      return;
    }
    const heldL = !!ctrl.punchLeftHeld;
    const heldR = !!ctrl.punchRightHeld;
    if (ctrl.punchLeft && !player.attackCharging) {
      player.attackCharging = true; player.chargeSide = -1; player.attackCharge = 0;
      if (player.heldWeapon && player.weapon !== 'fists') mountWeaponOnRider(player.riderMount, player.heldWeapon, -1);
    } else if (ctrl.punchRight && !player.attackCharging) {
      player.attackCharging = true; player.chargeSide = 1; player.attackCharge = 0;
      if (player.heldWeapon && player.weapon !== 'fists') mountWeaponOnRider(player.riderMount, player.heldWeapon, 1);
    }
    if (!player.attackCharging) return;
    const stillHeld = player.chargeSide < 0 ? heldL : heldR;
    if (stillHeld) {
      player.attackCharge = Math.min(1, (player.attackCharge || 0) + dt / CHARGE_TIME);
      player._chargeSndCd = Math.max(0, (player._chargeSndCd || 0) - dt);
      if (player._chargeSndCd <= 0) {
        player._chargeSndCd = 0.13;
        this.audio.charge?.(player.attackCharge);
      }
    } else {
      const charge = player.attackCharge || 0;
      const side = player.chargeSide || 1;
      player.attackCharging = false;
      player.attackCharge = 0;
      player.chargeSide = 0;
      this.attemptAttack(player, side, 1 + charge * 0.9, charge);
    }
  }

  updateCrashedState(r, dt) {
    r.crashTimer -= dt;
    r.crashT = (r.crashT || 0) + dt;
    const route = this.route;
    r.crashSpeed = Math.max(0, (r.crashSpeed || 0) - (5.5 + (r.crashSpeed || 0) * 1.25) * dt);
    r.distance += r.crashSpeed * dt;
    r.x = clamp(r.x + (r.crashDriftX || 0) * dt, -(route.roadHalf - 0.82), route.roadHalf - 0.82);
    r.crashDriftX = damp(r.crashDriftX || 0, 0, 1.6, dt);
    r.crashYaw = (r.crashYaw || 0) + (r.crashYawVel || 0) * dt;
    r.crashYawVel = damp(r.crashYawVel || 0, 0, 1.8, dt);
    if (r.crashSpeed > 4) {
      const wx = roadCenter(route, r.distance) + r.x;
      if (chance(dt * 26)) this.fx.sparks(fxPos(wx, 0.28, -r.distance + 0.2), r.crashSide > 0 ? 0xffd23f : 0x9fe7ff, 2, 5);
      if (chance(dt * 18)) this.fx.skidSmoke(fxPos(wx, 0.05, -r.distance + 0.4));
    }
    this.updateCrashVisual(r, dt);
    r._worldPos.set(roadCenter(route, r.distance) + r.x, 1.15, -r.distance);
    if (r === this.cop) {
      if (r.crashTimer <= 0) {
        this.deactivateCop();
        this.copCooldown = this.fugaMode ? 2.6 : 11;
        if (this.fugaMode) this.heat = Math.max(3, this.heat || 0);
        return true;
      }
      return false;
    }
    if (r.dead) {
      // Muerto: se queda tirado en el asfalto, no vuelve a levantarse.
      r.deadT = (r.deadT || 0) + dt;
      if (r.isLocal && !r._deadFinished && r.deadT > 1.5 && this.state === 'race') {
        r._deadFinished = true;
        const multi = (this.localPlayers?.length || 1) > 1;
        if (r.isPlayer) {
          if (!multi) this.finishRace(r, { eliminated: true });
          else this.ui?.toast?.(`☠️ ${r.cfg.name} quedó fuera · la carrera sigue para los demás`, 'danger');
        } else {
          this.ui?.toast?.(`☠️ ${r.cfg.name} (P${r.localIdx + 1}) quedó fuera de carrera`, 'danger');
        }
      }
      return false;
    }
    if (r.crashTimer <= 0) {
      this.respawnRacer(r);
      return true;
    }
    return false;
  }

  updateCrashVisual(r, dt) {
    const route = this.route;
    const cx = roadCenter(route, r.distance);
    const yaw = roadYaw(route, r.distance);
    const t = r.crashT || 0;
    const hop = Math.max(0, Math.sin(Math.min(1, t / 0.4) * Math.PI)) * 0.12 +
      Math.max(0, Math.sin(Math.min(1, Math.max(0, t - 0.42) / 0.32) * Math.PI)) * 0.035;
    r.group.position.set(cx + r.x, 0.02 + hop, -r.distance);
    r.group.rotation.y = yaw + (r.crashYaw || 0);
    const b = r.bike;
    // La moto cae de costado con rebote elástico y se acomoda raspando el piso.
    const wob = Math.sin(t * 12.5) * 0.11 * Math.exp(-t * 4.2);
    const wobPitch = Math.cos(t * 10.5) * 0.06 * Math.exp(-t * 3.6);
    b.lean.rotation.z = damp(b.lean.rotation.z, (r.crashSide || 1) * 1.48 + wob, 10, dt);
    b.lean.rotation.x = damp(b.lean.rotation.x, -0.38 + wobPitch + Math.sin(t * 9) * 0.07 * Math.max(0, 1 - t / 1.2), 7, dt);
    b.lean.position.y = damp(
      b.lean.position.y,
      0.04 + Math.max(0, Math.sin(Math.min(1, t / 0.34) * Math.PI)) * 0.085,
      9, dt
    );
    if (b.flame) b.flame.visible = false;
    if (b.headGlow) b.headGlow.material.opacity = 0.38;
    if (b.tailGlow) b.tailGlow.material.opacity = 0.35;
    const spin = (r.crashSpeed || 0) * dt / 0.34;
    b.wheelF.rotation.x -= spin;
    b.wheelR.rotation.x -= spin;
    // Piloto despedido: vuela con gravedad, rebota, rueda y frena contra el asfalto.
    if (r.crashRiderDetached && r.riderMount) {
      const rm = r.riderMount;
      r.crashRiderVel.y -= 13 * dt;
      rm.position.addScaledVector(r.crashRiderVel, dt);
      const groundY = 0.17;
      if (rm.position.y <= groundY && r.crashRiderVel.y < 0) {
        const impact = -r.crashRiderVel.y;
        rm.position.y = groundY;
        if (impact > 2.4) {
          r.crashRiderVel.y = impact * 0.33;
          r.crashRiderVel.x *= 0.78;
          r.crashRiderVel.z *= 0.78;
          r.crashRiderSpin.multiplyScalar(0.76);
          if (impact > 3.4) {
            const gx = r.group.position.x + rm.position.x;
            const gz = r.group.position.z + rm.position.z;
            this.fx.skidSmoke(fxPos(gx, 0.06, gz));
            this.fx.sparks(fxPos(gx, 0.12, gz), 0xffd23f, 3, 4);
          }
        } else {
          r.crashRiderVel.y = 0;
          // fricción de rodadura: el cuerpo sigue deslizando y frena de a poco
          const fr = Math.exp(-5.2 * dt);
          r.crashRiderVel.x *= fr;
          r.crashRiderVel.z *= fr;
          r.crashRiderSpin.x *= fr;
          r.crashRiderSpin.y *= fr;
          r.crashRiderSpin.z *= Math.exp(-3.6 * dt);
        }
      }
      const airFr = Math.exp(-0.25 * dt);
      r.crashRiderVel.x *= airFr;
      r.crashRiderVel.z *= airFr;
      rm.rotation.x += r.crashRiderSpin.x * dt;
      rm.rotation.y += r.crashRiderSpin.y * dt;
      rm.rotation.z += r.crashRiderSpin.z * dt;
    }
    if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt * 2.8);
    if (r.nameTag) {
      if (r._tagDirty || Math.abs(r.hp - (r._lastTagHp ?? -1)) > 0.5 || r.crashed !== r._lastTagCrashed || r.weapon !== r._lastTagWeapon) {
        r._tagDirty = false;
        r._lastTagHp = r.hp; r._lastTagShield = r.shield; r._lastTagCrashed = r.crashed; r._lastTagWeapon = r.weapon;
        this.updateRacerTag(r);
      }
    }
    this.updateNameTagVisibility(r);
  }

  // ---------------------------------------------------------
  //  Rebufo (drafting), honda (slingshot) y racha de combate
  // ---------------------------------------------------------
  // solo humanos: netControlled puede quedar marcado al salir de una partida en red
  canDraft(r) {
    return r.isLocal || (this.netMode === 'host' && r.netControlled);
  }

  findDraftLeader(p) {
    let leader = null, best = 999;
    if (!p.crashed && !p.finished && p.speed > 22 && this.state === 'race') {
      const racers = this.racers;
      for (let i = 0; i < racers.length; i++) {
        const o = racers[i];
        if (o === p || o.crashed || o.finished) continue;
        const dS = o.distance - p.distance;
        if (dS < 3.2 || dS > 11.5) continue;
        if (Math.abs(o.x - p.x) > 1.85) continue;
        if (o.speed < 15) continue;
        if (dS < best) { best = dS; leader = o; }
      }
    }
    return leader;
  }

  // mismo rebufo/honda que el jugador principal, sin sonidos ni avisos: pantalla
  // dividida y motos remotas en el host (que manda el nitro a cada cliente)
  updateRacerDraft(r, dt) {
    if (r.slingshot > 0) r.slingshot = Math.max(0, r.slingshot - dt);
    if (this.findDraftLeader(r)) {
      r.draftTime += dt;
      r.boost = Math.min(100, r.boost + 22 * dt);
      return;
    }
    if (r.draftTime > 0.55 && r.speed > 28 && !r.crashed && !r.finished && this.state === 'race') r.slingshot = 1.8;
    r.draftTime = 0;
  }

  updateDraft(dt) {
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      if (r.isPlayer) continue;
      if (this.canDraft(r)) this.updateRacerDraft(r, dt);
      else { r.draftTime = 0; r.slingshot = 0; } // la IA (o un remoto desconectado) no usa honda
    }
    const p = this.player;
    if (!p) return;
    if (this.slingshot > 0) this.slingshot = Math.max(0, this.slingshot - dt);
    const leader = this.findDraftLeader(p);
    const was = this.drafting;
    this.drafting = !!leader;
    this.draftTarget = leader;
    if (this.drafting) {
      this.draftTime += dt;
      // el rebufo recarga el nitro más rápido
      p.boost = Math.min(100, p.boost + 22 * dt);
      if (!was) {
        this.audio.whoosh?.(0.5);
        this.audio.commentDraft?.(this.time);
      }
    } else {
      if (was && this.draftTime > 0.55 && p.speed > 28 && !p.crashed && !p.finished && this.state === 'race') {
        this.slingshot = 1.8;
        this.audio.whoosh?.(0.95);
        this.audio.pass?.();
        this.audio.commentCounter?.(this.time);
        this.fx.sparks(p._worldPos, 0x66d9ff, 10, 6);
        this.ui?.toast?.('🚀 ¡HONDA! SALÍS DISPARADO', 'go');
      }
      this.draftTime = 0;
    }
  }

  hasFury(racer) {
    if (!racer) return false;
    return racer.isPlayer ? (this.furyTimer || 0) > 0 : (racer.furyTimer || 0) > 0;
  }

  addCombo(amount = 1, racer = null) {
    const r = racer || this.player;
    if (!r || this.state !== 'race') return;
    if (!r.isPlayer) {
      r.combo = Math.min(9, (r.combo || 0) + amount);
      r.comboTimer = 3.5;
      if (r.combo > (r.comboMax || 0)) r.comboMax = r.combo;
      if (r.combo >= 4) {
        if (!(r.furyTimer > 0)) this.activateFury(r);
        else r.furyTimer = Math.max(r.furyTimer, 4.5);
      }
      return;
    }
    this.combo = Math.min(9, (this.combo || 0) + amount);
    this.comboTimer = 3.5;
    if (this.combo > this.comboMax) {
      this.comboMax = this.combo;
      this.stats.comboMax = Math.max(this.stats.comboMax || 0, this.combo);
    }
    if (this.combo === 3 || this.combo === 6) {
      this.audio.commentMomentum?.(this.player.cfg.name, this.time);
    }
    this.advanceChallenge('combo', this.combo, true);
    if (this.combo >= 4) {
      if (!(this.furyTimer > 0)) this.activateFury();
      else this.furyTimer = Math.max(this.furyTimer, 4.5);
    }
  }

  activateFury(racer = null) {
    const r = racer || this.player;
    if (!r || this.state !== 'race') return;
    if (!r.isPlayer) {
      r.furyTimer = 7.0;
      this.audio.boost?.();
      this.fx?.sparks?.(r._worldPos, 0xff9a3c, 18, 10);
      return;
    }
    this.furyTimer = 7.0;
    this.stats.furyCount = (this.stats.furyCount || 0) + 1;
    this.audio.boost?.();
    this.ui?.eventBanner?.('🔥 ¡FURIA CALLEJERA! +35% DAÑO · +VELOCIDAD · +NITRO', 'fury');
    this.fx?.sparks?.(this.player._worldPos, 0xff9a3c, 22, 12);
    this.advanceChallenge('fury', 1);
  }

  getRankInfo(xp = this.records?.xp || 0) {
    let level = 1;
    let rem = Math.max(0, Math.floor(Number(xp) || 0));
    let need = 180;
    while (rem >= need && level < 40) {
      rem -= need;
      level++;
      need = 180 + (level - 1) * 140;
    }
    let rank = RANKS[0];
    for (const r of RANKS) if (level >= r.min) rank = r;
    return {
      level, xp: Math.max(0, Math.floor(Number(xp) || 0)), current: rem, need,
      progress: need > 0 ? rem / need : 0, rank: rank.name, icon: rank.icon,
    };
  }

  // ---------------------------------------------------------
  //  Retos del Barrio
  // ---------------------------------------------------------
  buildChallenges() {
    const m = this.difficulty === 'facil' ? 0 : this.difficulty === 'duro' ? 2 : 1;
    const routeIdx = Math.max(0, ROUTES.findIndex((r) => r.id === this.routeId));
    const seed = Math.abs(((this.records?.races || 0) * 3 + routeIdx * 2 + (this.riderIndex || 0) + m * 5) % 997);
    const c = CHALLENGE_COMBAT[seed % CHALLENGE_COMBAT.length](m);
    const sk = CHALLENGE_SKILL[(seed + routeIdx + Math.floor(seed / 3) + 1) % CHALLENGE_SKILL.length](m);
    const mt = CHALLENGE_META[(seed + (this.riderIndex || 0) + routeIdx + 1) % CHALLENGE_META.length](m);
    return [c, sk, mt];
  }

  prepareChallenges() {
    this.challenges = this.buildChallenges().map((c) => ({
      ...c, progress: 0, done: false, failed: false, _awarded: false,
    }));
    if (this.stats) {
      this.stats.challengeCoins = 0;
      this.stats.challengesDone = 0;
    }
  }

  awardChallenge(ch, silent = false) {
    if (!ch || ch._awarded) return;
    ch._awarded = true;
    this.stats.challengesDone = (this.stats.challengesDone || 0) + 1;
    this.stats.challengeCoins = (this.stats.challengeCoins || 0) + ch.reward;
    if (!silent) {
      this.ui?.eventBanner?.(`✅ RETO: ${ch.label} · +${ch.reward} 🪙`, 'gold');
      this.audio.pickup?.();
      this.fx?.sparks?.(this.player?._worldPos, 0xffd23f, 8, 5);
    }
  }

  completeChallenge(ch) {
    if (!ch || ch.done || ch.failed) return;
    ch.progress = ch.target;
    ch.done = true;
    this.awardChallenge(ch);
  }

  advanceChallenge(id, value = 1, absolute = false) {
    if (!this.challenges) return;
    const ch = this.challenges.find((c) => c.id === id);
    if (!ch || ch.done || ch.failed) return;
    const val = Number(value);
    const n = Number.isFinite(val) ? val : 1;
    ch.progress = absolute ? Math.max(ch.progress, Math.max(0, n)) : ch.progress + n;
    if (ch.progress >= ch.target) {
      ch.progress = ch.target;
      ch.done = true;
      this.awardChallenge(ch);
    }
  }

  evaluateFinishChallenges(eliminated, place) {
    if (!this.challenges) return;
    for (const ch of this.challenges) {
      if (ch.id === 'noDeath' && !ch.done && !ch.failed) {
        if (eliminated) ch.failed = true;
        else { ch.progress = ch.target; ch.done = true; this.awardChallenge(ch, true); }
      } else if (ch.id === 'finishTop' && !ch.done && !ch.failed) {
        if (eliminated || place > ch.target) ch.failed = true;
        else { ch.progress = ch.target; ch.done = true; this.awardChallenge(ch, true); }
      }
    }
  }

  updateCheckpoints() {
    const p = this.player;
    if (!p || this.state !== 'race') return;
    while (this.tramo < 3) {
      const nextDist = this.raceDistance * ((this.tramo + 1) / 4);
      if (p.distance < nextDist) break;
      if (p.dead || p.eliminated) { this.tramo++; continue; }
      this.tramo++;
      const split = Math.max(0, this.raceTime - (this._splitStartTime || 0));
      this._splitStartTime = this.raceTime;
      this.checkpointTimes.push(+split.toFixed(2));
      const bonus = 10;
      this.stats.splitBonus = (this.stats.splitBonus || 0) + bonus;
      this.stats.tramos = this.tramo;
      this.splitFlash = 1.0;
      p.boost = Math.min(100, (p.boost || 0) + 10);
      this.audio.pass?.();
      this.ui?.eventBanner?.(`🏁 TRAMO ${this.tramo}/4 · ${fmtSplit(split)} · +${bonus} 🪙`, 'cyan');
    }
  }

  updateCombo(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      } else if (this.combo >= 9) {
        this.comboTimer = Math.max(this.comboTimer, 1.2);
      }
    }
    const locals = this.localPlayers;
    if (!locals) return;
    for (let i = 0; i < locals.length; i++) {
      const r = locals[i];
      if (r.isPlayer) continue;
      if (r.comboTimer > 0) {
        r.comboTimer -= dt;
        if (r.comboTimer <= 0) { r.combo = 0; r.comboTimer = 0; }
        else if (r.combo >= 9) r.comboTimer = Math.max(r.comboTimer, 1.2);
      }
      if (r.furyTimer > 0) r.furyTimer = Math.max(0, r.furyTimer - dt);
    }
  }

  // ---------------------------------------------------------
  //  Combate
  // ---------------------------------------------------------
  attemptAttack(racer, side, powerMult = 1, charge = 0) {
    if (!racer || racer.crashed || racer.attackCd > 0 || racer.finished || racer.stunTimer > 0) return false;
    if (this.state !== 'race') return false;
    charge = clamp(Number(charge) || 0, 0, 1);
    powerMult = clamp(Number(powerMult) || 1, 0.5, 2.2);
    const def = WEAPONS[racer.weapon] || WEAPONS.fists;
    if (def.pickupOnly) { racer.weapon = 'fists'; racer.uses = Infinity; }
    const w = WEAPONS[racer.weapon] || WEAPONS.fists;
    racer.attackCd = w.cooldown;
    racer.attackAnim = 0.34;
    racer.attackSide = side;
    if (racer.heldWeapon && racer.weapon !== 'fists') {
      mountWeaponOnRider(racer.riderMount, racer.heldWeapon, side);
    }
    this.audio.whoosh?.(0.5 + charge * 0.8);
    const targets = this._attackTargets || (this._attackTargets = []);
    targets.length = 0;
    const pool = this._attackPool || (this._attackPool = []);
    pool.length = 0;
    const allRacers = this.racers;
    for (let i = 0; i < allRacers.length; i++) pool.push(allRacers[i]);
    if (this.cop && this.cop.active && !this.cop.crashed) pool.push(this.cop);
    if (w.area) {
      for (let i = 0; i < pool.length; i++) {
        const o = pool[i];
        if (o === racer || o.crashed || o.finished) continue;
        const dS = o.distance - racer.distance;
        const dX = o.x - racer.x;
        if (Math.abs(dS) < 4.0 && Math.hypot(dX, dS * 0.8) <= w.reach) targets.push(o);
      }
    } else {
      let best = null, bestScore = 1e9;
      for (let i = 0; i < pool.length; i++) {
        const o = pool[i];
        if (o === racer || o.crashed || o.finished) continue;
        const dS = o.distance - racer.distance;
        const dX = o.x - racer.x;
        if (Math.abs(dS) > 2.5) continue;
        const lateral = dX * side;
        if (lateral >= -0.25 && Math.abs(dX) <= w.reach) {
          const score = Math.abs(dS) + Math.abs(dX) * 0.6;
          if (score < bestScore) { bestScore = score; best = o; }
        }
      }
      if (best) targets.push(best);
    }
    if (!targets.length) {
      if (racer.isPlayer && w.id !== 'fists') this.audio.skid?.();
      return false;
    }
    let landed = 0;
    const furyMul = this.hasFury(racer) && !racer.crashed ? 1.35 : 1;
    for (let ti = 0; ti < targets.length; ti++) {
      const target = targets[ti];
      const baseDmg = w.damage || 8;
      const stability = target.stability || 1;
      let dmg = Math.max(1, Math.round(baseDmg * racer.power * powerMult * furyMul * (target.damageMul ?? 1) * rand(0.9, 1.12)));
      let absorbed = 0;
      if (target.shield > 0) {
        absorbed = Math.min(target.shield, dmg);
        target.shield -= absorbed;
        dmg -= absorbed;
        if (absorbed > 0 && target.isPlayer) {
          this.audio.save?.();
          this.audio.commentSave?.(target.cfg.full, this.time);
        }
      }
      const dir = target.x >= racer.x ? 1 : -1;
      const pos = target._worldPos;
      const hitForce = clamp(0.5 + charge * 0.95 + dmg / 42, 0.45, 2.25);
      if (dmg > 0) {
        target.hp = Math.max(0, target.hp - dmg);
        target.hitFlash = Math.max(target.hitFlash || 0, 0.34);
        const hitBase = (baseDmg * (racer.power || 1) * powerMult * furyMul) / 10;
        const hitImpact = hitBase * (1 + charge * 0.9);
        target.stagger = Math.min(9, (target.stagger || 0) + hitImpact);
        if (w.slow) target.slowTimer = Math.max(target.slowTimer || 0, w.slow);
        if (w.stun) target.stunTimer = Math.max(target.stunTimer || 0, w.stun);
        const knock = w.knock || 0.5;
        const knockPower = (1 + charge * 1.9) / Math.max(0.68, stability);
        target.speed *= Math.max(0.3, 1 - (0.12 + charge * 0.14) * knock * knockPower);
        const push = (0.35 + knock * 0.55) * (1 + charge * 1.6) / Math.max(0.75, stability);
        target.x = clamp(target.x + dir * push * 0.62, -(this.route.roadHalf - 0.8), this.route.roadHalf - 0.8);
        this.triggerHitReaction(target, dir, hitForce, { heavy: charge >= CHARGE_HEAVY || dmg >= 26 || knock >= 1.3 });
        if (target.nameTag) this.updateRacerTag(target);
      } else {
        // El escudo absorbe el daño, pero el golpe igual sacude al piloto.
        this.triggerHitReaction(target, dir, 0.5, { heavy: false, flash: 0.22 });
        this.fx.sparks(pos, 0x66d9ff, 9, 6);
      }
      this.fx.hit(pos, side, clamp(charge + dmg / 55, 0, 1.7));
      if (charge > 0.35) this.fx.sparks(pos, 0xff8a3d, 6 + Math.round(charge * 8), 7 + charge * 7);
      if (furyMul > 1 && dmg > 0) this.fx.sparks(pos, 0xffb347, 6, 5);
      if (dmg > 0) {
        const heavyColor = charge > 0.35;
        this.fx.number(fxPos(pos.x, 2.0, pos.z), `-${dmg}`, racer.isPlayer ? (heavyColor ? '#ff6b4a' : '#ffd23f') : '#ff7766');
        this.audio.hit(w.hitSound || 'default', clamp(charge + dmg / 45, 0, 1.8));
      } else {
        this.fx.number(fxPos(pos.x, 2.0, pos.z), 'BLOQUEADO', '#66d9ff');
        this.audio.hit('helmet', 0.35);
      }
      racer.hits++;
      racer.stats.hits++;
      if (racer.isLocal) {
        if (dmg > 0) this.addCombo(1, racer);
        if (racer.isPlayer) {
          this.stats.hits++;
          if (dmg > 0) {
            this.advanceChallenge('hits', 1);
            if (w.id !== 'fists') this.advanceChallenge('weaponsHit', 1);
          }
        }
      }
      if (target.isCop) {
        const copItem = w.id === 'fists' ? 'puñetazo' : (w.name || 'objeto');
        this.audio.commentCopHit?.(this.time, copItem, racer.cfg.full);
      } else {
        this.audio.commentHit?.(this.time, w.id === 'chancla' ? 'chancla' : null, target.cfg.full, racer.cfg.full);
      }
      if (target.isPlayer) {
        this.cameraShake = Math.max(this.cameraShake, 0.58 + (w.knock || 0) * 0.13 + charge * 0.22 + Math.min(0.35, dmg / 80));
        this.ui?.hurtFlash?.(0.8 + Math.min(0.55, hitForce * 0.22));
      } else if (racer.isPlayer) {
        this.cameraShake = Math.max(this.cameraShake, 0.28 + charge * 0.35 + Math.min(0.24, dmg / 100));
        this.ui?.hitMarker?.();
      }
      // Se cae de la moto con un par de golpes (acumula tambaque) o con un
      // objeto muy duro; si la vida llega a 0, muere y no se vuelve a levantar.
      const staggerLimit = 2.0 * Math.max(0.85, stability);
      const hardObject = w.id !== 'fists' && (w.damage || 0) >= 24;
      const knockOff = dmg > 0 && charge >= 0.35 && charge * 1.35 >= stability * 0.72;
      const fellFromHits = dmg > 0 && (hardObject || knockOff || (target.stagger || 0) >= staggerLimit);
      const lethal = target.hp <= 0;
      if (lethal || fellFromHits) {
        const opts = { heavy: charge >= CHARGE_HEAVY || knockOff || hardObject, charge, lethal };
        if (target.isCop) this.crashCop(target, racer, opts);
        else this.crashRacer(target, racer, opts);
        if (racer.isPlayer && !target.isPlayer) {
          if (target === this.nemesis) {
            this._nemesisDownByPlayer = true;
            this.ui?.eventBanner?.(`👑 ¡NÉMESIS AL PISO! ${target.cfg.name}`, 'gold');
          }
          if (lethal) this.ui?.toast?.(`☠️ ¡MATASTE A ${target.cfg.name}! QUEDÓ FUERA`, 'ko');
          else this.ui?.toast?.((knockOff || hardObject)
            ? `💥 ¡GOLPE DEMOLEDOR! ${target.cfg.name} VOLÓ DE LA MOTO`
            : `💥 ¡${target.cfg.name} AL PISO!`, 'ko');
        }
      } else if (target.hp / target.maxHp < 0.3 && !target.lowSaid) {
        target.lowSaid = true;
        this.audio.commentLowHealth?.(target.cfg.full, this.time);
      }
      landed++;
    }
    if (landed > 0 && racer.weapon !== 'fists') {
      racer.uses -= 1;
      if (!Number.isFinite(racer.uses) || racer.uses <= 0) {
        racer.weapon = 'fists';
        racer.uses = Infinity;
        this.attachWeapon(racer);
        if (racer.isPlayer) this.ui?.toast?.('Se rompió el arma · volviste a los puños', 'info');
      }
    }
    return landed > 0;
  }

  damageRacer(target, dmg, attacker, source = 'hit') {
    if (!target || target.crashed) return;
    let left = dmg;
    if (target.shield > 0) {
      const ab = Math.min(target.shield, left);
      target.shield -= ab;
      left -= ab;
    }
    if (left > 0) left = Math.max(1, Math.round(left * (target.damageMul ?? 1)));
    target.hp = Math.max(0, target.hp - left);
    if (target.nameTag) this.updateRacerTag(target);
    if (source !== 'ram' && target.hp > 0 && !target.crashed) {
      const dir = attacker && attacker !== target ? (Math.sign(target.x - attacker.x) || 1) : (chance(0.5) ? 1 : -1);
      const force = clamp(0.42 + (left + dmg * 0.35) / 44, 0.35, 1.85);
      this.triggerHitReaction(target, dir, force, { heavy: dmg >= 24 });
    }
    if (target.isPlayer) {
      this.cameraShake = Math.max(this.cameraShake, 0.42 + Math.min(0.35, dmg / 70));
      this.ui?.hurtFlash?.(0.75 + Math.min(0.5, dmg / 60));
    }
    if (target.hp <= 0) {
      const opts = { lethal: true, heavy: dmg >= 24 };
      if (target.isCop) this.crashCop(target, attacker, opts);
      else this.crashRacer(target, attacker, opts);
    }
  }

  beginCrashFall(target, attacker, opts = {}) {
    const heavy = !!opts.heavy;
    const lethal = !!opts.lethal || (target.hp || 0) <= 0;
    const speed = Math.max(0, target.speed || 0);
    let sideHit = attacker && attacker !== target ? Math.sign(target.x - attacker.x) : 0;
    if (!sideHit) sideHit = chance(0.5) ? 1 : -1;
    if (target.attackCharging) { target.attackCharging = false; target.attackCharge = 0; target.chargeSide = 0; }
    this.resetHitReaction(target);
    if (target.heldWeapon) { mountWeaponOnRider(target.riderMount, null); target.heldWeapon = null; }
    target.weapon = 'fists';
    target.uses = Infinity;
    target.crashed = true;
    target.dead = lethal;
    target.eliminated = lethal && target.isLocal;
    target.deadT = 0;
    target._deadFinished = false;
    target.stagger = 0;
    target.crashTimer = 2.55 + (target.size === 'big' ? 0.25 : target.size === 'small' ? -0.15 : target.size === 'tall' ? 0.05 : 0) + (heavy ? 0.15 : 0);
    target.crashSide = sideHit;
    target.crashT = 0;
    target.crashSpeed = Math.max(8, speed) * (heavy ? 1.15 : 0.85);
    target.crashYaw = 0;
    target.crashYawVel = sideHit * rand(1.1, 2.5) * (heavy ? 1.45 : 1);
    target.crashDriftX = sideHit * rand(1.1, 2.4) * (heavy ? 1.45 : 1);
    target.hp = lethal ? 0 : Math.max(1, target.hp || 1);
    target.speed = 0;
    target.boosting = false;
    target.attackAnim = 0;
    target.pitch = 0;
    if (target.shieldRing) target.shieldRing.visible = false;
    target.shield = 0;
    target.x = clamp(target.x + sideHit * (heavy ? 0.55 : 0.35), -(this.route.roadHalf - 1), this.route.roadHalf - 1);
    if (target.bike?.flame) target.bike.flame.visible = false;
    // el piloto sale despedido de la moto y rueda por el asfalto
    const rm = target.riderMount;
    if (rm) {
      if (rm.parent !== target.group) {
        rm.parent?.remove(rm);
        target.group.add(rm);
      }
      target.crashRiderDetached = true;
      rm.position.set(0, 0.34, 0.15);
      rm.rotation.set(0, 0, 0);
      target.crashRiderVel.set(
        sideHit * rand(2.0, 4.2) + (heavy ? sideHit * 1.6 : 0),
        rand(3.1, 4.6) + (heavy ? 1.2 : 0),
        -rand(1.8, 4.2) - (heavy ? 2.4 : 0)
      );
      target.crashRiderSpin.set(rand(-5, 5), rand(-4, 4), sideHit * rand(4, 8) + (heavy ? sideHit * 3 : 0));
    }
    this.fx.crash(target._worldPos);
    if (heavy) this.fx.sparks(target._worldPos, 0xff8a3d, 12, 9);
    this.audio.crash();
  }

  crashRacer(target, attacker, opts = {}) {
    if (!target || target.crashed) return;
    if (this.fugaMode && target.isPlayer && attacker && attacker.isCop && !this.fugaArrested) {
      this.fugaLives = Math.max(0, (this.fugaLives || 0) - 1);
      if (this.fugaLives <= 0) {
        this.fugaArrested = true;
        this.heat = 4;
        this.ui?.eventBanner?.('🚔 ¡ESPOSADO! LA TOMBA TE ATRAPÓ', 'fury', 2400);
        this.ui?.toast?.('🚔 ¡FUGA TERMINADA! TE LLEVARON AL CALABOZO', 'danger');
        opts = { ...opts, lethal: true, heavy: true };
      } else {
        this.ui?.eventBanner?.(`🚔 ¡TOMBA TE ATRAPÓ! TE QUEDAN ${this.fugaLives} VIDA${this.fugaLives === 1 ? '' : 'S'} DE FUGA`, 'fury', 2200);
        this.ui?.toast?.(`🚔 ¡TE AGARRÓ LA TOMBA! TE QUEDAN ${this.fugaLives} VIDA${this.fugaLives === 1 ? '' : 'S'} DE FUGA`, 'danger');
      }
    }
    target.airborne = false; target.airY = 0; target.airVy = 0; target.airTime = 0; target.airMax = 0; target.padTurbo = 0;
    if (target.isLocal && !target.isPlayer) { target.combo = 0; target.comboTimer = 0; target.furyTimer = 0; }
    target.trickProgress = 0; target.trickDone = false;
    this.beginCrashFall(target, attacker, opts);
    if (attacker && attacker !== target) {
      attacker.kos++;
      attacker.stats.kos++;
      if (target === this.nemesis && attacker.isPlayer) this._nemesisDownByPlayer = true;
      if (attacker.isPlayer) {
        this.stats.kos++;
        this.advanceChallenge('kos', 1);
        this.heat = Math.min(4, (this.heat || 0) + 1);
        this.addCombo(2);
        this.audio.commentKill?.(target.cfg.full, attacker.cfg.full, this.time);
        this.audio.commentMomentum?.(attacker.cfg.name, this.time);
        if (!opts.heavy) this.ui?.toast?.(`¡${target.cfg.name} AL PISO!`, 'ko');
      } else if (attacker.isLocal) {
        this.addCombo(2, attacker);
      } else if (attacker.isCop) {
        this.audio.commentKill?.(target.cfg.full, 'La Tomba', this.time);
      } else {
        this.audio.commentKill?.(target.cfg.full, attacker.cfg.full, this.time);
      }
    } else {
      this.audio.commentKill?.(target.cfg.full, 'La carretera', this.time);
    }
    if (target.isLocal) {
      if (target.isPlayer) this.stats.crashes++;
      this.cameraShake = Math.max(this.cameraShake, opts.heavy ? 1.35 : 1.05);
      this.ui?.hurtFlash?.(opts.heavy ? 1.45 : 1.15);
      if (target.isPlayer) {
        const deadMsg = this.fugaMode && this.fugaArrested
          ? '🚔 ¡LA TOMBA TE ATRAPÓ! TE LLEVARON AL CALABOZO'
          : '☠️ ¡TE MATARON! QUEDÁS FUERA DE LA CARRERA';
        const fallMsg = target.dead ? deadMsg : '¡CAÍSTE! VOLVÉS EN UN PAR DE SEGUNDOS';
        this.ui?.toast?.(opts.toast && !target.dead ? opts.toast : fallMsg, 'danger');
      }
      if (chance(0.55)) this.audio.commentNurse?.(this.time);
    } else if (chance(0.35)) {
      this.audio.commentNurse?.(this.time);
    }
    this.audio.commentLowHealth?.(target.cfg.full, this.time);
    if (target.nameTag) this.updateRacerTag(target);
  }

  respawnRacer(r) {
    r.crashed = false;
    r.crashTimer = 0;
    r.dead = false; r.eliminated = false; r.deadT = 0; r._deadFinished = false;
    r.stagger = 0; r.potholeCd = 0;
    r.airborne = false; r.airY = 0; r.airVy = 0; r.airTime = 0; r.airMax = 0; r.padTurbo = 0; r.draftTime = 0; r.slingshot = 0;
    r.crashT = 0; r.crashSpeed = 0; r.crashYaw = 0; r.crashYawVel = 0; r.crashDriftX = 0;
    r.hp = Math.max(55, Math.round(r.maxHp * 0.55));
    r.shield = 0;
    r.invuln = 2.0;
    r.speed = 12;
    r.boost = Math.max(r.boost, 45);
    r.distance = Math.max(-10, r.distance - 8);
    r.x = clamp(r.x, -(this.route.roadHalf - 2.2), this.route.roadHalf - 2.2);
    r.weapon = 'fists';
    r.uses = Infinity;
    r.attackCharging = false; r.attackCharge = 0; r.chargeSide = 0;
    r.lowSaid = false;
    if (r.heldWeapon) { mountWeaponOnRider(r.riderMount, null); r.heldWeapon = null; }
    this.resetRacerRider(r);
    if (r.nameTag) this.updateRacerTag(r);
    if (r.isPlayer) this.ui?.toast?.('¡DE VUELTA EN LA MOTO!', 'go');
  }

  hornBlast(racer) {
    if (!racer || racer.crashed || this.state !== 'race') return;
    if (this._hornCd > 0) return;
    this._hornCd = 2.4;
    this.audio.horn();
    this.fx.sparks(racer._worldPos, 0xffd23f, 8, 5);
    if (chance(0.5)) this.audio.commentFart?.(pick(FART_PHRASES));
    for (const o of this.racers) {
      if (o === racer || o.crashed) continue;
      const dS = o.distance - racer.distance;
      const dX = o.x - racer.x;
      if (Math.abs(dS) < 4.2 && Math.abs(dX) < 4.2) {
        o.speed *= 0.88;
        o.x = clamp(o.x + Math.sign(dX || 1) * 0.35, -(this.route.roadHalf - 0.8), this.route.roadHalf - 0.8);
        this.fx.sparks(o._worldPos, 0xffe27a, 4, 4);
        if (o.nameTag) this.updateRacerTag(o);
      }
    }
  }

  // ---------------------------------------------------------
  //  Contexto, voz, eventos y meta
  // ---------------------------------------------------------
  checkRaceContext(dt) {
    const player = this.player;
    if (!player) return;
    const route = this.route;
    // cambio de líder
    const leader = this.sortedRacers?.[0];
    if (leader && leader !== this._lastLeader && !leader.crashed) {
      this._lastLeader = leader;
      this.audio.commentPossession?.(leader.cfg.full, this.time);
      if (leader.cfg.bodyType === 'fat') this.audio.commentFatPossession?.(this.time);
    }
    // adelantamientos del jugador
    if (player.rank < this._lastPlayerRank) {
      const small = false;
      this.audio.commentDribble?.(small, this.time);
      if (player.boosting) this.audio.commentCounter?.(this.time);
      else if (player.rank <= 2) this.audio.commentPared?.(this.time);
      if (player.rank === 1) this.audio.commentMood?.('voltereta', this.time);
    }
    this._lastPlayerRank = player.rank;

    // frases por ir en la orilla o llegando a la meta (las originales)
    if (!player.crashed && player.speed > 18) {
      if (Math.abs(player.x) > route.roadHalf - 2.3) this.audio.commentCarryWing?.(this.time);
      if (player.distance > this.raceDistance - 190) this.audio.commentCarryGoal?.(this.time);
    }

    // paliza / empate agónico
    const lead = this.sortedRacers?.[0];
    const second = this.sortedRacers?.[1];
    if (lead && second) {
      const gap = lead.distance - second.distance;
      if (gap > 190) this.audio.commentMood?.('paliza', this.time);
      else if (gap < 16 && player.distance > this.raceDistance - 420) this.audio.commentMood?.('empateAgonico', this.time);
    }

    // eventos ambientales
    if (route.night) {
      this._lightningTimer -= dt;
      if (this._lightningTimer <= 0) {
        this._lightningTimer = rand(8, 16);
        this.triggerLightning();
      }
    }
    this._ambientCd -= dt;
    if (this._ambientCd <= 0) {
      this._ambientCd = rand(12, 22);
      if (player.distance > this.raceDistance * 0.32 && !this._eventFlags.bird) {
        this._eventFlags.bird = true;
        this.audio.commentBird?.(this.time);
      } else if (player.distance > this.raceDistance * 0.52 && !this._eventFlags.abuela) {
        this._eventFlags.abuela = true;
        this.audio.commentStreaker?.(this.time, chance(0.5) ? 'abuela' : 'pelado');
      }
    }
  }

  triggerLightning() {
    this.audio.thunder?.(0, 1);
    this.ui?.lightningFlash?.();
    const rivals = this.racers.filter((r) => !r.isLocal && !r.crashed && !r.finished);
    if (!rivals.length) return;
    const target = pick(rivals);
    this.fx.sparks(target._worldPos, 0x9fdcff, 22, 12);
    this.audio.commentLightning?.(target.cfg.full, this.time);
    if (target.invuln <= 0) {
      this.damageRacer(target, 16, null, 'rayo');
      target.speed *= 0.72;
    }
  }

  updateElimination(dt) {
    if (!this.eliminationMode || this.state !== 'race') return;
    let aliveCount = 0;
    let onlyAlive = null;
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      if (r.finished || r.crashed || r.dead) continue;
      aliveCount++;
      onlyAlive = r;
    }
    if (aliveCount <= 1) {
      if (aliveCount === 1 && onlyAlive.isPlayer) this.finishRace(onlyAlive);
      return;
    }
    this.elimTimer = Math.max(0, (this.elimTimer ?? ELIM_INTERVAL) - dt);
    if (this.elimTimer <= 0) {
      this.elimTimer = ELIM_INTERVAL;
      this.eliminateLast();
    }
  }

  eliminateLast() {
    if (!this.eliminationMode || this.state !== 'race') return null;
    const alive = this.racers.filter((r) => !r.finished && !r.crashed && !r.dead);
    if (alive.length <= 1) return null;
    alive.sort((a, b) => b.distance - a.distance);
    const victim = alive[alive.length - 1];
    this.elimCount = (this.elimCount || 0) + 1;
    victim.potholeCd = 0; victim.invuln = 0; victim.carCd = 0;
    this.crashRacer(victim, null, { lethal: true, heavy: true });
    if (victim.isPlayer) {
      this.ui?.eventBanner?.('💀 ¡ÚLTIMO PUESTO! QUEDÁS FUERA', 'fury', 2300);
      this.audio.commentKill?.(victim.cfg.full, 'La eliminación', this.time);
    } else {
      this.ui?.eventBanner?.(`💀 ¡${(victim.cfg.short || victim.cfg.name).toUpperCase()} ELIMINADO!`, 'fury', 2200);
      this.ui?.toast?.(`☠️ ${victim.cfg.name} voló por ir último`, 'danger');
      this.audio.commentKill?.(victim.cfg.full, 'La eliminación', this.time);
    }
    const rest = this.racers.filter((r) => !r.finished && !r.crashed && !r.dead);
    if (rest.length === 1 && rest[0].isPlayer) this.finishRace(rest[0]);
    return victim;
  }

  checkFinish() {
    if (this.netMode === 'client') return;
    const racers = this.racers;
    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      if (r.finished || r.crashed) continue;
      if (r.distance >= this.raceDistance) {
        r.finished = true;
        r.finishPlace = this.finishOrder.length + 1;
        r.finishTime = this.raceTime;
        this.finishOrder.push(r);
        if (r.isLocal) {
          if (r.isPlayer) {
            if ((this.localPlayers?.length || 1) <= 1) this.finishRace(r);
            else {
              this.ui?.toast?.(`🏁 ${r.cfg.full} cruzó la meta · esperando a los demás`, 'go');
              this.audio.commentCarryGoal?.(this.time);
            }
          } else {
            this.ui?.toast?.(`🏁 ${r.cfg.name} (P${r.localIdx + 1}) cruzó la meta · ${r.finishPlace}°`, 'go');
            this.audio.commentCarryGoal?.(this.time);
          }
        } else {
          this.ui?.toast?.(`${r.cfg.name} cruzó la meta (${r.finishPlace}°)`, 'info');
          if (r.finishPlace === 1) this.audio.commentRaceFinish?.(r.cfg.full, 1, this.time);
        }
      }
    }
    // En pantalla dividida la carrera termina cuando todos los locales
    // cruzaron la meta o quedaron eliminados; P1 debe estar en meta.
    const locals = this.localPlayers || [];
    if (locals.length > 1 && this.state === 'race' && this.player && (this.player.finished || this.player.dead || this.player.eliminated)) {
      let allDone = true;
      for (let i = 0; i < locals.length; i++) {
        const lr = locals[i];
        if (!lr.finished && !lr.dead && !lr.eliminated) { allDone = false; break; }
      }
      if (allDone) {
        if (this.player.dead || this.player.eliminated) this.finishRace(this.player, { eliminated: true });
        else this.finishRace(this.player);
      }
    }
  }

  finishRace(player, opts = {}) {
    const eliminated = !!opts.eliminated || !!player?.dead;
    this.deactivateCop();
    this.drafting = false;
    this.slingshot = 0;
    if (player) {
      player.attackCharging = false; player.attackCharge = 0;
      if (eliminated) {
        player.dead = true;
        player.eliminated = true;
        if (!player.finishPlace) player.finishPlace = this.racers.length;
        player.speed = 0;
      }
    }
    this.updateRanks();
    const place = eliminated ? (player.finishPlace || this.racers.length) : (player.finishPlace || player.rank);
    this.state = 'finished';
    this.furyTimer = 0;
    this.splitFlash = 0;
    this._resultTimer = 0.7;
    this._resultShown = false;
    const prevBest = this.records.best?.[this.routeId];
    const newRecord = !eliminated && !this.eliminationMode && !this.fugaMode && (!prevBest || this.raceTime < prevBest.time);
    const fugaWin = this.fugaMode && !eliminated;
    const fugaBonus = fugaWin ? 120 : 0;
    this.records.races = (this.records.races || 0) + 1;
    if (place === 1 && !eliminated) {
      this.records.wins = (this.records.wins || 0) + 1;
      this.records.riderWins[player.cfg.id] = (this.records.riderWins[player.cfg.id] || 0) + 1;
    }
    this.records.kos = (this.records.kos || 0) + this.stats.kos;
    if (newRecord) {
      this.records.best[this.routeId] = { time: this.raceTime, place };
    }
    this.evaluateFinishChallenges(eliminated, place);
    let nemesisBeaten = false, nemesisBonus = 0, nemesisXp = 0;
    const nem = this.nemesis;
    if (nem) {
      if (!eliminated) {
        if (this._nemesisDownByPlayer || nem.dead) nemesisBeaten = true;
        else if (player && player.finished) {
          if (!nem.finished) nemesisBeaten = true;
          else nemesisBeaten = (player.finishPlace || place) < (nem.finishPlace || 99);
        }
      }
      if (nemesisBeaten) {
        nemesisBonus = 120; nemesisXp = 80;
        this.records.nemesisWins = (this.records.nemesisWins || 0) + 1;
      }
      this.nemesisBeaten = nemesisBeaten;
    }
    const challengeCoins = this.stats.challengeCoins || 0;
    const splitBonus = this.stats.splitBonus || 0;
    this.records.challengesDone = (this.records.challengesDone || 0) + (this.stats.challengesDone || 0);
    this.records.challengeCoins = (this.records.challengeCoins || 0) + challengeCoins;
    // Experiencia y rango callejero
    const xpBefore = this.records.xp || 0;
    const infoBefore = this.getRankInfo(xpBefore);
    const placeXp = [0, 150, 110, 80, 55, 35, 20][place] || 20;
    const xpGained = Math.max(10, Math.round(
      (eliminated ? 25 : 60) + placeXp + (this.stats.kos || 0) * 22 +
      (this.stats.challengesDone || 0) * 35 + (this.stats.nearMisses || 0) * 4 +
      (this.stats.tramos || 0) * 15 + (this.stats.furyCount || 0) * 12 +
      Math.floor(this.stats.driftTime || 0) * 3 + (this.stats.jumps || 0) * 6 + (this.stats.nitroPads || 0) * 4 + (this.stats.rams || 0) * 5 + (this.stats.perfectStarts || 0) * 8 + (this.stats.tricks || 0) * 10 + nemesisXp + (newRecord ? 30 : 0) + (fugaWin ? 45 : 0)
    ));
    const xpAfter = xpBefore + xpGained;
    const infoAfter = this.getRankInfo(xpAfter);
    let levelBonus = 0;
    for (let l = infoBefore.level + 1; l <= infoAfter.level; l++) levelBonus += 100 + l * 25;
    this.records.xp = xpAfter;
    const placeBonus = [0, 120, 80, 60, 40, 25, 15][place] || 10;
    const nearBonus = (this.stats.nearMisses || 0) * 10;
    const comboBonus = (this.comboMax || 0) * 8;
    const rutaCoins = this.stats.rutaCoins || 0;
    const baseEarned = placeBonus + this.stats.kos * 25 + this.stats.hits * 3 + this.stats.pickups * 5 + rutaCoins + nearBonus + comboBonus + splitBonus + levelBonus + nemesisBonus + (newRecord ? 25 : 0) + fugaBonus;
    const coinsEarned = baseEarned + challengeCoins;
    this.records.coins = (this.records.coins || 0) + coinsEarned;
    this.saveRecords();
    this.results = {
      place, total: this.racers.length, time: this.raceTime,
      eliminated, dead: eliminated,
      coinsEarned, coinsTotal: this.records.coins, challengeCoins, splitBonus, rutaCoins,
      coinPickups: this.stats.coinPickups || 0,
      nearMisses: this.stats.nearMisses || 0, comboMax: this.comboMax || 0,
      bestTime: this.records.best[this.routeId]?.time || this.raceTime,
      newRecord, route: this.route.name, routeSub: this.route.sub,
      rider: player.cfg.full, kos: this.stats.kos, hits: this.stats.hits,
      pickups: this.stats.pickups, topSpeed: Math.round(this.stats.topSpeed),
      crashes: this.stats.crashes, difficulty: DIFFICULTIES[this.difficulty].label,
      furyCount: this.stats.furyCount || 0, furyActiveTime: 0,
      driftTime: this.stats.driftTime || 0, drifts: this.stats.drifts || 0,
      jumps: this.stats.jumps || 0, bestAir: +(this.stats.bestAir || 0).toFixed(2), airTime: +(this.stats.airTime || 0).toFixed(1),
      nitroPads: this.stats.nitroPads || 0,
      rams: this.stats.rams || 0, perfectStarts: this.stats.perfectStarts || 0, tricks: this.stats.tricks || 0,
      nemesis: nem ? { name: nem.cfg.name, beaten: nemesisBeaten, bonusCoins: nemesisBonus, bonusXp: nemesisXp, dead: !!nem.dead } : null,
      nemesisBeaten, nemesisBonus, nemesisXp,
      xpGained, xpBefore, xpAfter, levelBefore: infoBefore.level, levelAfter: infoAfter.level,
      rankName: infoAfter.rank, rankIcon: infoAfter.icon,
      xpCurrent: infoAfter.current, xpNeed: infoAfter.need, xpProgress: infoAfter.progress, levelBonus,
      tramos: this.tramo, splits: this.checkpointTimes.slice(),
      challengesDone: this.stats.challengesDone || 0,
      challenges: (this.challenges || []).map((c) => ({
        id: c.id, icon: c.icon, label: c.label, reward: c.reward,
        progress: c.progress, target: c.target, done: !!c.done, failed: !!c.failed,
      })),
      board: this.sortedRacers.map((r, i) => ({
        place: r.finished ? r.finishPlace : i + 1,
        name: r.cfg.name, time: r.finished ? r.finishTime : null, isPlayer: r.isPlayer, dead: !!r.dead,
        localIdx: r.localIdx ?? -1,
      })),
      localCount: this.localPlayers?.length || 1,
      elimination: !!this.eliminationMode,
      elimCount: this.elimCount || 0,
      fuga: !!this.fugaMode,
      fugaArrested: !!this.fugaArrested,
      fugaLives: this.fugaMode ? (this.fugaLives || 0) : 0,
      fugaBonus,
      net: !!this.netMode,
      netRole: this.netMode || null,
      netTransport: this.net?.transport || null,
      netPlayers: this.netRoster ? this.netRoster.filter((r) => !r.ai).length : 0,
    };
    // Copa del Barrio: puntos por fecha y tabla general
    if (this.cupMode && this.cup?.active) {
      const sorted = (this.sortedRacers || this.racers).slice();
      let playerPoints = 0;
      sorted.forEach((r, i) => {
        const pts = CUP_POINTS[i] ?? 0;
        const st = this.cup.standings.find((x) => x.id === r.cfg.id);
        if (st) st.points += pts;
        if (r.isPlayer) playerPoints = pts;
      });
      const stage = this.cup.stage;
      const last = stage >= CUP_ROUTES.length - 1;
      this.cup.history.push({ stage, routeId: this.routeId, route: this.route.name, place, points: playerPoints });
      const sortedStandings = this.cup.standings.slice().sort((a, b) => b.points - a.points || (a.isPlayer ? -1 : 1));
      let cupComplete = false, cupChampion = false;
      if (last) {
        cupComplete = true;
        this.cup.active = false;
        this.cup.completed = true;
        cupChampion = !!sortedStandings[0]?.isPlayer;
        this.cup.championId = sortedStandings[0]?.id || null;
        if (cupChampion) this.records.cups = (this.records.cups || 0) + 1;
        this.records.cup = null;
        this.records.cupMode = true;
        this.cupMode = true;
      } else {
        this.records.cup = this.cup;
      }
      this.results.cup = {
        stage, totalStages: CUP_ROUTES.length, points: playerPoints,
        complete: cupComplete, champion: cupChampion,
        standings: sortedStandings,
        championName: sortedStandings[0]?.name || '',
        nextRouteId: last ? null : CUP_ROUTES[stage + 1],
        nextRoute: last ? null : (ROUTES.find((r) => r.id === CUP_ROUTES[stage + 1])?.name || ''),
      };
      this.saveRecords();
    }
    if (eliminated) {
      this.ui?.setCountdown?.(0);
      this.ui?.toast?.(this.fugaMode ? '🚔 ¡LA TOMBA TE ATRAPÓ! QUEDASTE ESPOSADO' : '☠️ QUEDASTE FUERA DE LA CARRERA', 'danger');
    } else {
      this.audio.goal?.();
      this.audio.whistle?.(true);
      this.audio.voice?.raceFinish?.(player.cfg.full, place, this.time);
      this.ui?.setCountdown?.(0);
      if (this.fugaMode) this.ui?.toast?.('🚔 ¡ESCAPASTE DE LA TOMBA! +120 🪙', 'go');
      else if (this.results.cup?.complete && this.results.cup.champion) this.ui?.toast?.('🏆 ¡CAMPEÓN DE LA COPA DEL BARRIO!', 'go');
      else if (place === 1) this.ui?.toast?.('¡PRIMER PUESTO EN EL BARRIO!', 'go');
    }
  }

  updateFinished(dt, ctrl) {
    if (this.netMode === 'host') {
      // El anfitrión sigue simulando la carrera para los demás aunque ya haya llegado.
      this.updateRace(dt, ctrl || { ...NO_INPUT });
      this._resultTimer -= dt;
      if (this._resultTimer <= 0 && !this._resultShown && this.results) {
        this._resultShown = true;
        this.ui?.showResults?.(this.results);
      }
      const p = this.player;
      this.audio.setEngine(clamp((p?.speed || 0) / 50, 0, 1), false, true);
      return;
    }
    if (this.netMode === 'client') {
      for (const r of this.racers) {
        const ownLocal = r === this.player;
        if (!ownLocal) this.netExtrapolate(r, dt);
        if (r.crashed) this.updateCrashVisual(r, dt);
        else this.updateRacerVisual(r, dt);
      }
      this.updateRanks();
      this._resultTimer -= dt;
      if (this._resultTimer <= 0 && !this._resultShown && this.results) {
        this._resultShown = true;
        this.ui?.showResults?.(this.results);
      }
      const p = this.player;
      this.audio.setEngine(clamp((p?.speed || 0) / 50, 0, 1), false, true);
      return;
    }
    // Los demás siguen llegando mientras se muestra el resultado.
    this.raceTime += dt;
    for (const r of this.racers) {
      if (r.isLocal && !r.finished) {
        if (r.crashed || r.dead) { this.updateCrashedState(r, dt); continue; }
        r.speed = damp(r.speed, 12, 1.5, dt);
        r.distance += r.speed * dt;
        r.steer = damp(r.steer, 0, 4, dt);
        this.updateRacerVisual(r, dt);
      } else if (!r.finished && !r.crashed) {
        const c = this.updateAI(r, dt);
        this.integrateRacer(r, c, dt);
      } else if (!r.crashed) {
        r.speed = damp(r.speed, 13, 1.4, dt);
        r.distance += r.speed * dt;
        this.updateRacerVisual(r, dt);
      } else {
        this.updateCrashedState(r, dt);
      }
    }
    this.updateRanks();
    this.updateTraffic(dt);
    this._resultTimer -= dt;
    if (this._resultTimer <= 0 && !this._resultShown && this.results) {
      this._resultShown = true;
      this.ui?.showResults?.(this.results);
    }
    const p = this.player;
    this.audio.setEngine(clamp((p?.speed || 0) / 50, 0, 1), false, true);
  }

  updateEffects(dt) {
    const player = this.player;
    if (!player) return;
    this.audio.setEngine(clamp(player.speed / 48, 0, 1.35), !!(this.input.held.has('KeyW') || this.input.held.has('ArrowUp') || player.boosting), true);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    if (player.crashed) this.audio.setEngine(0, false, false);
  }

  // ---------------------------------------------------------
  //  API para el HUD / cámara / pruebas
  // ---------------------------------------------------------
  get hudState() {
    // Objeto reutilizado: el HUD lo lee de forma sincronica y no retiene copias.
    const out = this._hudState || (this._hudState = { nemesis: null });
    const p = this.player;
    const w = p ? (WEAPONS[p.weapon] || WEAPONS.fists) : WEAPONS.fists;
    out.state = this.state;
    out.route = this.route;
    out.time = this.raceTime;
    out.distance = p?.distance || 0;
    out.raceDistance = this.raceDistance;
    out.speed = Math.round((p?.speed || 0) * 3.6);
    out.speedMs = p?.speed || 0;
    out.x = p?.x || 0;
    out.rank = p?.rank || 1;
    out.total = this.racers.length;
    out.hp = p?.hp || 0;
    out.maxHp = p?.maxHp || 100;
    out.shield = p?.shield || 0;
    out.boost = p?.boost || 0;
    out.weapon = w;
    out.uses = p?.uses ?? Infinity;
    out.attackCharging = !!p?.attackCharging;
    out.attackCharge = p?.attackCharge || 0;
    out.crashed = !!p?.crashed;
    out.dead = !!p?.dead;
    out.eliminated = !!p?.eliminated;
    out.crashTimer = p?.crashTimer || 0;
    out.fury = this.furyTimer > 0;
    out.furyTimer = this.furyTimer || 0;
    out.tramo = Math.min(4, (this.tramo || 0) + 1);
    out.splitFlash = this.splitFlash || 0;
    out.drifting = !!p?.drifting;
    out.driftTime = p?.driftTime || 0;
    out.airborne = !!p?.airborne;
    out.airTime = p?.airTime || 0;
    out.airY = p?.airY || 0;
    out.trickProgress = p?.trickProgress || 0;
    out.trickDone = !!p?.trickDone;
    out.rutaCoins = this.stats.rutaCoins || 0;
    out.coinPickups = this.stats.coinPickups || 0;
    out.finalSprint = !!this.finalSprint;
    out.elimination = !!this.eliminationMode;
    out.elimTimer = this.elimTimer || 0;
    out.elimCount = this.elimCount || 0;
    out.fuga = !!this.fugaMode;
    out.fugaLives = this.fugaLives || 0;
    out.fugaArrested = !!this.fugaArrested;
    if (this.nemesis) {
      const nem = this._hudNemesis || (this._hudNemesis = {});
      nem.name = this.nemesis.cfg.name;
      nem.short = this.nemesis.nameShort || this.nemesis.cfg.name.split(' ')[0];
      nem.rank = this.nemesis.rank;
      nem.dead = !!this.nemesis.dead;
      nem.crashed = !!this.nemesis.crashed;
      nem.beaten = this._nemesisDownByPlayer || !!this.nemesis.dead;
      out.nemesis = nem;
    } else {
      out.nemesis = null;
    }
    return out;
  }

  // Estado compacto para el HUD de cada jugador local (pantalla dividida)
  getLocalHudStates() {
    const lp = this.localPlayers && this.localPlayers.length ? this.localPlayers : (this.player ? [this.player] : []);
    const n = lp.length;
    const out = this._localHudStates || (this._localHudStates = []);
    if (out.length !== n) out.length = n;
    for (let i = 0; i < n; i++) {
      const r = lp[i];
      const w = WEAPONS[r.weapon] || WEAPONS.fists;
      const st = out[i] || (out[i] = {});
      st.localIdx = r.localIdx; st.name = r.cfg.full; st.short = r.cfg.name; st.isPlayer = r.isPlayer;
      st.rank = r.rank || 1; st.total = this.racers.length;
      st.speed = Math.round((r.speed || 0) * 3.6);
      st.hp = r.hp || 0; st.maxHp = r.maxHp || 100; st.shield = r.shield || 0; st.boost = r.boost || 0;
      st.weaponIcon = w.icon; st.weaponName = w.name; st.uses = r.uses ?? Infinity;
      st.distance = r.distance || 0; st.raceDistance = this.raceDistance;
      st.crashed = !!r.crashed; st.dead = !!r.dead; st.eliminated = !!r.eliminated; st.crashTimer = r.crashTimer || 0;
      st.finished = !!r.finished; st.finishPlace = r.finishPlace || 0;
      st.airborne = !!r.airborne; st.airTime = r.airTime || 0;
      st.trickProgress = r.trickProgress || 0; st.trickDone = !!r.trickDone;
      st.drifting = !!r.drifting; st.driftTime = r.driftTime || 0;
      st.stun = (r.stunTimer || 0) > 0; st.boosting = !!r.boosting;
      st.charging = !!r.attackCharging; st.charge = r.attackCharge || 0;
      st.fury = r.isLocal && this.hasFury(r) && !r.crashed;
      st.furyTimer = r.isPlayer ? (this.furyTimer || 0) : (r.furyTimer || 0);
      st.combo = r.isPlayer ? (this.combo || 0) : (r.combo || 0);
    }
    return out;
  }
}

function oChance(target, r) {
  return target.isPlayer ? 1 : 0.5;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
