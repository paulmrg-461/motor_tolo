// ============================================================
//  MOTOR TOLO 3D — Multijugador en red para Android
//  WiFi / LAN (sockets TCP) y Bluetooth (RFCOMM) mediante el
//  puente nativo AndroidNet (NetBridge.java).
//  El anfitrión simula la carrera y envía instantáneas; los
//  clientes envían sus controles y reciben el estado del mundo.
// ============================================================
import { RIDERS, PLAYER_STYLES, NEON_BY_ID } from './const.js';
import { BIKE_MODEL_INFO } from './bikeModels.js';

export const NET_PORT_DEFAULT = 45873;
export const NET_MAX_PLAYERS = 4;
const SNAPSHOT_INTERVAL = 1 / 15;
const INPUT_INTERVAL = 1 / 20;

const FLAG_BOOSTING = 1;
const FLAG_CRASHED = 2;
const FLAG_DEAD = 4;
const FLAG_FINISHED = 8;
const FLAG_AIRBORNE = 16;
const FLAG_DRIFTING = 32;
const FLAG_STUNNED = 64;
const FLAG_SLOWED = 128;
const FLAG_ELIMINATED = 1024;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function sanitizeNetProfile(raw) {
  const rider = RIDERS.find((r) => r.id === raw?.riderId) || RIDERS[0];
  const bikeChoice = BIKE_MODEL_INFO.some((b) => b.id === raw?.bikeChoice) ? raw.bikeChoice : 'auto';
  const style = PLAYER_STYLES[raw?.style] ? raw.style : 'balanced';
  const neon = NEON_BY_ID[raw?.neon] ? raw.neon : 'off';
  return { riderId: rider.id, name: rider.name, full: rider.full, bikeChoice, style, neon };
}

export class NetManager {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.role = null; // 'host' | 'client'
    this.transport = 'wifi';
    this.phase = 'idle'; // idle | starting | listening | connecting | joining | lobby | racing
    this.ip = '';
    this.port = NET_PORT_DEFAULT;
    this.hostName = '';
    this.conns = new Map(); // host: connId -> { conn, slot, profile }
    this.players = []; // host: [{ slot, isHost, profile }]
    this.myConn = null;
    this.mySlot = 0;
    this.hostSlot = 0;
    this.lobby = null;
    this.roster = null;
    this.inRace = false;
    this.status = '';
    this.error = '';
    this.btDevices = [];
    this.btDevicesError = '';
    this.snapshotInterval = SNAPSHOT_INTERVAL;
    this.inputInterval = INPUT_INTERVAL;
    this.snapshotTimer = 0;
    this.inputTimer = 0;
    this.lastSnapshotAt = 0;
    this.pingMs = 0;
    this._inputState = { accel: false, brake: false, steer: 0, boost: false, plh: false, prh: false };
    this._edges = { pl: false, pr: false, horn: false };
    this._hasInput = false;
    this._installNativeHook();
  }

  getBridge() {
    try {
      const b = window.AndroidNet;
      if (!b) return null;
      if (typeof b.startWifiHost === 'function' || typeof b.isNative === 'function') return b;
      return null;
    } catch (e) {
      return null;
    }
  }

  hasNative() {
    return !!this.getBridge();
  }

  isAndroidUi() {
    return !!this.getBridge();
  }

  _installNativeHook() {
    if (this._hookInstalled) return;
    this._hookInstalled = true;
    window.__TOLO_NET__ = {
      onEvent: (json) => {
        try {
          const ev = typeof json === 'string' ? JSON.parse(json) : json;
          this.handleNativeEvent(ev);
        } catch (e) {
          console.warn('Net event error', e);
        }
      },
    };
  }

  _rawSend(connId, obj) {
    const bridge = this.getBridge();
    if (!bridge || typeof bridge.sendTo !== 'function') return;
    try {
      bridge.sendTo(connId, JSON.stringify(obj));
    } catch (e) {
      console.warn('Net send error', e);
    }
  }

  _rawBroadcast(obj) {
    const bridge = this.getBridge();
    if (!bridge || typeof bridge.broadcast !== 'function') return;
    try {
      bridge.broadcast(JSON.stringify(obj));
    } catch (e) {
      console.warn('Net broadcast error', e);
    }
  }

  _setStatus(msg, error = false) {
    this.status = msg || '';
    this.error = error ? (msg || 'Error de conexión') : '';
    this.ui?.renderNet?.();
  }

  _hostProfile() {
    const g = this.game;
    const rider = RIDERS[g.riderIndex] || RIDERS[0];
    return sanitizeNetProfile({
      riderId: rider.id,
      bikeChoice: g.bikeChoice,
      style: g.playerStyle,
      neon: g.neonChoice,
    });
  }

  _resetState() {
    this.conns.clear();
    this.players = [];
    this.lobby = null;
    this.roster = null;
    this.myConn = null;
    this.mySlot = 0;
    this.hostSlot = 0;
    this.hostName = '';
    this.snapshotTimer = 0;
    this.inputTimer = 0;
    this._hasInput = false;
    this._edges = { pl: false, pr: false, horn: false };
  }

  _stopBridge() {
    const bridge = this.getBridge();
    if (!bridge) return;
    try { bridge.stop?.(); } catch (e) { /* noop */ }
  }

  // Deja la sala, corta sockets y limpia el estado de red.
  leave() {
    this._stopBridge();
    this._resetState();
    this.role = null;
    this.phase = 'idle';
    this.inRace = false;
    this.btDevices = [];
    this.btDevicesError = '';
    this._setStatus(this.hasNative() ? 'Sala cerrada. Elegí WiFi o Bluetooth para armar otra carrera.' : '');
  }

  // Llamado por Game.toMenu cuando se sale de una carrera en red.
  onRaceLeft() {
    if (this.inRace || this.role) this.leave();
  }

  // ---------------------------------------------------------
  //  Acciones desde la interfaz
  // ---------------------------------------------------------
  startWifiHost(port) {
    const bridge = this.getBridge();
    if (!bridge) {
      this._setStatus('El multijugador por WiFi/Bluetooth está disponible en la app de Android.', true);
      return false;
    }
    this._stopBridge();
    this._resetState();
    this.role = 'host';
    this.transport = 'wifi';
    this.phase = 'starting';
    const p = clamp(Math.floor(Number(port) || NET_PORT_DEFAULT), 1024, 65535);
    this.port = p;
    this.ip = '';
    this.players = [{ slot: 0, isHost: true, profile: this._hostProfile() }];
    this._setStatus(`Abriendo sala WiFi en el puerto ${p}…`);
    try {
      bridge.startWifiHost(p);
      return true;
    } catch (e) {
      this._setStatus('No se pudo abrir la sala WiFi: ' + (e?.message || e), true);
      this.phase = 'idle';
      this.role = null;
      return false;
    }
  }

  ensureBluetooth() {
    const bridge = this.getBridge();
    if (!bridge) {
      this._setStatus('El multijugador por Bluetooth está disponible en la app de Android.', true);
      return false;
    }
    try {
      if (typeof bridge.hasBluetoothPermission === 'function' && !bridge.hasBluetoothPermission()) {
        bridge.requestBluetoothPermission?.();
        this._setStatus('Aceptá el permiso de Bluetooth y volvé a intentar.', true);
        return false;
      }
      if (typeof bridge.isBluetoothEnabled === 'function' && !bridge.isBluetoothEnabled()) {
        this._setStatus('Activá Bluetooth en los Ajustes del teléfono y volvé a intentar.', true);
        return false;
      }
    } catch (e) {
      this._setStatus('Bluetooth no disponible en este dispositivo.', true);
      return false;
    }
    return true;
  }

  requestBluetoothPermission() {
    const bridge = this.getBridge();
    if (!bridge) return false;
    try {
      const ok = bridge.requestBluetoothPermission?.();
      this._setStatus(ok ? 'Permiso de Bluetooth listo.' : 'Aceptá el permiso de Bluetooth y después tocá Actualizar.');
      return !!ok;
    } catch (e) {
      this._setStatus('No se pudo pedir el permiso de Bluetooth.', true);
      return false;
    }
  }

  bluetoothInfo() {
    const bridge = this.getBridge();
    if (!bridge) return { native: false, hasPerm: false, enabled: false, name: '' };
    let hasPerm = true, enabled = false, name = '';
    try { hasPerm = typeof bridge.hasBluetoothPermission === 'function' ? !!bridge.hasBluetoothPermission() : true; } catch (e) { /* noop */ }
    try { enabled = typeof bridge.isBluetoothEnabled === 'function' ? !!bridge.isBluetoothEnabled() : true; } catch (e) { /* noop */ }
    try { if (hasPerm) name = bridge.getBluetoothName?.() || ''; } catch (e) { name = ''; }
    return { native: true, hasPerm, enabled, name };
  }

  startBluetoothHost() {
    if (!this.ensureBluetooth()) return false;
    const bridge = this.getBridge();
    this._stopBridge();
    this._resetState();
    this.role = 'host';
    this.transport = 'bluetooth';
    this.phase = 'starting';
    this.players = [{ slot: 0, isHost: true, profile: this._hostProfile() }];
    this._setStatus('Abriendo sala Bluetooth…');
    try {
      bridge.startBluetoothHost();
      return true;
    } catch (e) {
      this._setStatus('No se pudo abrir la sala Bluetooth: ' + (e?.message || e), true);
      this.phase = 'idle';
      this.role = null;
      return false;
    }
  }

  joinWifi(host, port) {
    const bridge = this.getBridge();
    if (!bridge) {
      this._setStatus('El multijugador por WiFi está disponible en la app de Android.', true);
      return false;
    }
    const ip = String(host || '').trim();
    if (!ip) {
      this._setStatus('Escribí la IP del anfitrión (aparece en su pantalla de sala).', true);
      return false;
    }
    this._stopBridge();
    this._resetState();
    this.role = 'client';
    this.transport = 'wifi';
    this.phase = 'connecting';
    this.ip = ip;
    this.port = clamp(Math.floor(Number(port) || NET_PORT_DEFAULT), 1024, 65535);
    this._setStatus(`Conectando a ${ip}:${this.port}…`);
    try {
      bridge.joinWifi(ip, this.port);
      return true;
    } catch (e) {
      this._setStatus('No se pudo conectar: ' + (e?.message || e), true);
      this.phase = 'idle';
      this.role = null;
      return false;
    }
  }

  joinBluetooth(address) {
    if (!this.ensureBluetooth()) return false;
    const bridge = this.getBridge();
    const addr = String(address || '').trim();
    if (!addr) {
      this._setStatus('Elegí un dispositivo Bluetooth emparejado.', true);
      return false;
    }
    this._stopBridge();
    this._resetState();
    this.role = 'client';
    this.transport = 'bluetooth';
    this.phase = 'connecting';
    this._setStatus('Conectando por Bluetooth…');
    try {
      bridge.joinBluetooth(addr);
      return true;
    } catch (e) {
      this._setStatus('No se pudo conectar por Bluetooth: ' + (e?.message || e), true);
      this.phase = 'idle';
      this.role = null;
      return false;
    }
  }

  refreshBluetoothDevices() {
    const bridge = this.getBridge();
    this.btDevices = [];
    this.btDevicesError = '';
    if (!bridge) {
      this.btDevicesError = 'Disponible en la app de Android.';
      this.ui?.renderNet?.();
      return [];
    }
    try {
      const raw = bridge.listBluetoothDevices?.();
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : (raw || {});
      this.btDevices = Array.isArray(parsed.devices) ? parsed.devices : [];
      this.btDevicesError = parsed.error || '';
    } catch (e) {
      this.btDevicesError = 'No se pudo leer la lista de dispositivos Bluetooth.';
    }
    this.ui?.renderNet?.();
    return this.btDevices;
  }

  // ---------------------------------------------------------
  //  Eventos desde el puente nativo (NetBridge.java)
  // ---------------------------------------------------------
  handleNativeEvent(ev) {
    if (!ev || !ev.type) return;
    if (ev.type === 'listening') {
      if (this.role !== 'host') return;
      this.phase = 'lobby';
      this.ip = ev.ip || '';
      this.port = Number(ev.port) || this.port;
      this.error = '';
      const local = this.transport === 'wifi'
        ? `Sala WiFi abierta en ${this.ip || 'esta red'}:${this.port}`
        : 'Sala Bluetooth abierta';
      this.status = local;
      this._setStatus(local + ' · esperando jugadores…');
      return;
    }
    if (ev.type === 'connected') {
      if (this.role === 'host') {
        const connId = Number(ev.conn);
        this.conns.set(connId, { conn: connId, slot: null, profile: null });
        this._setStatus('Un jugador se conectó a la sala · esperando sus datos…');
      } else if (this.role === 'client') {
        this.myConn = Number(ev.conn);
        this.phase = 'joining';
        this._setStatus('Conectado al anfitrión · presentando piloto…');
        this._rawSend(this.myConn, { t: 'join', ...this._hostProfile() });
      }
      return;
    }
    if (ev.type === 'message') {
      let msg = null;
      try { msg = JSON.parse(ev.line); } catch (e) { return; }
      if (!msg || !msg.t) return;
      if (this.role === 'host') this._handleHostMessage(Number(ev.conn), msg);
      else if (this.role === 'client') this._handleClientMessage(msg);
      return;
    }
    if (ev.type === 'disconnected') {
      const connId = Number(ev.conn);
      if (this.role === 'host') {
        const c = this.conns.get(connId);
        this.conns.delete(connId);
        if (c && c.slot != null) {
          this.players = this.players.filter((p) => p.isHost || p.slot !== c.slot);
          if (this.inRace) {
            const racer = this.game.racers.find((r) => r.netSlot === c.slot);
            if (racer) {
              racer.netControlled = false;
              racer.netInput = null;
            }
            this.game.ui?.toast?.(`📡 ${c.profile?.name || 'Un jugador'} se desconectó · la IA maneja su moto`, 'info');
          } else {
            this._broadcastLobby();
            this.game.ui?.toast?.(`📡 ${c.profile?.name || 'Un jugador'} salió de la sala`, 'info');
            this._setStatus('Un jugador salió de la sala.');
          }
          this.ui?.renderNet?.();
        }
      } else if (this.role === 'client' && (this.myConn == null || connId === this.myConn || connId === 0)) {
        const wasRace = this.inRace;
        this.inRace = false;
        this.phase = 'idle';
        this.role = null;
        this.myConn = null;
        this.lobby = null;
        this.players = [];
        if (this.game.netMode === 'client') {
          this.game.netMode = null;
          this.game.ui?.toast?.(wasRace ? '📡 Se cortó la conexión · seguís en modo local' : '📡 Se cortó la conexión con el anfitrión', 'danger');
        }
        this._setStatus('Se cortó la conexión con el anfitrión.', true);
        this.ui?.renderNet?.();
      }
      return;
    }
    if (ev.type === 'error') {
      const msg = ev.message || 'Error de conexión';
      if (this.inRace) {
        const wasClient = this.role === 'client';
        this.inRace = false;
        this.phase = 'idle';
        this.role = null;
        this._resetState();
        if (wasClient && this.game.netMode === 'client') {
          this.game.netMode = null;
          this.game.ui?.toast?.('📡 Se cortó la conexión · seguís en modo local', 'danger');
        } else if (!wasClient) {
          this.game.ui?.toast?.('📡 Se cortó la sala en red', 'danger');
        }
      } else {
        this.phase = 'idle';
        this.role = null;
        this._resetState();
      }
      this._setStatus('⚠️ ' + msg, true);
      return;
    }
  }

  _handleHostMessage(connId, msg) {
    if (msg.t === 'join') {
      let c = this.conns.get(connId);
      if (!c) {
        c = { conn: connId, slot: null, profile: null };
        this.conns.set(connId, c);
      }
      const profile = sanitizeNetProfile(msg);
      if (c.slot == null) {
        const used = new Set(this.players.filter((p) => !p.isHost).map((p) => p.slot));
        let slot = 0;
        for (let s = 1; s < NET_MAX_PLAYERS; s++) {
          if (!used.has(s)) { slot = s; break; }
        }
        if (!slot) {
          this._rawSend(connId, { t: 'error', message: 'Sala llena: máximo 4 jugadores en red.' });
          return;
        }
        c.slot = slot;
        c.profile = profile;
        this.players.push({ slot, isHost: false, profile, conn: connId });
        this.players.sort((a, b) => a.slot - b.slot);
        this._rawSend(connId, { t: 'welcome', slot, hostSlot: 0, hostName: this.players[0].profile.name, transport: this.transport });
        this._broadcastLobby();
        this._setStatus(`${profile.name} se unió a la sala · ${this.players.length} jugador(es).`);
        this.game.ui?.toast?.(`📡 ${profile.name} se unió a la sala en red`, 'pickup');
      } else {
        c.profile = profile;
        const pl = this.players.find((p) => !p.isHost && p.slot === c.slot);
        if (pl) pl.profile = profile;
        this._broadcastLobby();
      }
      return;
    }
    if (msg.t === 'input') {
      if (this.role !== 'host' || !this.inRace) return;
      const c = this.conns.get(connId);
      if (!c || c.slot == null) return;
      const racer = this.game.racers.find((r) => r.netSlot === c.slot);
      if (!racer || !racer.netControlled) return;
      const prev = racer.netInput || {};
      const steer = clamp(Number(msg.s) || 0, -1, 1);
      racer.netInput = {
        accel: !!msg.a,
        brake: !!msg.b,
        steer,
        boost: !!msg.n,
        punchLeft: !!(prev.punchLeft || msg.pl),
        punchRight: !!(prev.punchRight || msg.pr),
        punchLeftHeld: !!msg.plh,
        punchRightHeld: !!msg.prh,
        horn: !!(prev.horn || msg.h),
        pause: false, mute: false, restart: false, confirm: false,
      };
      return;
    }
    if (msg.t === 'ping') {
      this._rawSend(connId, { t: 'pong', ts: msg.ts });
    }
  }

  _handleClientMessage(msg) {
    if (msg.t === 'welcome') {
      this.mySlot = Number(msg.slot) || 1;
      this.hostSlot = Number(msg.hostSlot) || 0;
      this.hostName = msg.hostName || '';
      this.error = '';
      return;
    }
    if (msg.t === 'lobby') {
      this.lobby = msg;
      this.phase = 'lobby';
      this.players = Array.isArray(msg.players) ? msg.players : [];
      this.hostName = msg.hostName || this.hostName;
      this._setStatus(`Sala de ${this.hostName || 'anfitrión'} · ${this.players.length} jugador(es) · esperando que arranque…`);
      return;
    }
    if (msg.t === 'start') {
      if (!Array.isArray(msg.roster) || this.game.state !== 'menu') return;
      this.roster = msg.roster;
      this.mySlot = Number(msg.yourSlot ?? this.mySlot) || 1;
      this.hostSlot = Number(msg.hostSlot ?? 0) || 0;
      this.phase = 'racing';
      this.inRace = true;
      this.inputTimer = 0;
      this._hasInput = false;
      this._edges = { pl: false, pr: false, horn: false };
      this.game.ui?.toast?.(`📡 ¡CARRERA EN RED! ${this.transport === 'wifi' ? 'WiFi' : 'Bluetooth'} · ${msg.roster.filter((r) => !r.ai).length} jugadores`, 'pickup');
      this.game.startNetRace({
        role: 'client',
        mySlot: this.mySlot,
        hostSlot: this.hostSlot,
        roster: msg.roster,
        routeId: msg.routeId,
        difficulty: msg.difficulty,
        seed: msg.seed,
      });
      return;
    }
    if (msg.t === 'snapshot') {
      if (this.game.netMode === 'client') this.game.applyNetSnapshot(msg);
      return;
    }
    if (msg.t === 'error') {
      this._setStatus(msg.message || 'El anfitrión rechazó la conexión.', true);
      this.game.ui?.toast?.(`📡 ${msg.message || 'Sala llena o error de red'}`, 'danger');
      return;
    }
    if (msg.t === 'pong') {
      if (msg.ts != null) this.pingMs = Math.max(0, Math.round(Date.now() - Number(msg.ts)));
    }
  }

  // ---------------------------------------------------------
  //  Lobby / inicio de carrera (anfitrión)
  // ---------------------------------------------------------
  joinedClients() {
    return this.players.filter((p) => !p.isHost).length;
  }

  canStartHost() {
    const g = this.game;
    return this.role === 'host' && this.phase === 'lobby' && this.joinedClients() >= 1 &&
      !g.cupMode && !g.eliminationMode && !g.fugaMode && g.state === 'menu';
  }

  _broadcastLobby() {
    const g = this.game;
    const hostName = this.players.find((p) => p.isHost)?.profile?.name || this._hostProfile().name;
    const msg = {
      t: 'lobby',
      hostName,
      transport: this.transport,
      routeId: g.routeId,
      difficulty: g.difficulty,
      players: this.players.map((p) => ({
        slot: p.slot,
        isHost: !!p.isHost,
        name: p.profile.name,
        full: p.profile.full,
        riderId: p.profile.riderId,
        bikeChoice: p.profile.bikeChoice,
        style: p.profile.style,
        neon: p.profile.neon,
      })),
    };
    this.lobby = msg;
    this._rawBroadcast(msg);
  }

  _buildRoster() {
    const g = this.game;
    const rosterBySlot = new Array(6).fill(null);
    const humanPlayers = this.players.slice().sort((a, b) => a.slot - b.slot);
    const usedRiders = new Set();
    for (const p of humanPlayers) {
      if (p.slot < 0 || p.slot > 5) continue;
      const prof = p.isHost ? this._hostProfile() : sanitizeNetProfile(p.profile);
      p.profile = prof;
      usedRiders.add(prof.riderId);
      rosterBySlot[p.slot] = {
        slot: p.slot, riderId: prof.riderId, bikeChoice: prof.bikeChoice,
        style: prof.style, neon: prof.neon, ai: false, host: !!p.isHost,
      };
    }
    // Rivales del barrio para los puestos libres (deterministas en todos los equipos)
    const startIdx = Math.max(0, (g.riderIndex || 0) + 1);
    for (let s = 0; s < 6; s++) {
      if (rosterBySlot[s]) continue;
      let rider = null;
      for (let k = 0; k < RIDERS.length; k++) {
        const cand = RIDERS[(startIdx + k + s * 7) % RIDERS.length];
        if (cand && !usedRiders.has(cand.id)) { rider = cand; break; }
      }
      if (!rider) rider = RIDERS.find((r) => !usedRiders.has(r.id)) || RIDERS[s % RIDERS.length];
      usedRiders.add(rider.id);
      rosterBySlot[s] = {
        slot: s, riderId: rider.id, bikeChoice: 'auto', style: 'balanced', neon: 'off', ai: true, host: false,
      };
    }
    return rosterBySlot;
  }

  startHostRace() {
    const g = this.game;
    if (this.role !== 'host' || this.phase !== 'lobby') {
      this._setStatus('Primero abrí una sala WiFi o Bluetooth.', true);
      return false;
    }
    if (this.joinedClients() < 1) {
      this._setStatus('Esperá que se una al menos un jugador para arrancar en red.', true);
      return false;
    }
    if (g.cupMode || g.eliminationMode || g.fugaMode) {
      this._setStatus('En red solo se corre Carrera Rápida: salí de Copa, Eliminación o Fuga.', true);
      return false;
    }
    const roster = this._buildRoster();
    const config = {
      t: 'start',
      routeId: g.routeId,
      difficulty: g.difficulty,
      hostSlot: 0,
      roster,
      seed: (Date.now() & 0x7fffffff) || 1,
    };
    this._broadcastLobby();
    for (const c of this.conns.values()) {
      if (c.slot == null) continue;
      this._rawSend(c.conn, { ...config, yourSlot: c.slot });
    }
    this.roster = roster;
    this.phase = 'racing';
    this.inRace = true;
    this.snapshotTimer = 0;
    this.players = [{ slot: 0, isHost: true, profile: this._hostProfile() },
      ...this.players.filter((p) => !p.isHost)];
    g.startNetRace({
      role: 'host',
      mySlot: 0,
      hostSlot: 0,
      roster,
      routeId: config.routeId,
      difficulty: config.difficulty,
      seed: config.seed,
    });
    return true;
  }

  // ---------------------------------------------------------
  //  Sincronización por cuadro
  // ---------------------------------------------------------
  tick(dt) {
    if (!this.inRace) return;
    if (this.role === 'host') {
      const st = this.game.state;
      if (st === 'countdown' || st === 'race' || st === 'finished') {
        this.snapshotTimer += dt;
        if (this.snapshotTimer >= this.snapshotInterval) {
          this.snapshotTimer = 0;
          this._sendSnapshot();
        }
      }
      return;
    }
    if (this.role === 'client') {
      this.inputTimer += dt;
      if (this.inputTimer >= this.inputInterval) {
        this.inputTimer = 0;
        this._flushInput();
      }
    }
  }

  sendLocalControl(ctrl) {
    if (this.role !== 'client' || this.phase !== 'racing' || !this.inRace || !ctrl) return;
    this._hasInput = true;
    this._inputState = {
      accel: !!ctrl.accel,
      brake: !!ctrl.brake,
      steer: clamp(Number(ctrl.steer) || 0, -1, 1),
      boost: !!ctrl.boost,
      plh: !!ctrl.punchLeftHeld,
      prh: !!ctrl.punchRightHeld,
    };
    if (ctrl.punchLeft) this._edges.pl = true;
    if (ctrl.punchRight) this._edges.pr = true;
    if (ctrl.horn) this._edges.horn = true;
  }

  _flushInput() {
    if (this.myConn == null || !this._hasInput) return;
    const s = this._inputState;
    const e = this._edges;
    this._rawSend(this.myConn, {
      t: 'input',
      s: Math.round(s.steer * 100) / 100,
      a: s.accel ? 1 : 0,
      b: s.brake ? 1 : 0,
      n: s.boost ? 1 : 0,
      pl: e.pl ? 1 : 0,
      pr: e.pr ? 1 : 0,
      plh: s.plh ? 1 : 0,
      prh: s.prh ? 1 : 0,
      horn: e.horn ? 1 : 0,
    });
    this._edges = { pl: false, pr: false, horn: false };
  }

  _sendSnapshot() {
    const g = this.game;
    const bridge = this.getBridge();
    if (!bridge) return;
    const stateCode = g.state === 'countdown' ? 'c' : g.state === 'finished' ? 'f' : 'r';
    const rows = g.racers.map((r) => {
      let flags = 0;
      if (r.boosting) flags |= FLAG_BOOSTING;
      if (r.crashed) flags |= FLAG_CRASHED;
      if (r.dead) flags |= FLAG_DEAD;
      if (r.finished) flags |= FLAG_FINISHED;
      if (r.airborne) flags |= FLAG_AIRBORNE;
      if (r.drifting) flags |= FLAG_DRIFTING;
      if ((r.stunTimer || 0) > 0) flags |= FLAG_STUNNED;
      if ((r.slowTimer || 0) > 0) flags |= FLAG_SLOWED;
      if (r.eliminated) flags |= FLAG_ELIMINATED;
      return [
        r.netSlot ?? 0,
        Math.round((r.distance || 0) * 10) / 10,
        Math.round((r.x || 0) * 100) / 100,
        Math.round((r.speed || 0) * 10) / 10,
        Math.round(r.hp || 0),
        Math.round(r.boost || 0),
        flags,
        r.finishPlace || 0,
        Math.round((r.finishTime || 0) * 10) / 10,
        Math.round((r.airY || 0) * 100) / 100,
        Math.round(r.shield || 0),
        r.weapon || 'fists',
        r.rank || 0,
      ];
    });
    const msg = {
      t: 'snapshot',
      st: stateCode,
      cd: Math.round((g.countdown || 0) * 100) / 100,
      tm: Math.round((g.raceTime || 0) * 10) / 10,
      r: rows,
    };
    this._rawBroadcast(msg);
    this.lastSnapshotAt = Date.now();
  }
}

export const NET_FLAGS = {
  BOOSTING: FLAG_BOOSTING,
  CRASHED: FLAG_CRASHED,
  DEAD: FLAG_DEAD,
  FINISHED: FLAG_FINISHED,
  AIRBORNE: FLAG_AIRBORNE,
  DRIFTING: FLAG_DRIFTING,
  STUNNED: FLAG_STUNNED,
  SLOWED: FLAG_SLOWED,
  ELIMINATED: FLAG_ELIMINATED,
};
