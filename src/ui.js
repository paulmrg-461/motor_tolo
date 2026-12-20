// ============================================================
//  Interfaz de MOTOR TOLO 3D: menú/garaje, HUD, subtítulos,
//  pausa, resultados, ayuda y récords.
// ============================================================
import {
  RIDERS, ROUTES, DIFFICULTIES, WEAPONS, RIDER_SIZES, BODY_PROFILES, KEY_HELP, SPONSORS,
  UPGRADES, UPGRADE_COSTS, MAX_UPGRADE_LEVEL, CUP_ROUTES, CUP_POINTS, PLAYER_STYLES, NEON_OPTIONS,
} from './const.js';
import { BIKE_PALETTES } from './game.js';
import { BIKE_MODEL_INFO } from './bikeModels.js';
import { BarrioCity, routeAccent } from './citymap.js';
import { getSplitLayout, LOCAL_CONTROLS, LOCAL_PLAYER_COLORS } from './splitscreen.js';
import { NET_PORT_DEFAULT } from './net.js';

const $ = (id) => document.getElementById(id);
const hexCss = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}
function setWidth(el, pct) {
  if (el && el._w !== pct) { el._w = pct; el.style.width = pct; }
}
function setColor(el, color) {
  if (el && el._c !== color) { el._c = color; el.style.color = color; }
}
function setBg(el, bg) {
  if (el && el._bg !== bg) { el._bg = bg; el.style.background = bg; }
}

export function formatTime(sec) {
  sec = Math.max(0, sec || 0);
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function formatDistance(m) {
  const n = Math.max(0, Math.round(Number(m) || 0));
  return n >= 10000 ? `${(n / 1000).toFixed(1)} km` : n >= 1000 ? `${(n / 1000).toFixed(1)} km` : `${n} m`;
}

export class UI {
  constructor(game, audio) {
    this.game = game;
    this.audio = audio;
    this.net = null;
    this.netTransport = 'wifi';
    this.hudState = null;
    this.lastToast = null;
    this.lastSubtitle = '';
    this.subQueue = [];
    this.subTimer = 0;
    this.subCurrent = '';
    this.isRacing = false;
    this.hudAccum = 0;
    this.boardAccum = 0;
    this.progressAccum = 0;
    this.splitAccum = 0;
    this._forceSplit = true;
    this._splitApplied = null;
    this._forceHud = true;
    this._lastLeaderKey = '';
    this._lastProgressKey = '';
    this._lastFinalSprint = null;
    this._lastFury = null;
    this._countdownTimer = null;
    this._toastTimers = [];
    this._hurtTimer = null;
    this.hurtCount = 0;
    this.lastEvent = null;
    this._eventQueue = [];
    this._eventBusy = false;
    this._eventTimer = null;
    this._lastChallengeKey = '';
    this._lastChallengeStateKey = '';

    this.el = {
      loading: $('loading'), menu: $('menu'), hud: $('hud'),
      pauseModal: $('pauseModal'), resultsModal: $('resultsModal'),
      helpModal: $('helpModal'), recordsModal: $('recordsModal'),
      countdown: $('countdown'), startLights: $('startLights'), subtitle: $('subtitle'), crashBanner: $('crashBanner'),
      crashTimer: $('crashTimer'), crashMsg: $('crashMsg'), crashUnit: $('crashUnit'), toastLayer: $('toastLayer'),
      leaderList: $('leaderList'), progressMarkers: $('progressMarkers'), progressFill: $('progressFill'),
      speedNum: $('speedNum'), hpFill: $('hpFill'), shieldFill: $('shieldFill'), hpText: $('hpText'),
      nitroFill: $('nitroFill'), weaponIcon: $('weaponIcon'), weaponName: $('weaponName'), weaponUses: $('weaponUses'),
      chargeMeter: $('chargeMeter'), chargeFill: $('chargeFill'), chargeLabel: $('chargeLabel'), chargePct: $('chargePct'),
      distLeft: $('distLeft'), hudPos: $('hudPos'), hudTime: $('hudTime'), hudRoute: $('hudRoute'), hudHeat: $('hudHeat'), hudElim: $('hudElim'), hudFuga: $('hudFuga'),
      riderCard: $('riderCard'), paletteRow: $('paletteRow'), routeTabs: $('routeTabs'),
      riderQuick: $('riderQuick'), riderCount: $('riderCount'),
      routeInfo: $('routeInfo'), diffRow: $('diffRow'), diffDesc: $('diffDesc'), muteBtn: $('muteBtn'),
      upgradeModal: $('upgradeModal'), upgradeContent: $('upgradeContent'),
      settingsModal: $('settingsModal'), settingsBtn: $('settingsBtn'),
      pauseInfo: $('pauseInfo'), pauseMuteBtn: $('pauseMuteBtn'), speedometer: $('speedometer'),
      menuCoins: $('menuCoins'), menuBest: $('menuBest'), startBtn: $('startBtn'),
      cupInfo: $('cupInfo'), resultsCup: $('resultsCup'),
      speedFx: $('speedFx'),
      comboTag: $('comboTag'), draftHint: $('draftHint'), draftText: $('draftText'), draftBar: $('draftBar'),
      dmgLayer: $('dmgLayer'),
      eventBanner: $('eventBanner'), challengeHud: $('challengeHud'),
      furyTag: $('furyTag'), furyTime: $('furyTime'), furyBar: $('furyBar'),
      menuChallenges: $('menuChallenges'), resultsChallenges: $('resultsChallenges'), progressWrap: $('progressWrap'),
      menuRank: $('menuRank'), resultsRank: $('resultsRank'), driftTag: $('driftTag'), driftTime: $('driftTime'),
      airTag: $('airTag'), airTime: $('airTime'),
      bikeModelRow: $('bikeModelRow'), bikeModelName: $('bikeModelName'), styleRow: $('styleRow'),
      neonRow: $('neonRow'), neonName: $('neonName'), hudCoins: $('hudCoins'),
      splitRow: $('splitRow'), splitBtns: $('splitBtns'), splitInfo: $('splitInfo'), splitHud: $('splitHud'),
      cityModal: $('cityModal'), cityCanvas: $('cityCanvas'), cityPanel: $('cityPanel'), cityModeTag: $('cityModeTag'),
      cityHelp: $('cityHelp'), cityWalkBtn: $('cityWalkBtn'), cityRunBtn: $('cityRunBtn'), cityWalkPad: $('cityWalkPad'),
      hudNet: $('hudNet'), netModal: $('netModal'), netBody: $('netBody'),
    };
    this.city = null;
    this._splitCells = [];
    this._splitCount = 0;
    this.splitActive = false;

    this.bindEvents();
    if (audio?.voice) {
      audio.voice.onSay = (text) => this.onVoiceSay(text);
    }
    document.body.classList.toggle('touch-mode', !!game.input?.touchDevice);
    game.applySettings();
    this.refreshMenu();
    this.syncMute();
    this.syncTouchLayout();
  }

  syncTouchLayout() {
    const touch = !!this.game.input?.touchDevice;
    document.body.classList.toggle('touch-mode', touch);
    document.body.classList.toggle('auto-accel', this.game.autoAccel === true);
  }

  bindEvents() {
    const g = this.game;
    const click = (id, fn) => {
      const el = $(id);
      if (el) el.addEventListener('click', (e) => {
        e.preventDefault();
        g.audio.unlock();
        fn(e);
      });
    };
    click('startBtn', () => { g.audio.ui(); g.startRace(); });
    this.el.styleRow?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-style]');
      if (!btn || btn.disabled) return;
      g.audio.unlock();
      if (!g.selectPlayerStyle(btn.dataset.style)) g.audio.ui();
    });
    this.el.neonRow?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-neon]');
      if (!btn || btn.disabled) return;
      g.audio.unlock();
      if (!g.selectNeon(btn.dataset.neon)) g.audio.ui();
    });
    click('riderPrev', () => g.cycleRider(-1));
    click('riderNext', () => g.cycleRider(1));
    if (this.el.riderQuick) {
      this.el.riderQuick.addEventListener('change', () => {
        g.audio.unlock();
        g.audio.ui();
        g.selectRider(Number(this.el.riderQuick.value));
      });
    }
    click('modeFriendly', () => g.setCupMode(false));
    click('modeCup', () => g.setCupMode(true));
    click('modeElim', () => g.setEliminationMode(true));
    click('modeFuga', () => g.setFugaMode(true));
    this.el.cupInfo?.addEventListener('click', (e) => {
      if (e.target.closest('#abandonCupBtn')) {
        g.audio.unlock();
        g.audio.ui();
        g.abandonCup();
      }
    });
    click('helpBtn', () => this.openHelp());
    click('recordsBtn', () => this.openRecords());
    if (this.el.splitBtns) {
      this.el.splitBtns.addEventListener('click', (e) => {
        const b = e.target.closest('[data-split]');
        if (!b || b.disabled) return;
        g.audio.unlock();
        g.audio.ui();
        g.setLocalPlayers(Number(b.dataset.split));
      });
    }
    click('cityBtn', () => this.openCityMap());
    click('cityXBtn', () => { this.audio.ui(); this.closeCityMap(); });
    click('cityWalkBtn', () => { this.audio.ui(); this.toggleCityWalk(); });
    click('cityRunBtn', () => this.startFromCity());
    click('tallerBtn', () => this.openUpgrades());
    click('settingsBtn', () => this.openSettings());
    click('upgradeCloseBtn', () => this.el.upgradeModal.classList.add('hidden'));
    click('upgradeXBtn', () => this.el.upgradeModal.classList.add('hidden'));
    click('helpXBtn', () => this.el.helpModal.classList.add('hidden'));
    click('recordsXBtn', () => this.el.recordsModal.classList.add('hidden'));
    click('settingsCloseBtn', () => this.el.settingsModal.classList.add('hidden'));
    click('settingsXBtn', () => this.el.settingsModal.classList.add('hidden'));
    click('netBtn', () => this.openNet());
    click('netXBtn', () => this.closeNet());
    click('netCloseBtn', () => this.closeNet());
    this.el.netBody?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-net]');
      if (!btn || btn.disabled) return;
      g.audio.unlock();
      g.audio.ui();
      this.handleNetAction(btn.dataset.net, btn.dataset);
    });
    this.el.netBody?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target?.id === 'netIpInput') {
        e.preventDefault();
        this.handleNetAction('join-wifi');
      }
    });
    click('muteBtn', () => this.toggleMute());
    click('pauseMuteBtn', () => this.toggleMute());
    const bindSlider = (id, valId, key) => {
      const inp = $(id), out = $(valId);
      if (!inp) return;
      const apply = () => {
        if (out) out.textContent = inp.value;
        g.setSetting(key, Number(inp.value) / 100);
      };
      inp.addEventListener('input', apply);
      inp.addEventListener('change', apply);
    };
    bindSlider('volMusic', 'volMusicVal', 'music');
    bindSlider('volSfx', 'volSfxVal', 'sfx');
    bindSlider('volVoice', 'volVoiceVal', 'voice');
    const subsEl = $('subsToggle');
    if (subsEl) subsEl.addEventListener('change', () => {
      g.setSetting('subtitles', subsEl.checked);
      if (!subsEl.checked) this.clearSubtitle();
    });
    const muteEl = $('muteToggle');
    if (muteEl) muteEl.addEventListener('change', () => g.setSetting('muted', muteEl.checked));
    const autoEl = $('autoAccelToggle');
    if (autoEl) autoEl.addEventListener('change', () => g.setSetting('autoAccel', autoEl.checked));
    this.el.upgradeContent?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-up]');
      if (!btn || btn.disabled) return;
      g.audio.unlock();
      if (g.buyUpgrade(btn.dataset.up)) {
        g.audio.pickup?.();
        this.renderUpgrades();
        this.refreshMenu();
      } else {
        g.audio.ui();
      }
    });
    click('pauseBtn', () => g.togglePause());
    click('resumeBtn', () => g.togglePause());
    click('pauseRestartBtn', () => { this.setPaused(false); if (g.netMode) g.toMenu(); else g.restartRace(); });
    click('pauseMenuBtn', () => { this.setPaused(false); g.toMenu(); });
    click('retryBtn', () => { g.audio.ui(); this.resultsAction(); });
    click('resultsMenuBtn', () => { g.audio.ui(); g.toMenu(); });
    click('helpCloseBtn', () => this.el.helpModal.classList.add('hidden'));
    click('recordsCloseBtn', () => this.el.recordsModal.classList.add('hidden'));

    // D-pad táctil para caminar por el Barrio 3D
    if (this.el.cityWalkPad) {
      this.el.cityWalkPad.querySelectorAll('[data-citymove]').forEach((btn) => {
        const code = btn.dataset.citymove;
        const down = (e) => {
          e.preventDefault();
          btn.classList.add('active');
          this.city?.setVirtualKey(code, true);
          try { btn.setPointerCapture?.(e.pointerId); } catch (err) { /* noop */ }
        };
        const up = (e) => {
          e.preventDefault?.();
          btn.classList.remove('active');
          this.city?.setVirtualKey(code, false);
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', () => btn.classList.remove('active'));
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const cityOpen = !!(this.el.cityModal && !this.el.cityModal.classList.contains('hidden'));
      const netOpen = !!(this.el.netModal && !this.el.netModal.classList.contains('hidden'));
      const modalOpen = cityOpen || netOpen || !this.el.helpModal.classList.contains('hidden') || !this.el.recordsModal.classList.contains('hidden') ||
        !this.el.upgradeModal.classList.contains('hidden') || !this.el.settingsModal.classList.contains('hidden');
      if (cityOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          this.closeCityMap();
          this.audio.ui();
        } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          this.startFromCity();
        }
        return;
      }
      if (modalOpen) {
        if (netOpen) {
          if (e.code === 'Escape') {
            e.preventDefault();
            this.closeNet();
          }
          return;
        }
        // sliders y checkbox usan Enter/Espacio normal; solo cerramos con Escape o si no es control de formulario
        const tag = e.target && e.target.tagName;
        const isField = tag === 'INPUT' || tag === 'SELECT';
        if (e.code === 'Escape' || ((e.code === 'Enter' || e.code === 'Space') && !isField)) {
          this.el.helpModal.classList.add('hidden');
          this.el.recordsModal.classList.add('hidden');
          this.el.upgradeModal.classList.add('hidden');
          this.el.settingsModal.classList.add('hidden');
          this.audio.ui();
        }
        return;
      }
      const resultsOpen = this.game.state === 'finished' && !this.el.resultsModal.classList.contains('hidden');
      if (resultsOpen) {
        if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
          e.preventDefault();
          this.audio.unlock();
          this.audio.ui();
          this.resultsAction();
        }
        return;
      }
      if (this.game.state === 'menu') {
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          this.audio.unlock();
          this.audio.ui();
          this.game.startRace();
        } else if (e.code === 'ArrowLeft') { this.game.cycleRider(-1); }
        else if (e.code === 'ArrowRight') { this.game.cycleRider(1); }
        else if (e.code === 'ArrowUp') { this.game.cycleRoute(1); }
        else if (e.code === 'ArrowDown') { this.game.cycleRoute(-1); }
        else if (e.code === 'KeyH') { this.openHelp(); }
        else if (e.code === 'KeyR') { this.openRecords(); }
      }
    });
  }

  // ---------------------------------------------------------
  //  Menú / garaje
  // ---------------------------------------------------------
  renderRiderCard() {
    const g = this.game;
    const cfg = RIDERS[g.riderIndex];
    const size = RIDER_SIZES[cfg.size] || RIDER_SIZES.normal;
    const body = BODY_PROFILES[cfg.bodyType] || BODY_PROFILES.normal;
    const hp = size.hp + body.hp;
    const spd = size.speed * body.speed;
    const pwr = size.power * body.power;
    const bar = (x, max) => Math.round(Math.max(8, Math.min(100, (x / max) * 100)));
    const bodyLabel = cfg.bodyType === 'fat' ? 'GORDITO' : cfg.bodyType === 'thin' ? 'FLACO' : 'NORMAL';
    const stDef = PLAYER_STYLES[g.playerStyle] || PLAYER_STYLES.balanced;
    const tags = [
      `<span class="rider-tag ${cfg.size}">${size.label}</span>`,
      `<span class="rider-tag ${cfg.bodyType}">${bodyLabel}</span>`,
      `<span class="rider-tag">${cfg.gender === 'female' ? 'PILOTA' : 'PILOTO'}</span>`,
      cfg.team ? `<span class="rider-tag team">${cfg.team}</span>` : '',
      cfg.bigTeeth ? '<span class="rider-tag teeth">😁 MUELÓN</span>' : '',
      (cfg.camisilla || cfg.sleeveless) ? '<span class="rider-tag camisilla">👕 CAMISILLA</span>' : '',
      `<span class="rider-tag style-tag" style="--style-color:${stDef.color}" title="${stDef.desc}">${stDef.icon} ${stDef.name}</span>`,
    ].join('');
    this.el.riderCard.style.setProperty('--rider-color', hexCss(cfg.bikeColor || 0xffd23f));
    this.el.riderCard.innerHTML = `
      <div class="rider-name">${cfg.full}</div>
      <div class="rider-tags">${tags}</div>
      <div class="rider-bio">${cfg.bio || ''}</div>
      <div class="rider-stats">
        <div class="stat hp">AGUANTE ${hp}<div class="bar"><i style="width:${bar(hp, 145)}%"></i></div></div>
        <div class="stat spd">VELOCIDAD<div class="bar"><i style="width:${bar(spd, 1.14)}%"></i></div></div>
        <div class="stat pwr">FUERZA ${Math.round(pwr * 100)}<div class="bar"><i style="width:${bar(pwr, 1.34)}%"></i></div></div>
      </div>`;
    // selector rápido de los 41 pilotos
    if (this.el.riderQuick) {
      if (this.el.riderQuick.options.length !== RIDERS.length) {
        const groups = [];
        RIDERS.forEach((r, i) => {
          const team = r.team || 'OTROS PILOTOS';
          let grp = groups.find((x) => x.label === team);
          if (!grp) { grp = { label: team, items: [] }; groups.push(grp); }
          grp.items.push(`<option value="${i}">${r.full}</option>`);
        });
        this.el.riderQuick.innerHTML = groups.map((grp) =>
          `<optgroup label="${grp.label}">${grp.items.join('')}</optgroup>`
        ).join('');
      }
      this.el.riderQuick.value = String(g.riderIndex);
    }
    if (this.el.riderCount) this.el.riderCount.textContent = `${g.riderIndex + 1} / ${RIDERS.length}`;
    // paleta
    this.el.paletteRow.innerHTML = BIKE_PALETTES.map((p, i) => {
      const active = i === g.bikePalette ? ' active' : '';
      if (p.auto) return `<button class="pal-btn auto${active}" data-pal="${i}" title="Color original del piloto">AUTO</button>`;
      return `<button class="pal-btn${active}" data-pal="${i}" style="--c:${p.css}" title="${p.name}"></button>`;
    }).join('');
    this.el.paletteRow.querySelectorAll('[data-pal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.audio.unlock();
        g.selectPalette(Number(btn.dataset.pal));
      });
    });
  }

  renderBikeModels() {
    const g = this.game;
    const el = this.el.bikeModelRow;
    if (!el) return;
    el.innerHTML = BIKE_MODEL_INFO.map((m) => {
      const active = (g.bikeChoice || 'auto') === m.id ? ' active' : '';
      const dis = g.cup?.active ? ' disabled' : '';
      const tip = `${m.label}: ${m.desc || m.sub}${m.bonus ? ' · ' + m.bonus : ''}`;
      return `<button class="bike-btn${active}" data-bike="${m.id}" title="${tip}" data-bonus="${m.bonus || ''}"${dis}>${m.label}</button>`;
    }).join('');
    el.querySelectorAll('[data-bike]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.audio.unlock();
        if (!g.selectBikeModel(btn.dataset.bike)) g.audio.ui();
      });
    });
  }

  renderStyles() {
    const g = this.game;
    const el = this.el.styleRow;
    if (!el) return;
    el.innerHTML = Object.values(PLAYER_STYLES).map((st) => {
      const active = (g.playerStyle || 'balanced') === st.id ? ' active' : '';
      const dis = g.cup?.active ? ' disabled' : '';
      return `<button class="style-btn${active}" data-style="${st.id}" title="${st.desc} · ${st.bonus}" style="--style-color:${st.color}"${dis}><span>${st.icon}</span>${st.short}</button>`;
    }).join('');
  }

  renderNeon() {
    const g = this.game;
    const el = this.el.neonRow;
    if (!el) return;
    const cur = g.neonChoice || 'off';
    el.innerHTML = NEON_OPTIONS.map((n) => {
      const active = cur === n.id ? ' active' : '';
      const dis = g.cup?.active ? ' disabled' : '';
      const style = n.color != null ? `--nc:#${n.color.toString(16).padStart(6, '0')};` : '';
      const cls = n.id === 'off' ? ' off' : '';
      const label = n.id === 'off' ? '×' : '';
      return `<button class="neon-btn${cls}${active}" data-neon="${n.id}" title="Neón ${n.label}" style="${style}"${dis}>${label}</button>`;
    }).join('');
    const opt = NEON_OPTIONS.find((n) => n.id === cur) || NEON_OPTIONS[0];
    if (this.el.neonName) {
      this.el.neonName.textContent = opt.label;
      this.el.neonName.style.setProperty('--nc', opt.color != null ? '#' + opt.color.toString(16).padStart(6, '0') : '#9fb1d2');
    }
  }

  renderRouteTabs() {
    const g = this.game;
    this.el.routeTabs.innerHTML = ROUTES.map((r) => `
      <button class="route-tab${r.id === g.routeId ? ' active' : ''}" data-route="${r.id}">
        ${r.name}<small>${(r.length / 1000).toFixed(0)} km · ${r.sub}</small>
      </button>`).join('');
    this.el.routeTabs.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.audio.unlock();
        g.selectRoute(btn.dataset.route);
      });
    });
    const r = g.route;
    const best = g.records.best?.[r.id];
    const rec = best ? `MEJOR: <b>${formatTime(best.time)}</b> (${best.place}°)` : 'SIN MARCA TODAVÍA';
    const weather = r.rain ? 'LLUVIA' : r.night ? 'NOCHE' : r.weather === 'sunset' ? 'ATARDECER' : 'DÍA';
    this.el.routeInfo.innerHTML = `<b>${r.full}</b> · ${r.sub} · ${(r.length / 1000).toFixed(0)} km · ${weather} · <b>10-15 min</b><br>${r.desc}<br>Tráfico pesado y baches · ${rec}`;
  }

  renderDifficulties() {
    const g = this.game;
    this.el.diffRow.innerHTML = Object.entries(DIFFICULTIES).map(([id, d]) => `
      <button class="diff-btn${g.difficulty === id ? ' active' : ''}" data-diff="${id}">${d.label}</button>`).join('');
    this.el.diffRow.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.audio.unlock();
        g.setDifficulty(btn.dataset.diff);
      });
    });
    const descs = {
      facil: 'Rivales más lentos y La Tomba casi no aparece. Ideal para conocer las rutas.',
      normal: 'Carrera pareja, tráfico normal y La Tomba al acecho. La experiencia clásica.',
      duro: 'Rivales rapidísimos, más tráfico y La Tomba agresiva. Solo para cracks.',
    };
    if (this.el.diffDesc) this.el.diffDesc.textContent = descs[g.difficulty] || '';
  }

  renderCupMode() {
    const g = this.game;
    const cup = g.cup?.active ? g.cup : null;
    const elim = !!g.eliminationMode;
    const fuga = !!g.fugaMode;
    this.el.menu?.classList.toggle('cup-mode', !!g.cupMode);
    const menuWrap = this.el.menu?.querySelector('.menu-wrap');
    if (menuWrap) {
      menuWrap.classList.toggle('elim-mode', elim);
      menuWrap.classList.toggle('fuga-mode', fuga);
    }
    const mf = $('modeFriendly'), mc = $('modeCup'), me = $('modeElim'), mg = $('modeFuga');
    if (mf) mf.classList.toggle('active', !g.cupMode && !elim && !fuga);
    if (mc) mc.classList.toggle('active', !!g.cupMode);
    if (me) me.classList.toggle('active', elim);
    if (mg) mg.classList.toggle('active', fuga);
    const setDis = (el, dis) => { if (el) el.disabled = !!dis; };
    setDis($('riderPrev'), !!cup);
    setDis($('riderNext'), !!cup);
    setDis(this.el.riderQuick, !!cup);
    document.querySelectorAll('#routeTabs .route-tab').forEach((b) => setDis(b, !!g.cupMode));
    document.querySelectorAll('#diffRow .diff-btn').forEach((b) => setDis(b, !!cup));
    document.querySelectorAll('#bikeModelRow .bike-btn').forEach((b) => setDis(b, !!cup));
    document.querySelectorAll('#styleRow .style-btn').forEach((b) => setDis(b, !!cup));
    document.querySelectorAll('#neonRow .neon-btn').forEach((b) => setDis(b, !!cup));
    if (this.el.startBtn) {
      this.el.startBtn.innerHTML = cup
        ? `🏆 CONTINUAR COPA · FECHA ${cup.stage + 1}/${cup.totalStages || CUP_ROUTES.length} <small>ENTER</small>`
        : g.cupMode ? '🏆 ¡ARRANCÁ LA COPA! <small>ENTER</small>'
          : elim ? '💀 ¡ARRANCÁ LA ELIMINACIÓN! <small>ENTER</small>'
            : fuga ? '🚔 ¡ARRANCÁ LA FUGA! <small>ENTER</small>'
              : '🔥 ¡ARRIBA AL ASFALTO! <small>ENTER</small>';
    }
    if (!this.el.cupInfo) return;
    if (elim) {
      this.el.cupInfo.classList.remove('hidden');
      this.el.cupInfo.innerHTML = `
        <div class="cup-head">💀 ELIMINACIÓN CALLEJERA <span>CADA 30 s · 1 JUGADOR</span></div>
        <div class="cup-track">El último de la carrera vuela por los aires. Si quedás último en pie, ganás.</div>
        <div class="cup-note">Modo de a 1 jugador (sin pantalla dividida ni copa). No guarda récord de tiempo de la ruta.</div>`;
      return;
    }
    if (fuga) {
      this.el.cupInfo.classList.remove('hidden');
      this.el.cupInfo.innerHTML = `
        <div class="cup-head">🚔 FUGA CALLEJERA <span>3 VIDAS · 1 JUGADOR</span></div>
        <div class="cup-track">La Tomba te persigue desde la largada. Cada vez que te tire perdés una vida de fuga; si llegás a la meta con vidas, escapás y ganás +120 🪙.</div>
        <div class="cup-note">Modo de a 1 jugador (sin pantalla dividida, copa ni eliminación). No guarda récord de tiempo de la ruta.</div>`;
      return;
    }
    if (!g.cupMode) {
      this.el.cupInfo.classList.add('hidden');
      this.el.cupInfo.innerHTML = '';
      return;
    }
    this.el.cupInfo.classList.remove('hidden');
    if (cup) {
      const standings = cup.standings.slice().sort((a, b) => b.points - a.points || (a.isPlayer ? -1 : 1));
      const nextId = CUP_ROUTES[cup.stage + 1];
      const nextName = nextId ? (ROUTES.find((r) => r.id === nextId)?.name || nextId) : '¡FINAL!';
      this.el.cupInfo.innerHTML = `
        <div class="cup-head">🏆 COPA DEL BARRIO <span>FECHA ${cup.stage + 1}/${cup.totalStages || CUP_ROUTES.length}</span></div>
        <div class="cup-track">${g.route.name} · ${g.route.sub} · Próxima: ${nextName}</div>
        <div class="cup-standings">${standings.map((s, i) => `
          <div class="cup-st-row${s.isPlayer ? ' me' : ''}"><span class="cs-pos">${i + 1}</span><span class="cs-name">${s.name.split(' ')[0]}</span><b>${s.points}</b></div>`).join('')}</div>
        <button id="abandonCupBtn" class="ghost-btn cup-abandon">ABANDONAR COPA</button>`;
    } else {
      this.el.cupInfo.innerHTML = `
        <div class="cup-head">🏆 COPA DEL BARRIO <span>4 FECHAS</span></div>
        <div class="cup-track">${CUP_ROUTES.map((id) => ROUTES.find((r) => r.id === id)?.name || id).join(' → ')}</div>
        <div class="cup-note">Puntos por fecha: ${CUP_POINTS.join('-')} · El que más suma se lleva la copa. Elegí piloto y arrancá; durante la copa quedan fijos piloto, ruta y dificultad.</div>`;
    }
  }

  resultsAction() {
    this.game.autoActionAfterResults();
  }

  refreshMenu() {
    this.renderRiderCard();
    this.renderBikeModels();
    this.renderStyles();
    this.renderNeon();
    this.renderRouteTabs();
    this.renderDifficulties();
    this.renderCupMode();
    this.renderSplitSelect();
    this.renderMenuChallenges();
    this.syncMute();
    const rec = this.game.records;
    if (this.el.menuCoins) this.el.menuCoins.textContent = `🪙 ${rec.coins || 0} MONEDAS`;
    if (this.el.menuRank) {
      const info = this.game.getRankInfo?.(rec.xp || 0) || { level: 1, rank: 'Novato del Barrio', icon: '🛴', current: 0, need: 180, progress: 0 };
      this.el.menuRank.textContent = `${info.icon} ${info.rank.toUpperCase()} · NV ${info.level} · ${info.current}/${info.need} XP`;
      this.el.menuRank.title = `${info.current}/${info.need} XP para el siguiente nivel`;
      this.el.menuRank.style.setProperty('--xp', `${Math.max(0, Math.min(100, info.progress * 100)).toFixed(1)}%`);
    }
    if (this.el.menuBest) {
      const best = rec.best?.[this.game.routeId];
      this.el.menuBest.textContent = best ? `MEJOR EN LA RUTA: ${formatTime(best.time)} · ${best.place}°` : 'SIN VUELTAS TODAVÍA';
    }
    if (this.city && this.el.cityModal && !this.el.cityModal.classList.contains('hidden')) {
      this.city.setRecords(rec);
      this.city.setSelected(this.game.routeId);
      this.updateCityPanel(this.game.routeId);
    }
  }

  // ---------------------------------------------------------
  //  Pantalla dividida local (PC / Linux / Windows)
  // ---------------------------------------------------------
  renderSplitSelect() {
    const g = this.game;
    const touch = !!g.input?.touchDevice;
    const n = touch ? 1 : (g.localPlayersCount || 1);
    if (this.el.splitRow) this.el.splitRow.classList.toggle('hidden', touch);
    if (this.el.splitBtns) {
      this.el.splitBtns.querySelectorAll('[data-split]').forEach((b) => {
        const val = Number(b.dataset.split);
        b.classList.toggle('active', val === n);
        b.disabled = !!(g.cupMode || g.eliminationMode || g.fugaMode);
      });
    }
    const wrap = this.el.menu?.querySelector('.menu-wrap');
    if (wrap) wrap.classList.toggle('split-on', n > 1);
    if (this.el.splitInfo) {
      if (n <= 1) {
        this.el.splitInfo.classList.add('hidden');
        this.el.splitInfo.innerHTML = '';
      } else {
        this.el.splitInfo.classList.remove('hidden');
        const rows = LOCAL_CONTROLS.slice(0, n).map((c) =>
          `<span class="si-p" style="--pc:${c.color}" title="${c.keys}"><b>${c.label}</b> ${c.short || c.keys}</span>`).join('');
        this.el.splitInfo.innerHTML = `${rows}<span class="si-note">🎮 Mandos: cada mando conectado maneja un jugador (1° = P1, 2° = P2…). En Android se juega de a 1.</span>`;
      }
    }
    if (!g.cupMode && !g.eliminationMode && !g.fugaMode && this.el.startBtn) {
      this.el.startBtn.innerHTML = n > 1
        ? `🔥 ¡ARRIBA AL ASFALTO! · ${n} JUGADORES <small>ENTER</small>`
        : '🔥 ¡ARRIBA AL ASFALTO! <small>ENTER</small>';
    }
  }

  syncSplitMode(game) {
    const split = (game.localPlayers?.length || 1) > 1 && game.state !== 'menu';
    if (this._splitApplied === split) return;
    this._splitApplied = split;
    this.splitActive = split;
    this.splitAccum = 0;
    this._forceSplit = true;
    document.body.classList.toggle('split-race', split);
    if (this.el.splitHud) this.el.splitHud.classList.toggle('hidden', !split);
    const dmg = $('dmgLayer');
    if (dmg) dmg.style.display = split ? 'none' : '';
  }

  buildSplitHud(game) {
    if (!this.el.splitHud) return;
    const layout = getSplitLayout(this.game.localPlayers.length);
    this.el.splitHud.innerHTML = layout.map((r, i) => {
      const color = LOCAL_PLAYER_COLORS[i] || '#ffd23f';
      return `<div class="split-cell" data-split-cell="${i}" style="left:${(r.x * 100).toFixed(3)}%;top:${(r.y * 100).toFixed(3)}%;width:${(r.w * 100).toFixed(3)}%;height:${(r.h * 100).toFixed(3)}%;--pc:${color}">
        <div class="split-head"><span class="split-badge">P${i + 1}</span><span class="split-name"></span><span class="split-pos"></span></div>
        <div class="split-bars">
          <div class="split-bar hp"><i class="split-hp"></i><i class="split-shield"></i></div>
          <div class="split-bar nitro"><i class="split-nitro"></i></div>
        </div>
        <div class="split-foot"><span class="split-speed">0</span><span class="split-unit">KM/H</span><span class="split-weapon"></span><div class="split-prog"><i></i></div></div>
        <div class="split-alert"></div>
      </div>`;
    }).join('');
    this._splitCells = [...this.el.splitHud.querySelectorAll('[data-split-cell]')];
    this._splitRefs = this._splitCells.map((el) => ({
      el,
      name: el.querySelector('.split-name'),
      pos: el.querySelector('.split-pos'),
      hp: el.querySelector('.split-hp'),
      shield: el.querySelector('.split-shield'),
      nitro: el.querySelector('.split-nitro'),
      speed: el.querySelector('.split-speed'),
      weapon: el.querySelector('.split-weapon'),
      prog: el.querySelector('.split-prog i'),
      alert: el.querySelector('.split-alert'),
      cName: null, cPosKey: -1, cHpKey: -1, cHpBg: -1, cShieldKey: -1, cNitroKey: -1,
      cSpeed: -1, cWIcon: null, cWName: null, cWUses: null, cProgKey: -1, cAlertKey: null,
      cDead: null, cFinished: null, cCrashed: null, cBoosting: null, cFury: null,
    }));
    this._splitCount = layout.length;
  }

  updateSplitHUD(game) {
    if (!this.el.splitHud) return;
    const states = game.getLocalHudStates ? game.getLocalHudStates() : [];
    const n = states.length;
    if (n <= 1) return;
    if (this._splitCount !== n || !this._splitRefs || this._splitRefs.length !== n) this.buildSplitHud(game);
    const refs = this._splitRefs;
    for (let i = 0; i < Math.min(n, refs.length); i++) {
      const c = refs[i], st = states[i];
      if (!c || !st) continue;
      if (c.cName !== st.name) { c.cName = st.name; setText(c.name, st.name); }
      const posKey = (st.rank || 0) * 100 + (st.total || 0);
      if (c.cPosKey !== posKey) { c.cPosKey = posKey; setText(c.pos, `${st.rank}°/${st.total}`); }
      const hpPct = Math.max(0, Math.min(100, (st.hp / Math.max(1, st.maxHp)) * 100));
      const hpKey = Math.round(hpPct * 10);
      if (c.cHpKey !== hpKey) {
        c.cHpKey = hpKey;
        setWidth(c.hp, `${hpPct}%`);
      }
      const hpBg = hpPct > 55 ? 0 : hpPct > 28 ? 1 : 2;
      if (c.cHpBg !== hpBg) {
        c.cHpBg = hpBg;
        setBg(c.hp, hpBg === 0 ? 'linear-gradient(90deg,#49e37a,#a6f25a)' : hpBg === 1 ? 'linear-gradient(90deg,#ffd23f,#ffb347)' : 'linear-gradient(90deg,#ff5545,#ff8a5c)');
      }
      const shieldKey = Math.round(Math.max(0, Math.min(100, (st.shield / 35) * 100)) * 10);
      if (c.cShieldKey !== shieldKey) {
        c.cShieldKey = shieldKey;
        setWidth(c.shield, `${(st.shield / 35) * 100}%`);
      }
      const nitroKey = Math.round(Math.max(0, Math.min(100, st.boost)) * 10);
      if (c.cNitroKey !== nitroKey) {
        c.cNitroKey = nitroKey;
        setWidth(c.nitro, `${Math.max(0, Math.min(100, st.boost))}%`);
      }
      if (c.cSpeed !== st.speed) { c.cSpeed = st.speed; setText(c.speed, String(st.speed)); }
      if (c.cWIcon !== st.weaponIcon || c.cWName !== st.weaponName || c.cWUses !== st.uses) {
        c.cWIcon = st.weaponIcon; c.cWName = st.weaponName; c.cWUses = st.uses;
        setText(c.weapon, `${st.weaponIcon} ${st.weaponName}${Number.isFinite(st.uses) ? ' ×' + st.uses : ''}`);
      }
      const prog = Math.max(0, Math.min(100, (st.distance / Math.max(1, st.raceDistance)) * 100));
      const progKey = Math.round(prog * 10);
      if (c.cProgKey !== progKey) {
        c.cProgKey = progKey;
        setWidth(c.prog, `${prog.toFixed(1)}%`);
      }
      let alertKey;
      if (st.dead || st.eliminated) alertKey = '1';
      else if (st.finished) alertKey = '2|' + (st.finishPlace || 0);
      else if (st.crashed) alertKey = '3|' + Math.max(0, Math.round((st.crashTimer || 0) * 10));
      else if (st.airborne) alertKey = '4|' + Math.round((st.airTime || 0) * 10);
      else if (st.charging) alertKey = '5|' + Math.round((st.charge || 0) * 100);
      else if (st.drifting) alertKey = '6';
      else if (st.stun) alertKey = '7';
      else if (st.fury) alertKey = '8|' + Math.round((st.furyTimer || 0) * 10);
      else if (st.combo >= 2) alertKey = '9|' + st.combo;
      else if (st.boosting) alertKey = '10';
      else alertKey = '';
      if (c.cAlertKey !== alertKey) {
        c.cAlertKey = alertKey;
        let alert = '';
        if (st.dead || st.eliminated) alert = '☠ ELIMINADO';
        else if (st.finished) alert = `🏁 META ${st.finishPlace ? st.finishPlace + '°' : ''}`;
        else if (st.crashed) alert = `💥 CAÍDO ${Math.max(0, st.crashTimer).toFixed(1)}s`;
        else if (st.airborne) alert = `🛫 AIRE ${st.airTime.toFixed(1)}s`;
        else if (st.charging) alert = `👊 GOLPE ${Math.round((st.charge || 0) * 100)}%`;
        else if (st.drifting) alert = '🏎️ DERRAPE';
        else if (st.stun) alert = '⚡ ATURDIDO';
        else if (st.fury) alert = `🔥 FURIA ${st.furyTimer.toFixed(1)}s`;
        else if (st.combo >= 2) alert = `x${st.combo} RACHA`;
        else if (st.boosting) alert = '🔥 NITRO';
        setText(c.alert, alert);
        c.alert.classList.toggle('show', !!alert);
      }
      const deadFlag = !!(st.dead || st.eliminated);
      if (c.cDead !== deadFlag) { c.cDead = deadFlag; c.el.classList.toggle('dead', deadFlag); }
      const finFlag = !!st.finished;
      if (c.cFinished !== finFlag) { c.cFinished = finFlag; c.el.classList.toggle('finished', finFlag); }
      const crashFlag = !!st.crashed && !st.finished && !st.dead;
      if (c.cCrashed !== crashFlag) { c.cCrashed = crashFlag; c.el.classList.toggle('crashed', crashFlag); }
      const boostFlag = !!st.boosting;
      if (c.cBoosting !== boostFlag) { c.cBoosting = boostFlag; c.el.classList.toggle('boosting', boostFlag); }
      const furyFlag = !!st.fury;
      if (c.cFury !== furyFlag) { c.cFury = furyFlag; c.el.classList.toggle('fury', furyFlag); }
    }
  }

  // ---------------------------------------------------------
  //  Barrio 3D (mapa interactivo de las rutas)
  // ---------------------------------------------------------
  openCityMap() {
    if (!this.el.cityModal) return;
    const g = this.game;
    this.el.cityModal.classList.remove('hidden');
    if (!this.city) {
      this.city = new BarrioCity({
        canvas: this.el.cityCanvas,
        routes: ROUTES,
        lowQuality: !!g.lowQuality,
        onSelect: (id) => this.onCityPick(id),
        onHover: (id) => this.updateCityPanel(id || this.city?.selectedId || g.routeId),
        onModeChange: (mode) => this.syncCityMode(mode),
      });
    }
    this.city.setRecords(g.records);
    this.city.setSelected(g.routeId);
    this.syncCityMode(this.city.mode);
    this.updateCityPanel(g.routeId);
    this.city.open();
    this.audio.ui();
  }

  closeCityMap() {
    if (!this.el.cityModal || this.el.cityModal.classList.contains('hidden')) return;
    this.city?.close();
    this.el.cityModal.classList.add('hidden');
    this.el.cityModal.classList.remove('walking');
  }

  toggleCityWalk() {
    if (!this.city) return;
    this.city.setMode(this.city.mode === 'walk' ? 'orbit' : 'walk');
  }

  syncCityMode(mode) {
    const walking = mode === 'walk';
    this.el.cityModal?.classList.toggle('walking', walking);
    if (this.el.cityWalkBtn) this.el.cityWalkBtn.textContent = walking ? '🛰️ VISTA AÉREA' : '🚶 CAMINAR';
    if (this.el.cityModeTag) this.el.cityModeTag.textContent = walking ? '🚶 A PIE · WASD / FLECHAS' : '🛰️ VISTA AÉREA';
    if (this.el.cityHelp) this.el.cityHelp.textContent = walking
      ? 'Caminá con WASD o flechas (Shift = correr). Arrastrá para mirar y hacé clic en una torre para elegir barrio.'
      : 'Arrastrá para girar · rueda para zoom · clic en un barrio para elegirlo';
  }

  updateCityPanel(routeId) {
    if (!this.el.cityPanel) return;
    const g = this.game;
    const r = ROUTES.find((x) => x.id === routeId) || g.route;
    const best = g.records.best?.[r.id];
    const weather = r.rain ? 'LLUVIA' : r.night ? 'NOCHE' : r.weather === 'sunset' ? 'ATARDECER' : 'DÍA';
    const accent = '#' + (routeAccent(r) >>> 0).toString(16).padStart(6, '0').slice(-6);
    const isSel = r.id === g.routeId;
    const inCup = CUP_ROUTES.includes(r.id);
    const pick = isSel
      ? '<span class="pick">✔ ELEGIDA</span>'
      : g.cupMode ? '<span class="pick lock">🔒 COPA: RUTA FIJA</span>' : '<span>Clic para elegir</span>';
    this.el.cityPanel.innerHTML = `
      <div class="city-panel-title"><span class="city-dot" style="background:${accent}"></span>${r.full}</div>
      <div class="city-panel-sub">${r.sub} · ${(r.length / 1000).toFixed(1)} km · ${weather} · ${r.traffic} autos</div>
      <div class="city-panel-desc">${r.desc}</div>
      <div class="city-panel-meta">
        <span>🏆 ${best ? `${formatTime(best.time)} · ${best.place}°` : 'SIN MARCA'}</span>
        <span>🎯 ${DIFFICULTIES[g.difficulty].label}</span>
        ${inCup ? '<span>🏆 COPA</span>' : ''}
        ${pick}
      </div>`;
  }

  onCityPick(id) {
    const g = this.game;
    if (g.cupMode) {
      g.ui?.toast?.('COPA DEL BARRIO: la ruta está fija en esta fecha', 'info');
      this.city?.setSelected(g.routeId);
      this.updateCityPanel(g.routeId);
      return;
    }
    if (id !== g.routeId) g.selectRoute(id);
    this.city?.setSelected(g.routeId);
    this.updateCityPanel(g.routeId);
  }

  startFromCity() {
    const g = this.game;
    this.closeCityMap();
    g.audio.ui();
    g.startRace();
  }

  openUpgrades() {
    this.renderUpgrades();
    this.el.upgradeModal.classList.remove('hidden');
    this.audio.ui();
  }

  renderUpgrades() {
    const g = this.game;
    const rec = g.records;
    const coins = rec.coins || 0;
    const ups = rec.upgrades || {};
    const rows = Object.entries(UPGRADES).map(([id, def]) => {
      const lv = ups[id] || 0;
      const maxed = lv >= MAX_UPGRADE_LEVEL;
      const cost = maxed ? null : UPGRADE_COSTS[lv];
      const can = !maxed && coins >= cost;
      const pips = Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      return `<div class="upgrade-card" data-card="${id}">
        <span class="upg-icon">${def.icon}</span>
        <div class="upg-info">
          <div class="upg-name">${def.name} <small style="color:#ffd23f">Nv. ${lv}/${MAX_UPGRADE_LEVEL}</small></div>
          <div class="upg-desc">${def.desc}</div>
          <div class="upg-pips">${pips}</div>
          <div class="upg-effect">${def.effect(lv)}</div>
        </div>
        <button class="up-buy${maxed ? ' maxed' : ''}" data-up="${id}" ${can ? '' : 'disabled'}>
          ${maxed ? 'MÁXIMO' : `MEJORAR<small>🪙 ${cost}</small>`}
        </button>
      </div>`;
    }).join('');
    this.el.upgradeContent.innerHTML = `
      <div class="coins-row">🪙 <b>${coins}</b> MONEDAS DISPONIBLES · ganás monedas por puesto, KOs, golpes, armas, retos y monedas de ruta</div>
      <div class="upgrade-list">${rows}</div>`;
  }

  syncMute() {
    const muted = !!this.audio?.muted;
    if (this.el.muteBtn) this.el.muteBtn.textContent = muted ? '🔇 SONIDO: OFF' : '🔊 SONIDO: ON';
    if (this.el.pauseMuteBtn) this.el.pauseMuteBtn.textContent = muted ? '🔇 SONIDO: OFF' : '🔊 SONIDO: ON';
    const mt = $('muteToggle');
    if (mt) mt.checked = muted;
  }

  toggleMute() {
    const next = !this.audio.muted;
    this.game.setSetting('muted', next);
    this.syncMute();
  }

  onSettingChanged(key) {
    if (key === 'subtitles' && this.game.records.settings?.subtitles === false) this.clearSubtitle();
    if (key === 'muted') this.syncMute();
    if (key === 'autoAccel') this.syncTouchLayout();
  }

  clearSubtitle() {
    this.subQueue = [];
    this.subTimer = 0;
    this.subCurrent = '';
    this.el.subtitle.classList.add('hidden');
    this.el.subtitle.textContent = '';
  }

  applySettingsToControls() {
    const st = this.game.records.settings || {};
    const set = (id, valId, v) => {
      const inp = $(id), out = $(valId);
      const pct = Math.round((v ?? 0) * 100);
      if (inp) inp.value = String(pct);
      if (out) out.textContent = String(pct);
    };
    set('volMusic', 'volMusicVal', st.music);
    set('volSfx', 'volSfxVal', st.sfx);
    set('volVoice', 'volVoiceVal', st.voice);
    const subs = $('subsToggle');
    if (subs) subs.checked = st.subtitles !== false;
    const mt = $('muteToggle');
    if (mt) mt.checked = !!st.muted;
    const auto = $('autoAccelToggle');
    if (auto) auto.checked = st.autoAccel === true;
  }

  openSettings() {
    this.applySettingsToControls();
    this.el.settingsModal.classList.remove('hidden');
    this.audio.ui();
  }

  // ---------------------------------------------------------
  //  Carrera en red (Android: WiFi / LAN y Bluetooth)
  // ---------------------------------------------------------
  openNet() {
    if (this.game.state !== 'menu') return;
    const net = this.net || this.game.net;
    if (!net) return;
    this.net = net;
    if (net.transport) this.netTransport = net.transport;
    this.el.netModal?.classList.remove('hidden');
    this.renderNet();
    this.audio.ui();
  }

  closeNet() {
    const net = this.net || this.game.net;
    if (net && net.role && ['starting', 'listening', 'connecting', 'joining', 'lobby'].includes(net.phase)) {
      net.leave();
    }
    this.el.netModal?.classList.add('hidden');
    this.audio.ui();
  }

  handleNetAction(action, data = {}) {
    const net = this.net || this.game.net;
    if (!net) return;
    if (action === 'transport') {
      this.netTransport = data.value === 'bluetooth' ? 'bluetooth' : 'wifi';
      this.audio.ui();
      this.renderNet();
      return;
    }
    if (action === 'host') {
      if (this.netTransport === 'bluetooth') net.startBluetoothHost();
      else net.startWifiHost($('netHostPort')?.value);
      this.renderNet();
      return;
    }
    if (action === 'join-wifi') {
      const ip = $('netIpInput')?.value || '';
      const port = $('netJoinPort')?.value || $('netHostPort')?.value;
      net.joinWifi(ip, port);
      this.renderNet();
      return;
    }
    if (action === 'bt-perm') {
      net.requestBluetoothPermission();
      this.renderNet();
      return;
    }
    if (action === 'bt-refresh') {
      net.refreshBluetoothDevices();
      return;
    }
    if (action === 'join-bt') {
      net.joinBluetooth(data.address || '');
      this.renderNet();
      return;
    }
    if (action === 'start') {
      net.startHostRace();
      this.renderNet();
      return;
    }
    if (action === 'leave') {
      net.leave();
      this.renderNet();
      return;
    }
  }

  _netPlayersHtml(players, mySlot = -1) {
    if (!players || !players.length) return '<div class="net-empty">Sin jugadores todavía.</div>';
    return `<div class="net-players">${players.slice().sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0)).map((p) => {
      const prof = p.profile || p;
      const isHost = !!p.isHost || p.slot === 0;
      const isMe = p.slot === mySlot;
      const meta = isHost ? 'ANFITRIÓN' : isMe ? 'VOS' : 'LISTO';
      return `<div class="net-player${isHost ? ' host' : ''}${isMe ? ' me' : ''}"><span class="slot">${(p.slot ?? 0) + 1}</span><span>${escHtml(prof.full || prof.name || 'Piloto')}</span><span class="meta${isHost ? ' host' : isMe ? ' me' : ''}">${meta}</span></div>`;
    }).join('')}</div>`;
  }

  _netStatusHtml(net) {
    if (!net || !net.status) return '';
    return `<div class="net-status${net.error ? ' error' : ''}">${escHtml(net.status)}</div>`;
  }

  renderNet() {
    const net = this.net || this.game.net;
    const body = this.el.netBody;
    if (!net || !body) return;
    const g = this.game;
    const native = net.hasNative();
    const phase = net.phase || 'idle';
    const role = net.role;
    const transport = net.transport === 'bluetooth' ? 'bluetooth' : 'wifi';
    const trLabel = transport === 'bluetooth' ? 'BLUETOOTH' : 'WIFI / LAN';
    const statusHtml = this._netStatusHtml(net);

    // --- Sala como anfitrión ---
    if (role === 'host' && ['starting', 'listening', 'lobby', 'racing'].includes(phase)) {
      const players = net.players || [];
      const joined = net.joinedClients ? net.joinedClients() : Math.max(0, players.length - 1);
      let infoHtml = '';
      if (transport === 'wifi') {
        const addr = net.ip ? `${net.ip}:${net.port}` : 'Abriendo sala…';
        infoHtml = `
          <div class="net-ip">${escHtml(addr)}</div>
          <div class="net-hint">En el otro teléfono (misma WiFi): <b>EN RED → 📶 WiFi → UNIRSE</b> y escribí esta IP y puerto ${net.port}.</div>`;
      } else {
        const bt = net.bluetoothInfo();
        infoHtml = `
          <div class="net-ip">📱 ${escHtml(bt.name || 'Sala Bluetooth abierta')}</div>
          <div class="net-hint">Emparejá los equipos en Ajustes Bluetooth. En el otro teléfono: <b>EN RED → 🔵 Bluetooth → elegir este dispositivo</b>.</div>`;
      }
      const route = g.route;
      const blocked = !!(g.cupMode || g.eliminationMode || g.fugaMode);
      const canStart = net.canStartHost ? net.canStartHost() : joined >= 1;
      const startLabel = blocked
        ? 'SALÍ DE COPA / ELIMINACIÓN PARA CORRER EN RED'
        : joined < 1 ? 'ESPERANDO JUGADORES…' : `🏁 INICIAR CARRERA EN RED (${joined + 1} HUMANOS)`;
      body.innerHTML = `
        ${statusHtml}
        <div class="net-card">
          <h3>📡 SALA ${trLabel} ABIERTA</h3>
          ${infoHtml}
          <div class="net-route">${escHtml(route.name)} · ${escHtml(DIFFICULTIES[g.difficulty]?.label || g.difficulty)} · ${Math.max(0, 5 - joined)} rivales del barrio</div>
        </div>
        <div class="net-card">
          <h3>JUGADORES EN LA SALA (${players.length}/4)</h3>
          ${this._netPlayersHtml(players, -1)}
          ${joined < 1 ? '<div class="net-empty">Compartí tu IP o emparejá el Bluetooth y esperá que se una al menos 1 jugador.</div>' : ''}
          ${blocked ? '<div class="net-warn">En red solo se corre Carrera Rápida: salí de Copa del Barrio, Eliminación o Fuga para iniciar.</div>' : ''}
          <div class="net-host-actions">
            <button class="big-btn" data-net="start" ${canStart ? '' : 'disabled'}>${startLabel}</button>
            <button class="net-btn ghost" data-net="leave">🚪 CERRAR SALA</button>
          </div>
          <div class="net-hint">La ruta y dificultad elegidas en el garaje se usan para esta carrera. En red se corre sin mejoras del taller y sin La Tomba.</div>
        </div>`;
      return;
    }

    // --- Conectándose / sala como cliente ---
    if (role === 'client' && ['connecting', 'joining', 'lobby', 'racing'].includes(phase)) {
      const lobby = net.lobby;
      const players = lobby?.players || [];
      let routeLine = '';
      if (lobby) {
        const r = ROUTES.find((x) => x.id === lobby.routeId);
        const diff = DIFFICULTIES[lobby.difficulty]?.label || lobby.difficulty || '';
        routeLine = `<div class="net-route">${escHtml(r ? r.name : (lobby.routeId || ''))} · ${escHtml(diff)}</div>`;
      }
      const lobbyHtml = lobby ? `
        <div class="net-card">
          <h3>SALA DE ${escHtml(net.hostName || lobby.hostName || 'ANFITRIÓN')}</h3>
          ${routeLine}
          ${this._netPlayersHtml(players, net.mySlot)}
          <div class="net-hint">Esperando que el anfitrión inicie la carrera… El anfitrión elige ruta y dificultad en su garaje.</div>
        </div>` : '';
      body.innerHTML = `
        ${statusHtml}
        ${phase === 'racing' ? '<div class="net-card"><h3>🏁 CARRERA EN CURSO</h3><div class="net-hint">Cerrá esta ventana para volver a la pista.</div></div>' : lobbyHtml}
        <div class="net-host-actions">
          <button class="net-btn ghost" data-net="leave">🚪 SALIR DE LA SALA</button>
        </div>`;
      return;
    }

    // --- Pantalla inicial: elegir transporte / crear / unirse ---
    const t = this.netTransport === 'bluetooth' ? 'bluetooth' : 'wifi';
    let content = '';
    if (!native) {
      content += `<div class="net-warn">📵 En <b>PC / Linux / Windows</b> el multijugador por WiFi/Bluetooth está disponible en la <b>app de Android</b>. En PC podés jugar de a 2–4 jugadores en <b>PANTALLA DIVIDIDA</b> local. En Android, tocá <b>EN RED</b> para abrir una sala por la misma WiFi o por Bluetooth.</div>`;
    }
    content += statusHtml;
    content += `
      <div class="net-tabs">
        <button class="net-tab${t === 'wifi' ? ' active' : ''}" data-net="transport" data-value="wifi">📶 WIFI / LAN</button>
        <button class="net-tab${t === 'bluetooth' ? ' active' : ''}" data-net="transport" data-value="bluetooth">🔵 BLUETOOTH</button>
      </div>`;

    if (t === 'wifi') {
      content += `
        <div class="net-card">
          <h3>📡 CREAR SALA (ANFITRIÓN)</h3>
          <p>Tu teléfono abre la sala y corre la carrera. Los demás se conectan con la IP que aparece en pantalla, en la misma red WiFi.</p>
          <div class="net-row">
            <input id="netHostPort" class="net-input port" type="number" min="1024" max="65535" value="${Number(net.port) || NET_PORT_DEFAULT}" aria-label="Puerto WiFi" ${native ? '' : 'disabled'}>
            <button class="net-btn cyan" data-net="host" ${native ? '' : 'disabled'}>📡 ABRIR SALA WIFI</button>
          </div>
          <div class="net-hint">Si la red bloquea la conexión, probá con Bluetooth o con la zona WiFi del celular.</div>
        </div>
        <div class="net-card">
          <h3>🔗 UNIRSE A UNA SALA</h3>
          <p>Escribí la IP y el puerto que muestra el anfitrión en su pantalla.</p>
          <div class="net-row">
            <input id="netIpInput" class="net-input" type="text" inputmode="decimal" placeholder="192.168.1.50" aria-label="IP del anfitrión" ${native ? '' : 'disabled'}>
            <input id="netJoinPort" class="net-input port" type="number" min="1024" max="65535" value="${NET_PORT_DEFAULT}" aria-label="Puerto" ${native ? '' : 'disabled'}>
          </div>
          <div class="net-row" style="margin-top:7px">
            <button class="net-btn" data-net="join-wifi" ${native ? '' : 'disabled'}>🔗 UNIRSE A LA SALA</button>
          </div>
        </div>`;
    } else {
      const bt = net.bluetoothInfo();
      let btExtra = '';
      if (bt.native && !bt.hasPerm) {
        btExtra += `<div class="net-warn">🔐 Falta el permiso de Bluetooth. Tocá el botón para pedirlo y aceptá el diálogo de Android.</div>
          <button class="net-btn cyan" data-net="bt-perm" style="margin-bottom:7px">🔐 PEDIR PERMISO BLUETOOTH</button>`;
      } else if (bt.native && !bt.enabled) {
        btExtra += `<div class="net-warn">🔵 Bluetooth está apagado. Activalo en Ajustes del teléfono y tocá Actualizar.</div>`;
      }
      const devHtml = net.btDevices?.length
        ? net.btDevices.map((d) => `<div class="net-device"><div><b>${escHtml(d.name || 'Dispositivo')}</b><small>${escHtml(d.address || '')}</small></div><button class="net-btn" data-net="join-bt" data-address="${escHtml(d.address || '')}" ${bt.hasPerm && bt.enabled ? '' : 'disabled'}>UNIRSE</button></div>`).join('')
        : `<div class="net-empty">${escHtml(net.btDevicesError || 'Tocá ACTUALIZAR para ver los dispositivos Bluetooth emparejados.')}</div>`;
      content += `
        <div class="net-card">
          <h3>🔵 CREAR SALA (ANFITRIÓN)</h3>
          <p>Emparejá los teléfonos en <b>Ajustes → Bluetooth</b>. El otro equipo se une desde su lista de dispositivos emparejados.</p>
          ${btExtra}
          <div class="net-row">
            <button class="net-btn cyan" data-net="host" ${native && bt.hasPerm && bt.enabled ? '' : 'disabled'}>🔵 ABRIR SALA BLUETOOTH</button>
            <button class="net-btn ghost" data-net="bt-refresh" ${native ? '' : 'disabled'}>🔄 ACTUALIZAR DISPOSITIVOS</button>
          </div>
        </div>
        <div class="net-card">
          <h3>🔗 UNIRSE POR BLUETOOTH</h3>
          <p>Dispositivos emparejados cerca. El anfitrión debe tener la sala Bluetooth abierta.</p>
          ${devHtml}
        </div>`;
    }
    content += `<div class="net-hint">Hasta 4 pilotos humanos en la carrera (anfitrión + 3 invitados). Los demás son rivales del barrio.</div>`;
    body.innerHTML = content;
  }

  // ---------------------------------------------------------
  //  Transiciones de estado
  // ---------------------------------------------------------
  onRaceStart() {
    this.closeCityMap?.();
    this.syncSplitMode(this.game);
    this.isRacing = true;
    this.subQueue = [];
    this.subTimer = 0;
    this.subCurrent = '';
    this.el.menu.classList.add('hidden');
    this.el.pauseModal.classList.add('hidden');
    this.el.resultsModal.classList.add('hidden');
    this.el.helpModal.classList.add('hidden');
    this.el.recordsModal.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.netModal?.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.crashBanner.classList.add('hidden');
    this.el.subtitle.classList.add('hidden');
    this.el.toastLayer.innerHTML = '';
    if (this.el.hudHeat) { this.el.hudHeat.classList.add('hidden'); this.el.hudHeat.classList.remove('active'); }
    this.el.hudElim?.classList.add('hidden');
    this.el.hudFuga?.classList.add('hidden');
    this.el.speedFx?.classList.remove('fast', 'boost');
    this.el.comboTag?.classList.add('hidden');
    this.el.draftHint?.classList.add('hidden');
    this.el.furyTag?.classList.add('hidden');
    this.el.challengeHud?.classList.add('hidden');
    this.el.driftTag?.classList.add('hidden');
    this.el.airTag?.classList.add('hidden');
    this.el.progressWrap?.classList.remove('flash');
    this._lastChallengeKey = '';
    this._clearEventBanner();
    document.body.classList.remove('fury', 'final-sprint');
    document.body.classList.add('racing');
    this._forceHud = true;
    this.hudAccum = 1;
    this.boardAccum = 1;
    this.progressAccum = 1;
  }

  onMenu() {
    this.closeCityMap?.();
    this.syncSplitMode(this.game);
    this.isRacing = false;
    this.subQueue = [];
    this.subTimer = 0;
    this.subCurrent = '';
    this.el.hud.classList.add('hidden');
    this.el.menu.classList.remove('hidden');
    this.el.pauseModal.classList.add('hidden');
    this.el.resultsModal.classList.add('hidden');
    this.el.helpModal.classList.add('hidden');
    this.el.recordsModal.classList.add('hidden');
    this.el.settingsModal.classList.add('hidden');
    this.el.netModal?.classList.add('hidden');
    this.el.countdown.classList.add('hidden');
    this.el.crashBanner.classList.add('hidden');
    this.el.subtitle.classList.add('hidden');
    this.el.toastLayer.innerHTML = '';
    this.el.speedFx?.classList.remove('fast', 'boost');
    this.el.comboTag?.classList.add('hidden');
    this.el.draftHint?.classList.add('hidden');
    this.el.furyTag?.classList.add('hidden');
    this.el.challengeHud?.classList.add('hidden');
    this.el.driftTag?.classList.add('hidden');
    this.el.airTag?.classList.add('hidden');
    this.el.hudElim?.classList.add('hidden');
    this.el.hudFuga?.classList.add('hidden');
    clearTimeout(this._lightsTimer);
    this.el.startLights?.classList.add('hidden');
    this.el.startLights?.classList.remove('go');
    this.el.progressWrap?.classList.remove('flash');
    this._clearEventBanner();
    document.body.classList.remove('racing', 'fury', 'final-sprint');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.refreshMenu();
  }

  setCountdown(n) {
    const el = this.el.countdown;
    if (!el) return;
    clearTimeout(this._countdownTimer);
    const lights = this.el.startLights || $('startLights');
    if (lights) {
      clearTimeout(this._lightsTimer);
      const racing = this.game.state === 'countdown' || this.game.state === 'race';
      lights.classList.remove('go');
      if (!racing) {
        lights.classList.add('hidden');
      } else {
        lights.classList.remove('hidden');
        const lit = n > 0 ? Math.max(1, 4 - n) : 3;
        lights.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < lit));
        if (n <= 0) {
          lights.classList.add('go');
          lights.querySelectorAll('i').forEach((d) => d.classList.add('on'));
          this._lightsTimer = setTimeout(() => lights.classList.add('hidden'), 800);
        }
      }
    }
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    if (n > 0) {
      el.textContent = String(n);
      el.classList.remove('hidden');
    } else {
      el.textContent = '¡YA!';
      el.classList.remove('hidden');
      this._countdownTimer = setTimeout(() => el.classList.add('hidden'), 700);
    }
  }

  setPaused(paused) {
    this.el.pauseModal.classList.toggle('hidden', !paused);
    if (paused) {
      const g = this.game;
      const h = g.hudState;
      if (this.el.pauseInfo) {
        const best = g.records.best?.[g.routeId];
        this.el.pauseInfo.innerHTML = `
          <div class="pi-cell"><span>RUTA</span><b>${h.route.name}${g.cup?.active ? ' · C' + (g.cup.stage + 1) + '/4' : ''}</b></div>
          <div class="pi-cell"><span>POSICIÓN</span><b>${h.rank}° / ${h.total}</b></div>
          <div class="pi-cell"><span>TIEMPO</span><b>${formatTime(g.raceTime)}</b></div>
          <div class="pi-cell"><span>FALTAN</span><b>${formatDistance(h.raceDistance - h.distance)}</b></div>
          <div class="pi-cell"><span>MONEDAS</span><b>🪙 ${g.records.coins || 0}</b></div>
          <div class="pi-cell"><span>MEJOR RUTA</span><b>${best ? formatTime(best.time) : '—'}</b></div>`;
      }
      this.syncMute();
      this.audio.ui();
    } else {
      document.body.classList.add('racing');
    }
  }

  showResults(res) {
    this.lastResults = res;
    this.el.resultsModal.classList.remove('hidden');
    const modal = this.el.resultsModal.querySelector('.modal');
    const cup = res.cup || null;
    if (modal) {
      modal.classList.remove('place-1', 'place-2', 'place-3');
      const podiumPlace = res.eliminated ? 0 : (cup?.complete ? (cup.champion ? 1 : 2) : res.place);
      if (podiumPlace >= 1 && podiumPlace <= 3) modal.classList.add(`place-${podiumPlace}`);
    }
    this.el.countdown.classList.add('hidden');
    this.el.speedFx?.classList.remove('fast', 'boost');
    this.el.comboTag?.classList.add('hidden');
    this.el.draftHint?.classList.add('hidden');
    this.el.furyTag?.classList.add('hidden');
    this.el.challengeHud?.classList.add('hidden');
    this.el.driftTag?.classList.add('hidden');
    this.el.progressWrap?.classList.remove('flash');
    this._clearEventBanner();
    document.body.classList.remove('racing', 'fury', 'final-sprint');
    let title = res.place === 1 ? '🥇 ¡PRIMER PUESTO!' : res.place === 2 ? '🥈 ¡SEGUNDO PUESTO!' : res.place === 3 ? '🥉 ¡TERCER PUESTO!' : `PUESTO ${res.place}°`;
    let kicker = res.place === 1 ? '¡CAMPEÓN DE LA CARRERA!' : 'META';
    if (res.eliminated) {
      title = '☠️ ELIMINADO';
      kicker = 'TE MATARON · FUERA DE CARRERA';
    } else if (cup?.complete) {
      title = cup.champion ? '¡CAMPEÓN DE LA COPA!' : 'COPA TERMINADA';
      kicker = `COPA DEL BARRIO · ${cup.totalStages} FECHAS`;
    } else if (cup) {
      kicker = `COPA DEL BARRIO · FECHA ${cup.stage + 1}/${cup.totalStages}`;
    }
    if (res.elimination && !res.eliminated) {
      title = '👑 ¡ÚLTIMO EN PIE!';
      kicker = 'ELIMINACIÓN CALLEJERA · GANASTE';
    } else if (res.elimination && res.eliminated) {
      kicker = 'ELIMINACIÓN CALLEJERA · QUEDASTE FUERA';
    }
    if (res.fuga) {
      if (res.eliminated) {
        title = res.fugaArrested ? '🚔 ¡ESPOSADO!' : '☠️ ELIMINADO';
        kicker = res.fugaArrested ? 'FUGA CALLEJERA · LA TOMBA TE ATRAPÓ' : 'FUGA CALLEJERA · CAÍSTE EN CARRERA';
      } else {
        title = '🚔 ¡ESCAPASTE!';
        kicker = 'FUGA CALLEJERA · TE PERDIERON';
      }
    }
    if (res.net) kicker = `${kicker} · 📡 RED ${res.netTransport === 'bluetooth' ? 'BLUETOOTH' : 'WIFI'}`;
    $('resultsTitle').textContent = title;
    $('resultsKicker').textContent = kicker;
    $('resultsSub').innerHTML = `${res.rider} · ${res.route} · ${res.difficulty}${res.newRecord ? ' · <b style="color:#ffd23f">¡NUEVO RÉCORD!</b>' : ''}${res.coinsEarned ? `<br><b style="color:#ffd23f">+${res.coinsEarned} 🪙</b> ganadas · total ${res.coinsTotal} 🪙${res.rutaCoins ? ` <span style="color:#ffe28a">(incluye +${res.rutaCoins} 🪙 de ${res.coinPickups || 0} monedas en ruta)</span>` : ''}` : ''}${res.comboMax || res.nearMisses || res.jumps || res.nitroPads || res.rams || res.perfectStarts ? `<br><span style="color:#9fe7ff">RACHA MÁX x${res.comboMax || 0} · ROCES ${res.nearMisses || 0}${res.furyCount ? ` · 🔥 FURIA x${res.furyCount}` : ''}${res.jumps ? ` · 🛫 SALTOS ${res.jumps} · MEJOR AIRE ${(res.bestAir || 0).toFixed(1)} m` : ''}${res.nitroPads ? ` · ⚡ PLACAS ${res.nitroPads}` : ''}${res.rams ? ` · 💥 EMBESTIDAS ${res.rams}` : ''}${res.perfectStarts ? ' · 🟢 LARGADA PERFECTA' : ''}</span>` : ''}${res.elimination ? `<br><span style="color:#ffb37a">💀 ELIMINACIÓN CALLEJERA · ${res.eliminated ? 'QUEDASTE FUERA' : 'ÚLTIMO EN PIE'} · ${res.elimCount || 0} ELIMINADOS</span>` : ''}${res.fuga ? `<br><span style="color:#9fc7ff">🚔 FUGA CALLEJERA · ${res.eliminated ? `LA TOMBA TE ATRAPÓ${res.fugaArrested ? ' · ESPOSADO' : ''}` : `ESCAPASTE CON ${res.fugaLives || 0} VIDA${(res.fugaLives || 0) === 1 ? '' : 'S'} · +${res.fugaBonus || 0} 🪙`}</span>` : ''}${res.nemesis ? `<br><span style="color:${res.nemesis.beaten ? '#ffe28a' : '#ff9d8b'}">👑 ${res.nemesis.beaten ? `NÉMESIS VENCIDO: ${res.nemesis.name} · +${res.nemesisBonus} 🪙 · +${res.nemesisXp} XP` : `EL NÉMESIS ${res.nemesis.name} TE GANÓ`}</span>` : ''}`;
    const rr = this.el.resultsRank || $('resultsRank');
    if (rr) {
      if (res.xpGained) {
        rr.classList.remove('hidden');
        const pct = Math.max(0, Math.min(100, (Number(res.xpProgress) || 0) * 100));
        rr.innerHTML = `
          <div class="rr-head"><span>${res.rankIcon || '🎖️'} ${String(res.rankName || 'Novato del Barrio').toUpperCase()} · NIVEL ${res.levelAfter || 1}</span><b>+${res.xpGained} XP</b></div>
          <div class="rr-bar"><i style="width:${pct.toFixed(1)}%"></i></div>
          <div class="rr-sub">${res.xpCurrent || 0}/${res.xpNeed || 180} XP para el siguiente nivel${res.levelBonus ? ` · <b>+${res.levelBonus} 🪙 por subir de nivel</b>` : ''}${res.levelAfter > res.levelBefore ? ` · <b>¡SUBISTE AL NIVEL ${res.levelAfter}!</b>` : ''}</div>`;
      } else {
        rr.classList.add('hidden');
        rr.innerHTML = '';
      }
    }
    $('resultsStats').innerHTML = `
      <div class="res-stat"><b>${formatTime(res.time)}</b><span>TIEMPO</span></div>
      <div class="res-stat"><b>${res.kos}</b><span>KOs</span></div>
      <div class="res-stat"><b>${res.hits}</b><span>GOLPES</span></div>
      <div class="res-stat"><b>${res.jumps || 0}</b><span>🛫 SALTOS</span></div>
      <div class="res-stat"><b>${res.topSpeed}</b><span>KM/H MÁX</span></div>`;
    const rch = $('resultsChallenges');
    if (rch) {
      const list = res.challenges || [];
      rch.innerHTML = list.length ? list.map((c) => {
        const cls = c.done ? 'done' : c.failed ? 'failed' : '';
        const st = c.done ? `✅ +${c.reward} 🪙` : c.failed ? '✖ FALLÓ' : `${c.progress || 0}/${c.target}`;
        return `<div class="res-ch ${cls}"><span class="rc-ic">${c.icon}</span><span class="rc-txt">${c.label}</span><span class="rc-state">${st}</span></div>`;
      }).join('') : '';
    }
    $('resultsBoard').innerHTML = (res.board || []).slice(0, 6).map((row) => `
      <div class="res-row${row.isPlayer ? ' me' : ''}${row.localIdx > 0 ? ' local' : ''}${row.dead ? ' dead' : ''}">
        <span class="rp">${row.dead ? '☠' : row.place + '°'}</span>
        <span class="rn">${row.localIdx > 0 ? `P${row.localIdx + 1} · ` : ''}${row.name}</span>
        <span class="rt">${row.time ? formatTime(row.time) : '—'}</span>
      </div>`).join('');
    const rc = $('resultsCup');
    if (rc) {
      if (cup) {
        rc.classList.remove('hidden');
        const rows = cup.standings.map((s, i) => `
          <div class="cup-res-row${s.isPlayer ? ' me' : ''}">
            <span>${i + 1}°</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${s.name}</span><b>${s.points} pts</b>
          </div>`).join('');
        rc.innerHTML = `
          <div class="cup-res-head">🏆 COPA DEL BARRIO · FECHA ${cup.stage + 1}/${cup.totalStages} · +${cup.points} PTS${cup.complete ? ' · FINAL' : ''}</div>
          <div class="cup-res-grid">${rows}</div>
          ${cup.complete
            ? `<div class="cup-res-final">${cup.champion ? '🥇 ¡SOS EL CAMPEÓN DE LA COPA!' : '🥈 Campeón: ' + cup.championName}</div>`
            : `<div class="cup-res-final" style="color:#9fe7ff">Próxima fecha: ${cup.nextRoute}</div>`}`;
      } else {
        rc.classList.add('hidden');
        rc.innerHTML = '';
      }
    }
    const retry = $('retryBtn');
    if (retry) {
      retry.innerHTML = res.net
        ? '🏁 VOLVER AL GARAJE <small>ENTER</small>'
        : cup
          ? (cup.complete ? '🔄 NUEVA COPA <small>ENTER</small>' : '➡ SIGUIENTE FECHA <small>ENTER</small>')
          : '🔁 CORRER OTRA VEZ <small>ENTER</small>';
    }
  }

  refreshRecords() {
    return this.game.records;
  }

  openHelp() {
    const keys = KEY_HELP.map(([k, label]) => `<div class="help-key"><kbd>${k}</kbd><span>${label}</span></div>`).join('');
    $('helpContent').innerHTML = `
      <p style="margin:0 0 6px">Llegá primero a la meta en la moto, pero acá <b>se vale todo</b>: repartí golpes, agarrá armas y esquivá el tráfico.</p>
      <div class="help-grid">${keys}</div>
      <div class="help-tip"><b>ARMAS · 21 OBJETOS:</b> pasá por encima de los brillantes para agarrarlos. 🪵 Palo, ⛓️ Cadena, 🔨 Martillo, 🪖 Casco (escudo), 🩴 Chancla, 🥒 Pepino, 📣 Bocina (área), 🍗 Presa de Pavo (cura vida), 🧯 Extintor (área + frena), 🪑 Silla, ⚡ Taser (aturde), 🥓 Mortadela, 🧱 Ladrillo, 🐟 Pescado (frena), 🍳 Sartén, 🚿 Manguera (área + frena), 🧹 Rastrillo (frena), 🥖 Bolillo, 🎈 Globo (área + frena), 💣 Bomba (aturde en área) y 🍌 Plátano (resbala y frena).</div>
      <div class="help-tip"><b>NITRO:</b> con ESPACIO o el botón 🔥 acelerás al máximo; se recarga solo. La bocina/pepo de guerra de la tecla F empuja a los rivales cercanos.</div>
      <div class="help-tip"><b>💥 GOLPES MÁS REALES:</b> cada impacto sacude la moto y al piloto con retroceso, rebote, chispas y polvillo; al recibir un golpe sentís flash rojo, sacudida de cámara y perdés el control un instante. El comentarista suelta frases como <b>“¡Me desfrangullaste el Anuel doble A!”</b>, <b>“¡Me mataste gonorrea!”</b>, <b>“¡No me vas a dejar tan desfrangullao!”</b>, <b>“¡Me florecieron el Anastasio!”</b>, <b>“¡Me dejaste desfrangullao!”</b> y <b>“¡Me desfrangullaste el sin esquinas!”</b>.</div>
      <div class="help-tip"><b>GOLPE CARGADO:</b> mantené Q/E (o el botón 👊) para cargar el golpe; al soltar pega mucho más duro y, si la carga es suficiente, <b>desmonta al rival</b>. Los grandotes y gorditos aguantan más; los chiquitos y flacos salen volando más fácil, pero su moto corre y acelera un poco más.</div>
      <div class="help-tip"><b>OJO:</b> con un par de golpes o un objeto muy duro (palo, martillo, silla, sartén, ladrillo) te tiran de la moto; si te tiran al piso volvés en un par de segundos, pero <b>si te matan (vida en 0) quedás fuera y no te levantás más</b>. Si agarrás el casco te protege el siguiente golpe. En la ruta nocturna caen rayos...</div>
      <div class="help-tip"><b>RUTAS LARGAS (10-15 MIN):</b> las carreras duran 41-55 km, divididas en <b>4 tramos</b>; cada tramo superado te da +10 monedas y un empujón de nitro. Cuidado con el tráfico pesado y los <b>baches</b>: los hondos te hacen volar de la moto y los superficiales te merman la velocidad. Esquivarlos también hace la diferencia.</div>
      <div class="help-tip"><b>🔥 FURIA CALLEJERA:</b> si armás una racha de <b>x4</b>, entrás en FURIA durante 7 segundos: +35% de daño, +6% velocidad máxima, más recarga de nitro y llama dorada. Golpeá seguido para mantenerla.</div>
      <div class="help-tip"><b>🎯 RETOS DEL BARRIO:</b> cada carrera trae 3 retos (combate, habilidad y meta) con recompensa en monedas. Progresan en el HUD y se cobran al cruzar la meta; también los ves en el menú y en resultados.</div>
      <div class="help-tip"><b>🪙 MONEDAS, SPRINT Y NITRO:</b> juntá las <b>monedas doradas</b> en líneas y arcos sobre la ruta: cada una suma +2 🪙 al premio final y +2 de nitro (el HUD muestra el contador). Al 92% de la ruta se dispara el <b>🔥 SPRINT FINAL</b>: +25 de nitro, aviso en pantalla y los rivales aprietan el acelerador. En el Taller podés mejorar también el <b>🔥 Nitro</b> (+12% recarga y -5% gasto por nivel).</div>
      <div class="help-tip"><b>👥 PANTALLA DIVIDIDA (PC / Linux / Windows):</b> en el menú, en <b>PANTALLA DIVIDIDA</b>, elegí <b>2, 3 o 4 jugadores</b> (la moto acelera con <b>W</b>/<b>↑</b>/<b>I</b>/<b>NUMPAD 8</b>). <b>P1:</b> W A S D · Q/E golpe · ESPACIO nitro · F bocina. <b>P2:</b> flechas · , y . golpe · SHIFT DER nitro · / bocina. <b>P3:</b> I/K acelerar-frenar, J/L girar · U/O golpe · Y nitro · H bocina. <b>P4:</b> NUMPAD 8/5/4/6 · 7/9 golpe · 0 nitro · + bocina. También podés conectar <b>mandos</b>: cada mando maneja un jugador en orden (1° = P1, 2° = P2…). La carrera termina cuando todos los jugadores locales cruzan la meta o quedan eliminados.</div>
      <div class="help-tip"><b>🚔 FUGA CALLEJERA:</b> modo de 1 jugador. La Tomba te persigue desde la largada con 3 estrellas de calor y tenés <b>3 vidas de fuga</b> (HUD <b>🚔 FUGA · 3/3</b>). Cada vez que La Tomba te hace caer perdés una vida; si te quedás sin vidas quedás <b>esposado</b> y fuera de carrera. Si la tumbás, vuelve a aparecer a los pocos segundos; si la dejás atrás, te vuelve a encontrar. Si llegás a la meta con vidas de fuga, <b>escapás</b> y ganás <b>+120 🪙</b> y XP extra. No se combina con copa, eliminación ni pantalla dividida y no guarda récord de tiempo.</div>
      <div class="help-tip"><b>💀 ELIMINACIÓN CALLEJERA:</b> modo de 1 jugador. Cada <b>30 segundos</b> el corredor que va <b>último</b> sale despedido de la moto y queda fuera; el contador aparece en el HUD (💀 ELIMINA). Si sos el <b>último en pie</b> ganás la prueba; si quedás último, quedás eliminado. No guarda récord de tiempo de la ruta y no se combina con copa ni pantalla dividida.</div>
      <div class="help-tip"><b>🏍️ MOTOS CON STATS PROPIAS:</b> elegí tu moto en el garaje y mirá su bonus (pasá el mouse por cada botón). <b>AUTO</b> usa stats neutras; <b>🏎️ Deportiva:</b> +5% velocidad, +2% aceleración, -2% giro; <b>🤖 Futurista:</b> +20% recarga de nitro, -2% velocidad; <b>🏍️ SV650:</b> +12% giro, +8% aceleración, -4% velocidad; <b>🛵 Crucero:</b> +18 vida, +10% aguante, -5% velocidad; <b>⚙️ Chopper:</b> +9% velocidad punta, -10% giro. Se aplican a todos los jugadores locales en pantalla dividida.</div>
      <div class="help-tip"><b>🔦 NEÓN BAJO LA MOTO:</b> en el garaje elegí el color de la luz neón que brilla bajo tu moto (OFF, CIAN, ROJO, VERDE, VIOLETA, ORO o ROSA). Queda guardada, se pule con el nitro/FURIA y se aplica a todos los jugadores locales en pantalla dividida.</div>
      <div class="help-tip"><b>🎭 ESTILOS DE PILOTO:</b> en el garaje elegí tu estilo (se aplica también a todos los jugadores locales en pantalla dividida). <b>⚖️ Equilibrado:</b> base. <b>💨 Velocista:</b> +15% recarga de nitro y +5% punta con nitro. <b>👊 Matón:</b> +12% daño, +8% aguante y -8% daño recibido. <b>🛫 Acróbata:</b> +15% altura en rampas, +25% nitro al aterrizar y más control en el aire.</div>
      <div class="help-tip"><b>🟢 LARGADA PERFECTA Y 💥 EMBESTIDA:</b> en la cuenta regresiva esperá y acelerá en el <b>último ~0.7 s</b> antes del ¡YA! (cuando se encienden las tres luces rojas): si no aceleraste antes, arrancás con <b>+30 de nitro y turbo automático</b>. Si acelerás desde el principio, largada normal. Además, si chocás a un rival <b>con el nitro encendido</b> y le sacás más de ~6 m/s, lo <b>embestís</b>: daño extra, tambaque, chispas y avance del reto de embestidas.</div>
      <div class="help-tip"><b>⚡ PLACAS DE NITRO:</b> las almohadillas azules con flechas que brillan sobre el carril te dan un <b>impulso automático de nitro</b> durante ~1 segundo, +34 de nitro y un empujón de velocidad. Sirven para encadenar con rampas, adelantar o escapar de La Tomba; también avanza el reto de placas de nitro.</div>
      <div class="help-tip"><b>🛫 RAMPA, SALTO Y TRUCO AÉREO:</b> en la ruta aparecen <b>rampas amarillas con flechas</b> y balizas. Pasá por encima a buena velocidad para <b>volar</b>: mientras estás en el aire <b>saltás baches y autos</b>, tenés menos control y al aterrizar limpio ganás <b>+NITRO</b>, XP extra y avanza el reto de saltos. Mientras volás, <b>mantené NITRO</b> para girar 360°: si completás el <b>truco aéreo</b> antes de aterrizar ganás <b>+18 de nitro extra</b> y avanza el reto de trucos aéreos. El HUD muestra 🛫 ¡EN EL AIRE! con el tiempo y el progreso 🎪 %.</div>
      <div class="help-tip"><b>📡 CARRERA EN RED (ANDROID):</b> en el menú tocá <b>EN RED</b>. Podés crear una sala por <b>WiFi/LAN</b> (el anfitrión muestra su IP y puerto; los demás se unen desde la misma red) o por <b>Bluetooth</b> (emparejá los teléfonos en Ajustes Bluetooth y unite al dispositivo del anfitrión). Hasta <b>4 pilotos humanos</b> en la carrera; el resto son rivales del barrio. En red se corre Carrera Rápida sin mejoras del taller ni La Tomba, y el anfitrión simula la carrera y envía el estado a los invitados.</div>
      <div class="help-tip"><b>🗺️ BARRIO 3D:</b> en el menú abrí <b>BARRIO 3D</b> para ver los 8 barrios como una ciudad: cada distrito tiene torres deterministas (más altas en las rutas más largas), calles con autos, árboles, río y montañas. Hacé clic en un barrio para elegirlo, arrastrá para girar y usá la rueda para zoom. Con <b>🚶 CAMINAR</b> podés recorrer las calles a pie con WASD o flechas (Shift para correr), arrastrando para mirar y con el D-pad en pantalla táctil.</div>
      <div class="help-tip"><b>👑 NÉMESIS Y GARAJE:</b> en cada carrera hay un <b>NÉMESIS</b> (el rival más fuerte, marcado con ★ en la pista): si lo tumbás o terminás delante de él ganás <b>+120 🪙 y +80 XP</b>. En el garaje podés elegir tu <b>modelo de moto</b> entre 5 modelos GLB + AUTO, y en Ajustes activar <b>auto-acelerar</b>.</div>
      <div class="help-tip"><b>🏎️ DERRAPE Y RANGO:</b> frená y doblá fuerte a más de 65 km/h para <b>derrapar</b>: mantenés mejor la velocidad, inclinás más la moto, sumás nitro y avanza el reto de derrape. Cada carrera te da <b>XP</b> para subir de rango (Novato → Callejero → Matón → Pistolero → Leyenda → Rey del Asfalto) con monedas extra por nivel.</div>
      <div class="help-tip" style="opacity:.78"><b>CRÉDITOS 3D:</b> motos de Poly by Google, Paul Spooner y jeremy vía Poly Pizza (CC BY 4.0); pilotos Quaternius (CC0).</div>
      <div class="help-tip"><b>MANDO:</b> RT acelerar, LT frenar, stick manejar, X/B golpear izquierda/derecha, A nitro, Y bocina.</div>`;
    this.el.helpModal.classList.remove('hidden');
    this.audio.ui();
  }

  openRecords() {
    const rec = this.game.records;
    const rank = this.game.getRankInfo?.(rec.xp || 0) || { level: 1, rank: 'Novato del Barrio', icon: '🛴', current: 0, need: 180 };
    const bestRows = ROUTES.map((r) => {
      const b = rec.best?.[r.id];
      return `<div class="record-row"><span>${r.name}</span><b>${b ? `${formatTime(b.time)} · ${b.place}°` : '—'}</b></div>`;
    }).join('');
    const riderRows = Object.entries(rec.riderWins || {})
      .sort((a, b) => b[1] - a[1])
      .map(([id, n]) => {
        const rd = RIDERS.find((x) => x.id === id);
        return `<div class="record-row"><span>${rd ? rd.full : id}</span><b>${n} victoria${n > 1 ? 's' : ''}</b></div>`;
      }).join('') || '<div class="record-row"><span>Sin victorias todavía</span><b>—</b></div>';
    $('recordsContent').innerHTML = `
      <div class="record-total">
        <div class="res-stat"><b>${rec.races || 0}</b><span>CARRERAS</span></div>
        <div class="res-stat"><b>${rec.wins || 0}</b><span>VICTORIAS</span></div>
        <div class="res-stat"><b>${rec.kos || 0}</b><span>KOs TOTALES</span></div>
      </div>
      <div class="coins-row">${rank.icon} <b>${rank.rank.toUpperCase()} · NIVEL ${rank.level}</b> · ${rank.current}/${rank.need} XP · XP TOTAL ${rec.xp || 0}</div>
      <div class="coins-row">🪙 <b>${rec.coins || 0}</b> MONEDAS EN EL BOLSILLO · 🏆 ${rec.cups || 0} COPA${(rec.cups || 0) === 1 ? '' : 'S'} GANADA${(rec.cups || 0) === 1 ? '' : 'S'} · 👑 ${rec.nemesisWins || 0} NÉMESIS VENCIDO${(rec.nemesisWins || 0) === 1 ? '' : 'S'} · ✅ ${rec.challengesDone || 0} RETO${(rec.challengesDone || 0) === 1 ? '' : 'S'} · mejoras: ⚙️ ${rec.upgrades?.engine || 0}/5 · 🛡️ ${rec.upgrades?.armor || 0}/5 · 💪 ${rec.upgrades?.weapon || 0}/5 · 🔥 ${rec.upgrades?.nitro || 0}/5</div>
      <h3 style="margin:4px 0 4px;color:#ffd23f;font-size:12px;letter-spacing:1px">MEJORES TIEMPOS</h3>${bestRows}
      <h3 style="margin:10px 0 4px;color:#ffd23f;font-size:12px;letter-spacing:1px">VICTORIAS POR PILOTO</h3>${riderRows}`;
    this.el.recordsModal.classList.remove('hidden');
    this.audio.ui();
  }

  // ---------------------------------------------------------
  //  Avisos / subtítulos / flashes
  // ---------------------------------------------------------
  eventBanner(text, kind = 'gold', duration = 1700) {
    const el = this.el.eventBanner;
    if (!el) return;
    this.lastEvent = { text, kind, at: this.game.time };
    this._eventQueue.push({ text, kind, duration });
    if (!this._eventBusy) this._showNextEvent();
  }

  _showNextEvent() {
    const el = this.el.eventBanner;
    if (!el || !this._eventQueue.length) { this._eventBusy = false; return; }
    const ev = this._eventQueue.shift();
    this._eventBusy = true;
    el.classList.remove('hidden', 'gold', 'cyan', 'fury', 'danger');
    el.classList.add(ev.kind || 'gold');
    el.textContent = ev.text;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(this._eventTimer);
    this._eventTimer = setTimeout(() => {
      if (this._eventQueue.length) this._showNextEvent();
      else { this._eventBusy = false; el.classList.add('hidden'); }
    }, ev.duration || 1700);
  }

  _clearEventBanner() {
    this._eventQueue = [];
    this._eventBusy = false;
    clearTimeout(this._eventTimer);
    this.el.eventBanner?.classList.add('hidden');
  }

  renderMenuChallenges() {
    const el = this.el.menuChallenges;
    if (!el) return;
    const list = this.game.challenges || [];
    el.innerHTML = list.map((c) => `
      <div class="mc-item" title="${c.label}">
        <span class="mc-ic">${c.icon}</span>
        <div class="mc-body"><b>${c.label}</b><small>RETO · +${c.reward} 🪙</small></div>
      </div>`).join('');
  }

  toast(text, kind = 'info') {
    if (this.lastToast && this.lastToast.text === text && (this.game.time - this.lastToast.at) < 1.2) return;
    this.lastToast = { text, kind, at: this.game.time };
    const layer = this.el.toastLayer;
    if (!layer) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    layer.appendChild(el);
    while (layer.children.length > 4) layer.firstChild.remove();
    const timer = setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
    }, 2300);
    this._toastTimers.push(timer);
    if (this._toastTimers.length > 12) this._toastTimers.shift();
  }

  onVoiceSay(text) {
    if (!this.isRacing || !text) return;
    if (this.game.records.settings?.subtitles === false) return;
    const clean = String(text).trim();
    if (!clean) return;
    if (this.subQueue[this.subQueue.length - 1] === clean) return;
    this.subQueue.push(clean);
    if (this.subQueue.length > 5) this.subQueue.shift();
  }

  hurtFlash(power = 1) {
    this.hurtCount++;
    const el = $('hurtFlash');
    if (!el) return;
    const p = Math.max(0.55, Math.min(1.35, Number(power) || 1));
    const alpha = Math.min(0.9, 0.48 + p * 0.28);
    el.style.setProperty('--hurt-alpha', alpha.toFixed(2));
    el.classList.add('active');
    clearTimeout(this._hurtTimer);
    this._hurtTimer = setTimeout(() => el.classList.remove('active'), 150 + Math.min(220, p * 110));
  }

  hitMarker() {
    const el = $('hitMarker');
    if (!el) return;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  lightningFlash() {
    const el = $('lightningFlash');
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  // ---------------------------------------------------------
  //  Bucle de UI
  // ---------------------------------------------------------
  update(dt, game) {
    this.syncSplitMode(game);
    if (this.splitActive) {
      this.splitAccum += dt;
      if (this._forceSplit || this.splitAccum >= 0.05) {
        this._forceSplit = false;
        this.splitAccum = 0;
        this.updateSplitHUD(game);
      }
    }
    // subtítulos encolados
    if (this.isRacing) {
      if (game.records.settings?.subtitles === false) {
        if (!this.el.subtitle.classList.contains('hidden')) this.clearSubtitle();
      } else {
        if (this.subTimer > 0) {
          this.subTimer -= dt;
          if (this.subTimer <= 0) this.el.subtitle.classList.add('hidden');
        }
        if (this.subTimer <= 0.15 && this.subQueue.length) {
          const text = this.subQueue.shift();
          this.subCurrent = text;
          this.lastSubtitle = text;
          this.el.subtitle.textContent = text;
          this.el.subtitle.classList.remove('hidden');
          this.subTimer = 2.5;
        }
      }
    }
    if (game.state === 'menu' || game.state === 'paused') return;
    this.hudAccum += dt;
    if (this.hudAccum >= 0.05 || this._forceHud) {
      this.hudAccum = 0;
      this._forceHud = false;
      this.updateHUD(game);
    }
    this.boardAccum += dt;
    if (this.boardAccum >= 0.18) {
      this.boardAccum = 0;
      this.updateLeaderboard(game);
    }
    this.progressAccum += dt;
    if (this.progressAccum >= 0.1) {
      this.progressAccum = 0;
      this.updateProgress(game);
    }
  }

  updateHUD(game) {
    const h = game.hudState;
    this.hudState = h;
    if (h.state === 'menu' || h.state === 'paused') return;
    const p = game.player;
    if (this._hudSpeedVal !== h.speed) {
      this._hudSpeedVal = h.speed;
      setText(this.el.speedNum, String(h.speed));
    }
    if (this._hudRankVal !== h.rank || this._hudTotalVal !== h.total) {
      this._hudRankVal = h.rank;
      this._hudTotalVal = h.total;
      setText(this.el.hudPos, `${h.rank}°/${h.total}`);
    }
    const heat = game.heat || 0;
    const copActive = !!(game.cop && game.cop.active && !game.cop.crashed);
    const copAlive = !!(game.cop && game.cop.active);
    if (this.el.hudHeat) {
      const heatOn = heat > 0 || copAlive;
      this.el.hudHeat.classList.toggle('hidden', !heatOn);
      this.el.hudHeat.classList.toggle('active', copActive);
      if (this._hudHeatVal !== heat || this._hudHeatCop !== copActive || this._hudHeatAlive !== copAlive) {
        this._hudHeatVal = heat;
        this._hudHeatCop = copActive;
        this._hudHeatAlive = copAlive;
        if (heatOn) {
          setText(this.el.hudHeat, copActive
            ? `🚨 TOMBA · ${'★'.repeat(Math.max(1, heat))}`
            : `🚨 ${heat} AVISO${heat > 1 ? 'S' : ''}`);
        }
      }
    }
    const tenths = Math.max(0, Math.round(game.raceTime * 10));
    if (this._hudTimeTenths !== tenths) {
      this._hudTimeTenths = tenths;
      const mins = Math.floor(tenths / 600);
      const secs = (tenths - mins * 600) / 10;
      setText(this.el.hudTime, `${mins}:${secs < 10 ? '0' : ''}${secs.toFixed(1)}`);
    }
    if (this.el.hudElim) {
      const showElim = !!h.elimination && (h.state === 'race' || h.state === 'countdown');
      const urgent = showElim && h.state === 'race' && (h.elimTimer || 0) <= 5;
      this.el.hudElim.classList.toggle('hidden', !showElim);
      this.el.hudElim.classList.toggle('urgent', urgent);
      if (showElim) {
        const sec = Math.max(0, Math.round(h.elimTimer || 0));
        if (this._hudElimSec !== sec) { this._hudElimSec = sec; setText(this.el.hudElim, `💀 ELIMINA ${sec}s`); }
      }
    }
    if (this.el.hudFuga) {
      const showFuga = !!h.fuga && (h.state === 'race' || h.state === 'countdown');
      this.el.hudFuga.classList.toggle('hidden', !showFuga);
      if (showFuga) {
        const lives = Math.max(0, h.fugaLives || 0);
        if (this._hudFugaLives !== lives) { this._hudFugaLives = lives; setText(this.el.hudFuga, `🚔 FUGA · ${lives}/3`); }
      }
    }
    const tramo = h.tramo || 1;
    const finalSprintKey = h.finalSprint ? 1 : 0;
    if (this._hudRouteId !== h.route.id || this._hudRouteDiff !== game.difficulty ||
        this._hudRouteTramo !== tramo || this._hudRouteSprint !== finalSprintKey) {
      this._hudRouteId = h.route.id;
      this._hudRouteDiff = game.difficulty;
      this._hudRouteTramo = tramo;
      this._hudRouteSprint = finalSprintKey;
      setText(this.el.hudRoute, `${h.route.name} · ${DIFFICULTIES[game.difficulty].label} · T${tramo}/4${h.finalSprint ? ' · 🔥 SPRINT' : ''}`);
    }
    if (this.el.hudNet) {
      const showNet = !!game.netMode && (h.state === 'race' || h.state === 'countdown' || h.state === 'finished');
      this.el.hudNet.classList.toggle('hidden', !showNet);
      if (showNet) {
        const trKey = (game.net?.transport === 'bluetooth' ? 1 : 0) | (game.netMode === 'host' ? 2 : 0);
        if (this._hudNetKey !== trKey) {
          this._hudNetKey = trKey;
          setText(this.el.hudNet, `📡 ${trKey & 1 ? 'BT' : 'WiFi'}${trKey & 2 ? ' · HOST' : ''}`);
        }
      }
    }
    if (this.el.hudCoins && this._hudCoinsVal !== (h.rutaCoins || 0)) {
      this._hudCoinsVal = h.rutaCoins || 0;
      setText(this.el.hudCoins, `🪙 ${h.rutaCoins || 0}`);
    }
    const finalSprintOn = h.state === 'race' && !!h.finalSprint;
    if (this._lastFinalSprint !== finalSprintOn) { this._lastFinalSprint = finalSprintOn; document.body.classList.toggle('final-sprint', finalSprintOn); }
    const hpRatio = Math.max(0, Math.min(1, h.hp / h.maxHp));
    const hpTenths = Math.round(hpRatio * 1000);
    if (this._hudHpTenths !== hpTenths) {
      this._hudHpTenths = hpTenths;
      setWidth(this.el.hpFill, (hpRatio * 100).toFixed(1) + '%');
      this.el.hpFill.classList.toggle('critical', hpRatio > 0 && hpRatio < 0.3);
    }
    this.el.progressWrap?.classList.toggle('flash', (h.splitFlash || 0) > 0);
    const hpCeil = Math.ceil(h.hp);
    if (this._hudHpCeil !== hpCeil) {
      this._hudHpCeil = hpCeil;
      setText(this.el.hpText, String(hpCeil));
    }
    const shieldRatio = Math.max(0, Math.min(1, h.shield / 35));
    const shieldTenths = Math.round(shieldRatio * 1000);
    if (this._hudShieldTenths !== shieldTenths) {
      this._hudShieldTenths = shieldTenths;
      setWidth(this.el.shieldFill, (shieldRatio * 100).toFixed(1) + '%');
    }
    const boostClamped = Math.max(0, Math.min(100, h.boost));
    const boostTenths = Math.round(boostClamped * 10);
    if (this._hudBoostTenths !== boostTenths) {
      this._hudBoostTenths = boostTenths;
      setWidth(this.el.nitroFill, boostClamped.toFixed(1) + '%');
    }
    if (h.weapon !== this._hudWeaponRef) {
      this._hudWeaponRef = h.weapon;
      setText(this.el.weaponIcon, h.weapon.icon || '👊');
      setText(this.el.weaponName, (h.weapon.name || 'Puños').toUpperCase());
    }
    if (h.uses !== this._hudWeaponUses) {
      this._hudWeaponUses = h.uses;
      setText(this.el.weaponUses, Number.isFinite(h.uses) ? `${h.uses} USOS` : 'SIEMPRE');
    }
    if (this.el.chargeMeter) {
      const charging = !!h.attackCharging;
      const charge = h.attackCharge || 0;
      const chargePct = Math.round(charge * 100);
      const heavy = charging && charge >= 0.55;
      this.el.chargeMeter.classList.toggle('active', charging);
      this.el.chargeMeter.classList.toggle('heavy', heavy);
      if (this._hudChargePct !== chargePct || this._hudChargeCharging !== charging || this._hudChargeHeavy !== heavy) {
        this._hudChargePct = chargePct;
        this._hudChargeCharging = charging;
        this._hudChargeHeavy = heavy;
        setWidth(this.el.chargeFill, chargePct + '%');
        setText(this.el.chargePct, chargePct + '%');
        setText(this.el.chargeLabel, !charging
          ? 'GOLPE · MANTENÉ'
          : charge >= 0.55 ? '¡GOLPE DEMOLEDOR!' : 'CARGANDO GOLPE…');
      }
    }
    const remaining = Math.max(0, h.raceDistance - h.distance);
    const remainingKey = remaining > 0.5 ? Math.round(remaining) : 0;
    if (this._hudRemainingKey !== remainingKey) {
      this._hudRemainingKey = remainingKey;
      setText(this.el.distLeft, remaining > 0.5 ? `FALTAN ${formatDistance(remaining)}` : '¡META!');
    }
    // barra de derrape / nitro visual en velocidad
    if (p) {
      setColor(this.el.speedNum, p.boosting ? '#66e5ff' : h.crashed ? '#ff7766' : '#ffd23f');
      const speedBoost = !!p.boosting && !h.crashed;
    const speedFast = !p.boosting && h.speed > 125 && !h.crashed;
    if (this.el.speedFx) {
      this.el.speedFx.classList.toggle('boost', speedBoost);
      this.el.speedFx.classList.toggle('fast', speedFast);
    }
      if (this.el.speedometer && this._hudSpeedometerVal !== h.speed) {
        this._hudSpeedometerVal = h.speed;
        this.el.speedometer.style.setProperty('--speed', Math.min(1, h.speed / 240).toFixed(3));
      }
    }
    // racha de combate y furia callejera
    const fury = h.state === 'race' && !!h.fury && (h.furyTimer || 0) > 0;
    if (this._lastFury !== fury) { this._lastFury = fury; document.body.classList.toggle('fury', fury); }
    if (this.el.furyTag) this.el.furyTag.classList.toggle('hidden', !fury);
    if (this.el.furyTag && fury) {
      const fTenths = Math.round(Math.max(0, h.furyTimer) * 10);
      if (this._hudFuryTenths !== fTenths) {
        this._hudFuryTenths = fTenths;
        if (this.el.furyTime) setText(this.el.furyTime, `${Math.max(0, h.furyTimer).toFixed(1)}s`);
      }
      const fBar = Math.round(Math.max(0, Math.min(100, (h.furyTimer / 7) * 100)) * 10);
      if (this.el.furyBar && this._hudFuryBar !== fBar) {
        this._hudFuryBar = fBar;
        this.el.furyBar.style.width = `${Math.max(0, Math.min(100, (h.furyTimer / 7) * 100)).toFixed(1)}%`;
      }
    }
    if (this.el.comboTag) {
      const combo = game.combo || 0;
      const comboOn = h.state === 'race' && combo >= 2 && (game.comboTimer || 0) > 0;
      this.el.comboTag.classList.toggle('hidden', !comboOn);
      if (comboOn) {
        if (combo !== this._hudComboVal || fury !== this._hudComboFury) {
          this._hudComboVal = combo;
          this._hudComboFury = fury;
          setText(this.el.comboTag, fury ? `🔥 x${combo} FURIA` : `x${combo} RACHA CALLEJERA`);
        }
        this.el.comboTag.classList.toggle('fury', fury);
      } else {
        this.el.comboTag.classList.remove('fury');
        this._hudComboVal = -1;
        this._hudComboFury = false;
      }
    }
    // derrape
    if (this.el.driftTag) {
      const drifting = h.state === 'race' && !!h.drifting && (h.driftTime || 0) > 0.05;
      this.el.driftTag.classList.toggle('hidden', !drifting);
      if (drifting && this.el.driftTime) {
        const dTenths = Math.round((h.driftTime || 0) * 10);
        if (this._hudDriftTenths !== dTenths) {
          this._hudDriftTenths = dTenths;
          setText(this.el.driftTime, `${(h.driftTime || 0).toFixed(1)}s`);
        }
      }
    }
    if (this.el.airTag) {
      const flying = h.state === 'race' && !!h.airborne;
      this.el.airTag.classList.toggle('hidden', !flying);
      if (flying && this.el.airTime) {
        const aTenths = Math.round((h.airTime || 0) * 10);
        if (this._hudAirTenths !== aTenths) {
          this._hudAirTenths = aTenths;
          setText(this.el.airTime, `${(h.airTime || 0).toFixed(1)}s`);
        }
      }
    }
    // retos del barrio en carrera
    if (this.el.challengeHud) {
      const list = game.challenges || [];
      if (list.length) {
        const nem = h.nemesis;
        let chalChanged = this._chalLen !== list.length;
        this._chalLen = list.length;
        const nemName = nem ? nem.name : null;
        const nemRank = nem ? nem.rank : 0;
        const nemBeaten = nem ? !!nem.beaten : false;
        if (this._chalNemName !== nemName || this._chalNemRank !== nemRank || this._chalNemBeaten !== nemBeaten) {
          this._chalNemName = nemName;
          this._chalNemRank = nemRank;
          this._chalNemBeaten = nemBeaten;
          chalChanged = true;
        }
        const snaps = this._chalSnap || (this._chalSnap = []);
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const prog = Math.min(c.target, Math.floor(c.progress || 0));
          const sn = snaps[i] || (snaps[i] = {});
          if (sn.id !== c.id || sn.prog !== prog || sn.done !== !!c.done || sn.failed !== !!c.failed ||
              sn.icon !== c.icon || sn.label !== c.label || sn.target !== c.target) {
            sn.id = c.id; sn.prog = prog; sn.done = !!c.done; sn.failed = !!c.failed;
            sn.icon = c.icon; sn.label = c.label; sn.target = c.target;
            chalChanged = true;
          }
        }
        if (chalChanged) {
          const nemRow = nem ? `
          <div class="nemesis-row${nem.beaten ? ' done' : ''}">
            <span class="ch-ic">👑</span>
            <span class="ch-txt">NÉMESIS: ${nem.name}</span>
            <span class="ch-prog">${nem.beaten ? 'VENCIDO' : `${nem.rank}°`}</span>
          </div>` : '';
          const html = nemRow + list.map((c) => `
          <div class="challenge-row${c.done ? ' done' : ''}${c.failed ? ' failed' : ''}">
            <span class="ch-ic">${c.icon}</span>
            <span class="ch-txt">${c.label}</span>
            <span class="ch-prog">${c.done ? '✅' : c.failed ? '✖' : `${Math.min(c.target, Math.floor(c.progress || 0))}/${c.target}`}</span>
          </div>`).join('');
          this.el.challengeHud.innerHTML = html;
        }
      }
      this.el.challengeHud.classList.toggle('hidden', !((h.state === 'race' || h.state === 'countdown') && list.length));
    }
    // rebufo / honda
    if (this.el.draftHint) {
      const sling = (game.slingshot || 0) > 0;
      const draft = !!game.drafting;
      const showDraft = h.state === 'race' && !h.crashed && (sling || draft);
      this.el.draftHint.classList.toggle('hidden', !showDraft);
      if (showDraft) {
        this.el.draftHint.classList.toggle('sling', sling);
        const label = sling ? 1 : 0;
        if (this._hudDraftLabel !== label) {
          this._hudDraftLabel = label;
          setText(this.el.draftText, sling ? '🚀 ¡HONDA!' : '💨 REBUFO');
        }
        const pct = sling
          ? Math.min(100, ((game.slingshot || 0) / 1.8) * 100)
          : Math.min(100, ((game.draftTime || 0) / 0.55) * 100);
        const pctKey = Math.round(pct);
        if (this.el.draftBar && this._hudDraftPct !== pctKey) {
          this._hudDraftPct = pctKey;
          setWidth(this.el.draftBar, pctKey + '%');
        }
      } else {
        this.el.draftHint.classList.remove('sling');
        this._hudDraftLabel = -1;
        this._hudDraftPct = -1;
      }
    }
    // banner de caída / eliminado
    if (this.el.crashBanner) {
      const showCrash = !!h.crashed;
      this.el.crashBanner.classList.toggle('hidden', !showCrash);
      if (showCrash) {
        const deadNow = !!h.dead;
        if (this._hudCrashDead !== deadNow) {
          this._hudCrashDead = deadNow;
          if (deadNow) {
            if (this.el.crashMsg) setText(this.el.crashMsg, '☠️ ELIMINADO · QUEDÁS FUERA');
            setText(this.el.crashTimer, '');
            if (this.el.crashUnit) setText(this.el.crashUnit, '');
          } else {
            if (this.el.crashMsg) setText(this.el.crashMsg, '¡CAÍDO! VOLVÉS EN');
            if (this.el.crashUnit) setText(this.el.crashUnit, 's');
          }
        }
        if (!deadNow) {
          const t = Math.round(Math.max(0, h.crashTimer) * 10);
          if (this._hudCrashTenths !== t) {
            this._hudCrashTenths = t;
            setText(this.el.crashTimer, Math.max(0, h.crashTimer).toFixed(1));
          }
        }
      } else {
        this._hudCrashDead = null;
        this._hudCrashTenths = -1;
      }
    }
  }

  updateLeaderboard(game) {
    const list = game.sortedRacers || game.racers;
    if (!list) return;
    // Filas persistentes por corredor: se crean una vez por carrera y luego
    // solo se actualizan posición/vida/clases cuando cambian (sin innerHTML por tick).
    let map = this._leaderRows;
    let rebuild = !map || !this._leaderOrder || this._leaderOrder.length !== list.length;
    if (!rebuild) {
      for (let i = 0; i < list.length; i++) {
        if (!map.has(list[i])) { rebuild = true; break; }
      }
    }
    if (rebuild) {
      map = new Map();
      this.el.leaderList.innerHTML = '';
      const order = [];
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        const row = {
          el: document.createElement('div'),
          posKey: -1,
          hpKey: -1,
          nameKey: null,
          clsMe: null,
          clsDown: null,
          clsDead: null,
          clsNem: null,
        };
        row.el.className = 'leader-row';
        row.el.style.setProperty('--accent', r.isPlayer ? '#ffd23f' : hexCss(r.cfg.bikeColor));
        row.el.innerHTML = '<span class="lr-pos"></span><span class="lr-name"></span><span class="lr-hp"><i></i></span>';
        row.pos = row.el.firstChild;
        row.name = row.pos.nextSibling;
        row.hp = row.name.nextSibling.firstChild;
        this.el.leaderList.appendChild(row.el);
        map.set(r, row);
        order.push(r);
      }
      this._leaderRows = map;
      this._leaderOrder = order;
    } else {
      const order = this._leaderOrder;
      let changed = false;
      for (let i = 0; i < list.length; i++) {
        if (order[i] !== list[i]) { changed = true; break; }
      }
      if (changed) {
        for (let i = 0; i < list.length; i++) {
          order[i] = list[i];
          this.el.leaderList.appendChild(map.get(list[i]).el);
        }
      }
    }
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const row = map.get(r);
      if (!row) continue;
      const posKey = r.finished ? (r.finishPlace || 0) : (i + 1);
      if (row.posKey !== posKey) {
        row.posKey = posKey;
        row.pos.textContent = String(posKey);
      }
      const nameKey = (r.isNemesis ? 1 : 0);
      if (row.nameKey !== nameKey) {
        row.nameKey = nameKey;
        row.name.textContent = (r.isNemesis ? '👑 ' : '') + (r.nameShort || r.cfg.name.split(' ')[0]);
      }
      const hpKey = Math.round(Math.max(0, Math.min(100, (r.hp / r.maxHp) * 100)));
      if (row.hpKey !== hpKey) {
        row.hpKey = hpKey;
        row.hp.style.width = hpKey + '%';
      }
      if (row.clsMe !== r.isPlayer) { row.clsMe = r.isPlayer; row.el.classList.toggle('me', r.isPlayer); }
      if (row.clsDown !== r.crashed) { row.clsDown = r.crashed; row.el.classList.toggle('down', r.crashed); }
      if (row.clsDead !== r.dead) { row.clsDead = r.dead; row.el.classList.toggle('dead', r.dead); }
      if (row.clsNem !== r.isNemesis) { row.clsNem = r.isNemesis; row.el.classList.toggle('nemesis', r.isNemesis); }
    }
  }

  updateProgress(game) {
    const rd = game.raceDistance || 1;
    const list = game.sortedRacers || game.racers || [];
    // Puntos persistentes: se crean una vez por carrera y sólo se mueven
    // (style.left) cuando cambia su posición; sin innerHTML por tick.
    let map = this._progDots;
    let rebuild = !map || map.size !== list.length;
    if (!rebuild) {
      for (let i = 0; i < list.length; i++) {
        if (!map.has(list[i])) { rebuild = true; break; }
      }
    }
    if (rebuild) {
      map = new Map();
      this.el.progressMarkers.innerHTML = '';
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        const dot = document.createElement('div');
        dot.className = 'prog-dot' + (r.isPlayer ? ' player' : '');
        if (!r.isPlayer) dot.style.background = hexCss(r.cfg.bikeAccent);
        dot.title = r.cfg.name;
        this.el.progressMarkers.appendChild(dot);
        map.set(r, { el: dot, pct: -1, finished: false });
      }
      this._progDots = map;
    }
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const pct = Math.max(0, Math.min(100, (r.distance / rd) * 100));
      const pctKey = Math.round(pct * 100);
      const dot = map.get(r);
      if (dot.pct !== pctKey) {
        dot.pct = pctKey;
        dot.el.style.left = pct.toFixed(2) + '%';
      }
      const finished = !!r.finished;
      if (dot.finished !== finished) {
        dot.finished = finished;
        dot.el.classList.toggle('done', finished);
      }
    }
    if (game.player) {
      const pct = Math.max(0, Math.min(100, (game.player.distance / rd) * 100));
      setWidth(this.el.progressFill, pct.toFixed(2) + '%');
    }
  }
}
