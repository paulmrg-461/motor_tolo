// ============================================================
//  Pruebas de humo de MOTOR TOLO 3D
//  Uso: npm test (requiere Chromium/Chrome y npm install)
// ============================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary',
};
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = urlPath === '/' ? '/index.html' : urlPath;
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
const chrome = process.env.CHROMIUM_PATH || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
if (!chrome) { console.error('No se encontró Chromium/Chrome. Configurá CHROMIUM_PATH.'); process.exit(1); }

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  · ' + detail : ''}`);
  if (!ok) process.exitCode = 1;
}
async function openPage(query = '?low=1&t=' + Date.now()) {
  const p = await browser.newPage();
  await p.setViewport({ width: 1280, height: 760 });
  p.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Permissions policy') && !m.text().includes('favicon')) errors.push('CONSOLE: ' + m.text());
  });
  await p.goto(base + '/index.html' + query, { waitUntil: 'domcontentloaded', timeout: 90000 });
  try {
    await p.waitForFunction("document.getElementById('loading').classList.contains('hidden')", { timeout: 60000 });
  } catch (e) {
    await p.goto(base + '/index.html' + query, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForFunction("document.getElementById('loading').classList.contains('hidden')", { timeout: 60000 });
  }
  await sleep(250);
  return p;
}

// 1) Arranque, menú, garaje y modelos 3D
const p = await openPage();
const boot = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  T.renderer.setAnimationLoop(null);
  T.step(0.05);
  return {
    loadingHidden: document.getElementById('loading').classList.contains('hidden'),
    state: g.state,
    menuVisible: !document.getElementById('menu').classList.contains('hidden'),
    hudHidden: document.getElementById('hud').classList.contains('hidden'),
    racers: g.racers.length,
    player: g.player?.cfg.full,
    playerIsVitor: g.player?.cfg.id === 'vitor',
    fallback: g.racers.some((r) => r.riderMount?.userData?.rider?.fallback),
    bikes3d: g.racers.every((r) => !!r.group && r.group.children.length > 0 && r.bike?.wheelF && r.bike?.wheelR),
    glows: g.racers.every((r) => !!r.bike.headGlow && !!r.bike.tailGlow && !!r.bike.beam && !!r.bike.lightPool),
    worldDecor: g.world?.group?.children?.length >= 8,
    routeTabs: document.querySelectorAll('#routeTabs .route-tab').length,
    palettes: document.querySelectorAll('#paletteRow .pal-btn').length,
    diffs: document.querySelectorAll('#diffRow .diff-btn').length,
    touchBtns: document.querySelectorAll('[data-touch]').length,
    riderCard: document.getElementById('riderCard').textContent,
    menuRivalsHidden: g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible),
    playerVisible: g.racers.find((r) => r.isPlayer).group.visible,
    trafficHiddenMenu: g.traffic.every((c) => !c.group.visible),
  };
});
check('arranque, menú y pantalla de carga', boot.loadingHidden && boot.state === 'menu' && boot.menuVisible && boot.hudHidden, JSON.stringify({ state: boot.state, menu: boot.menuVisible }));
check('6 motos 3D con pilotos GLB, luces y garaje completo', boot.racers === 6 && boot.playerIsVitor && !boot.fallback && boot.bikes3d && boot.glows && boot.worldDecor && boot.routeTabs === 8 && boot.palettes === 9 && boot.diffs === 3 && boot.touchBtns === 8 && boot.riderCard.includes('Vitor Tolo'), JSON.stringify({ racers: boot.racers, tabs: boot.routeTabs, pal: boot.palettes, world: boot.worldDecor }));
check('el menú muestra solo la moto del jugador', boot.playerVisible && boot.menuRivalsHidden && boot.trafficHiddenMenu);
const logoCheck = await p.evaluate(() => {
  const logos = [...document.querySelectorAll('.brand-mascot')];
  const menuLogo = document.querySelector('.logo-mascot');
  const bg = menuLogo ? getComputedStyle(menuLogo).backgroundImage : '';
  return {
    count: logos.length,
    bg: bg.includes('data:image/svg+xml'),
    menuHas: !!menuLogo,
    loadingHas: !!document.querySelector('.load-mascot'),
    aria: logos.every((el) => /pepino/i.test(el.getAttribute('aria-label') || '')),
    w: menuLogo ? menuLogo.getBoundingClientRect().width : 0,
    h: menuLogo ? menuLogo.getBoundingClientRect().height : 0,
    title: document.querySelector('.logo h1')?.textContent || '',
    tagline: document.querySelector('.load-tagline')?.textContent || '',
  };
});
check('logo renovado: moto con piloto y pepino en la mano en menú y pantalla de carga', logoCheck.count === 2 && logoCheck.bg && logoCheck.menuHas && logoCheck.loadingHas && logoCheck.aria && logoCheck.w >= 40 && Math.abs(logoCheck.w - logoCheck.h) < 2 && logoCheck.title.includes('MOTOR') && logoCheck.tagline.includes('CARRERA'), JSON.stringify(logoCheck));

// 2) Cambiar piloto, pintura y ruta desde la interfaz
const garage = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  // 3 clics en siguiente = Andres Bravolas
  for (let i = 0; i < 3; i++) document.getElementById('riderNext').click();
  const andres = g.racers.find((r) => r.isPlayer);
  const cardAfter = document.getElementById('riderCard').textContent;
  document.querySelector('[data-pal="2"]').click(); // AZUL
  const blue = g.player.group.userData.bike.bodyMat.color.getHex();
  document.querySelector('#routeTabs [data-route="palogrande"]').click();
  const route = { id: g.routeId, name: g.route.name, len: g.raceDistance, world: !!g.world?.group?.parent };
  const hiddenRivals = g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible);
  return {
    rider: g.riderIndex, name: g.player.cfg.full, bodyType: g.player.cfg.bodyType,
    skin: g.player.cfg.skin, size: g.player.cfg.size, fat: andres.cfg.bodyType === 'fat',
    card: cardAfter, blue, route, hiddenRivals,
    routeInfo: document.getElementById('routeInfo').textContent,
  };
});
check('garaje: Andres Bravolas seleccionable (gordo y moreno)', garage.rider === 3 && garage.name === 'Andres Bravolas' && garage.bodyType === 'fat' && garage.size === 'big' && garage.skin === 0x7a4a33 && garage.card.includes('Andres Bravolas') && garage.card.includes('GORDITO'), JSON.stringify({ rider: garage.name, body: garage.bodyType, size: garage.size }));
check('garaje: pintura de moto y ruta aplicadas', garage.blue === 0x2f6df6 && garage.route.id === 'palogrande' && garage.route.name === 'PALO GRANDE' && garage.route.world && garage.hiddenRivals && garage.routeInfo.includes('PALO GRANDE'), JSON.stringify(garage.route));

// 2a) Selector de modelo de moto en el garaje
const bikePick = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  g.selectRider(0); g.selectPalette(0);
  const btns = document.querySelectorAll('#bikeModelRow .bike-btn').length;
  document.querySelector('#bikeModelRow [data-bike="chopper_yellow"]').click();
  const after1 = {
    choice: g.bikeChoice, rec: g.records.bikeChoice,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').bikeChoice,
    model: g.player.bike.modelId,
    active: document.querySelector('#bikeModelRow .bike-btn.active')?.dataset.bike,
  };
  document.querySelector('#bikeModelRow [data-bike="sport_futuristic"]').click();
  const after2 = { model: g.player.bike.modelId };
  g.selectPalette(2);
  const blue = g.player.group.userData.bike.bodyMat.color.getHex();
  g.selectPalette(0);
  document.querySelector('#bikeModelRow [data-bike="auto"]').click();
  const afterAuto = { choice: g.bikeChoice, model: g.player.bike.modelId };
  return { btns, after1, after2, blue, afterAuto };
});
check('garaje: selector de moto (5 modelos GLB + AUTO) cambia la moto, se pinta y se guarda', bikePick.btns === 6 && bikePick.after1.choice === 'chopper_yellow' && bikePick.after1.rec === 'chopper_yellow' && bikePick.after1.saved === 'chopper_yellow' && bikePick.after1.model === 'chopper_yellow' && bikePick.after1.active === 'chopper_yellow' && bikePick.after2.model === 'sport_futuristic' && bikePick.blue === 0x2f6df6 && bikePick.afterAuto.choice === 'auto' && bikePick.afterAuto.model === 'sport_red', JSON.stringify(bikePick));

// 2a2) Estilos de piloto en el garaje (bonus de juego)
const stylePick = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  const base = {
    style: g.playerStyle, buttons: document.querySelectorAll('#styleRow .style-btn').length,
    power: g.player.power, stability: g.player.stability, damageMul: g.player.damageMul,
    boostRegen: g.player.boostRegenMul, boostMul: g.player.boostMul,
    jumpMul: g.player.jumpMul, landMul: g.player.landBonusMul, airSteer: g.player.airSteerMul,
  };
  document.querySelector('#styleRow [data-style="brawler"]').click();
  const br = {
    style: g.playerStyle, rec: g.records.playerStyle,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').playerStyle,
    active: document.querySelector('#styleRow .style-btn.active')?.dataset.style,
    power: g.player.power, stability: g.player.stability, damageMul: g.player.damageMul,
    card: document.getElementById('riderCard').textContent,
    title: document.querySelector('#styleRow [data-style="brawler"]').title,
  };
  document.querySelector('#styleRow [data-style="speed"]').click();
  const sp = { boostRegen: g.player.boostRegenMul, boostMul: g.player.boostMul, card: document.getElementById('riderCard').textContent, style: g.player.styleId };
  document.querySelector('#styleRow [data-style="acrobat"]').click();
  const ac = { jumpMul: g.player.jumpMul, landMul: g.player.landBonusMul, airSteer: g.player.airSteerMul, card: document.getElementById('riderCard').textContent, style: g.player.styleId };
  // En pantalla dividida el estilo se aplica a todos los jugadores locales
  g.setLocalPlayers(3); T.ui.refreshMenu();
  const multi = { styles: g.localPlayers.map((r) => r.styleId), jumpMuls: g.localPlayers.map((r) => r.jumpMul), landMuls: g.localPlayers.map((r) => r.landBonusMul) };
  g.setLocalPlayers(1);
  document.querySelector('#styleRow [data-style="balanced"]').click();
  const back = { style: g.playerStyle, rec: g.records.playerStyle, power: g.player.power, jumpMul: g.player.jumpMul, boostMul: g.player.boostMul, card: document.getElementById('riderCard').textContent };
  T.ui.refreshMenu();
  return { base, br, sp, ac, multi, back };
});
check('estilo de piloto: Equilibrado, Velocista, Matón y Acróbata con bonus, guardado y en pantalla dividida', stylePick.base.buttons === 4 && stylePick.base.style === 'balanced' && stylePick.br.style === 'brawler' && stylePick.br.rec === 'brawler' && stylePick.br.saved === 'brawler' && stylePick.br.active === 'brawler' && stylePick.br.power > stylePick.base.power * 1.11 && stylePick.br.stability > stylePick.base.stability * 1.07 && stylePick.br.damageMul < stylePick.base.damageMul * 0.93 && stylePick.br.card.toUpperCase().includes('MATÓN') && stylePick.br.title.includes('DAÑO') && stylePick.sp.style === 'speed' && stylePick.sp.boostRegen > stylePick.base.boostRegen * 1.14 && stylePick.sp.boostMul > stylePick.base.boostMul * 1.04 && stylePick.sp.card.toUpperCase().includes('VELOCISTA') && stylePick.ac.style === 'acrobat' && stylePick.ac.jumpMul > 1.14 && stylePick.ac.landMul > 1.24 && stylePick.ac.airSteer > 0.45 && stylePick.ac.card.toUpperCase().includes('ACRÓBATA') && stylePick.multi.styles.every((x) => x === 'acrobat') && stylePick.multi.jumpMuls.every((x) => x > 1.14) && stylePick.multi.landMuls.every((x) => x > 1.24) && stylePick.back.style === 'balanced' && stylePick.back.rec === 'balanced' && Math.abs(stylePick.back.power - stylePick.base.power) < 1e-9 && stylePick.back.jumpMul === 1 && stylePick.back.boostMul === stylePick.base.boostMul && stylePick.back.card.toUpperCase().includes('EQUILIBRADO'), JSON.stringify(stylePick));

// 2a3) Neón bajo la moto (color personalizable)
const neonPick = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  T.ui.refreshMenu();
  const base = {
    choice: g.neonChoice, rec: g.records.neon, buttons: document.querySelectorAll('#neonRow .neon-btn').length,
    exists: !!g.player.bike.underglow, visible: !!g.player.bike.underglow?.visible,
    name: document.getElementById('neonName').textContent,
  };
  document.querySelector('#neonRow [data-neon="cyan"]').click();
  const cyan = {
    choice: g.neonChoice, rec: g.records.neon,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').neon,
    visible: g.player.bike.underglow.visible, color: g.player.bike.underglow.material.color.getHex(),
    active: document.querySelector('#neonRow .neon-btn.active')?.dataset.neon,
    name: document.getElementById('neonName').textContent,
  };
  document.querySelector('#neonRow [data-neon="pink"]').click();
  const pink = {
    color: g.player.bike.underglow.material.color.getHex(),
    active: document.querySelector('#neonRow .neon-btn.active')?.dataset.neon,
    name: document.getElementById('neonName').textContent,
  };
  g.setLocalPlayers(2); T.ui.refreshMenu();
  const split = {
    locals: g.localPlayers.map((r) => [r.bike.underglow.visible, r.bike.underglow.material.color.getHex()]),
    rivals: g.racers.filter((r) => !r.isLocal).map((r) => r.bike.underglow?.visible),
  };
  g.setLocalPlayers(1);
  document.querySelector('#neonRow [data-neon="off"]').click();
  const off = {
    choice: g.neonChoice, rec: g.records.neon,
    visible: g.player.bike.underglow.visible, name: document.getElementById('neonName').textContent,
  };
  T.ui.refreshMenu();
  return { base, cyan, pink, split, off };
});
check('neón bajo la moto: 7 opciones, color aplicado y guardado, visible en locales y oculto en rivales OFF', neonPick.base.buttons === 7 && neonPick.base.choice === 'off' && neonPick.base.rec === 'off' && neonPick.base.exists && !neonPick.base.visible && neonPick.base.name === 'OFF' && neonPick.cyan.choice === 'cyan' && neonPick.cyan.rec === 'cyan' && neonPick.cyan.saved === 'cyan' && neonPick.cyan.visible && neonPick.cyan.color === 0x38e8ff && neonPick.cyan.active === 'cyan' && neonPick.cyan.name === 'CIAN' && neonPick.pink.color === 0xff5bd0 && neonPick.pink.active === 'pink' && neonPick.pink.name === 'ROSA' && neonPick.split.locals.length === 2 && neonPick.split.locals.every((l) => l[0] && l[1] === 0xff5bd0) && neonPick.split.rivals.every((v) => !v) && neonPick.off.choice === 'off' && neonPick.off.rec === 'off' && !neonPick.off.visible && neonPick.off.name === 'OFF', JSON.stringify(neonPick));

// 2a2b) Motos con estadísticas propias (bonus por modelo)
const bikeStatsTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  document.querySelector('#bikeModelRow [data-bike="auto"]').click();
  const p0 = g.player;
  const base = { speed: p0.baseMaxSpeed, accel: p0.accel, steer: p0.steerMul, hp: p0.maxHp, stab: p0.stability, nitro: p0.boostRegenMul };
  const pick = (id) => {
    document.querySelector(`#bikeModelRow [data-bike="${id}"]`).click();
    const p = g.player;
    return {
      speed: p.baseMaxSpeed, accel: p.accel, steer: p.steerMul, hp: p.maxHp,
      stab: p.stability, nitro: p.boostRegenMul, model: p.bike.modelId,
      active: document.querySelector('#bikeModelRow .bike-btn.active')?.dataset.bike,
      title: document.querySelector(`#bikeModelRow [data-bike="${id}"]`).title,
      saved: g.records.bikeChoice,
    };
  };
  const dep = pick('sport_red');
  const fut = pick('sport_futuristic');
  const naked = pick('naked_blue');
  const cru = pick('cruiser_blue');
  const chop = pick('chopper_yellow');
  g.setLocalPlayers(2); T.ui.refreshMenu();
  const split = {
    locals: g.localPlayers.map((r) => r.steerMul),
    rivals: g.racers.filter((r) => !r.isLocal).map((r) => r.steerMul),
  };
  g.setLocalPlayers(1);
  document.querySelector('#bikeModelRow [data-bike="auto"]').click();
  const auto = {
    speed: g.player.baseMaxSpeed, accel: g.player.accel, steer: g.player.steerMul,
    hp: g.player.maxHp, saved: g.records.bikeChoice,
  };
  T.ui.refreshMenu();
  return { base, dep, fut, naked, cru, chop, split, auto };
});
check('motos con stats propias: Deportiva, Futurista, SV650, Crucero y Chopper aplican sus bonus; AUTO vuelve a neutro', bikeStatsTest.dep.speed > bikeStatsTest.base.speed * 1.049 && bikeStatsTest.dep.accel > bikeStatsTest.base.accel * 1.019 && bikeStatsTest.dep.steer < 0.99 && bikeStatsTest.dep.model === 'sport_red' && bikeStatsTest.dep.active === 'sport_red' && bikeStatsTest.dep.title.includes('+5% VEL') && bikeStatsTest.dep.saved === 'sport_red' && bikeStatsTest.fut.nitro > bikeStatsTest.base.nitro * 1.199 && bikeStatsTest.fut.speed < bikeStatsTest.base.speed * 0.99 && bikeStatsTest.naked.steer > 1.119 && bikeStatsTest.naked.accel > bikeStatsTest.base.accel * 1.079 && bikeStatsTest.naked.speed < bikeStatsTest.base.speed * 0.97 && bikeStatsTest.cru.hp === bikeStatsTest.base.hp + 18 && bikeStatsTest.cru.stab > bikeStatsTest.base.stab * 1.099 && bikeStatsTest.cru.speed < bikeStatsTest.base.speed * 0.96 && bikeStatsTest.chop.speed > bikeStatsTest.base.speed * 1.089 && bikeStatsTest.chop.steer < 0.91 && bikeStatsTest.split.locals.length === 2 && bikeStatsTest.split.locals.every((x) => Math.abs(x - 0.9) < 1e-6) && bikeStatsTest.split.rivals.every((x) => x === 1) && Math.abs(bikeStatsTest.auto.speed - bikeStatsTest.base.speed) < 1e-9 && Math.abs(bikeStatsTest.auto.accel - bikeStatsTest.base.accel) < 1e-9 && bikeStatsTest.auto.steer === 1 && bikeStatsTest.auto.hp === bikeStatsTest.base.hp && bikeStatsTest.auto.saved === 'auto', JSON.stringify(bikeStatsTest));

// Volver a Vitor, rojo automático y MercaYork para las pruebas de carrera
await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  g.selectRider(0);
  g.selectPalette(0);
  g.selectRoute('mercayork');
  g.setDifficulty('normal');
  T.step(0.05);
});

// 2b) Todos los pilotos del fútbol callejero (42) en el garaje
const allRiders = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  const R = T.RIDERS;
  const ids = new Set(R.map((r) => r.id));
  const valid = R.every((r) => r.id && r.full && r.name === r.full.toUpperCase() && ['big', 'normal', 'small', 'tall'].includes(r.size) &&
    ['normal', 'thin', 'fat'].includes(r.bodyType) && typeof r.skin === 'number' && typeof r.bikeColor === 'number' && r.bio &&
    !('number' in r));
  const wanted = ['Cesar Noso', 'Benito Camelo', 'Kerry Copito', 'Rosa Melpito', 'Juan Erexion', 'Larry Capija', 'Larry Canonga', 'Mari Conazo',
    'Elver Gadura', 'Steven Oso', 'Luchin Bolanos', 'Gabriel Cholillo', 'Yola Rayo', 'Robert Galarga', 'Elsa Capunta', 'Yositoko Tukuka',
    'Ailen Tejas', 'Elba Ginon', 'Elvio Lao', 'Zoila Cerda', 'Monica Galindo', 'Paco Gerte', 'Susana Oria', 'Teodoro Elano', 'Rosa Melcacho',
    'Alma Marcela Gozo', 'Ema Maria Rico', 'Ana Lisa Melano', 'Debora Melo', 'Negro Espanta La Virgen'];
  const missing = wanted.filter((n) => !R.some((r) => r.full === n));
  const sel = document.getElementById('riderQuick');
  const opts = sel ? [...sel.options] : [];
  const pick = (name) => {
    const idx = R.findIndex((r) => r.full === name);
    sel.value = String(idx);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return { full: g.player.cfg.full, team: g.player.cfg.team, card: document.getElementById('riderCard').textContent,
      racers: g.racers.length, unique: new Set(g.racers.map((r) => r.cfg.id)).size,
      playerVisible: g.racers.filter((r) => r.isPlayer).every((r) => r.group.visible),
      rivalsHidden: g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible) };
  };
  const cesar = pick('Cesar Noso');
  const kerry = pick('Kerry Copito');
  const rosa = pick('Rosa Melpito');
  const benito = pick('Benito Camelo');
  // Nuevo personaje: Negro Espanta La Virgen
  const espFull = pick('Negro Espanta La Virgen');
  const ep = g.player, esm = ep.riderMount.userData.rider, emodel = esm.model;
  const ekit = emodel.getObjectByName('Kit_all');
  const ekitOld = emodel.getObjectByName('Kit_jersey');
  const etUp = emodel.getObjectByName('CustomTeeth_upper');
  const etLo = emodel.getObjectByName('CustomTeeth_lower');
  const etMo = emodel.getObjectByName('CustomTeeth_mouth');
  const eHair = emodel.getObjectByName('CustomHair_afro');
  const decalNames = [];
  g.racers.forEach((r) => r.riderMount.userData.rider.model?.traverse((o) => { if (/Decal_(front|back)_num/.test(o.name || '')) decalNames.push(o.name); }));
  const espanta = {
    full: ep.cfg.full, card: document.getElementById('riderCard').textContent,
    tags: [...document.querySelectorAll('#riderCard .rider-tag')].map((t) => t.textContent),
    size: ep.cfg.size, bodyType: ep.cfg.bodyType, hairStyle: ep.cfg.hairStyle,
    bigTeeth: !!ep.cfg.bigTeeth, camisilla: !!ep.cfg.camisilla, hasNumber: 'number' in ep.cfg,
    skin: ep.cfg.skin, scale: esm.scale, bikeModel: ep.bike.modelId,
    teeth: !!etUp?.visible && !!etLo?.visible && !!etMo?.visible,
    teethVerts: [etUp?.geometry?.attributes?.position?.count || 0, etLo?.geometry?.attributes?.position?.count || 0, etMo?.geometry?.attributes?.position?.count || 0],
    afro: !!eHair?.visible || ekit?.userData?.customHair === 'afro', kitSleeveless: !!ekit?.userData?.camisilla, shirt: ekit?.userData?.shirt,
    kitMerged: !!ekit?.material?.vertexColors && !ekitOld && !!emodel.getObjectByName('Decals_all'),
    decalNames,
    otherCardNums: ['Vitor Tolo', 'Cesar Noso', 'Lola Mera'].filter((n) => { const q = pick(n); return q.card.includes('#'); }),
  };
  // volver a Vitor para las pruebas de carrera
  pick('Vitor Tolo');
  return {
    count: R.length, unique: ids.size, valid, missing,
    optCount: opts.length, optGroups: document.querySelectorAll('#riderQuick optgroup').length,
    cesar, kerry, rosa, benito, espanta,
    restored: g.player.cfg.full, countLabel: document.getElementById('riderCount').textContent,
    hiddenOk: g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible),
  };
});
check('42 pilotos del fútbol en moto con selector rápido agrupado por equipo', allRiders.count === 42 && allRiders.unique === 42 && allRiders.valid && allRiders.missing.length === 0 && allRiders.optCount === 42 && allRiders.optGroups === 8, JSON.stringify({ count: allRiders.count, missing: allRiders.missing, groups: allRiders.optGroups }));
check('elegir Cesar Noso, Kerry Copito, Rosa Melpito y Benito Camelo en el garaje', allRiders.cesar.full === 'Cesar Noso' && allRiders.cesar.team.includes('NARANJAS') && allRiders.cesar.card.includes('Cesar Noso') && allRiders.cesar.card.includes('NARANJAS') && allRiders.cesar.unique === 6 && allRiders.kerry.full === 'Kerry Copito' && allRiders.kerry.team.includes('MORADOS') && allRiders.rosa.full === 'Rosa Melpito' && allRiders.rosa.team.includes('DORADOS') && allRiders.benito.full === 'Benito Camelo' && allRiders.benito.team.includes('ROSADAS') && allRiders.restored === 'Vitor Tolo' && allRiders.countLabel.includes('1 / 42') && allRiders.hiddenOk, JSON.stringify({ cesar: allRiders.cesar.team, kerry: allRiders.kerry.team, rosa: allRiders.rosa.team, benito: allRiders.benito.team }));
check('Negro Espanta La Virgen: alto, flaco, afro, muelón y camisilla sin números', allRiders.espanta.full === 'Negro Espanta La Virgen' && allRiders.espanta.size === 'tall' && allRiders.espanta.bodyType === 'thin' && allRiders.espanta.hairStyle === 'afro' && allRiders.espanta.bigTeeth && allRiders.espanta.camisilla && !allRiders.espanta.hasNumber && allRiders.espanta.skin === 0x2c1b12 && allRiders.espanta.scale > 0.94 && allRiders.espanta.teeth && allRiders.espanta.teethVerts.every((n) => n > 100) && allRiders.espanta.afro && allRiders.espanta.kitSleeveless && allRiders.espanta.shirt === 0xf2efe4 && allRiders.espanta.kitMerged && allRiders.espanta.decalNames.length === 0 && allRiders.espanta.card.includes('Negro Espanta La Virgen') && allRiders.espanta.tags.includes('ALTO') && allRiders.espanta.tags.includes('FLACO') && allRiders.espanta.tags.some((t) => t.includes('MUELÓN')) && allRiders.espanta.tags.some((t) => t.includes('CAMISILLA')) && !allRiders.espanta.card.includes('#') && allRiders.espanta.otherCardNums.length === 0, JSON.stringify(allRiders.espanta));

// 3) Ayuda y récords abren y cierran
const modals = await p.evaluate(() => {
  document.getElementById('helpBtn').click();
  const helpOpen = !document.getElementById('helpModal').classList.contains('hidden');
  const helpText = document.getElementById('helpContent').textContent;
  document.getElementById('helpCloseBtn').click();
  const helpClosed = document.getElementById('helpModal').classList.contains('hidden');
  document.getElementById('recordsBtn').click();
  const recOpen = !document.getElementById('recordsModal').classList.contains('hidden');
  const recText = document.getElementById('recordsContent').textContent;
  document.getElementById('recordsCloseBtn').click();
  const recClosed = document.getElementById('recordsModal').classList.contains('hidden');
  return { helpOpen, helpText, helpClosed, recOpen, recText, recClosed };
});
check('modales de ayuda y récords funcionan', modals.helpOpen && modals.helpClosed && modals.helpText.includes('ARMAS') && modals.helpText.includes('NITRO') && modals.recOpen && modals.recClosed && modals.recText.includes('MEJORES TIEMPOS'), modals.recText.slice(0, 80));

// 3b) Taller: monedas, mejoras persistentes y efecto en la moto
const upgrade = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  const before = {
    maxHp: g.player.maxHp, speed: g.player.baseMaxSpeed, power: g.player.power,
    coins: g.records.coins || 0, labels: document.getElementById('menuCoins').textContent,
  };
  g.records.coins = 500;
  g.saveRecords();
  ui.refreshMenu();
  document.getElementById('tallerBtn').click();
  const open = !document.getElementById('upgradeModal').classList.contains('hidden');
  const cards = document.querySelectorAll('#upgradeContent .upgrade-card').length;
  const row1 = document.getElementById('upgradeContent').textContent;
  document.querySelector('#upgradeContent [data-up="engine"]').click();
  const afterEngine = { lv: g.records.upgrades.engine, speed: g.player.baseMaxSpeed, coins: g.records.coins };
  document.querySelector('#upgradeContent [data-up="armor"]').click();
  const afterArmor = { lv: g.records.upgrades.armor, hp: g.player.maxHp, coins: g.records.coins };
  document.querySelector('#upgradeContent [data-up="weapon"]').click();
  const afterWeapon = { lv: g.records.upgrades.weapon, power: g.player.power, coins: g.records.coins };
  const cardsText = document.getElementById('upgradeContent').textContent;
  const saved = JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}');
  // sin monedas los botones quedan deshabilitados
  g.records.coins = 0; g.saveRecords(); ui.renderUpgrades();
  const disabledNoCoins = [...document.querySelectorAll('#upgradeContent .up-buy')].every((b) => b.disabled);
  g.records.coins = 320; g.saveRecords(); ui.refreshMenu();
  document.getElementById('upgradeCloseBtn').click();
  const closed = document.getElementById('upgradeModal').classList.contains('hidden');
  g.audio.coins = 0;
  return {
    before, open, cards, row1, afterEngine, afterArmor, afterWeapon, cardsText, saved, disabledNoCoins, closed,
    riderHiddenOk: g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible),
    coinsLabel: document.getElementById('menuCoins').textContent,
  };
});
check('taller: monedas, mejoras de motor/carrocería/mano y guardado', upgrade.open && upgrade.cards === 4 && upgrade.row1.includes('MONEDAS') && upgrade.afterEngine.lv === 1 && upgrade.afterEngine.speed > upgrade.before.speed * 1.024 && upgrade.afterEngine.coins === 440 && upgrade.afterArmor.lv === 1 && upgrade.afterArmor.hp === upgrade.before.maxHp + 8 && upgrade.afterArmor.coins === 380 && upgrade.afterWeapon.lv === 1 && upgrade.afterWeapon.power > upgrade.before.power * 1.069 && upgrade.afterWeapon.coins === 320 && upgrade.cardsText.includes('Nv. 1/5') && upgrade.saved.upgrades.engine === 1 && upgrade.saved.coins === 320 && upgrade.disabledNoCoins && upgrade.closed && upgrade.riderHiddenOk && upgrade.coinsLabel.includes('320'), JSON.stringify({ before: upgrade.before, engine: upgrade.afterEngine, armor: upgrade.afterArmor, weapon: upgrade.afterWeapon }));

// 3b2) Mejora de NITRO: recarga más y gasta menos
const nitroUpgrade = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  const snapshot = JSON.stringify(g.records);
  g.records.coins = 1000; g.saveRecords(); ui.refreshMenu();
  const before = { lv: g.records.upgrades.nitro || 0, regen: g.player.boostRegenMul, drain: g.player.boostDrainMul, coins: g.records.coins };
  const okBuy = g.buyUpgrade('nitro');
  const after = { lv: g.records.upgrades.nitro, regen: g.player.boostRegenMul, drain: g.player.boostDrainMul, coins: g.records.coins, cards: document.querySelectorAll('#upgradeContent .upgrade-card, .upgrade-card').length };
  g.records = JSON.parse(snapshot);
  g.saveRecords();
  g.setupRacers();
  if (g.state === 'menu') g.setMenuVisibility();
  ui.refreshMenu();
  return { okBuy, before, after, restoredCoins: g.records.coins, restoredLv: g.records.upgrades.nitro || 0, playerRegen: g.player.boostRegenMul };
});
check('taller: mejora de NITRO aumenta recarga, reduce gasto y se guarda', nitroUpgrade.okBuy && nitroUpgrade.before.lv === 0 && nitroUpgrade.after.lv === 1 && nitroUpgrade.after.regen > nitroUpgrade.before.regen * 1.1 && nitroUpgrade.after.drain < nitroUpgrade.before.drain && nitroUpgrade.after.coins === nitroUpgrade.before.coins - 60 && nitroUpgrade.restoredCoins === 320 && nitroUpgrade.restoredLv === 0 && Math.abs(nitroUpgrade.playerRegen - 1) < 1e-6, JSON.stringify(nitroUpgrade));

// 3c) UI/UX: ajustes persistentes, dificultad explicada y pistas de controles
const uiUx = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  const diffBtn = (id) => document.querySelector(`#diffRow [data-diff="${id}"]`);
  diffBtn('duro').click();
  const diffDuro = document.getElementById('diffDesc').textContent;
  diffBtn('normal').click();
  const diffNormal = document.getElementById('diffDesc').textContent;
  document.getElementById('settingsBtn').click();
  const sOpen = !document.getElementById('settingsModal').classList.contains('hidden');
  const defaults = {
    music: document.getElementById('volMusic').value,
    sfx: document.getElementById('volSfx').value,
    voice: document.getElementById('volVoice').value,
    subs: document.getElementById('subsToggle').checked,
    muted: document.getElementById('muteToggle').checked,
    auto: document.getElementById('autoAccelToggle').checked,
  };
  const vm = document.getElementById('volMusic');
  vm.value = '40'; vm.dispatchEvent(new Event('input', { bubbles: true }));
  const music40 = { setting: g.records.settings.music, label: document.getElementById('volMusicVal').textContent };
  const mt = document.getElementById('muteToggle');
  mt.checked = true; mt.dispatchEvent(new Event('change', { bubbles: true }));
  const muted = {
    audio: g.audio.muted,
    btn: document.getElementById('muteBtn').textContent,
    pauseBtn: document.getElementById('pauseMuteBtn').textContent,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').settings.muted,
  };
  mt.checked = false; mt.dispatchEvent(new Event('change', { bubbles: true }));
  const sub = document.getElementById('subsToggle');
  sub.checked = false; sub.dispatchEvent(new Event('change', { bubbles: true }));
  const subOff = g.records.settings.subtitles;
  sub.checked = true; sub.dispatchEvent(new Event('change', { bubbles: true }));
  const auto = document.getElementById('autoAccelToggle');
  auto.checked = true; auto.dispatchEvent(new Event('change', { bubbles: true }));
  const autoOn = {
    flag: g.autoAccel, rec: g.records.settings.autoAccel,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').settings.autoAccel,
  };
  auto.checked = false; auto.dispatchEvent(new Event('change', { bubbles: true }));
  const autoOff = { flag: g.autoAccel, rec: g.records.settings.autoAccel };
  document.getElementById('settingsXBtn').click();
  const sClosed = document.getElementById('settingsModal').classList.contains('hidden');
  vm.value = '70'; vm.dispatchEvent(new Event('input', { bubbles: true }));
  const hintText = document.querySelector('.menu-hint').textContent;
  const footer = [...document.querySelectorAll('.menu-footer .ghost-btn')].map((b) => b.textContent);
  const tip = document.getElementById('loadingTip').textContent;
  const unMutedAfter = g.audio.muted === false && g.records.settings.subtitles === true && Math.abs(g.records.settings.music - 0.7) < 0.001;
  return { diffDuro, diffNormal, sOpen, defaults, music40, muted, subOff, sClosed, hintText, footer, tip, unMutedAfter, autoOn, autoOff };
});
check('UI/UX: ajustes de volumen, subtítulos, auto-acelerar y silencio persistentes', uiUx.sOpen && uiUx.defaults.music === '70' && uiUx.defaults.sfx === '85' && uiUx.defaults.voice === '95' && uiUx.defaults.subs === true && uiUx.defaults.auto === false && uiUx.music40.setting === 0.4 && uiUx.music40.label === '40' && uiUx.muted.audio && uiUx.muted.btn.includes('OFF') && uiUx.muted.pauseBtn.includes('OFF') && uiUx.muted.saved === true && uiUx.subOff === false && uiUx.sClosed && uiUx.unMutedAfter && uiUx.autoOn.flag && uiUx.autoOn.rec === true && uiUx.autoOn.saved === true && !uiUx.autoOff.flag && uiUx.autoOff.rec === false, JSON.stringify({ defaults: uiUx.defaults, music40: uiUx.music40, muted: uiUx.muted, subOff: uiUx.subOff, autoOn: uiUx.autoOn }));
check('UI/UX: dificultad explicada, pistas de control y pie con ajustes', uiUx.diffDuro.includes('rapidísimos') && uiUx.diffNormal.includes('pareja') && uiUx.hintText.includes('W A S D') && uiUx.hintText.includes('nitro') && uiUx.footer.length === 7 && uiUx.footer.some((t) => t.includes('EN RED')) && uiUx.footer.some((t) => t.includes('AYUDA')) && uiUx.footer.some((t) => t.includes('BARRIO 3D')) && uiUx.footer.some((t) => t.includes('AJUSTES')) && uiUx.tip.trim().length > 5, JSON.stringify({ footer: uiUx.footer, tip: uiUx.tip }));

// 3d) BARRIO 3D: mapa interactivo, determinista, con vista aérea y a pie
const cityTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  g.state = 'menu';
  g.toMenu();
  g.selectRoute('mercayork');
  const layA = JSON.stringify(T.buildCityLayout(T.ROUTES));
  const layB = JSON.stringify(T.buildCityLayout(T.ROUTES));
  document.getElementById('cityBtn').click();
  const city = ui.city;
  const modalHidden = document.getElementById('cityModal').classList.contains('hidden');
  const layout = city.layout;
  const byId = Object.fromEntries(layout.districts.map((d) => [d.id, d]));
  const summary = {
    modalHidden, mode: city.mode, districts: layout.districts.length,
    buildings: layout.buildings.length, roofs: layout.roofs.length,
    trees: layout.trees.length, cars: layout.cars.length, labels: city._labels.size,
    beacons: layout.beacons.length, deterministic: layA === layB,
    matches: layA === JSON.stringify(layout),
    tallest: byId.tuquerres.landmarkHeight, shortest: byId.pichinguillo.landmarkHeight,
    panel: document.getElementById('cityPanel').textContent.replace(/\s+/g, ' ').trim(),
    footerHas: [...document.querySelectorAll('.menu-footer .ghost-btn')].some((b) => b.textContent.includes('BARRIO 3D')),
    visible: city.visible,
    canvasW: city._w, canvasH: city._h,
  };
  // Arrastrar en vista aérea gira la cámara
  const cv = document.getElementById('cityCanvas');
  const theta0 = city.orbit.theta;
  cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: 300, clientY: 200, pointerId: 7, bubbles: true }));
  cv.dispatchEvent(new PointerEvent('pointermove', { clientX: 420, clientY: 210, pointerId: 7, bubbles: true }));
  cv.dispatchEvent(new PointerEvent('pointerup', { clientX: 420, clientY: 210, pointerId: 7, bubbles: true }));
  summary.dragDelta = city.orbit.theta - theta0;
  summary.dragMoved = city.drag.active;
  return summary;
});
check('barrio 3d: mapa 3D determinista con 8 distritos, torres por ruta, autos y etiquetas', !cityTest.modalHidden && cityTest.visible && cityTest.districts === 8 && cityTest.buildings > 120 && cityTest.roofs > 120 && cityTest.trees > 60 && cityTest.cars >= 12 && cityTest.labels === 8 && cityTest.beacons === 8 && cityTest.deterministic && cityTest.matches && cityTest.tallest > cityTest.shortest && cityTest.panel.includes('MERCAYORK') && cityTest.panel.includes('44.1 km') && cityTest.panel.includes('ELEGIDA') && cityTest.footerHas && cityTest.canvasW > 300 && cityTest.canvasH > 180 && Math.abs(cityTest.dragDelta) > 0.2 && !cityTest.dragMoved, JSON.stringify(cityTest));

const cityWalkTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui, city = ui.city;
  // Clic real sobre el distrito POPAYORK proyectado a pantalla
  const d = city.getDistrict('popayork');
  city.orbit.theta = 0; city.orbit.elev = 0.9; city.orbit.idle = 0;
  city._syncCamera(0);
  city.camera.updateMatrixWorld(true);
  const pt = new T.THREE.Vector3(d.x, 1.2, d.z).project(city.camera);
  const cv = document.getElementById('cityCanvas');
  const rect = cv.getBoundingClientRect();
  const sx = rect.left + (pt.x + 1) * 0.5 * rect.width;
  const sy = rect.top + (1 - pt.y) * 0.5 * rect.height;
  cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: sx, clientY: sy, pointerId: 9, bubbles: true }));
  cv.dispatchEvent(new PointerEvent('pointerup', { clientX: sx, clientY: sy, pointerId: 9, bubbles: true }));
  const clicked = {
    route: g.routeId, selected: city.selectedId,
    panel: document.getElementById('cityPanel').textContent.replace(/\s+/g, ' ').trim(),
    tab: document.querySelector('.route-tab.active')?.textContent.includes('POPAYORK'),
  };
  // Caminar a pie
  document.getElementById('cityWalkBtn').click();
  const before = { x: city.walk.x, z: city.walk.z, yaw: city.walk.yaw };
  const modeInfo = {
    mode: city.mode, btn: document.getElementById('cityWalkBtn').textContent,
    tag: document.getElementById('cityModeTag').textContent,
    modalClass: document.getElementById('cityModal').classList.contains('walking'),
    pad: getComputedStyle(document.getElementById('cityWalkPad')).display,
    camY: city.camera.position.y,
  };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  for (let i = 0; i < 24; i++) city.update(0.05);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
  const after = { x: city.walk.x, z: city.walk.z, camY: city.camera.position.y };
  // D-pad táctil: pointerdown mantiene la tecla virtual
  const padBtn = document.querySelector('#cityWalkPad [data-citymove="KeyS"]');
  padBtn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, bubbles: true }));
  const padDown = city.keys.has('KeyS');
  for (let i = 0; i < 10; i++) city.update(0.05);
  padBtn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, bubbles: true }));
  const padUp = city.keys.has('KeyS');
  const backPos = { x: city.walk.x, z: city.walk.z };
  // Volver a vista aérea
  document.getElementById('cityWalkBtn').click();
  const backOrbit = {
    mode: city.mode, btn: document.getElementById('cityWalkBtn').textContent,
    pad: getComputedStyle(document.getElementById('cityWalkPad')).display,
    camY: city.camera.position.y,
  };
  // CORRER ACÁ cierra el mapa y arranca la carrera en la ruta elegida
  document.getElementById('cityRunBtn').click();
  const run = {
    state: g.state, route: g.routeId,
    modalHidden: document.getElementById('cityModal').classList.contains('hidden'),
    cityVisible: city.visible,
  };
  g.toMenu();
  g.selectRoute('mercayork');
  g.selectRider(0); g.selectPalette(0);
  T.ui.refreshMenu();
  return { clicked, before, modeInfo, after, padDown, padUp, backPos, backOrbit, run, finalRoute: g.routeId, finalState: g.state };
});
check('barrio 3d: clic elige el barrio, se camina a pie con WASD/D-pad y se corre desde el mapa', cityWalkTest.clicked.route === 'popayork' && cityWalkTest.clicked.selected === 'popayork' && cityWalkTest.clicked.panel.includes('POPAYORK') && cityWalkTest.clicked.panel.includes('ELEGIDA') && cityWalkTest.clicked.tab && cityWalkTest.modeInfo.mode === 'walk' && cityWalkTest.modeInfo.btn.includes('VISTA AÉREA') && cityWalkTest.modeInfo.tag.includes('A PIE') && cityWalkTest.modeInfo.modalClass && cityWalkTest.modeInfo.pad === 'grid' && cityWalkTest.modeInfo.camY < 2 && Math.hypot(cityWalkTest.after.x - cityWalkTest.before.x, cityWalkTest.after.z - cityWalkTest.before.z) > 3 && cityWalkTest.after.camY < 2 && cityWalkTest.padDown && !cityWalkTest.padUp && Math.hypot(cityWalkTest.backPos.x - cityWalkTest.after.x, cityWalkTest.backPos.z - cityWalkTest.after.z) > 0.5 && cityWalkTest.backOrbit.mode === 'orbit' && cityWalkTest.backOrbit.btn.includes('CAMINAR') && cityWalkTest.backOrbit.pad === 'none' && cityWalkTest.backOrbit.camY > 20 && cityWalkTest.run.state !== 'menu' && cityWalkTest.run.route === 'popayork' && cityWalkTest.run.modalHidden && !cityWalkTest.run.cityVisible && cityWalkTest.finalRoute === 'mercayork' && cityWalkTest.finalState === 'menu', JSON.stringify(cityWalkTest));

// 4) Carrera: cuenta regresiva, aceleración, velocidad y HUD
const raceStart = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.startRace();
  const s0 = {
    state: g.state, hud: !document.getElementById('hud').classList.contains('hidden'),
    menuHidden: document.getElementById('menu').classList.contains('hidden'),
    racingClass: document.body.classList.contains('racing'),
    countdown: g.countdown, countText: document.getElementById('countdown').textContent,
  };
  T.step(0.4);
  const during = { state: g.state, countText: document.getElementById('countdown').textContent, speed: g.player.speed };
  T.step(3.4);
  const s1 = { state: g.state, countdown: g.countdown, countHidden: document.getElementById('countdown').classList.contains('hidden') };
  return { s0, during, s1 };
});
check('cuenta regresiva 3-2-1 y salida', raceStart.s0.state === 'countdown' && raceStart.s0.hud && raceStart.s0.menuHidden && raceStart.s0.racingClass && raceStart.during.state === 'countdown' && raceStart.during.speed === 0 && raceStart.s1.state === 'race', JSON.stringify({ s0: raceStart.s0.state, during: raceStart.during.countText, s1: raceStart.s1.state }));

// 4b) Luces de salida y largada perfecta (timing)
const startTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  const lights = () => {
    const el = document.getElementById('startLights');
    return { hidden: el.classList.contains('hidden'), on: el.querySelectorAll('i.on').length, go: el.classList.contains('go') };
  };
  g.debugControls = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.startRace();
  T.ui.setCountdown(3); const l3 = lights();
  T.ui.setCountdown(2); const l2 = lights();
  T.ui.setCountdown(1); const l1 = lights();
  T.ui.setCountdown(0); const l0 = lights();
  // Largada perfecta: esperar y acelerar en la ventana final
  g.startRace();
  g.debugControls.accel = false;
  let guard = 0;
  while (g.state === 'countdown' && g.countdown > 0.55 && guard++ < 400) g.update(0.05);
  const perfectAt = g.countdown;
  g.debugControls.accel = true;
  guard = 0;
  while (g.state === 'countdown' && guard++ < 200) g.update(0.02);
  const perfect = {
    state: g.state, flag: g.player._perfectStart, padTurbo: g.player.padTurbo,
    stat: g.stats.perfectStarts, event: T.ui.lastEvent?.text || '', toast: T.ui.lastToast?.text || '',
  };
  // Salida temprana: acelerar desde el principio no da bonus
  g.startRace();
  g.stats.perfectStarts = 0;
  g.debugControls.accel = true;
  guard = 0;
  while (g.state === 'countdown' && guard++ < 400) g.update(0.03);
  const early = { state: g.state, flag: g.player._perfectStart, stat: g.stats.perfectStarts, early: g.player._startEarly };
  // Dejar carrera reiniciada para la prueba de manejo
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.startRace(); g.state = 'race'; g.raceTime = 0;
  document.getElementById('countdown')?.classList.add('hidden');
  document.getElementById('startLights')?.classList.add('hidden');
  g.player.speed = 8; g.player.distance = 2; g.stats.topSpeed = 0;
  return { l3, l2, l1, l0, perfectAt, perfect, early };
});
check('luces de salida y largada perfecta: 1-2-3 rojas, verde en ¡YA!, +turbo si acelerás al final', !startTest.l3.hidden && startTest.l3.on === 1 && startTest.l2.on === 2 && startTest.l1.on === 3 && startTest.l0.go && startTest.l0.on === 3 && startTest.perfectAt <= 0.55 && startTest.perfect.state === 'race' && startTest.perfect.flag && startTest.perfect.padTurbo >= 1.4 && startTest.perfect.stat === 1 && startTest.perfect.event.includes('LARGADA PERFECTA') && startTest.perfect.toast.includes('LARGADA PERFECTA') && !startTest.early.flag && startTest.early.stat === 0 && startTest.early.early, JSON.stringify(startTest));

const drive = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  const p = g.player;
  const d0 = p.distance, sp0 = p.speed;
  T.step(2.0);
  const out = {
    d0, sp0, d1: p.distance, sp1: p.speed,
    uiSpeed: document.getElementById('speedNum').textContent,
    hudTime: document.getElementById('hudTime').textContent,
    hudPos: document.getElementById('hudPos').textContent,
    distLeft: document.getElementById('distLeft').textContent,
    progressLeft: document.getElementById('progressMarkers').querySelector('.prog-dot.player')?.style.left || '',
    topSpeed: g.stats.topSpeed,
    engine: !!g.audio._engineOsc,
    subtitle: !document.getElementById('subtitle').classList.contains('hidden'),
  };
  return out;
});
check('la moto acelera, avanza y el HUD responde', drive.sp1 > 16 && drive.d1 - drive.d0 > 25 && Math.abs(Number(drive.uiSpeed) - drive.sp1 * 3.6) <= 2 && drive.hudTime !== '0:00.0' && /\d°\/6/.test(drive.hudPos) && drive.distLeft.includes('FALTAN') && drive.progressLeft !== '' && drive.engine, JSON.stringify({ speed: Math.round(drive.sp1 * 3.6), dist: Math.round(drive.d1 - drive.d0), ui: drive.uiSpeed }));

// Para las pruebas de manejo/combate despejamos el tráfico y los baches; las
// pruebas específicas de tráfico y baches los reactivan más abajo.
await p.evaluate(() => {
  const g = window.__TOLO__.game;
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
});

// 5a) Auto-acelerar: con el ajuste activo la moto acelera sin tocar acelerador
const autoDrive = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  g.debugControls = null;
  g.setSetting('autoAccel', true);
  g.state = 'race';
  pl.crashed = false; pl.dead = false; pl.finished = false; pl.distance = 100; pl.x = 0; pl.speed = 0; pl.steer = 0;
  pl.hp = pl.maxHp; pl.attackCharging = false; pl.slowTimer = 0; pl.stunTimer = 0;
  for (let i = 0; i < 20; i++) g.update(0.05);
  const out = { speed: pl.speed, distance: pl.distance, auto: g.autoAccel };
  g.setSetting('autoAccel', false);
  g.debugControls = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  T.ui.updateHUD(g);
  return out;
});
check('ajuste auto-acelerar: acelera solo sin mantener tecla', autoDrive.auto && autoDrive.speed > 5 && autoDrive.distance > 100, JSON.stringify(autoDrive));

// 5) Manejo lateral y barrera
const steer = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  pl.distance = 300; pl.x = 0; pl.speed = 30;
  g.debugControls = { accel: true, brake: false, steer: 1, boost: false, punchLeft: false, punchRight: false, horn: false };
  T.step(1.0);
  const xRight = pl.x;
  const leanRight = pl.bike.lean.rotation.z;
  const riderRight = pl.riderMount.rotation.z;
  T.step(3.0);
  const xLimit = pl.x;
  const limit = g.route.roadHalf - 0.78;
  g.debugControls.steer = -1;
  T.step(1.4);
  const xBack = pl.x;
  g.debugControls.steer = 0;
  g.debugControls.accel = false;
  g.debugControls.brake = true;
  const spBeforeBrake = pl.speed;
  T.step(0.35);
  const brakePitch = pl.pitch;
  const spAfterBrake = pl.speed;
  // volver a acelerar para dejar el estado prolijo
  g.debugControls.brake = false;
  g.debugControls.accel = true;
  return { xRight, xLimit, limit, xBack, brakePitch, spAfterBrake, spBeforeBrake, leanRight, riderRight, shake: g.cameraShake };
});
check('el manejo lateral respeta la barrera, inclina la moto y frena con cabeceo', steer.xRight > 1.5 && steer.xLimit <= steer.limit + 0.02 && steer.xBack < steer.xLimit - 1, JSON.stringify(steer));
check('movimiento realista: piloto y moto se inclinan al doblar y hunden la horquilla al frenar', Math.abs(steer.leanRight) > 0.12 && Math.abs(steer.riderRight) > 0.025 && steer.brakePitch < -0.015 && steer.spAfterBrake < steer.spBeforeBrake, JSON.stringify({ leanRight: +steer.leanRight.toFixed(3), riderRight: +steer.riderRight.toFixed(3), brakePitch: +steer.brakePitch.toFixed(3) }));

// 6) Nitro
const nitro = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  pl.x = 0; pl.distance = 500; pl.speed = 42; pl.boost = 100; pl.boosting = false;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: true, punchLeft: false, punchRight: false, horn: false };
  T.step(1.2);
  const boosting = { boosting: pl.boosting, speed: pl.speed, boost: pl.boost, maxBase: pl.baseMaxSpeed, flame: pl.bike.flame.visible, speedFx: document.getElementById('speedFx').classList.contains('boost') };
  g.debugControls.boost = false;
  T.step(1.0);
  const after = { boosting: pl.boosting, boost: pl.boost, flame: pl.bike.flame.visible, speedFx: document.getElementById('speedFx').classList.contains('boost') };
  return { boosting, after };
});
check('nitro acelera por encima del máximo, se recarga y activa líneas de velocidad', nitro.boosting.boosting && nitro.boosting.speed > nitro.boosting.maxBase * 1.03 && nitro.boosting.boost < 92 && nitro.boosting.flame && nitro.boosting.speedFx && !nitro.after.boosting && !nitro.after.flame && !nitro.after.speedFx && nitro.after.boost > nitro.boosting.boost, JSON.stringify(nitro));

// 7) Pickup real de arma y combate
const pickupWeapon = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  g.debugControls = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  const pk = g.pickups.find((x) => x.active && x.type !== 'pavo') || g.pickups.find((x) => x.active);
  if (!pk) return { none: true };
  const type = pk.type;
  // Aislar al jugador de los rivales y de otros pickups para que agarre solo el elegido
  for (const r of g.racers) if (r !== pl) { r.distance = pk.distance + 800; r.x = -5; r.crashed = false; r.dead = false; }
  let off = 0;
  for (const p2 of g.pickups) {
    if (p2 === pk) continue;
    p2.distance = pk.distance + 600 + off * 55;
    p2.x = 6;
    off++;
  }
  pl.weapon = 'fists'; pl.uses = Infinity; pl.heldWeapon = null; pl.attackCharging = false; pl.chargeSide = 0;
  g.attachWeapon(pl);
  g.stats.pickups = 0;
  pl.distance = pk.distance - 0.2; pl.x = pk.x; pl.speed = 20;
  g.updatePickups(0.016);
  T.ui.update(0.1, g);
  return {
    type, active: pk.active, weapon: pl.weapon, uses: pl.uses,
    held: !!pl.heldWeapon, toast: T.ui.lastToast?.text || '',
    weaponName: document.getElementById('weaponName').textContent,
    statsPickups: g.stats.pickups,
  };
});
check('recoger un arma del camino la equipa y actualiza el HUD', !pickupWeapon.none && !pickupWeapon.active && pickupWeapon.weapon === pickupWeapon.type && pickupWeapon.held && pickupWeapon.statsPickups >= 1 && pickupWeapon.weaponName.length > 2, JSON.stringify(pickupWeapon));

const combat = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const rival = g.racers.find((r) => !r.isPlayer);
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race';
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; pl.combo = 0;
  g.prepareChallenges();
  for (const r of g.racers) {
    if (r !== pl && r !== rival) { r.distance = 900; r.x = -4; revive(r); }
  }
  revive(pl); revive(rival);
  pl.distance = 600; pl.x = 0; pl.speed = 28; pl.attackCd = 0; pl.hp = pl.maxHp; pl.shield = 0; pl.invuln = 0;
  rival.distance = 600; rival.x = 1.25; rival.speed = 28; rival.hp = rival.maxHp; rival.shield = 0; rival.weapon = 'fists';
  pl.weapon = 'palo'; pl.uses = 3; g.attachWeapon(pl);
  g.updateRacerTag(rival);
  const hp0 = rival.hp;
  const ok = g.attemptAttack(pl, 1);
  const hit = {
    ok, hp0, hp1: rival.hp, uses: pl.uses, dmg: hp0 - rival.hp,
    hits: g.stats.hits, hitFlash: rival.hitFlash, fx: T.fx.items.length,
    number: document.querySelectorAll('#dmgLayer .dmg-num').length,
  };
  // cooldown: no debe pegar dos veces seguidas
  pl.attackCd = 0.3;
  const blocked = g.attemptAttack(pl, 1);
  // romper el arma a golpes
  let safety = 0;
  while (pl.weapon === 'palo' && safety++ < 6) {
    pl.attackCd = 0;
    revive(rival);
    rival.hp = rival.maxHp; rival.shield = 0;
    rival.x = pl.x + 1.1; rival.distance = pl.distance;
    g.attemptAttack(pl, 1);
  }
  const broken = { weapon: pl.weapon, usesInf: !Number.isFinite(pl.uses), held: !!pl.heldWeapon };
  // golpe letal: si la vida llega a 0 muere y NO vuelve a levantarse
  revive(rival);
  rival.hp = 4; rival.x = pl.x + 1.0; rival.distance = pl.distance;
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl); pl.attackCd = 0; pl.attackSide = 1;
  const kos0 = g.stats.kos;
  g.attemptAttack(pl, 1);
  const ko = { crashed: rival.crashed, dead: rival.dead, hp: rival.hp, kos: g.stats.kos - kos0, timer: rival.crashTimer };
  rival.crashTimer = 0.01;
  const respawnedDead = g.updateCrashedState(rival, 0.05);
  for (let i = 0; i < 30; i++) g.updateCrashedState(rival, 0.05);
  const stayedDown = { crashed: rival.crashed, dead: rival.dead, hp: rival.hp, respawnedFlag: respawnedDead, attached: rival.riderMount.parent === rival.group };
  // dos golpes (sin matar) lo tiran de la moto y después vuelve a subir
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; pl.combo = 0;
  const two = g.racers.find((r) => !r.isPlayer && r !== rival && r.stability <= 1.15) || rival;
  revive(two);
  two.hp = two.maxHp; two.shield = 0; two.x = pl.x + 1.05; two.distance = pl.distance; two.speed = 24;
  pl.attackCd = 0;
  const hit1 = g.attemptAttack(pl, 1);
  const afterOne = { crashed: two.crashed, hp: two.hp, stagger: two.stagger };
  pl.attackCd = 0; two.x = pl.x + 1.05; two.distance = pl.distance;
  const hit2 = g.attemptAttack(pl, 1);
  const afterTwo = { crashed: two.crashed, dead: two.dead, hp: two.hp, stagger: two.stagger };
  let twoRespawned = false;
  if (afterTwo.crashed) { two.crashTimer = 0.01; twoRespawned = g.updateCrashedState(two, 0.05); }
  const twoBack = { crashed: two.crashed, dead: two.dead, hp: two.hp, invuln: two.invuln, respawnedFlag: twoRespawned };
  // objeto muy duro (palo): un solo golpe lo desmonta sin matarlo
  const hard = g.racers.find((r) => !r.isPlayer && r !== rival && r !== two) || rival;
  revive(hard);
  hard.hp = hard.maxHp; hard.shield = 0; hard.x = pl.x + 1.1; hard.distance = pl.distance; hard.speed = 24;
  pl.weapon = 'palo'; pl.uses = 6; g.attachWeapon(pl); pl.attackCd = 0; pl.attackCharging = false;
  const hardHit = g.attemptAttack(pl, 1);
  const hardDown = { hit: hardHit, crashed: hard.crashed, dead: hard.dead, hp: hard.hp };
  // casco: escudo que absorbe daño
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl); pl.attackCharging = false; pl.chargeSide = 0; pl.attackCharge = 0;
  g.givePickup(pl, { type: 'casco' });
  const shield0 = pl.shield;
  const hpBefore = pl.hp;
  g.damageRacer(pl, 10, null);
  const shieldAfter = pl.shield;
  const hpAfterBlock = pl.hp;
  // pegar con casco al rival
  revive(rival);
  rival.hp = rival.maxHp; rival.shield = 0; rival.invuln = 0; rival.distance = pl.distance; rival.x = pl.x + 1.1; pl.attackCd = 0;
  const cascoHit = g.attemptAttack(pl, 1);
  // bocina en área
  pl.weapon = 'bocina'; pl.uses = 2; pl.attackCd = 0; g.attachWeapon(pl);
  const r2 = g.racers.find((r) => !r.isPlayer && r !== rival);
  revive(r2);
  r2.distance = pl.distance; r2.x = pl.x - 1.4; r2.hp = r2.maxHp; r2.shield = 0;
  revive(rival);
  rival.distance = pl.distance; rival.x = pl.x + 1.2; rival.hp = rival.maxHp; rival.shield = 0;
  const area = g.attemptAttack(pl, -1);
  const areaDmg = r2.hp < r2.maxHp && rival.hp <= rival.maxHp;
  // limpiar armas y revivir a todos para las pruebas siguientes
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl);
  pl.attackCharging = false; pl.chargeSide = 0; pl.attackCharge = 0; pl.attackAnim = 0; pl.attackSide = 0;
  for (const r of g.racers) { revive(r); r.hp = r.maxHp; r.shield = 0; r.stagger = 0; }
  return { hit, blocked, broken, ko, stayedDown, twoHit: { hit1, hit2, afterOne, afterTwo, twoBack }, hardDown, shield0, shieldAfter, hpBefore, hpAfterBlock, cascoHit, area, areaDmg };
});
check('golpear con palo daña, gasta usos y muestra daño', combat.hit.ok && combat.hit.dmg >= 15 && combat.hit.uses === 2 && combat.hit.hits >= 1 && combat.hit.hitFlash > 0 && combat.hit.number >= 1 && combat.blocked === false, JSON.stringify(combat.hit));
check('el arma se rompe y vuelven los puños', combat.broken.weapon === 'fists' && combat.broken.usesInf && !combat.broken.held, JSON.stringify(combat.broken));
check('los pilotos caen con un par de golpes o con un objeto muy duro, y se vuelven a subir si están vivos', combat.twoHit.hit1 && !combat.twoHit.afterOne.crashed && combat.twoHit.afterTwo.crashed && !combat.twoHit.afterTwo.dead && combat.twoHit.afterTwo.hp > 0 && combat.twoHit.twoBack.respawnedFlag && !combat.twoHit.twoBack.crashed && !combat.twoHit.twoBack.dead && combat.twoHit.twoBack.hp >= 55 && combat.twoHit.twoBack.invuln > 0 && combat.hardDown.hit && combat.hardDown.crashed && !combat.hardDown.dead && combat.hardDown.hp > 0, JSON.stringify({ two: combat.twoHit, hard: combat.hardDown }));
check('si los matan caen y no se vuelven a levantar nunca', combat.ko.crashed && combat.ko.dead && combat.ko.hp === 0 && combat.ko.kos >= 1 && combat.stayedDown.crashed && combat.stayedDown.dead && combat.stayedDown.hp === 0 && !combat.stayedDown.respawnedFlag && combat.stayedDown.attached, JSON.stringify({ ko: combat.ko, stayed: combat.stayedDown }));
check('casco da escudo, bloquea daño y golpea', combat.shield0 >= 25 && combat.shieldAfter === combat.shield0 - 10 && combat.hpAfterBlock === combat.hpBefore && combat.cascoHit, JSON.stringify({ shield0: combat.shield0, shieldAfter: combat.shieldAfter }));
check('bocina golpea en área a varios rivales', combat.area && combat.areaDmg, JSON.stringify({ area: combat.area, areaDmg: combat.areaDmg }));

// 7c) Peso, resistencia, golpe cargado (mantener) y caída real con piloto despedido
const heavyTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  g.state = 'race'; g.heat = 0; g.copCooldown = 9; g.deactivateCop();
  g.debugControls = null;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; pl.combo = 0;
  const weak = g.racers.find((r) => !r.isPlayer && r.size === 'small' && r.bodyType === 'thin') ||
    g.racers.find((r) => !r.isPlayer && r.size === 'small');
  const strong = g.racers.find((r) => !r.isPlayer && r.size === 'big' && r.bodyType === 'fat') ||
    g.racers.find((r) => !r.isPlayer && r.size === 'big');
  const stats = {
    weakName: weak?.cfg.full, strongName: strong?.cfg.full,
    weak: weak ? { stability: weak.stability, damageMul: weak.damageMul, hp: weak.maxHp, speed: weak.baseMaxSpeed, accel: weak.accel, scale: weak.riderMount.children[0]?.scale.x } : null,
    strong: strong ? { stability: strong.stability, damageMul: strong.damageMul, hp: strong.maxHp, speed: strong.baseMaxSpeed, accel: strong.accel, scale: strong.riderMount.children[0]?.scale.x } : null,
  };
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  const setup = (target) => {
    for (const r of g.racers) {
      if (r !== pl && r !== target) { r.distance = 1600; r.x = -6; revive(r); }
    }
    revive(pl);
    g.furyTimer = 0; g.combo = 0; g.comboTimer = 0;
    pl.distance = 300; pl.x = 0; pl.speed = 24; pl.hp = pl.maxHp;
    pl.shield = 0; pl.attackCd = 0; pl.attackCharging = false; pl.attackCharge = 0; pl.chargeSide = 0;
    pl.weapon = 'fists'; pl.uses = Infinity; if (pl.heldWeapon) { g.attachWeapon(pl); }
    revive(target);
    target.distance = 300; target.x = 1.02; target.hp = target.maxHp; target.shield = 0;
    target.weapon = 'fists';
    if (target.heldWeapon) { g.attachWeapon(target); }
    g.updateRacerTag?.(target);
  };
  // media carga tumba a un flaquito pero no a un grandote
  setup(weak);
  pl.attackCd = 0;
  const hitWeak = g.attemptAttack(pl, 1, 1 + 0.5 * 0.9, 0.5);
  const weakDown = weak.crashed;
  pl.attackCd = 0;
  setup(strong);
  const strongHp0 = strong.hp;
  const hitStrong = g.attemptAttack(pl, 1, 1 + 0.5 * 0.9, 0.5);
  const strongHalf = { hit: hitStrong, crashed: strong.crashed, hpDrop: strongHp0 - strong.hp };
  // cargar botón sostenido (0.9 s) y soltar: golpe demoledor y piloto despedido
  setup(strong);
  pl.attackCd = 0;
  const hold = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: true, punchLeftHeld: false, punchRightHeld: true, horn: false };
  for (let i = 0; i < 18; i++) g.updatePlayerAttack(0.05, hold, pl);
  T.ui.updateHUD(g);
  const chargeHud = {
    charging: pl.attackCharging, charge: +pl.attackCharge.toFixed(2),
    active: document.getElementById('chargeMeter').classList.contains('active'),
    heavyCls: document.getElementById('chargeMeter').classList.contains('heavy'),
    label: document.getElementById('chargeLabel').textContent,
    pct: document.getElementById('chargePct').textContent,
    targetStillUp: !strong.crashed,
  };
  const release = { ...hold, punchRight: false, punchRightHeld: false };
  g.updatePlayerAttack(0.05, release, pl);
  T.ui.updateHUD(g);
  const afterRelease = {
    charging: pl.attackCharging, charge: pl.attackCharge,
    label: document.getElementById('chargeLabel').textContent,
    fill: document.getElementById('chargeFill').style.width,
    crashed: strong.crashed, toast: T.ui.lastToast?.text || '',
  };
  // animación de caída: piloto separado de la moto, vuela/rueda y vuelve al reaparar
  const rm = strong.riderMount;
  const homeY = rm.userData.homePos?.y ?? rm.position.y;
  const detached = strong.crashRiderDetached && rm.parent === strong.group && rm.parent !== strong.bike.lean;
  const before = { x: rm.position.x, y: rm.position.y, z: rm.position.z, rz: rm.rotation.z, yaw: strong.group.rotation.y, dist: strong.distance, speed: strong.crashSpeed, leanZ: strong.bike.lean.rotation.z };
  for (let i = 0; i < 5; i++) g.updateCrashedState(strong, 0.08);
  const mid = { x: rm.position.x, y: rm.position.y, z: rm.position.z, rz: rm.rotation.z, yaw: strong.group.rotation.y, dist: strong.distance, speed: strong.crashSpeed, leanZ: strong.bike.lean.rotation.z, crashed: strong.crashed };
  strong.crashTimer = 0.01;
  const respawned = g.updateCrashedState(strong, 0.05);
  const afterRespawn = { crashed: strong.crashed, dead: strong.dead, attached: rm.parent === strong.bike.lean, pos: [rm.position.x, rm.position.y, rm.position.z], hp: strong.hp, invuln: strong.invuln, respawnedFlag: respawned };
  // input: mantener devuelve held, soltar y toque rápido devuelven press
  T.input.press('punchRight', true);
  const in1 = T.input.poll();
  const in2 = T.input.poll();
  T.input.press('punchRight', false);
  const in3 = T.input.poll();
  T.input.press('punchLeft', true); T.input.press('punchLeft', false);
  const in4 = T.input.poll();
  const inputFlow = {
    press1: in1.punchRight && in1.punchRightHeld, hold2: !in2.punchRight && in2.punchRightHeld,
    release3: !in3.punchRightHeld && !in3.punchRight,
    tap4: in4.punchLeft && !in4.punchLeftHeld,
  };
  // limpiar
  g.deactivateCop(); g.heat = 0; g.copCooldown = 9; pl.attackCharging = false; pl.attackCharge = 0;
  T.ui.updateHUD(g);
  return { stats, hitWeak, weakDown, strongHalf, chargeHud, afterRelease, detached, before, mid, afterRespawn, inputFlow, homeY };
});
check('peso y resistencia: grandotes aguantan más, chiquitos corren más y resisten menos', heavyTest.stats.weak && heavyTest.stats.strong && heavyTest.stats.strong.stability > heavyTest.stats.weak.stability * 1.9 && heavyTest.stats.strong.hp > heavyTest.stats.weak.hp && heavyTest.stats.weak.speed > heavyTest.stats.strong.speed * 1.15 && heavyTest.stats.weak.accel > heavyTest.stats.strong.accel && heavyTest.stats.strong.damageMul < heavyTest.stats.weak.damageMul * 0.7 && heavyTest.stats.strong.scale > heavyTest.stats.weak.scale * 1.15, JSON.stringify(heavyTest.stats));
check('golpe sostenido: media carga tumba al flaquito, el grandote aguanta y la carga completa lo desmonta', heavyTest.hitWeak && heavyTest.weakDown && heavyTest.strongHalf.hit && !heavyTest.strongHalf.crashed && heavyTest.strongHalf.hpDrop > 5 && heavyTest.chargeHud.charging && heavyTest.chargeHud.charge === 1 && heavyTest.chargeHud.active && heavyTest.chargeHud.heavyCls && heavyTest.chargeHud.label.includes('DEMOLEDOR') && heavyTest.chargeHud.pct === '100%' && heavyTest.chargeHud.targetStillUp && !heavyTest.afterRelease.charging && heavyTest.afterRelease.crashed && heavyTest.afterRelease.toast.includes('DEMOLEDOR') && heavyTest.afterRelease.label.includes('MANTENÉ') && heavyTest.afterRelease.fill === '0%', JSON.stringify({ stats: heavyTest.stats, charge: heavyTest.chargeHud, release: heavyTest.afterRelease }));
check('caída real: piloto despedido de la moto, rueda y vuelve al reaparar', heavyTest.detached && heavyTest.mid.crashed && heavyTest.mid.dist > heavyTest.before.dist && Math.abs(heavyTest.mid.rz - heavyTest.before.rz) > 0.2 && Math.abs(heavyTest.mid.leanZ) > Math.abs(heavyTest.before.leanZ) + 0.2 && heavyTest.mid.speed < heavyTest.before.speed && heavyTest.afterRespawn.respawnedFlag && !heavyTest.afterRespawn.crashed && !heavyTest.afterRespawn.dead && heavyTest.afterRespawn.attached && Math.abs(heavyTest.afterRespawn.pos[1] - heavyTest.homeY) < 0.05 && heavyTest.afterRespawn.hp >= 55 && heavyTest.afterRespawn.invuln > 0, JSON.stringify({ before: heavyTest.before, mid: heavyTest.mid, respawn: heavyTest.afterRespawn, homeY: heavyTest.homeY }));
// 7d) Motos GLB nuevas y piloto sujetando el manubrio / golpeando con cada brazo
const riderBikeTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race';
  for (const r of g.racers) {
    if (r.isPlayer) continue;
    if (r.crashed || r.dead) revive(r);
  }
  revive(pl);
  pl.hp = pl.maxHp; pl.shield = 0; pl.distance = 320; pl.x = 0; pl.speed = 24; pl.carCd = 1;
  pl.weapon = 'fists'; pl.uses = Infinity; pl.attackCharging = false; pl.attackCharge = 0; pl.chargeSide = 0;
  pl.attackAnim = 0; pl.attackSide = 1; pl.riderMount.rotation.set(0, 0, 0); pl.bike.lean.rotation.set(0, 0, 0);
  if (pl.heldWeapon) g.attachWeapon(pl);
  const models = g.racers.map((r) => r.bike.modelId);
  const armsOk = g.racers.every((r) => {
    const rd = r.riderMount?.userData?.rider;
    return !!rd && !rd.fallback && !!rd.ik && !!rd.ik.arms?.left && !!rd.ik.arms?.right;
  });
  const getHandGrip = () => {
    const rm = pl.riderMount, model = rm.userData.rider.model;
    T.scene.updateMatrixWorld(true); pl.group.updateMatrixWorld(true); model.updateMatrixWorld(true);
    const hl = model.getObjectByName('hand_l'), hr = model.getObjectByName('hand_r');
    const wl = new T.THREE.Vector3(), wr = new T.THREE.Vector3(), gl = new T.THREE.Vector3(), gr = new T.THREE.Vector3();
    hl.getWorldPosition(wl); hr.getWorldPosition(wr);
    gl.copy(pl.bike.fit.grips.left).applyMatrix4(pl.bike.lean.matrixWorld);
    gr.copy(pl.bike.fit.grips.right).applyMatrix4(pl.bike.lean.matrixWorld);
    return { dl: wl.distanceTo(gl), dr: wr.distanceTo(gr) };
  };
  // Brazos flexionados en todos los pilotos/motos (alcance < 92% del brazo)
  for (const r of g.racers) {
    revive(r); g.resetRacerRider(r);
    r.attackAnim = 0; r.attackCharging = false; r.attackSide = 0; r.padTurbo = 0; r.airborne = false; r.airY = 0;
    r.riderMount.rotation.set(0, 0, 0); r.bike.lean.rotation.set(0, 0, 0); r.bike.lean.position.y = 0;
    g.updateRacerVisual(r, 0.016);
  }
  const armRatios = g.racers.map((r) => {
    const rd = r.riderMount.userData.rider, arm = rd.ik.arms.left;
    T.scene.updateMatrixWorld(true); r.group.updateMatrixWorld(true);
    const S = new T.THREE.Vector3(), H = new T.THREE.Vector3();
    arm.upper.getWorldPosition(S); arm.hand.getWorldPosition(H);
    return H.distanceTo(S) / ((arm.L1 + arm.L2) * rd.scale);
  });
  const maxRatio = Math.max(...armRatios), minRatio = Math.min(...armRatios);
  pl.attackAnim = 0; pl.attackCharging = false;
  const savedTime = g.time, savedSteer = pl.steer, savedSpeed = pl.speed;
  g.time = 1.0; pl.steer = 0.7; pl.speed = 32;
  g.updateRacerVisual(pl, 0.016);
  const hold = getHandGrip();
  const poseA = pl.riderMount.userData.rider.model.position.clone();
  g.time = 1.42; pl.steer = -0.7;
  g.updateRacerVisual(pl, 0.016);
  const poseB = pl.riderMount.userData.rider.model.position.clone();
  const holdB = getHandGrip();
  const anim = { moveX: Math.abs(poseB.x - poseA.x), moveY: Math.abs(poseB.y - poseA.y), moveZ: Math.abs(poseB.z - poseA.z), holdB: Math.max(holdB.dl, holdB.dr) };
  g.time = savedTime; pl.steer = savedSteer; pl.speed = savedSpeed;
  pl.attackAnim = 0.14; pl.attackSide = 1;
  g.updateRacerVisual(pl, 0.016);
  const punchR = getHandGrip();
  pl.attackAnim = 0.14; pl.attackSide = -1;
  g.updateRacerVisual(pl, 0.016);
  const punchL = getHandGrip();
  // arma en la mano izquierda al cargar el golpe izquierdo
  revive(pl); pl.distance = 320; pl.x = 0; pl.speed = 24; pl.attackCd = 0; pl.attackAnim = 0; pl.attackCharging = false;
  pl.weapon = 'palo'; pl.uses = 6; g.attachWeapon(pl);
  const holdL = { accel: false, brake: false, steer: 0, boost: false, punchLeft: true, punchRight: false, punchLeftHeld: true, punchRightHeld: false, horn: false };
  g.updatePlayerAttack(0.05, holdL, pl);
  const weapon = {
    charging: pl.attackCharging && pl.chargeSide === -1,
    weaponSide: pl.riderMount.userData.weaponSide,
    weaponHand: pl.heldWeapon?.parent?.name || '',
    held: !!pl.heldWeapon,
  };
  pl.attackCharging = false; pl.attackCharge = 0; pl.chargeSide = 0;
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl);
  revive(pl); pl.attackAnim = 0; pl.attackSide = 0;
  g.updateRacerVisual(pl, 0.016);
  return {
    models, distinct: [...new Set(models)], armsOk,
    hold: { dl: hold.dl, dr: hold.dr }, armMax: maxRatio, armMin: minRatio, anim,
    punchR: { rightMove: punchR.dr - hold.dr, leftStay: Math.abs(punchR.dl - hold.dl) },
    punchL: { leftMove: punchL.dl - hold.dl, rightStay: Math.abs(punchL.dr - hold.dr) },
    weapon,
  };
});
check('motos GLB bonitas y variadas en la carrera', riderBikeTest.models.every((m) => m && m !== 'procedural') && riderBikeTest.distinct.length >= 3 && riderBikeTest.armsOk, JSON.stringify({ models: riderBikeTest.models, distinct: riderBikeTest.distinct }));
check('el piloto sujeta el manubrio con ambas manos', riderBikeTest.hold.dl <= 0.16 && riderBikeTest.hold.dr <= 0.16, JSON.stringify(riderBikeTest.hold));
check('brazos flexionados con codo y cuerpo animado sin soltar el manubrio', riderBikeTest.armMax <= 0.92 && riderBikeTest.armMin >= 0.4 && riderBikeTest.anim.moveX > 0.008 && riderBikeTest.anim.holdB <= 0.16, JSON.stringify({ max: +riderBikeTest.armMax.toFixed(3), min: +riderBikeTest.armMin.toFixed(3), anim: riderBikeTest.anim }));
check('los brazos se separan al pegar con puño o con objeto, izquierda o derecha', riderBikeTest.punchR.rightMove > 0.25 && riderBikeTest.punchR.leftStay < 0.16 && riderBikeTest.punchL.leftMove > 0.25 && riderBikeTest.punchL.rightStay < 0.16 && riderBikeTest.weapon.charging && riderBikeTest.weapon.held && riderBikeTest.weapon.weaponSide === -1 && riderBikeTest.weapon.weaponHand === 'hand_l', JSON.stringify(riderBikeTest));
// 7d2) Golpes más reales: sacudida física de moto/piloto y reacción al recibir impacto
const hitFeel = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race';
  for (const r of g.racers) { if (r !== pl) { r.distance = 1600; r.x = -4; revive(r); } }
  revive(pl);
  pl.distance = 500; pl.x = 0; pl.speed = 28; pl.hp = pl.maxHp; pl.shield = 0; pl.carCd = 9;
  pl.weapon = 'fists'; pl.uses = Infinity; if (pl.heldWeapon) g.attachWeapon(pl);
  pl.attackCharging = false; pl.attackCharge = 0; pl.chargeSide = 0; pl.attackCd = 0;
  g.resetHitReaction(pl);
  const target = g.racers.find((r) => !r.isPlayer);
  revive(target);
  target.distance = pl.distance + 0.35; target.x = pl.x + 1.05; target.speed = 28;
  target.hp = target.maxHp; target.shield = 0; target.weapon = 'fists';
  if (target.heldWeapon) g.attachWeapon(target);
  g.resetHitReaction(target);
  target.bike.lean.rotation.set(0, 0, 0); target.riderMount.rotation.set(0, 0, 0);
  g.updateRacerVisual(target, 0.016);
  const base = {
    x: target.x, leanZ: target.bike.lean.rotation.z,
    riderZ: target.riderMount.rotation.z, riderY: target.riderMount.rotation.y, hp: target.hp,
  };
  pl.attackCd = 0; pl.attackAnim = 0; pl.attackSide = 1;
  const hitOk = g.attemptAttack(pl, 1, 1, 0.1);
  const first = {
    hitOk, hitReact: target.hitReact, hitPower: target.hitPower, hitStun: target.hitStun,
    hitFlash: target.hitFlash, knockX: target.knockX, rollVel: target.hitRollVel,
    riderRollVel: target.riderRollVel, attackAnim: pl.attackAnim, dmg: base.hp - target.hp,
    fx: T.fx.items.length, smoke: T.fx.smokeItems.length,
  };
  for (let i = 0; i < 5; i++) { g.updateHitPhysics(target, 1 / 60); g.updateRacerVisual(target, 1 / 60); }
  const after = {
    x: target.x, leanZ: target.bike.lean.rotation.z, riderZ: target.riderMount.rotation.z,
    riderY: target.riderMount.rotation.y, riderX: target.riderMount.rotation.x,
    hitRoll: target.hitRoll, hitYaw: target.hitYaw, riderRoll: target.riderRoll,
    riderTwist: target.riderTwist, riderPitch: target.riderPitch, riderLift: target.riderLift,
    hitStun: target.hitStun,
  };
  // Ahora el jugador recibe un golpe: flash, sacudida de cámara y resortes propios
  const enemy = g.racers.find((r) => r !== pl && r !== target);
  revive(enemy);
  enemy.distance = pl.distance + 0.4; enemy.x = pl.x - 1.05; enemy.speed = 28;
  enemy.attackCd = 0; enemy.weapon = 'fists'; enemy.crashed = false;
  target.distance = 1600; target.x = -4;
  g.resetHitReaction(pl);
  pl.attackCharging = false; pl.attackCharge = 0; pl.hp = pl.maxHp; pl.shield = 0; pl.invuln = 0;
  pl.x = 0; pl.distance = 500; g.cameraShake = 0;
  const hurtBefore = T.ui.hurtCount;
  const hurtOk = g.attemptAttack(enemy, 1, 1, 0.12);
  const gotHit = {
    hurtOk, hpDrop: pl.maxHp - pl.hp, playerHitReact: pl.hitReact, playerHitStun: pl.hitStun,
    playerRollVel: pl.hitRollVel, playerRiderRollVel: pl.riderRollVel,
    hurtFlash: T.ui.hurtCount - hurtBefore, shakeUp: g.cameraShake > 0,
    flashAlpha: document.getElementById('hurtFlash').style.getPropertyValue('--hurt-alpha'),
  };
  // Limpiar todo para las pruebas siguientes
  for (const r of g.racers) {
    revive(r); g.resetHitReaction(r); r.hp = r.maxHp; r.shield = 0; r.stagger = 0;
    r.slowTimer = 0; r.stunTimer = 0; r.attackCd = 0; r.attackCharging = false; r.attackCharge = 0; r.chargeSide = 0;
  }
  pl.weapon = 'fists'; pl.uses = Infinity; if (pl.heldWeapon) g.attachWeapon(pl);
  pl.attackAnim = 0; pl.attackSide = 0; pl.hp = pl.maxHp; pl.invuln = 0; pl.shield = 0;
  pl.x = 0; pl.distance = 500; target.x = -4; target.distance = 1600; enemy.x = -4; enemy.distance = 1600;
  g.updateRacerVisual(pl, 0.016); g.updateRacerVisual(target, 0.016);
  g.deactivateCop(); g.heat = 0; g.copCooldown = 9;
  return { base, first, after, gotHit };
});
check('golpes más reales: sacudida física de moto y piloto, retroceso, descontrol breve y cámara/flash al recibir', hitFeel.first.hitOk && hitFeel.first.dmg >= 5 && hitFeel.first.hitReact > 0.3 && hitFeel.first.hitPower > 0.4 && hitFeel.first.hitStun > 0.05 && hitFeel.first.hitFlash > 0 && hitFeel.first.knockX > 0.2 && hitFeel.first.rollVel > 1 && hitFeel.first.riderRollVel > 1 && hitFeel.first.attackAnim > 0.25 && hitFeel.first.fx > 0 && hitFeel.first.smoke > 0 && Math.abs(hitFeel.after.x - hitFeel.base.x) > 0.03 && Math.abs(hitFeel.after.leanZ - hitFeel.base.leanZ) > 0.04 && Math.abs(hitFeel.after.riderZ - hitFeel.base.riderZ) > 0.05 && Math.abs(hitFeel.after.riderTwist) > 0.05 && Math.abs(hitFeel.after.riderPitch) > 0.03 && Math.abs(hitFeel.after.hitRoll) > 0.03 && Math.abs(hitFeel.after.hitYaw) > 0.03 && hitFeel.after.hitStun < hitFeel.first.hitStun && hitFeel.gotHit.hurtOk && hitFeel.gotHit.hpDrop > 0 && hitFeel.gotHit.playerHitReact > 0.3 && hitFeel.gotHit.playerHitStun > 0.05 && hitFeel.gotHit.playerRollVel > 1 && hitFeel.gotHit.playerRiderRollVel > 1 && hitFeel.gotHit.hurtFlash === 1 && hitFeel.gotHit.shakeUp && Number(hitFeel.gotHit.flashAlpha) >= 0.6, JSON.stringify(hitFeel));

// 7e) Retos del Barrio, FURIA CALLEJERA y tramos de la ruta larga
const designTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race';
  // --- Retos del Barrio: 3 retos, progreso, recompensa pendiente y HUD/menú ---
  g.prepareChallenges(); T.ui.refreshMenu();
  const menuCount = document.querySelectorAll('#menuChallenges .mc-item').length;
  const menuText = document.getElementById('menuChallenges').textContent;
  const chIds = g.challenges.map((c) => c.id);
  const rewards = g.challenges.map((c) => c.reward);
  const coinsBefore = g.records.coins;
  const first = g.challenges[0];
  g.advanceChallenge(first.id, first.target, true);
  const done = {
    done: first.done, progress: first.progress, target: first.target,
    challengeCoins: g.stats.challengeCoins, challengesDone: g.stats.challengesDone,
    lastEvent: T.ui.lastEvent?.text || '', coinsUnchanged: g.records.coins === coinsBefore,
  };
  T.ui.updateHUD(g);
  const hudRows = document.querySelectorAll('#challengeHud .challenge-row').length;
  const hudHidden = document.getElementById('challengeHud').classList.contains('hidden');
  g.evaluateFinishChallenges(true, 6);
  const metaFailed = g.challenges.some((c) => (c.id === 'noDeath' || c.id === 'finishTop') && c.failed);
  g.prepareChallenges(); T.ui.refreshMenu();
  // --- FURIA CALLEJERA: racha x4, daño aumentado, HUD y decaimiento ---
  revive(pl); pl.hp = pl.maxHp; pl.shield = 0; pl.distance = 320; pl.x = 0; pl.speed = 26;
  pl.attackCd = 0; pl.weapon = 'fists'; pl.uses = Infinity; pl.attackCharging = false;
  if (pl.heldWeapon) g.attachWeapon(pl);
  g.combo = 0; g.comboTimer = 0; g.furyTimer = 0;
  const two = g.racers.find((r) => !r.isPlayer && r.stability >= 1.0) || g.racers.find((r) => !r.isPlayer);
  revive(two); two.hp = two.maxHp; two.shield = 0; two.x = pl.x + 1.0; two.distance = pl.distance; two.speed = 26;
  g.prepareChallenges();
  const hpN0 = two.hp; pl.attackCd = 0; g.attemptAttack(pl, 1); const dmgNormal = hpN0 - two.hp;
  revive(two); two.hp = two.maxHp; two.shield = 0; two.x = pl.x + 1.0; two.distance = pl.distance;
  pl.attackCd = 0; g.combo = 3; g.comboTimer = 3; g.furyTimer = 0;
  g.addCombo(1);
  const fury = { timer: +g.furyTimer.toFixed(1), active: g.furyTimer > 0, count: g.stats.furyCount || 0, lastEvent: T.ui.lastEvent?.text || '' };
  T.ui.updateHUD(g);
  const furyHud = {
    hidden: document.getElementById('furyTag').classList.contains('hidden'),
    time: document.getElementById('furyTime').textContent,
    body: document.body.classList.contains('fury'),
    combo: document.getElementById('comboTag').textContent,
  };
  const hpF0 = two.hp; g.attemptAttack(pl, 1); const dmgFury = hpF0 - two.hp;
  const dmgRatios = { normal: dmgNormal, fury: dmgFury, boosted: dmgFury > dmgNormal * 1.06 };
  pl.distance = 330; pl.x = 0; pl.speed = 0; pl.crashed = false; g.furyTimer = 0.12;
  g.updateRace(0.25, { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false });
  T.ui.updateHUD(g);
  const furyAfter = { timer: g.furyTimer, hud: document.getElementById('furyTag').classList.contains('hidden'), body: document.body.classList.contains('fury') };
  // --- Tramos: 4 tramos con splits, bono de monedas y nitro ---
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.state = 'race';
  revive(pl); pl.distance = 0; pl.speed = 30; pl.x = 0; pl.hp = pl.maxHp; pl.boost = 10;
  g.tramo = 0; g.checkpointTimes = []; g._splitStartTime = 0; g.splitFlash = 0; g.stats.splitBonus = 0; g.raceTime = 0;
  g.updateCheckpoints();
  const cp0 = { tramo: g.tramo, times: g.checkpointTimes.length };
  pl.distance = g.raceDistance * 0.26; g.raceTime = 150; g.updateCheckpoints();
  const cp1 = {
    tramo: g.tramo, times: g.checkpointTimes.slice(), splitBonus: g.stats.splitBonus,
    boost: pl.boost, event: T.ui.lastEvent?.text || '',
    splitTicks: document.querySelectorAll('#progressBar .prog-splits i').length,
  };
  pl.distance = g.raceDistance * 0.76; g.raceTime = 420; g.updateCheckpoints();
  const cp3 = { tramo: g.tramo, times: g.checkpointTimes.length, splitBonus: g.stats.splitBonus };
  // dejar todo limpio para las pruebas de tráfico/armas
  g.tramo = 0; g.checkpointTimes = []; g._splitStartTime = 0; g.stats.splitBonus = 0; g.splitFlash = 0;
  g.prepareChallenges(); pl.distance = 320; pl.x = 0; pl.speed = 26; revive(pl); pl.hp = pl.maxHp; g.furyTimer = 0; g.combo = 0; g.comboTimer = 0;
  T.ui.updateHUD(g);
  return { menuCount, menuText, chIds, rewards, done, metaFailed, hudRows, hudHidden, fury, furyHud, dmgRatios, furyAfter, cp0, cp1, cp3 };
});
check('retos del barrio: 3 retos por carrera con recompensa, progreso en HUD y menú', designTest.menuCount === 3 && designTest.hudRows === 3 && !designTest.hudHidden && designTest.chIds.length === 3 && new Set(designTest.chIds).size === 3 && designTest.rewards.every((r) => r >= 40) && designTest.done.done && designTest.done.progress === designTest.done.target && designTest.done.challengeCoins >= 40 && designTest.done.challengesDone === 1 && designTest.done.lastEvent.includes('RETO') && designTest.done.coinsUnchanged && designTest.metaFailed && designTest.menuText.includes('RETO'), JSON.stringify({ ids: designTest.chIds, done: designTest.done, menu: designTest.menuText.slice(0, 80) }));
check('FURIA CALLEJERA: racha x4 activa furia, sube el daño, se ve en el HUD y se apaga', designTest.fury.active && designTest.fury.timer >= 6.5 && designTest.fury.count >= 1 && designTest.fury.lastEvent.includes('FURIA') && !designTest.furyHud.hidden && designTest.furyHud.time.includes('s') && designTest.furyHud.body && /FURIA/i.test(designTest.furyHud.combo) && designTest.dmgRatios.boosted && designTest.furyAfter.timer === 0 && designTest.furyAfter.hud && !designTest.furyAfter.body, JSON.stringify({ fury: designTest.fury, hud: designTest.furyHud, dmg: designTest.dmgRatios, after: designTest.furyAfter }));
check('tramos largos: 4 tramos con split, +10 monedas y nitro en cada uno', designTest.cp0.tramo === 0 && designTest.cp0.times === 0 && designTest.cp1.tramo === 1 && designTest.cp1.times.length === 1 && designTest.cp1.times[0] > 149 && designTest.cp1.splitBonus === 10 && designTest.cp1.boost === 20 && designTest.cp1.event.includes('TRAMO 1/4') && designTest.cp3.tramo === 3 && designTest.cp3.times === 3 && designTest.cp3.splitBonus === 30 && designTest.cp1.splitTicks === 3, JSON.stringify(designTest));

// 7f) Derrape y rango callejero (XP)
const driftTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
    r.slowTimer = 0; r.stunTimer = 0; r.attackCharging = false;
  };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  g.prepareChallenges();
  revive(pl);
  pl.distance = 320; pl.x = 0; pl.speed = 35; pl.boost = 40; pl.steer = 0.85; pl.hp = pl.maxHp;
  pl.drifting = false; pl.driftTime = 0;
  g.stats.driftTime = 0; g.stats.drifts = 0;
  const x0 = pl.x, sp0 = pl.speed, b0 = pl.boost;
  const driftCtrl = { accel: false, brake: true, steer: 0.85, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.integrateRacer(pl, driftCtrl, 0.25);
  const during = {
    drifting: pl.drifting, driftTime: pl.driftTime, speed: pl.speed, speedDrop: sp0 - pl.speed,
    xMove: pl.x - x0, boost: pl.boost, hud: g.hudState.drifting, hudTime: g.hudState.driftTime,
  };
  T.ui.updateHUD(g);
  const hud = {
    hidden: document.getElementById('driftTag').classList.contains('hidden'),
    text: document.getElementById('driftTime').textContent,
  };
  g.integrateRacer(pl, driftCtrl, 0.85);
  const boostBeforeEnd = pl.boost;
  g.integrateRacer(pl, { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false }, 0.1);
  const after = {
    drifting: pl.drifting, driftTime: pl.driftTime, boost: pl.boost,
    boostBonus: pl.boost - boostBeforeEnd, drifts: g.stats.drifts, driftStat: g.stats.driftTime,
  };
  T.ui.updateHUD(g);
  const hudAfterHidden = document.getElementById('driftTag').classList.contains('hidden');
  revive(pl);
  pl.distance = 320; pl.x = 0; pl.speed = 35; pl.boost = 40; pl.steer = 0; pl.drifting = false; pl.driftTime = 0;
  g.integrateRacer(pl, { accel: false, brake: true, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false }, 0.25);
  const normalBrake = { speed: pl.speed, drifting: pl.drifting };
  const ranks = [0, 200, 1200, 5000].map((xp) => g.getRankInfo(xp));
  // dejar todo limpio
  revive(pl);
  pl.distance = 320; pl.x = 0; pl.speed = 26; pl.steer = 0; pl.boost = 60;
  pl.drifting = false; pl.driftTime = 0; pl.hp = pl.maxHp;
  g.stats.driftTime = 0; g.stats.drifts = 0;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges(); g.state = 'race';
  T.ui.updateHUD(g);
  return { during, hud, after, hudAfterHidden, normalBrake, ranks };
});
check('derrape: frena menos y desliza más al doblar, da nitro y se ve en el HUD', driftTest.during.drifting && driftTest.during.driftTime > 0.2 && driftTest.during.speedDrop > 0 && driftTest.during.speedDrop < 5 && driftTest.during.xMove > 0.3 && driftTest.during.boost > 40 && driftTest.during.hud && driftTest.during.hudTime > 0.2 && !driftTest.hud.hidden && driftTest.hud.text.includes('s') && driftTest.after.drifts === 1 && driftTest.after.driftStat > 1.0 && driftTest.after.boostBonus >= 1 && driftTest.hudAfterHidden && !driftTest.normalBrake.drifting && driftTest.normalBrake.speed < 27, JSON.stringify(driftTest));
check('rango callejero: la XP sube de nivel y de nombre de rango', driftTest.ranks[0].level === 1 && driftTest.ranks[1].level === 2 && driftTest.ranks[2].level > driftTest.ranks[1].level && driftTest.ranks[3].level > driftTest.ranks[2].level && driftTest.ranks[0].rank !== driftTest.ranks[3].rank && driftTest.ranks.every((r) => r.need > 0 && r.icon), JSON.stringify(driftTest.ranks.map((r) => ({ lvl: r.level, rank: r.rank, cur: r.current, need: r.need }))));

// 7g) Némesis del Barrio
const nemesisTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
    r.slowTimer = 0; r.stunTimer = 0; r.attackCharging = false;
  };
  g.state = 'menu';
  g.selectRider(0);
  const nem = g.nemesis;
  const basic = {
    has: !!nem, isNem: !!nem?.isNemesis,
    others: g.racers.filter((r) => !r.isPlayer && r !== nem).every((r) => !r.isNemesis),
  };
  g.startRace(); g.state = 'race';
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  T.ui.updateHUD(g);
  const row = document.querySelector('#challengeHud .nemesis-row');
  const hud = {
    row: !!row, text: row?.textContent || '',
    rows: document.querySelectorAll('#challengeHud .challenge-row').length,
  };
  revive(pl);
  pl.hp = pl.maxHp; pl.distance = 320; pl.x = 0; pl.speed = 26; pl.weapon = 'palo'; pl.uses = 6; g.attachWeapon(pl);
  pl.attackCd = 0; pl.attackCharging = false; g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges();
  g._nemesisDownByPlayer = false; g.nemesisBeaten = false;
  revive(nem);
  nem.hp = nem.maxHp; nem.shield = 0; nem.x = pl.x + 1.05; nem.distance = pl.distance; nem.speed = 24; nem.finished = false;
  const hit = g.attemptAttack(pl, 1);
  const down = {
    hit, crashed: nem.crashed, downFlag: g._nemesisDownByPlayer === true,
    event: T.ui.lastEvent?.text || '',
  };
  T.ui.updateHUD(g);
  down.hudAfter = document.querySelector('#challengeHud .nemesis-row')?.textContent || '';
  // dejar todo limpio: revivir némesis, soltar arma y retos
  revive(nem); nem.hp = nem.maxHp; nem.shield = 0; nem.distance = pl.distance + 20;
  g._nemesisDownByPlayer = false; g.nemesisBeaten = false;
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl); pl.attackCd = 0; pl.attackCharging = false;
  pl.distance = 320; pl.x = 0; pl.speed = 26; revive(pl); pl.hp = pl.maxHp;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges(); g.state = 'race';
  T.ui.updateHUD(g);
  return { basic, hud, down, nemName: nem.cfg.name };
});
check('némesis del barrio: rival marcado, fila en HUD y derribo por el jugador', nemesisTest.basic.has && nemesisTest.basic.isNem && nemesisTest.basic.others && nemesisTest.hud.row && nemesisTest.hud.text.includes('NÉMESIS') && nemesisTest.hud.rows === 3 && nemesisTest.down.hit && nemesisTest.down.crashed && nemesisTest.down.downFlag && nemesisTest.down.event.includes('NÉMESIS') && nemesisTest.down.hudAfter.includes('VENCIDO'), JSON.stringify(nemesisTest));

// 7h) Monedas de ruta y Sprint Final
const coinSprintTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
    r.slowTimer = 0; r.stunTimer = 0; r.attackCharging = false;
  };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  revive(pl); pl.hp = pl.maxHp; pl.distance = 300; pl.x = 0; pl.speed = 26; pl.boost = 40;
  g.stats.coinPickups = 0; g.stats.rutaCoins = 0;
  g.clearCoins(); g.spawnCoins();
  g.updateCoins(0.016);
  const line = g.coinLines[0];
  const c = line.coins[0];
  const before = {
    lines: g.coinLines.length,
    totalCoins: g.coinLines.reduce((n, l) => n + l.coins.length, 0),
    active: line.coins.every((x) => x.active),
    y: c.mesh.position.y,
    batch: !!g.coinBatch && g.coinBatch.isInstancedMesh && g.coinBatch.count > 0 && g.coinBatch.count <= 64,
  };
  g.stats.coinPickups = 0; g.stats.rutaCoins = 0; pl.boost = 40;
  pl.distance = c.distance; pl.x = c.x; pl.crashed = false; pl.dead = false; pl.finished = false;
  g.updateCoins(0.016);
  const coins = {
    picked: !c.active, coinPickups: g.stats.coinPickups, rutaCoins: g.stats.rutaCoins,
    boost: pl.boost, meshHidden: !c.mesh.visible,
  };
  T.ui.updateHUD(g);
  const hudCoins = document.getElementById('hudCoins').textContent;
  // Sprint final al 92% de la ruta
  g.stats.coinPickups = 0; g.stats.rutaCoins = 0;
  revive(pl); pl.distance = g.raceDistance * 0.90; pl.x = 0; pl.speed = 40; pl.boost = 20; pl.hp = pl.maxHp;
  g.finalSprint = false;
  g.updateFinalSprint();
  const sprintBefore = g.finalSprint;
  pl.distance = g.raceDistance * 0.93;
  g.updateFinalSprint();
  const rivalMax = Math.max(...g.racers.filter((r) => !r.isPlayer).map((r) => r.boost || 0));
  const sprint = {
    before: sprintBefore, active: g.finalSprint, boost: pl.boost,
    event: T.ui.lastEvent?.text || '', rivalBoost: rivalMax,
  };
  T.ui.updateHUD(g);
  const sprintHud = {
    route: document.getElementById('hudRoute').textContent,
    body: document.body.classList.contains('final-sprint'),
  };
  // dejar todo limpio para las pruebas de tráfico/armas
  g.finalSprint = false;
  revive(pl); pl.distance = 320; pl.x = 0; pl.speed = 26; pl.boost = 60; pl.hp = pl.maxHp;
  g.stats.coinPickups = 0; g.stats.rutaCoins = 0;
  g.clearCoins(); g.spawnCoins();
  g.prepareChallenges(); g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.state = 'race';
  T.ui.updateHUD(g);
  return { before, coins, hudCoins, sprint, sprintHud };
});
check('monedas de ruta: líneas doradas dan +2 monedas y +2 nitro con contador en HUD', coinSprintTest.before.lines >= 6 && coinSprintTest.before.totalCoins >= 18 && coinSprintTest.before.active && coinSprintTest.before.y > 0.4 && coinSprintTest.before.batch && coinSprintTest.coins.picked && coinSprintTest.coins.coinPickups === 1 && coinSprintTest.coins.rutaCoins === 2 && coinSprintTest.coins.boost === 42 && coinSprintTest.coins.meshHidden && coinSprintTest.hudCoins.includes('2'), JSON.stringify(coinSprintTest));
check('sprint final al 92%: aviso, nitro extra, rivales acelerados y HUD', !coinSprintTest.sprint.before && coinSprintTest.sprint.active && coinSprintTest.sprint.boost === 45 && coinSprintTest.sprint.event.includes('SPRINT FINAL') && coinSprintTest.sprint.rivalBoost >= 65 && coinSprintTest.sprintHud.route.includes('SPRINT') && coinSprintTest.sprintHud.body, JSON.stringify(coinSprintTest));

check('entrada de golpe: mantener carga y soltar/tocar rápido dispara el golpe', heavyTest.inputFlow.press1 && heavyTest.inputFlow.hold2 && heavyTest.inputFlow.release3 && heavyTest.inputFlow.tap4, JSON.stringify(heavyTest.inputFlow));

// 8) Bonche con auto de tráfico y frases en español (originales)
const trafficHit = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const dirs = { oncoming: g.traffic.filter((c) => c.dir === -1).length, same: g.traffic.filter((c) => c.dir === 1).length };
  const onc = g.traffic.find((c) => c.dir === -1);
  const same = g.traffic.find((c) => c.dir === 1);
  const backupDist = g.racers.map((r) => r.distance);
  for (const r of g.racers) r.distance = 100;
  onc.active = true; onc.group.visible = true; same.active = true; same.group.visible = true;
  onc.distance = 2000; same.distance = 2000; onc.x = -5; same.x = 5; onc.speed = 14; same.speed = 18;
  const dOnc0 = onc.distance, dSame0 = same.distance;
  g.updateTraffic(0.5);
  const dirMove = { oncDelta: onc.distance - dOnc0, sameDelta: same.distance - dSame0 };
  onc.distance = 2000; same.distance = 2000;
  g.updateTraffic(0);
  const rotDiff = Math.atan2(Math.sin(onc.group.rotation.y - same.group.rotation.y), Math.cos(onc.group.rotation.y - same.group.rotation.y));
  g.racers.forEach((r, i) => { r.distance = backupDist[i]; });
  const detailsOk = g.traffic.every((c) => (c.group.userData.details || 0) >= 25 && c.group.userData.carInfo) && !!g.trafficBatch && g.trafficBatch.root.children.length > 0;
  const car = g.traffic.find((c) => c.active) || g.traffic[0];
  car.active = true; car.group.visible = true;
  car.distance = pl.distance = 700; car.x = pl.x = 0; car.speed = 18;
  pl.speed = 40; pl.carCd = 0; pl.invuln = 0; pl.hp = pl.maxHp; pl.shield = 0; pl.crashed = false; pl.dead = false; pl.stagger = 0;
  const sp0 = pl.speed, hp0 = pl.hp;
  g.updateTraffic(0.016);
  return {
    cars: g.traffic.length,
    styles: [...new Set(g.traffic.map((c) => c.style))],
    carInfoOk: g.traffic.every((c) => c.group.userData.carInfo && c.halfL > 1.8 && c.halfW > 0.85),
    detailsOk,
    moved: g.traffic.some((c) => c.group.position.z < 0),
    speedDrop: pl.speed < sp0, hpDrop: pl.hp < hp0,
    dirs, dirMove, rotFlip: Math.abs(rotDiff),
  };
});
check('tráfico pesado, variado y realista: más autos y choque con auto', trafficHit.cars >= 14 && trafficHit.styles.length >= 2 && trafficHit.carInfoOk && trafficHit.detailsOk && trafficHit.speedDrop && trafficHit.hpDrop && trafficHit.moved, JSON.stringify({ cars: trafficHit.cars, styles: trafficHit.styles, speedDrop: trafficHit.speedDrop, hpDrop: trafficHit.hpDrop }));
check('tráfico en vía contraria: ~40% de autos vienen de frente, mirando al revés', trafficHit.dirs.oncoming >= 3 && trafficHit.dirs.same >= 3 && trafficHit.dirs.oncoming >= trafficHit.cars * 0.3 && trafficHit.dirMove.oncDelta < -1 && trafficHit.dirMove.sameDelta > 1 && trafficHit.rotFlip > 3, JSON.stringify({ dirs: trafficHit.dirs, dirMove: trafficHit.dirMove, rotFlip: trafficHit.rotFlip }));

// 8b) Baches: los superficiales merman velocidad, los hondos tiran de la moto
const potholeTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race';
  revive(pl); pl.hp = pl.maxHp; pl.shield = 0; pl.x = 0; pl.distance = 800; pl.speed = 30; pl.carCd = 1;
  g.clearPotholes(); g.spawnPotholes();
  const info = {
    count: g.potholes.length, deep: g.potholes.filter((p) => p.deep).length, shallow: g.potholes.filter((p) => !p.deep).length,
    width: g.potholes[0]?.mesh.children[0]?.geometry?.parameters?.width || 0,
    radius: g.potholes[0]?.radius || 0,
    ring: !!g.potholes[0]?.mesh?.userData?.ring && g.potholes[0].mesh.userData.ring.visible,
    ringInGroup: g.potholes[0]?.mesh.children.length >= 2,
  };
  const shallow = g.potholes.find((p) => !p.deep);
  const deep = g.potholes.find((p) => p.deep);
  revive(pl);
  pl.distance = shallow.distance; pl.x = shallow.x; pl.speed = 30; pl.hp = pl.maxHp;
  g.updatePotholes(0.016);
  const slow = { before: 30, after: pl.speed, crashed: pl.crashed, hp: pl.hp, hp0: pl.maxHp };
  // Bache hondo a velocidad moderada: frenazo fuerte, sin caída
  revive(pl);
  pl.distance = deep.distance; pl.x = deep.x; pl.speed = 28; pl.hp = pl.maxHp; pl.boosting = false;
  g.updatePotholes(0.016);
  const deepSlow = { before: 28, after: pl.speed, crashed: pl.crashed, hp: pl.hp, hp0: pl.maxHp, toast: T.ui.lastToast?.text || '' };
  // Bache hondo muy lanzado (>130 km/h): vuela de la moto
  revive(pl);
  pl.distance = deep.distance; pl.x = deep.x; pl.speed = 38; pl.hp = pl.maxHp; pl.boosting = false;
  const hp0 = pl.hp;
  g.updatePotholes(0.016);
  const fall = { crashed: pl.crashed, dead: pl.dead, hp: pl.hp, hpKept: pl.hp === hp0, detached: !!pl.crashRiderDetached };
  pl.crashTimer = 0.01;
  const up = g.updateCrashedState(pl, 0.05);
  const back = { crashed: pl.crashed, dead: pl.dead, hp: pl.hp, invuln: pl.invuln, respawnedFlag: up };
  for (const p of g.potholes) { p.active = false; p.mesh.visible = false; }
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  revive(pl); pl.hp = pl.maxHp; pl.shield = 0; pl.attackCharging = false; pl.attackCharge = 0; pl.chargeSide = 0; pl.boosting = false;
  return { info, slow, deepSlow, fall, back };
});
check('baches: pocos y bien visibles con aro; los superficiales frenan y los hondos solo te tiran a toda velocidad', potholeTest.info.count >= 4 && potholeTest.info.count <= 6 && potholeTest.info.width >= 2.5 && potholeTest.info.radius >= 0.78 && potholeTest.info.deep >= 1 && potholeTest.info.shallow >= 1 && potholeTest.info.ring && potholeTest.info.ringInGroup && potholeTest.slow.after < potholeTest.slow.before * 0.7 && !potholeTest.slow.crashed && potholeTest.slow.hp === potholeTest.slow.hp0 && !potholeTest.deepSlow.crashed && potholeTest.deepSlow.after < potholeTest.deepSlow.before * 0.55 && potholeTest.deepSlow.hp === potholeTest.deepSlow.hp0 && potholeTest.deepSlow.toast.includes('FRENAZO') && potholeTest.fall.crashed && !potholeTest.fall.dead && potholeTest.fall.hpKept && potholeTest.fall.detached && potholeTest.back.respawnedFlag && !potholeTest.back.crashed && !potholeTest.back.dead && potholeTest.back.hp >= 55, JSON.stringify(potholeTest));

// 8b2) Rampas de salto: despegue, aire, salto de baches y aterrizaje con nitro
const rampTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
    r.slowTimer = 0; r.stunTimer = 0; r.attackCharging = false; r.carCd = 1;
  };
  g.state = 'race';
  g.debugControls = null;
  g.clearPotholes(); g.spawnPotholes();
  for (const p of g.potholes) { p.active = false; p.mesh.visible = false; }
  g.clearRamps(); g.spawnRamps();
  const info = {
    count: g.ramps.length,
    visible: g.ramps.every((r) => r.mesh && r.mesh.visible),
    beacons: !!g.rampBatch && g.rampBatch.userData.beacons.count === g.ramps.filter((r) => r.active && r.mesh.visible).length * 2,
    children: g.rampBatch?.children.length || 0,
  };
  const ramp = g.ramps[0];
  for (const r of g.racers) if (!r.isPlayer) { revive(r); r.distance = 1400; }
  revive(pl);
  pl.hp = pl.maxHp; pl.shield = 0; pl.distance = ramp.distance - 10; pl.x = ramp.x; pl.speed = 32;
  pl.boost = 40; pl.boostRegenMul = 1; pl.boostDrainMul = 1; pl.boosting = false;
  pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.airTime = 0; pl.airMax = 0;
  pl.steer = 0; pl.drifting = false; pl.driftTime = 0;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.comboMax = 0;
  g.stats.jumps = 0; g.stats.bestAir = 0; g.stats.airTime = 0;
  g.prepareChallenges();
  const ctrl = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  let tookOff = false, airFrames = 0, maxY = 0, hudDuring = null;
  for (let i = 0; i < 160; i++) {
    g.updateRace(0.016, ctrl);
    if (pl.airborne) {
      tookOff = true; airFrames++; maxY = Math.max(maxY, pl.airY);
      if (airFrames === 7) {
        T.ui.updateHUD(g);
        hudDuring = {
          hidden: document.getElementById('airTag').classList.contains('hidden'),
          text: document.getElementById('airTag').textContent,
          groupY: pl.group.position.y, leanX: pl.bike.lean.rotation.x,
          airY: pl.airY, airTime: pl.airTime,
        };
        break;
      }
    }
  }
  const air = { tookOff, airborne: pl.airborne, airY: pl.airY, maxY, airTime: pl.airTime, hudDuring, toast: T.ui.lastToast?.text || '' };
  const boostBefore = pl.boost;
  let landed = false;
  for (let i = 0; i < 220 && !landed; i++) {
    g.updateRace(0.016, ctrl);
    if (tookOff && !pl.airborne && pl.airY === 0) landed = true;
  }
  T.ui.updateHUD(g);
  const land = {
    landed, jumps: g.stats.jumps, bestAir: g.stats.bestAir, airTime: g.stats.airTime,
    boost: pl.boost, boostGain: pl.boost - boostBefore, hudHidden: document.getElementById('airTag').classList.contains('hidden'),
    toast: T.ui.lastToast?.text || '', groupY: pl.group.position.y,
  };
  // En el aire se salta un bache hondo sin caer
  revive(pl);
  pl.distance = 1500; pl.x = 0; pl.speed = 30; pl.airborne = true; pl.airY = 1.5; pl.airVy = 0.5; pl.airTime = 0.3;
  const p = g.potholes[0];
  p.active = true; p.mesh.visible = true; p.distance = pl.distance; p.x = pl.x; p.deep = true; p._hitPlayer = false; p._passedByPlayer = false;
  g.updatePotholes(0.016);
  const skip = { crashed: pl.crashed, hit: p._hitPlayer, airY: pl.airY };
  // limpiar todo para las pruebas de armas
  revive(pl); pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.airTime = 0; pl.airMax = 0;
  pl.x = 0; pl.distance = 320; pl.speed = 26; pl.boost = 60; pl.hp = pl.maxHp; pl.dead = false;
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  g.clearRamps(); g.spawnRamps();
  g.debugControls = null; g.furyTimer = 0; g.combo = 0; g.comboTimer = 0;
  g.prepareChallenges(); T.ui.updateHUD(g);
  return { info, air, land, skip };
});
check('rampas de salto: despegue con física aérea, HUD EN EL AIRE y aterrizaje con nitro', rampTest.info.count >= 5 && rampTest.info.count <= 7 && rampTest.info.visible && rampTest.info.beacons && rampTest.info.children >= 3 && rampTest.air.tookOff && rampTest.air.airborne && rampTest.air.airY > 0.6 && rampTest.air.maxY > 0.7 && rampTest.air.hudDuring && !rampTest.air.hudDuring.hidden && rampTest.air.hudDuring.text.includes('EN EL AIRE') && rampTest.air.hudDuring.groupY > 0.6 && rampTest.air.hudDuring.leanX > 0.01 && rampTest.air.toast.includes('RAMPA') && rampTest.land.landed && rampTest.land.jumps === 1 && rampTest.land.bestAir > 1.5 && rampTest.land.boostGain >= 10 && rampTest.land.hudHidden && rampTest.land.toast.includes('SALTO LIMPIO') && rampTest.land.groupY < 0.15 && rampTest.skip.crashed === false && rampTest.skip.hit === false, JSON.stringify(rampTest));

// 8b2b) Truco aéreo: mantener nitro en el aire para girar 360° y aterrizar con bonus
const trickTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false; r.carCd = 1;
  };
  g.state = 'race'; g.debugControls = null; g.debugControlsLocal = null;
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const p of g.nitroPads) { p.active = false; p.mesh.visible = false; }
  for (const r of g.ramps) { r.active = false; r.mesh.visible = false; }
  for (const r of g.racers) if (r !== pl) { revive(r); r.distance = 1400; }
  g.clearRamps(); g.spawnRamps();
  const ramp = g.ramps[0];
  revive(pl);
  pl.hp = pl.maxHp; pl.shield = 0; pl.distance = ramp.distance; pl.x = ramp.x; pl.speed = 32; pl.boost = 100;
  pl.padTurbo = 0; pl.boosting = false; pl.steer = 0; pl.drifting = false; pl.driftTime = 0;
  pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.trickProgress = 0; pl.trickDone = false;
  g.stats.tricks = 0; g.stats.jumps = 0; g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges();
  const ctrl = { accel: true, brake: false, steer: 0, boost: true, punchLeft: false, punchRight: false, horn: false };
  g.launchRamp(pl, ramp);
  const launched = { airborne: pl.airborne, airVy: pl.airVy };
  let midSpin = null, frames = 0;
  for (let i = 0; i < 150 && pl.airborne; i++) {
    g.integrateRacer(pl, ctrl, 0.02);
    frames++;
    if (!midSpin && (pl.trickProgress || 0) > 0.45) midSpin = { progress: pl.trickProgress, done: pl.trickDone, rotY: pl.group.rotation.y };
  }
  T.ui.updateHUD(g);
  const landed = {
    airborne: pl.airborne, tricks: g.stats.tricks, jumps: g.stats.jumps,
    trickProgress: pl.trickProgress, trickDone: pl.trickDone,
    toast: T.ui.lastToast?.text || '', boost: pl.boost, spinning: midSpin, frames,
  };
  // Sin nitro en el aire no hay truco
  revive(pl);
  pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.speed = 32; pl.boost = 100; pl.padTurbo = 0; pl.boosting = false;
  pl.trickProgress = 0; pl.trickDone = false; pl.finished = false; pl.crashed = false; pl.dead = false;
  g.stats.tricks = 0; pl.distance = ramp.distance + 140; T.ui.lastToast = null;
  g.launchRamp(pl, ramp);
  const noBoost = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  let frames2 = 0;
  for (let i = 0; i < 150 && pl.airborne; i++) { g.integrateRacer(pl, noBoost, 0.02); frames2++; }
  const noTrick = { tricks: g.stats.tricks, done: pl.trickDone, progress: pl.trickProgress, toast: T.ui.lastToast?.text || '' };
  // Limpiar para las pruebas de placas/armas
  revive(pl); pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.trickProgress = 0; pl.trickDone = false;
  pl.x = 0; pl.distance = 320; pl.speed = 26; pl.boost = 60; pl.padTurbo = 0; pl.boosting = false;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges(); T.ui.updateHUD(g);
  return { launched, landed, noTrick, frames2 };
});
check('truco aéreo: mantener nitro en el aire gira 360° y da +18 nitro extra con reto; sin nitro no hay truco', trickTest.launched.airborne && trickTest.landed.tricks === 1 && trickTest.landed.jumps === 1 && trickTest.landed.trickProgress === 0 && !trickTest.landed.trickDone && trickTest.landed.toast.includes('TRUCO AÉREO') && trickTest.landed.spinning && trickTest.landed.spinning.progress > 0.45 && trickTest.noTrick.tricks === 0 && !trickTest.noTrick.done && trickTest.noTrick.progress === 0 && !trickTest.noTrick.toast.includes('TRUCO'), JSON.stringify(trickTest));

// 8b3) Placas de nitro: impulso automático, reto y reciclaje
const nitroPadTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false; r.carCd = 1;
  };
  g.state = 'race'; g.debugControls = null; g.debugControlsLocal = null;
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  g.clearNitroPads(); g.spawnNitroPads();
  const info = {
    count: g.nitroPads.length,
    visible: g.nitroPads.every((p) => p.mesh.visible),
    beacons: !!g.nitroPadBatch && g.nitroPadBatch.userData.beacons.count === g.nitroPads.filter((p) => p.active && p.mesh.visible).length * 4,
    children: g.nitroPadBatch?.children.length || 0,
  };
  const pad = g.nitroPads[0];
  for (const r of g.racers) if (!r.isPlayer) { revive(r); r.distance = 1200; }
  revive(pl);
  pl.hp = pl.maxHp; pl.shield = 0; pl.distance = pad.distance; pl.x = pad.x; pl.speed = 30; pl.boost = 40;
  pl.padTurbo = 0; pl.boosting = false; pl.steer = 0; pl.drifting = false; pl.driftTime = 0;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.stats.nitroPads = 0; g.prepareChallenges();
  pl._worldPos.set(0, 1, -pl.distance);
  g.updateNitroPads(0.016);
  const got = {
    active: pad.active, hidden: !pad.mesh.visible, boost: pl.boost, padTurbo: pl.padTurbo,
    speed: pl.speed, stat: g.stats.nitroPads, toast: T.ui.lastToast?.text || '',
  };
  const sp0 = pl.speed;
  const ctrl = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.integrateRacer(pl, ctrl, 0.1);
  const boostOn = { boosting: pl.boosting, padTurbo: pl.padTurbo, speed: pl.speed, boost: pl.boost };
  // Reaparece delante del jugador (lejos de las otras placas para evitar choques de posición)
  pl.distance = 12000; pl.x = 0; pl.speed = 26; revive(pl);
  pad.respawnIn = 0.01;
  g.updateNitroPads(0.05);
  const respawn = { active: pad.active, visible: pad.mesh.visible, ahead: pad.distance > pl.distance + 90, dist: +pad.distance.toFixed(0) };
  // Limpiar para las pruebas de armas
  g.clearNitroPads(); g.spawnNitroPads();
  pl.padTurbo = 0; pl.boosting = false; pl.speed = 26; pl.boost = 60; pl.x = 0; pl.distance = 320; pl.hp = pl.maxHp;
  revive(pl); g.debugControls = null; g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges(); T.ui.updateHUD(g);
  return { info, got, sp0, boostOn, respawn, countAfter: g.nitroPads.length };
});
check('placas de nitro: impulso automático, +34 nitro, reto/estadística y reciclaje delante', nitroPadTest.info.count >= 4 && nitroPadTest.info.count <= 6 && nitroPadTest.info.visible && nitroPadTest.info.beacons && nitroPadTest.info.children >= 4 && !nitroPadTest.got.active && nitroPadTest.got.hidden && nitroPadTest.got.boost === 74 && nitroPadTest.got.padTurbo >= 0.99 && nitroPadTest.got.stat === 1 && nitroPadTest.got.toast.includes('PLACA DE NITRO') && nitroPadTest.boostOn.boosting && nitroPadTest.boostOn.padTurbo < 1 && nitroPadTest.boostOn.speed > nitroPadTest.sp0 && nitroPadTest.respawn.active && nitroPadTest.respawn.visible && nitroPadTest.respawn.ahead && nitroPadTest.countAfter >= 4, JSON.stringify(nitroPadTest));

// 8b4) Embestida con nitro: daño extra, tambaque y reto
const ramTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  g.state = 'race'; g.debugControls = null; g.debugControlsLocal = null;
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const r of g.ramps) { r.active = false; r.mesh.visible = false; }
  for (const p of g.nitroPads) { p.active = false; p.mesh.visible = false; }
  const rival = g.racers.find((r) => !r.isPlayer);
  for (const r of g.racers) if (r !== pl && r !== rival) { r.distance = pl.distance + 600; r.crashed = false; r.dead = false; r.bumperCd = 1; }
  pl.distance = 600; pl.x = 0; pl.speed = 42; pl.boost = 90; pl.boosting = true; pl.padTurbo = 0;
  pl.bumperCd = 0; pl.crashed = false; pl.dead = false; pl.finished = false; pl.hp = pl.maxHp; pl.stagger = 0; pl.x = 0;
  rival.distance = 600; rival.x = 0.8; rival.speed = 22; rival.boosting = false; rival.boost = 0;
  rival.hp = rival.maxHp; rival.shield = 0; rival.stagger = 0; rival.crashed = false; rival.dead = false; rival.finished = false; rival.bumperCd = 0; rival.invuln = 0;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.comboMax = 0; g.stats.rams = 0; g.stats.hits = 0; g.prepareChallenges();
  T.ui.lastToast = null;
  g.resolveRacerCollisions(0.016);
  const ram = {
    hpDrop: rival.maxHp - rival.hp, stagger: rival.stagger, stat: g.stats.rams,
    toast: T.ui.lastToast?.text || '', combo: g.combo, comboMax: g.comboMax,
  };
  // Sin nitro no hay embestida
  rival.hp = rival.maxHp; rival.stagger = 0; rival.bumperCd = 0; pl.bumperCd = 0; pl.boosting = false;
  pl.speed = 42; rival.speed = 22; g.stats.rams = 0; g.combo = 0; g.comboTimer = 0;
  const hp0 = rival.hp;
  g.resolveRacerCollisions(0.016);
  const noBoost = { hpDrop: hp0 - rival.hp, stat: g.stats.rams, stagger: rival.stagger };
  // Limpiar para las pruebas de armas
  pl.boosting = false; pl.boost = 60; pl.speed = 26; pl.x = 0; pl.distance = 320; pl.bumperCd = 0; pl.padTurbo = 0;
  rival.hp = rival.maxHp; rival.stagger = 0; rival.crashed = false; rival.dead = false; rival.speed = 20; rival.x = 2; rival.distance = 250; rival.bumperCd = 1;
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0; g.prepareChallenges(); T.ui.updateHUD(g);
  return { ram, noBoost };
});
check('embestida con nitro: daño extra, tambaque, combo y reto; sin turbo no daña', ramTest.ram.hpDrop >= 4 && ramTest.ram.hpDrop <= 22 && ramTest.ram.stagger >= 1.2 && ramTest.ram.stat === 1 && ramTest.ram.toast.includes('EMBESTIDA') && ramTest.ram.combo >= 1 && ramTest.noBoost.hpDrop === 0 && ramTest.noBoost.stat === 0, JSON.stringify(ramTest));

const weaponsTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player, W = T.WEAPONS;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  const itemKeys = Object.keys(W).filter((k) => k !== 'fists');
  const bad = [];
  let healed = false;
  for (const k of itemKeys) {
    const def = W[k];
    pl.hp = Math.round(pl.maxHp * 0.5);
    if (def.heal) {
      const before = pl.hp;
      g.givePickup(pl, { type: k });
      if (pl.hp > before) healed = true;
    } else {
      g.givePickup(pl, { type: k });
      if (pl.weapon !== k || !pl.heldWeapon || !pl.heldWeapon.children.length) bad.push(k);
    }
  }
  // limpiar arma y preparar duelo
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl);
  g.state = 'race'; g.heat = 0; g.copCooldown = 9; g.deactivateCop();
  g.furyTimer = 0; g.combo = 0; g.comboTimer = 0;
  const rivals = g.racers.filter((r) => !r.isPlayer);
  const [rA, rB] = rivals;
  const setup = (target) => {
    for (const r of g.racers) {
      if (r !== pl && r !== target && r !== rB) { r.distance = 1600; r.x = -6; revive(r); }
    }
    revive(pl);
    pl.distance = 500; pl.x = 0; pl.speed = 22; pl.hp = pl.maxHp;
    pl.stunTimer = 0; pl.slowTimer = 0; pl.attackCd = 0; pl.attackCharging = false; pl.attackCharge = 0;
    revive(target);
    target.distance = 500; target.x = 1.05; target.hp = target.maxHp; target.shield = 0;
    target.slowTimer = 0; target.stunTimer = 0; target.attackCd = 0; target.weapon = 'fists';
  };
  // taser: aturde e impide atacar
  setup(rA);
  g.givePickup(pl, { type: 'taser' }); pl.attackCd = 0;
  const stunHit = g.attemptAttack(pl, 1);
  const stun = { hit: stunHit, timer: rA.stunTimer, slowed: rA.slowTimer, hpDrop: rA.maxHp - rA.hp };
  rA.attackCd = 0; rA.distance = pl.distance; rA.x = pl.x + 1.0;
  const stunnedCantAttack = g.attemptAttack(rA, -1, 1, 0) === false;
  // extintor: área que frena a varios
  pl.weapon = 'fists'; g.attachWeapon(pl);
  for (const r of [rA, rB]) { revive(r); r.distance = pl.distance; r.x = pl.x - 1.2; r.hp = r.maxHp; r.shield = 0; r.slowTimer = 0; r.stunTimer = 0; }
  rB.x = pl.x - 2.2;
  g.givePickup(pl, { type: 'extintor' }); pl.attackCd = 0;
  const extHit = g.attemptAttack(pl, -1);
  const ext = { hit: extHit, slowA: rA.slowTimer, slowB: rB.slowTimer, stunA: rA.stunTimer };
  // bomba: aturde en área a varios
  pl.weapon = 'fists'; g.attachWeapon(pl);
  for (const r of [rA, rB]) { revive(r); r.distance = pl.distance; r.x = pl.x - 1.2; r.hp = r.maxHp; r.shield = 0; r.slowTimer = 0; r.stunTimer = 0; }
  rB.x = pl.x - 2.1;
  g.givePickup(pl, { type: 'bomba' }); pl.attackCd = 0;
  const bombHit = g.attemptAttack(pl, -1);
  const bomb = { hit: bombHit, stunA: rA.stunTimer, stunB: rB.stunTimer };
  // limpiar para las pruebas siguientes
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl);
  for (const r of g.racers) { revive(r); r.slowTimer = 0; r.stunTimer = 0; r.attackCd = 0; r.hp = r.maxHp; r.shield = 0; r.stagger = 0; }
  pl.hp = pl.maxHp; pl.stunTimer = 0; pl.slowTimer = 0; pl.attackCharging = false; pl.attackCharge = 0;
  g.deactivateCop(); g.heat = 0; g.copCooldown = 9;
  return {
    total: itemKeys.length, bad, healed,
    allHaveIcon: itemKeys.every((k) => W[k].icon && W[k].name && W[k].uses > 0),
    hasNew: ['extintor', 'silla', 'taser', 'mortadela', 'ladrillo', 'pescado', 'sarten', 'manguera', 'rastrillo', 'bolillo', 'globo', 'bomba', 'platano', 'cruceta'].every((k) => itemKeys.includes(k)),
    stun, stunnedCantAttack, ext, bomb,
  };
});
check('22 objetos del fútbol con modelos 3D, curación y efectos', weaponsTest.total === 22 && weaponsTest.bad.length === 0 && weaponsTest.healed && weaponsTest.allHaveIcon && weaponsTest.hasNew, JSON.stringify({ total: weaponsTest.total, bad: weaponsTest.bad, healed: weaponsTest.healed }));
check('efectos de armas: taser aturde, extintor frena en área y bomba aturde a varios', weaponsTest.stun.hit && weaponsTest.stun.timer > 0.8 && weaponsTest.stun.slowed === 0 && weaponsTest.stun.hpDrop > 0 && weaponsTest.stunnedCantAttack && weaponsTest.ext.hit && weaponsTest.ext.slowA > 1.5 && weaponsTest.ext.slowB > 1.5 && weaponsTest.ext.stunA === 0 && weaponsTest.bomb.hit && weaponsTest.bomb.stunA > 0.8 && weaponsTest.bomb.stunB > 0.8, JSON.stringify({ stun: weaponsTest.stun, ext: weaponsTest.ext, bomb: weaponsTest.bomb }));

const voiceCheck = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  const v = g.audio.voice;
  const origPick = v._pick, origSay = v.say;
  const said = [];
  v.say = (t) => { said.push(t); return true; };
  const line = (fn) => { said.length = 0; fn(); return said[0] || ''; };
  const out = {};
  v._pick = (arr) => arr[0];
  out.casco = line(() => { v.lastPickup = -99; v.pickup('Vitor Tolo', 'Casco', 100, 'casco'); });
  out.palo = line(() => { v.lastPickup = -99; v.pickup('Vitor Tolo', 'Palo Grueso', 100, 'palo'); });
  out.pepino = line(() => { v.lastPickup = -99; v.pickup('Vitor Tolo', 'Pepino', 100, 'pepino'); });
  out.bocina = line(() => { v.lastPickup = -99; v.pickup('Vitor Tolo', 'Bocina', 100, 'bocina'); });
  out.pavo = line(() => { v.lastPickup = -99; v.pickup('Vitor Tolo', 'Presa de Pavo', 100, 'pavo'); });
  out.gordo = line(() => { v.lastFatPossession = -99; v.fatPossession(100); });
  out.orilla = line(() => { v.lastCarryWing = -99; v.lastCarryAny = -99; v.carryWing(100); });
  out.medio = line(() => { v.lastCarryGoal = -99; v.lastCarryAny = -99; v.carryGoal(100); });
  out.contra = line(() => { v.lastCounter = -99; v.counter(100); });
  out.pared = line(() => { v.lastPared = -99; v.pared(100); });
  out.chancla = line(() => { v.lastHit = -99; v.hit(100, 'chancla', 'Vitor Tolo', 'Roco'); });
  out.kill = line(() => { v.lastKill = -99; v.kill('Jorge Nitales', 'Vitor Tolo', 100); });
  out.enfermera = line(() => { v.lastNurse = -99; v._nurseDeck = null; v.nurse(100); });
  out.raceStart = line(() => { v.lastRaceStart = -99; v.raceStart(100); });
  out.raceFinish = line(() => { v.lastFinish = -99; v.raceFinish('Vitor Tolo', 1, 100); });
  out.equipo = line(() => { v.lastMomentum = -99; v.momentum('ROJOS', 100); });
  out.mood = line(() => { v.lastMood = -99; v.mood('paliza', 100); });
  out.fart = line(() => { v.fart('¡Cochino hijueputa!'); });
  out.dog = line(() => { v.dog('¡Cojan al Trosky!'); });
  out.sponsor = line(() => { v.sponsor('Con el patrocinio de Mechas el Otro.'); });
  out.cop = line(() => { v.lastCop = -99; v.cop(100); });
  out.draft = line(() => { v.lastDraft = -99; v.draft(100); });
  let hitPool = [];
  v._pick = (arr) => { if (Array.isArray(arr) && arr.includes('¡Me desfrangullaste el Anuel doble A!')) hitPool = arr.slice(); return arr[0]; };
  v.lastHit = -99;
  v.hit(100, null, 'Vitor Tolo', 'Jorge Nitales');
  out.hitPool = hitPool;
  let copDownPool = [];
  v._pick = (arr) => { if (Array.isArray(arr) && arr.some((x) => String(x).includes('Tomson'))) copDownPool = arr.slice(); return arr[0]; };
  v.lastCopDown = -99;
  v.lastKill = -99;
  const killBeforeCopDown = line(() => { v.kill('Jorge Nitales', 'Vitor Tolo', 100); });
  out.copDown = line(() => { v.lastCopDown = -99; v.copDown(100); });
  out.copDownPool = copDownPool;
  out.copDownWrapper = typeof g.audio.commentCopDown === 'function';
  out.copDownBeforeKill = killBeforeCopDown;
  let copHitPool = [];
  v._pick = (arr) => { if (Array.isArray(arr) && arr.some((x) => String(x).includes('{o}') && String(x).toLowerCase().includes('tombo'))) copHitPool = arr.slice(); return arr[0]; };
  out.copHit = line(() => { v.lastCopHit = -99; v.copHit(100, 'Palo Grueso', 'Vitor Tolo'); });
  out.copHitPool = copHitPool;
  out.copHitWrapper = typeof g.audio.commentCopHit === 'function';
  const methods = ['possession', 'hit', 'pickup', 'kill', 'save', 'bird', 'streaker', 'venue', 'nurse', 'lightning', 'dribble', 'lowHealth', 'fatPossession', 'carryWing', 'carryGoal', 'counter', 'pared', 'momentum', 'mood', 'goal', 'fart', 'dog', 'sponsor'];
  out.allMethods = methods.every((m) => typeof v[m] === 'function');
  out.wrappers = ['commentRaceStart', 'commentRaceFinish', 'commentFatPossession', 'commentCarryWing', 'commentCarryGoal', 'commentCounter', 'commentPared', 'commentMomentum', 'commentMood', 'commentHit', 'commentKill', 'commentPickup', 'commentNurse', 'commentSave', 'commentCop', 'commentDraft'].every((m) => typeof g.audio[m] === 'function');
  v._pick = origPick; v.say = origSay;
  return out;
});
const crucetaVoice = await p.evaluate(() => {
  const v = window.__TOLO__.game.audio.voice;
  const origPick = v._pick, origSay = v.say;
  const said = [];
  v.say = (t) => { said.push(t); return true; };
  const needles = ['culo', 'Ortencio', 'sin esquinas', 'Anastasio'];
  const out = {};
  for (const needle of needles) {
    v._pick = (arr) => arr.find((x) => x.includes(needle)) || '';
    v.lastPickup = -99;
    v.pickup('Vitor Tolo', 'Cruceta', 100, 'cruceta');
    out[needle] = said[said.length - 1] || '';
  }
  v._pick = origPick; v.say = origSay;
  return out;
});
check('frases al agarrar la Cruceta', crucetaVoice.culo.includes('cruceta por el culo') && crucetaVoice.Ortencio.includes('cruceta en el Ortencio') && crucetaVoice['sin esquinas'].includes('sin esquinas con esa cruceta') && crucetaVoice.Anastasio.includes('Vitor Tolo te va a meter la cruceta por el Anastasio'), JSON.stringify(crucetaVoice));
check('frases originales: casco, palo, pepino, bocina, pavo y gordito', voiceCheck.casco === 'Saca las panochas, saca las panochas' && voiceCheck.palo.includes('palo') && voiceCheck.pepino.includes('pepino') && voiceCheck.bocina.includes('agua por el patio') && /Mamá, (esta|la) presa/.test(voiceCheck.pavo) && voiceCheck.gordo.includes('rotico del culo al gordo'), JSON.stringify({ casco: voiceCheck.casco, gordo: voiceCheck.gordo }));
check('frases originales de carrera, golpes y comentarista', voiceCheck.orilla.includes('Por la orilla') && voiceCheck.medio.includes('Por el medio') && voiceCheck.contra.includes('Contragolpe') && voiceCheck.pared.includes('Pared callejera') && voiceCheck.chancla.includes('chancla') && voiceCheck.kill.includes('hospital') && /picha|curvas|delicia|burro|baldosa|quincena/.test(voiceCheck.enfermera) && voiceCheck.raceStart.includes('carrera') && voiceCheck.raceFinish.includes('se llevó la carrera') && voiceCheck.equipo.includes('racha') && voiceCheck.mood.includes('paliza') && voiceCheck.fart.includes('Cochino') && voiceCheck.dog.includes('Trosky') && voiceCheck.sponsor.includes('patrocinio') && /agárrenlo|tomba|motorizado|calabozo|moto/i.test(voiceCheck.cop) && /rebufo|cohete|cola/.test(voiceCheck.draft) && voiceCheck.allMethods && voiceCheck.wrappers, JSON.stringify({ start: voiceCheck.raceStart, finish: voiceCheck.raceFinish, kill: voiceCheck.kill }));
const newHitPhrases = ['Me desfrangullaste el Anuel doble A', 'Me mataste gonorrea', 'No me vas a dejar tan desfrangullao', 'Me florecieron el Anastasio', 'Me dejaste desfrangullao', 'Me desfrangullaste el sin esquinas', 'La hermana Zulay se fue de culo padre'];
const missingHitPhrases = newHitPhrases.filter((ph) => !(voiceCheck.hitPool || []).some((line) => String(line).toLowerCase().includes(ph.toLowerCase())));
check('frases nuevas de impacto: Anuel doble A, gonorrea, desfrangullao, Anastasio y sin esquinas', voiceCheck.hitPool.length > 20 && missingHitPhrases.length === 0, JSON.stringify({ pool: voiceCheck.hitPool.length, missing: missingHitPhrases }));
const copDownNeedles = ['Tomson', 'aguacates', 'Tombos desgraciados infelices'];
const missingCopDown = copDownNeedles.filter((ph) => !(voiceCheck.copDownPool || []).some((line) => String(line).toLowerCase().includes(ph.toLowerCase())));
check('frases cuando caen los tombos: Pilas que nos cayeron los Tomson, Duro con los aguacates y Tombos desgraciados infelices', voiceCheck.copDown.includes('Tomson') && voiceCheck.copDownWrapper && voiceCheck.copDownBeforeKill.includes('hospital') && voiceCheck.copDownPool.length >= 3 && missingCopDown.length === 0, JSON.stringify({ copDown: voiceCheck.copDown, pool: voiceCheck.copDownPool.length, missing: missingCopDown }));
const copHitNeedles = [
  'Al tombo le metieron el Palo Grueso por el ortega',
  'Al tombo le desfrangullaron el ortencio',
  'Metele el Palo Grueso por el Ortega al tombo',
  'Dale al tombo por el Anuel doble A',
];
const missingCopHit = copHitNeedles.filter((ph) => !(voiceCheck.copHitPool || []).some((line) => String(line).replace('{o}', 'Palo Grueso').replace('{k}', 'Vitor Tolo').toLowerCase().includes(ph.toLowerCase())));
check('frases al pegarle a los tombos: objeto por el ortega/ortencio, Metele por el Ortega y Dale por el Anuel doble A', voiceCheck.copHit.includes('Palo Grueso') && voiceCheck.copHit.includes('tombo') && voiceCheck.copHitWrapper && voiceCheck.copHitPool.length >= 6 && missingCopHit.length === 0, JSON.stringify({ copHit: voiceCheck.copHit, pool: voiceCheck.copHitPool.length, missing: missingCopHit }));

// Golpear a La Tomba con un objeto dispara la frase específica del tombo
const copHitGame = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player, v = g.audio.voice;
  const origSay = v.say, origPick = v._pick;
  const said = [];
  v.say = (t) => { said.push(t); return true; };
  v._pick = (arr) => arr[0];
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race';
  for (const r of g.racers) { if (r !== pl) { r.distance = 1600; r.x = -6; revive(r); } }
  revive(pl);
  pl.distance = 700; pl.x = 0; pl.speed = 26; pl.hp = pl.maxHp; pl.shield = 0; pl.carCd = 9;
  pl.weapon = 'chancla'; pl.uses = 8; g.attachWeapon(pl);
  pl.attackCd = 0; pl.attackCharging = false; pl.attackAnim = 0; pl.attackSide = 1;
  g.copCooldown = 0; g.heat = 2;
  if (!g.cop) g.createCop();
  g.cop.active = true; g.cop.crashed = false; g.cop.dead = false; g.cop.hp = g.cop.maxHp;
  const cop = g.cop;
  cop.group.visible = true; cop.distance = pl.distance + 0.3; cop.x = pl.x + 1.1; cop.speed = 25; cop.invuln = 0;
  v.lastCopHit = -99;
  said.length = 0;
  const hitOk = g.attemptAttack(pl, 1, 1, 0.1);
  const out = {
    hitOk, copHpDrop: cop.maxHp - cop.hp, said: said.slice(), phrase: said[0] || '',
    genericNotUsed: !said.some((l) => l.includes('Tomson')),
  };
  v.say = origSay; v._pick = origPick;
  g.deactivateCop(); g.heat = 0; g.copCooldown = 9;
  pl.weapon = 'fists'; pl.uses = Infinity; g.attachWeapon(pl);
  pl.attackCd = 0; pl.attackAnim = 0; pl.attackSide = 0; pl.attackCharging = false;
  pl.distance = 700; pl.x = 0; pl.speed = 26; pl.hp = pl.maxHp; revive(pl);
  cop.distance = 1600; cop.x = -6; revive(cop); cop.hp = cop.maxHp;
  g.state = 'race';
  return out;
});
check('al golpear a La Tomba con un arma sale la frase del tombo con el objeto usado', copHitGame.hitOk && copHitGame.copHpDrop > 0 && copHitGame.said.length >= 1 && copHitGame.phrase.includes('Chancla') && copHitGame.phrase.toLowerCase().includes('tombo') && copHitGame.phrase.toLowerCase().includes('ortega') && copHitGame.genericNotUsed, JSON.stringify(copHitGame));

// Subtítulos en pantalla al hablar el comentarista
const subtitle = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  T.ui.subQueue = []; T.ui.subTimer = 0; T.ui.subCurrent = '';
  document.getElementById('subtitle').classList.add('hidden');
  // con subtítulos apagados no se encola nada
  g.setSetting('subtitles', false);
  g.audio.voice.say('NO DEBE APARECER', { priority: 2 });
  T.ui.update(0.2, g);
  const off = { queue: T.ui.subQueue.length, hidden: document.getElementById('subtitle').classList.contains('hidden') };
  // los volvemos a prender
  g.setSetting('subtitles', true);
  T.ui.subQueue = []; T.ui.subTimer = 0; T.ui.subCurrent = '';
  g.audio.voice.say('¡Prueba de narración callejera!', { priority: 2 });
  T.ui.update(0.2, g);
  T.step(0.05);
  const el = document.getElementById('subtitle');
  return { off, hidden: el.classList.contains('hidden'), text: el.textContent, last: T.ui.lastSubtitle };
});
check('subtítulos del comentarista en pantalla y opción para apagarlos', subtitle.off.queue === 0 && subtitle.off.hidden && !subtitle.hidden && (subtitle.last.includes('Prueba de narración') || subtitle.text.includes('Prueba de narración')), JSON.stringify({ off: subtitle.off, text: subtitle.text }));

// 9) Pausa congela la carrera
const pause = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  const t0 = g.raceTime, d0 = g.player.distance;
  g.togglePause();
  const st = g.state, modal = !document.getElementById('pauseModal').classList.contains('hidden');
  const pInfo = document.getElementById('pauseInfo').textContent;
  const pMute = document.getElementById('pauseMuteBtn').textContent;
  T.step(0.6);
  const frozen = g.raceTime === t0 && g.player.distance === d0 && g.state === 'paused';
  g.togglePause();
  return { st, modal, frozen, resumed: g.state === 'race', closed: document.getElementById('pauseModal').classList.contains('hidden'), pInfo, pMute, routeName: g.route.name };
});
check('pausa con resumen de carrera, sonido y tiempo detenido', pause.st === 'paused' && pause.modal && pause.frozen && pause.resumed && pause.closed && pause.pInfo.includes('POSICIÓN') && pause.pInfo.includes('TIEMPO') && pause.pInfo.includes(pause.routeName) && pause.pMute.includes('SONIDO'), JSON.stringify({ info: pause.pInfo.slice(0, 90), mute: pause.pMute }));

// 10) Frases contextuales del juego (orilla/meta/líder) y rayos en ruta nocturna
const context = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player, v = g.audio.voice;
  // Espiamos las llamadas al comentarista
  const calls = [];
  const orig = {};
  for (const m of ['commentCarryWing', 'commentCarryGoal', 'commentPossession', 'commentFatPossession', 'commentDribble', 'commentCounter', 'commentPared', 'commentLightning']) {
    orig[m] = g.audio[m];
    g.audio[m] = (...args) => { calls.push(m); return false; };
  }
  g.debugControls = { accel: true, brake: false, steer: 1, boost: false, punchLeft: false, punchRight: false, horn: false };
  for (const r of g.racers) { if (r !== pl) { r.distance = 1600; r.x = -4; } }
  pl.crashed = false; pl.dead = false; pl.finished = false; pl.stunTimer = 0; pl.airborne = false; pl.airY = 0; pl.airVy = 0;
  pl.steer = 0; pl.lateralVel = 0; pl.lean = 0; pl.leanVel = 0;
  pl.distance = 800; pl.x = 0; pl.speed = 30; pl.rank = 6; g._lastPlayerRank = 6;
  g._lastLeader = null;
  T.step(1.2);
  g.debugControls.steer = 0;
  pl.distance = g.raceDistance - 100; pl.speed = 35; g._lastPlayerRank = 1; pl.rank = 1;
  g._lastLeader = null;
  T.step(0.2);
  // forzar líder gordito
  const fat = g.racers.find((r) => r.cfg.bodyType === 'fat' && !r.isPlayer);
  fat.distance = pl.distance + 400; fat.x = 0; g._lastLeader = null;
  g.updateRanks();
  g.checkRaceContext(0.016);
  // forzar evento de rayo en ruta nocturna
  g.routeId = 'elchochal';
  g.triggerLightning();
  const flash = document.getElementById('lightningFlash').classList.contains('flash');
  for (const m of Object.keys(orig)) g.audio[m] = orig[m];
  return { calls, flash };
});
check('contexto de carrera dispara frases de orilla, meta, líder y rayo', context.calls.includes('commentCarryWing') && context.calls.includes('commentCarryGoal') && context.calls.includes('commentPossession') && context.calls.includes('commentFatPossession') && context.flash, JSON.stringify(context));

// 10b) La Tomba: calor, persecución, embestida, derribo y huida
const copTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  g.state = 'race';
  pl.distance = 1000; pl.x = 0; pl.speed = 42; pl.hp = pl.maxHp = 130; pl.shield = 0;
  pl.crashed = false; pl.finished = false; pl.invuln = 0;
  for (const r of g.racers) if (!r.isPlayer) { r.distance = 800; r.x = -3; r.finished = false; r.crashed = false; }
  g.heat = 2; g.copCooldown = 0;
  g.deactivateCop();
  g.updateCop(0.016);
  const cop = g.cop;
  const spawned = { active: !!(cop && cop.active), visible: !!cop?.group?.visible, heat: g.heat, hasLights: !!cop?.bike?.copLights?.length };
  T.ui.updateHUD(g);
  const hudActive = !document.getElementById('hudHeat').classList.contains('hidden') && document.getElementById('hudHeat').classList.contains('active') && document.getElementById('hudHeat').textContent.includes('TOMBA');
  // acercarlo para que embista
  cop.distance = pl.distance - 1.0; cop.x = pl.x + 1.5; cop.speed = pl.speed; cop.crashed = false; cop.ramCd = 0;
  pl.speed = 42; pl.hp = pl.maxHp; pl.invuln = 0;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.updateCop(0.016);
  const rammed = { hp: pl.hp, hpDrop: pl.hp < pl.maxHp, ramCd: cop.ramCd };
  // el jugador se defiende con el palo y tumba a la tomba
  pl.weapon = 'palo'; pl.uses = 6; g.attachWeapon(pl);
  pl.attackCd = 0; pl.attackSide = 1;
  cop.x = pl.x + 1.2; cop.distance = pl.distance; cop.hp = 5; cop.crashed = false;
  const hit = g.attemptAttack(pl, 1);
  const downed = { hit, crashed: cop.crashed, heat: g.heat, cops: g.stats.cops || 0, toast: T.ui.lastToast?.text || '' };
  cop.crashTimer = 0.01;
  g.updateCop(0.05);
  const gone = { active: cop.active, visible: cop.group.visible, cooldown: g.copCooldown };
  g.heat = 0; g.copCooldown = 0; g.deactivateCop();
  T.ui.updateHUD(g);
  const hudHidden = document.getElementById('hudHeat').classList.contains('hidden');
  return { spawned, hudActive, rammed, downed, gone, hudHidden };
});
check('la tomba aparece al subir el calor, persigue con sirena y HUD', copTest.spawned.active && copTest.spawned.visible && copTest.spawned.hasLights && copTest.spawned.heat === 2 && copTest.hudActive, JSON.stringify(copTest.spawned));
check('la tomba embiste y se puede tumbar a palo', copTest.rammed.hpDrop && copTest.downed.hit && copTest.downed.crashed && copTest.downed.heat === 1 && copTest.downed.cops >= 1 && copTest.downed.toast.includes('TOMBA') && !copTest.gone.active && !copTest.gone.visible && copTest.gone.cooldown > 0 && copTest.hudHidden, JSON.stringify({ ram: copTest.rammed, down: copTest.downed, gone: copTest.gone }));

// 10c) Rebufo, honda, combo de golpes y roce con tráfico
const flowTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.deadT = 0; r._deadFinished = false;
  };
  g.state = 'race'; g.heat = 0; g.copCooldown = 8; g.deactivateCop();
  revive(pl);
  pl.distance = 1200; pl.x = 0; pl.speed = 38; pl.boost = 40;
  pl.hp = pl.maxHp; pl.shield = 0; pl.boosting = false; pl.carCd = 2;
  for (const r of g.racers) if (!r.isPlayer) { revive(r); r.distance = 1000; r.x = -4; }
  const rival = g.racers.find((r) => !r.isPlayer);
  revive(rival);
  rival.distance = pl.distance + 6.4; rival.x = pl.x + 0.25; rival.speed = pl.speed;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  for (let i = 0; i < 20; i++) g.updateDraft(0.05);
  const draftInfo = { drafting: g.drafting, boost: pl.boost, time: g.draftTime };
  T.ui.updateHUD(g);
  const draftHud = {
    hidden: document.getElementById('draftHint').classList.contains('hidden'),
    text: document.getElementById('draftText').textContent,
    bar: document.getElementById('draftBar').style.width,
  };
  // salir lateralmente del rebufo -> honda
  rival.x = pl.x + 4.2;
  g.updateDraft(0.02);
  const sling = { slingshot: g.slingshot, drafting: g.drafting };
  T.ui.updateHUD(g);
  const slingHud = {
    hidden: document.getElementById('draftHint').classList.contains('hidden'),
    text: document.getElementById('draftText').textContent,
    cls: document.getElementById('draftHint').classList.contains('sling'),
  };
  // combo de dos golpes (puños, sin tumbar la moto)
  g.combo = 0; g.comboTimer = 0; g.comboMax = 0; g.stats.comboMax = 0;
  pl.weapon = 'fists'; pl.uses = Infinity; if (pl.heldWeapon) g.attachWeapon(pl); pl.attackCharging = false;
  revive(rival);
  rival.distance = pl.distance; rival.x = pl.x + 1.1; rival.hp = rival.maxHp; rival.shield = 0;
  for (let i = 0; i < 2; i++) {
    revive(rival);
    pl.attackCd = 0; rival.x = pl.x + 1.1; rival.distance = pl.distance; rival.hp = rival.maxHp; rival.stagger = 0;
    g.attemptAttack(pl, 1);
  }
  const combo = { combo: g.combo, max: g.stats.comboMax, timer: g.comboTimer };
  T.ui.updateHUD(g);
  const comboHud = {
    hidden: document.getElementById('comboTag').classList.contains('hidden'),
    text: document.getElementById('comboTag').textContent,
  };
  g.comboTimer = 0.01; g.updateCombo(0.05);
  T.ui.updateHUD(g);
  const comboExpired = { combo: g.combo, hudHidden: document.getElementById('comboTag').classList.contains('hidden') };
  // roce con auto
  const car = g.traffic.find((c) => c.active) || g.traffic[0];
  car.active = true; car.group.visible = true;
  car.distance = pl.distance - 2.8; car.x = pl.x + 2.0; car.speed = pl.speed - 10; car._nearMissedP = false;
  pl.boost = 30; pl.boosting = false; pl.carCd = 1; pl.x = 0;
  const nm0 = g.stats.nearMisses || 0;
  g.updateTraffic(0.016);
  const near = { count: (g.stats.nearMisses || 0) - nm0, boost: pl.boost, flag: !!car._nearMissedP, toast: T.ui.lastToast?.text || '' };
  // limpiar para las pruebas siguientes
  g.deactivateCop(); g.heat = 0; g.copCooldown = 8; pl.boost = 100; g.slingshot = 0; g.combo = 0; g.comboTimer = 0;
  g.drafting = false; g.draftTime = 0;
  T.ui.updateHUD(g);
  return { draftInfo, draftHud, sling, slingHud, combo, comboHud, comboExpired, near };
});
check('rebufo recarga nitro y la honda sale disparada con HUD', flowTest.draftInfo.drafting && flowTest.draftInfo.boost > 58 && !flowTest.draftHud.hidden && flowTest.draftHud.text.includes('REBUFO') && flowTest.sling.slingshot > 1.5 && !flowTest.sling.drafting && flowTest.slingHud.cls && flowTest.slingHud.text.includes('HONDA'), JSON.stringify({ draft: flowTest.draftInfo, sling: flowTest.sling }));
check('racha de combate x2 y roce con auto dan nitro', flowTest.combo.combo === 2 && flowTest.combo.max >= 2 && !flowTest.comboHud.hidden && flowTest.comboHud.text.includes('x2') && flowTest.comboExpired.combo === 0 && flowTest.comboExpired.hudHidden && flowTest.near.count === 1 && flowTest.near.boost > 30 && flowTest.near.flag && flowTest.near.toast.includes('ROCE'), JSON.stringify({ combo: flowTest.combo, near: flowTest.near }));

// 11) Meta, resultados, récords y reinicio/menú
const finish = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  pl.crashed = false; pl.dead = false; pl.eliminated = false; pl.stagger = 0; pl.finished = false; pl.hp = pl.maxHp; pl.shield = 0; pl.speed = 45;
  pl.distance = g.raceDistance - 30;
  for (const r of g.racers) if (!r.isPlayer) { r.distance = Math.min(r.distance, g.raceDistance - 220); r.finished = false; r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.finishPlace = 0; }
  const races0 = g.records.races || 0;
  T.step(1.2);
  const res = {
    state: g.state, finished: pl.finished, place: pl.finishPlace, hasResults: !!g.results,
    racesDelta: (g.records.races || 0) - races0,
    saved: !!localStorage.getItem('motor_tolo_save_v1'),
    results: g.results,
  };
  T.step(1.2);
  res.modalOpen = !document.getElementById('resultsModal').classList.contains('hidden');
  res.title = document.getElementById('resultsTitle').textContent;
  res.podium = document.querySelector('#resultsModal .modal').classList.contains('place-1');
  res.statsText = document.getElementById('resultsStats').textContent;
  res.boardRows = document.querySelectorAll('#resultsBoard .res-row').length;
  res.challengeRows = document.querySelectorAll('#resultsChallenges .res-ch').length;
  res.challengeCoins = g.results?.challengeCoins || 0;
  res.challengesCount = g.results?.challenges?.length || 0;
  res.rankText = document.getElementById('resultsRank').textContent;
  res.rankHidden = document.getElementById('resultsRank').classList.contains('hidden');
  res.xpGained = g.results?.xpGained || 0;
  res.xpAfter = g.results?.xpAfter || 0;
  res.levelAfter = g.results?.levelAfter || 0;
  res.rankName = g.results?.rankName || '';
  res.nemesisWon = !!g.results?.nemesis?.beaten;
  res.nemesisBonus = g.results?.nemesisBonus || 0;
  res.nemesisName = g.results?.nemesis?.name || '';
  res.levelBonus = g.results?.levelBonus || 0;
  const savedRec = JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}');
  res.xpSaved = savedRec.xp || 0;
  res.nemesisWinsSaved = savedRec.nemesisWins || 0;
  res.savedHasBest = savedRec.best?.mercayork?.time > 0;
  res.coinsEarned = g.results?.coinsEarned || 0;
  res.coinsTotal = savedRec.coins || 0;
  res.subText = document.getElementById('resultsSub').textContent;
  res.upgradesSaved = savedRec.upgrades?.engine === 1;
  res.comboMax = g.results?.comboMax || 0;
  res.nearMisses = g.results?.nearMisses || 0;
  // reintentar desde resultados
  document.getElementById('retryBtn').click();
  res.retryState = g.state;
  res.resultsClosed = document.getElementById('resultsModal').classList.contains('hidden');
  // volver a menú
  g.toMenu();
  res.menuState = g.state;
  res.menuVisible = !document.getElementById('menu').classList.contains('hidden');
  res.rivalsHidden = g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible);
  res.menuRider = g.player?.cfg.full;
  res.menuPalette = g.bikePalette;
  res.menuRank = document.getElementById('menuRank').textContent;
  return res;
});
check('llegada a la meta, resultados, récords y vuelta al menú', finish.state === 'finished' && finish.finished && finish.place >= 1 && finish.hasResults && finish.racesDelta === 1 && finish.saved && finish.modalOpen && finish.podium && finish.title.length > 3 && finish.statsText.includes('TIEMPO') && finish.statsText.includes('SALTOS') && finish.boardRows === 6 && finish.challengeRows === 3 && finish.challengesCount === 3 && finish.coinsEarned > 0 && finish.coinsTotal === 320 + finish.coinsEarned && finish.challengeCoins >= 0 && finish.xpGained > 0 && finish.xpSaved === finish.xpAfter && finish.levelAfter >= 1 && finish.rankName.length > 3 && !finish.rankHidden && finish.rankText.includes('XP') && finish.rankText.includes('NIVEL') && finish.menuRank.includes('NV') && finish.menuRank.includes('XP') && finish.nemesisWon && finish.nemesisBonus === 120 && finish.nemesisName.length > 3 && finish.nemesisWinsSaved >= 1 && finish.subText.includes('NÉMESIS') && finish.subText.includes('🪙') && finish.subText.includes('RACHA MÁX') && finish.comboMax >= 2 && finish.nearMisses >= 1 && finish.upgradesSaved && finish.retryState === 'countdown' && finish.resultsClosed && finish.menuState === 'menu' && finish.menuVisible && finish.rivalsHidden, JSON.stringify({ state: finish.state, place: finish.place, title: finish.title, retry: finish.retryState }));

// 11b) Copa del Barrio: 4 fechas, puntos, tabla persistente, campeón y nueva copa
const cupTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  // partir de menú amistoso limpio
  g.cup = null; g.records.cup = null; g.cupMode = false; g.records.cupMode = false;
  g.saveRecords(); ui.refreshMenu();
  document.getElementById('modeCup').click();
  const modeOn = g.cupMode;
  const cupInfoBefore = document.getElementById('cupInfo').textContent;
  const startLabelBefore = document.getElementById('startBtn').textContent;
  const routeDisabled = [...document.querySelectorAll('#routeTabs .route-tab')].every((b) => b.disabled);
  const cups0 = g.records.cups || 0;
  g.debugControls = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.startRace();
  const started = {
    route: g.routeId, stage: g.cup?.stage, active: g.cup?.active,
    standings: g.cup?.standings?.length, points: g.cup?.standings?.map((x) => x.points),
    riderLocked: document.getElementById('riderNext').disabled,
    diffLocked: [...document.querySelectorAll('#diffRow .diff-btn')].every((b) => b.disabled),
    startLabel: document.getElementById('startBtn').textContent,
  };
  const stages = [];
  for (let stage = 0; stage < 4; stage++) {
    T.step(3.8);
    const pl = g.player;
    pl.crashed = false; pl.dead = false; pl.eliminated = false; pl.stagger = 0; pl.finished = false; pl.hp = pl.maxHp; pl.shield = 0; pl.invuln = 3; pl.speed = 45;
    pl.distance = g.raceDistance - 25;
    for (const r of g.racers) {
      if (!r.isPlayer) { r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.finished = false; r.finishPlace = 0; r.distance = Math.min(r.distance, g.raceDistance - 240); }
    }
    T.step(1.0);
    T.step(0.9);
    const res = g.results;
    const recSaved = JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}');
    const row = {
      stage, route: g.routeId, state: g.state, place: pl.finishPlace,
      stageNum: res?.cup?.stage, pts: res?.cup?.points,
      complete: !!res?.cup?.complete, champion: !!res?.cup?.champion,
      next: res?.cup?.nextRouteId,
      standings: res?.cup?.standings?.map((x) => ({ name: x.name.split(' ')[0], points: x.points, isPlayer: x.isPlayer })),
      modalOpen: !document.getElementById('resultsModal').classList.contains('hidden'),
      title: document.getElementById('resultsTitle').textContent,
      kicker: document.getElementById('resultsKicker').textContent,
      retry: document.getElementById('retryBtn').textContent,
      cupBlockHidden: document.getElementById('resultsCup').classList.contains('hidden'),
      cupBlock: document.getElementById('resultsCup').textContent,
      persisted: !!recSaved.cup?.active,
      activeCup: !!g.cup?.active,
    };
    stages.push(row);
    if (stage < 3) {
      document.getElementById('retryBtn').click();
      row.afterState = g.state;
      row.afterRoute = g.routeId;
      row.afterStage = g.cup?.stage;
    } else {
      const cups1 = g.records.cups || 0;
      row.cupsDelta = cups1 - cups0;
      document.getElementById('retryBtn').click();
      row.newCupState = g.state;
      row.newCupStage = g.cup?.stage;
      row.newCupActive = !!g.cup?.active;
      row.newCupRoute = g.routeId;
    }
  }
  // abandonar y volver a amistoso para el resto de las pruebas
  g.toMenu();
  const abandonBtn = document.getElementById('abandonCupBtn');
  if (abandonBtn) abandonBtn.click();
  const afterAbandon = {
    cup: g.cup, mode: g.cupMode, savedCup: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').cup,
    startLabel: document.getElementById('startBtn').textContent,
    riderUnlocked: !document.getElementById('riderNext').disabled,
    cupInfoHidden: document.getElementById('cupInfo').classList.contains('hidden'),
  };
  return { modeOn, cupInfoBefore, startLabelBefore, routeDisabled, started, stages, afterAbandon };
});
const cupStages = cupTest.stages;
const cupFirst = cupStages[0], cupSecond = cupStages[1], cupLast = cupStages[3];
check('Copa del Barrio: modo copa, 4 fechas en orden y controles bloqueados', cupTest.modeOn && cupTest.cupInfoBefore.includes('COPA DEL BARRIO') && cupTest.cupInfoBefore.includes('4 FECHAS') && cupTest.startLabelBefore.includes('ARRANCÁ LA COPA') && cupTest.routeDisabled && cupTest.started.route === 'mercayork' && cupTest.started.stage === 0 && cupTest.started.active && cupTest.started.standings === 6 && cupTest.started.points.every((x) => x === 0) && cupTest.started.riderLocked && cupTest.started.diffLocked && cupTest.started.startLabel.includes('CONTINUAR COPA'), JSON.stringify(cupTest.started));
check('Copa: puntos por fecha, tabla persistente y siguiente fecha', cupFirst.stageNum === 0 && cupFirst.pts === 10 && cupFirst.complete === false && cupFirst.next === 'palogrande' && cupFirst.modalOpen && !cupFirst.cupBlockHidden && cupFirst.cupBlock.includes('COPA DEL BARRIO') && cupFirst.retry.includes('SIGUIENTE FECHA') && cupFirst.persisted && cupFirst.afterState === 'countdown' && cupFirst.afterRoute === 'palogrande' && cupFirst.afterStage === 1 && cupSecond.stageNum === 1 && cupSecond.route === 'palogrande' && cupSecond.pts === 10 && cupSecond.next === 'pichinguillo' && cupSecond.standings.find((x) => x.isPlayer).points === 20, JSON.stringify({ first: { pts: cupFirst.pts, next: cupFirst.next }, second: { route: cupSecond.route, pts: cupSecond.pts, std: cupSecond.standings } }));
check('Copa: cuarta fecha corona campeón, suma copa y permite nueva copa', cupLast.stageNum === 3 && cupLast.route === 'elchochal' && cupLast.complete && cupLast.champion && cupLast.cupsDelta === 1 && cupLast.title.includes('CAMPEÓN DE LA COPA') && cupLast.kicker.includes('4 FECHAS') && cupLast.cupBlock.includes('CAMPEÓN') && cupLast.retry.includes('NUEVA COPA') && cupLast.newCupState === 'countdown' && cupLast.newCupStage === 0 && cupLast.newCupActive && cupLast.newCupRoute === 'mercayork', JSON.stringify({ last: { route: cupLast.route, title: cupLast.title, cupsDelta: cupLast.cupsDelta, newStage: cupLast.newCupStage } }));
check('Copa: abandonar desbloquea garaje y vuelve a amistoso', cupTest.afterAbandon.cup === null && cupTest.afterAbandon.mode === false && cupTest.afterAbandon.savedCup === null && cupTest.afterAbandon.startLabel.includes('ARRIBA AL ASFALTO') && cupTest.afterAbandon.riderUnlocked && cupTest.afterAbandon.cupInfoHidden, JSON.stringify(cupTest.afterAbandon));

// 11c) Modo ELIMINACIÓN CALLEJERA: cada 30 s vuela el último; último en pie gana
const elimTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  g.toMenu(); g.selectRoute('mercayork');
  document.getElementById('modeElim').click();
  const menu = {
    elim: g.eliminationMode, cup: g.cupMode,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').eliminationMode,
    info: document.getElementById('cupInfo').textContent.replace(/\s+/g, ' ').trim(),
    infoHidden: document.getElementById('cupInfo').classList.contains('hidden'),
    start: document.getElementById('startBtn').textContent,
    active: document.getElementById('modeElim').classList.contains('active'),
    friendlyActive: document.getElementById('modeFriendly').classList.contains('active'),
    splitDisabled: document.querySelector('#splitBtns [data-split="2"]').disabled,
  };
  const ctrl = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.debugControls = null; g.debugControlsLocal = null;
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const r of g.ramps) { r.active = false; r.mesh.visible = false; }
  for (const p of g.nitroPads) { p.active = false; p.mesh.visible = false; }
  const ais = g.racers.filter((r) => !r.isPlayer);
  g.player.distance = 900; g.player.speed = 26; g.player.x = 0; g.player.crashed = false; g.player.dead = false;
  ais.forEach((r, i) => { r.crashed = false; r.dead = false; r.eliminated = false; r.distance = 400 + i * 30; r.speed = 20; r.x = (i - 2) * 2.5; });
  g.elimTimer = 12;
  ui.updateHUD(g);
  const chip = {
    hidden: document.getElementById('hudElim').classList.contains('hidden'),
    text: document.getElementById('hudElim').textContent,
    urgent: document.getElementById('hudElim').classList.contains('urgent'),
  };
  const victim = ais[0];
  g.elimTimer = 0.01; g.elimCount = 0;
  g.updateRace(0.02, ctrl);
  const afterAi = {
    victimDead: victim.dead, victimCrashed: victim.crashed,
    elimCount: g.elimCount, timer: Math.round(g.elimTimer), state: g.state,
    banner: ui.lastEvent?.text || '',
    alive: g.racers.filter((r) => !r.dead && !r.crashed && !r.finished).length,
  };
  // Ahora el jugador queda último y es eliminado
  g.player.distance = 50; g.player.crashed = false; g.player.dead = false; g.player.eliminated = false; g.player.invuln = 0;
  g.elimTimer = 0.01;
  g.updateRace(0.02, ctrl);
  const deadNow = { dead: g.player.dead, crashed: g.player.crashed, eliminated: g.player.eliminated, state: g.state, elimCount: g.elimCount, banner: ui.lastEvent?.text || '' };
  for (let i = 0; i < 50 && g.state === 'race'; i++) g.updateRace(0.05, ctrl);
  const defeat = {
    state: g.state, results: !!g.results, eliminated: !!g.results?.eliminated,
    elimination: !!g.results?.elimination, emCount: g.results?.elimCount || 0,
  };
  if (g.results) ui.showResults(g.results);
  const defeatUi = { title: document.getElementById('resultsTitle').textContent, kicker: document.getElementById('resultsKicker').textContent, sub: document.getElementById('resultsSub').textContent };
  // Caso último en pie: todos los rivales caídos y el jugador gana
  g.toMenu(); g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const r of g.ramps) { r.active = false; r.mesh.visible = false; }
  for (const p of g.nitroPads) { p.active = false; p.mesh.visible = false; }
  const bestBefore = JSON.stringify(g.records.best);
  for (const r of g.racers) if (!r.isPlayer) { r.crashed = true; r.dead = true; r.eliminated = false; r.deadT = 0; }
  g.player.crashed = false; g.player.dead = false; g.player.finished = false; g.player.distance = 500; g.player.speed = 25; g.elimCount = 4;
  g.updateRace(0.02, ctrl);
  const win = {
    state: g.state, results: !!g.results, place: g.results?.place, eliminated: !!g.results?.eliminated,
    elimination: !!g.results?.elimination, newRecord: !!g.results?.newRecord,
    bestSame: JSON.stringify(g.records.best) === bestBefore, emCount: g.results?.elimCount || 0,
  };
  if (g.results) ui.showResults(g.results);
  const winUi = { title: document.getElementById('resultsTitle').textContent, kicker: document.getElementById('resultsKicker').textContent, sub: document.getElementById('resultsSub').textContent };
  // Restaurar modo amistoso para las pruebas siguientes
  g.toMenu(); g.setCupMode(false); ui.refreshMenu(); g.selectRoute('mercayork');
  return {
    menu, chip, afterAi, deadNow, defeat, defeatUi, win, winUi,
    restored: {
      elim: g.eliminationMode, cup: g.cupMode,
      friendlyActive: document.getElementById('modeFriendly').classList.contains('active'),
      splitEnabled: !document.querySelector('#splitBtns [data-split="2"]').disabled,
      savedElim: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').eliminationMode,
      infoHidden: document.getElementById('cupInfo').classList.contains('hidden'),
    },
  };
});
check('eliminación callejera: entrada en menú, HUD, último vuela, derrota del jugador y victoria de último en pie', elimTest.menu.elim && !elimTest.menu.cup && elimTest.menu.saved === true && !elimTest.menu.infoHidden && elimTest.menu.info.includes('ELIMINACIÓN CALLEJERA') && elimTest.menu.info.includes('30 s') && elimTest.menu.start.includes('ELIMINACIÓN') && elimTest.menu.active && !elimTest.menu.friendlyActive && elimTest.menu.splitDisabled && !elimTest.chip.hidden && elimTest.chip.text.includes('ELIMINA 12s') && elimTest.afterAi.victimDead && elimTest.afterAi.victimCrashed && elimTest.afterAi.elimCount === 1 && elimTest.afterAi.timer === 30 && elimTest.afterAi.state === 'race' && elimTest.afterAi.banner.includes('ELIMINADO') && elimTest.afterAi.alive === 5 && elimTest.deadNow.dead && elimTest.deadNow.crashed && elimTest.deadNow.eliminated && elimTest.deadNow.banner.includes('QUEDÁS FUERA') && elimTest.defeat.state === 'finished' && elimTest.defeat.results && elimTest.defeat.eliminated && elimTest.defeat.elimination && elimTest.defeat.emCount === 2 && elimTest.defeatUi.title.includes('ELIMINADO') && elimTest.defeatUi.kicker.includes('ELIMINACIÓN') && elimTest.defeatUi.sub.includes('QUEDASTE FUERA') && elimTest.win.state === 'finished' && elimTest.win.results && elimTest.win.place === 1 && !elimTest.win.eliminated && elimTest.win.elimination && !elimTest.win.newRecord && elimTest.win.bestSame && elimTest.win.emCount === 4 && elimTest.winUi.title.includes('ÚLTIMO EN PIE') && elimTest.winUi.kicker.includes('GANASTE') && elimTest.winUi.sub.includes('ÚLTIMO EN PIE') && !elimTest.restored.elim && !elimTest.restored.cup && elimTest.restored.friendlyActive && elimTest.restored.splitEnabled && elimTest.restored.savedElim === false && elimTest.restored.infoHidden, JSON.stringify(elimTest));

// 11d) Modo FUGA CALLEJERA: 3 vidas de fuga, La Tomba persigue/resucita, arresto y escape con bonus
const fugaTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  g.toMenu(); g.selectRoute('mercayork');
  document.getElementById('modeElim').click();
  document.getElementById('modeFuga').click();
  const menu = {
    fuga: g.fugaMode, elim: g.eliminationMode, cup: g.cupMode,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').fugaMode,
    info: document.getElementById('cupInfo').textContent.replace(/\s+/g, ' ').trim(),
    infoHidden: document.getElementById('cupInfo').classList.contains('hidden'),
    start: document.getElementById('startBtn').textContent,
    active: document.getElementById('modeFuga').classList.contains('active'),
    friendlyActive: document.getElementById('modeFriendly').classList.contains('active'),
    splitDisabled: document.querySelector('#splitBtns [data-split="2"]').disabled,
  };
  const ctrl = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.debugControls = null; g.debugControlsLocal = null;
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const r of g.ramps) { r.active = false; r.mesh.visible = false; }
  for (const p of g.nitroPads) { p.active = false; p.mesh.visible = false; }
  const pl = g.player, ais = g.racers.filter((r) => !r.isPlayer);
  pl.distance = 900; pl.speed = 26; pl.x = 0; pl.crashed = false; pl.dead = false; pl.invuln = 0; pl.carCd = 9;
  ais.forEach((r, i) => { r.distance = 300 + i * 40; r.speed = 20; r.x = (i - 2) * 2.5; r.crashed = false; r.dead = false; });
  g.updateCop(0.05);
  const copSpawn = {
    active: !!(g.cop && g.cop.active), isCop: !!g.cop?.isCop, heat: g.heat,
    lives: g.fugaLives, distance: g.cop?.distance, playerDist: pl.distance,
  };
  ui.updateHUD(g);
  const chip = {
    hidden: document.getElementById('hudFuga').classList.contains('hidden'),
    text: document.getElementById('hudFuga').textContent,
    heatHidden: document.getElementById('hudHeat').classList.contains('hidden'),
    heatText: document.getElementById('hudHeat').textContent,
  };
  // Tumbar a La Tomba la vuelve a llamar en pocos segundos y mantiene el calor de fuga
  g.crashCop(g.cop, pl, { heavy: true });
  const copDown = { crashed: g.cop.crashed, heat: g.heat };
  g.cop.crashTimer = 0.01;
  const respawnFlag = g.updateCrashedState(g.cop, 0.05);
  const copCooldown = { active: g.cop.active, cooldown: g.copCooldown, respawnFlag, heat: g.heat };
  g.copCooldown = 0;
  g.updateCop(0.02);
  const copAgain = { active: !!(g.cop && g.cop.active) };
  // Si la dejás muy atrás, La Tomba te vuelve a encontrar
  pl.distance = 2000; g.cop.distance = 100; g.cop.speed = 20; g.cop.x = 0; pl.x = 0;
  g.updateCop(0.01);
  const catchUp = { active: g.cop.active, copDist: g.cop.distance, playerDist: pl.distance };
  // Tres caídas por La Tomba: 3 -> 2 -> 1 -> 0 y quedás esposado
  pl.distance = 900; pl.x = 0; pl.speed = 26; pl.crashed = false; pl.dead = false; pl.invuln = 0;
  const c1 = { before: g.fugaLives };
  g.crashRacer(pl, g.cop, { heavy: false });
  c1.after = g.fugaLives; c1.crashed = pl.crashed; c1.dead = pl.dead; c1.banner = ui.lastEvent?.text || '';
  g.respawnRacer(pl); pl.invuln = 0;
  const c2 = { before: g.fugaLives };
  g.crashRacer(pl, g.cop, { heavy: false });
  c2.after = g.fugaLives; c2.dead = pl.dead;
  g.respawnRacer(pl); pl.invuln = 0;
  const c3 = { before: g.fugaLives };
  g.crashRacer(pl, g.cop, { heavy: false });
  c3.after = g.fugaLives; c3.crashed = pl.crashed; c3.dead = pl.dead; c3.arrested = g.fugaArrested;
  c3.banner = ui.lastEvent?.text || ''; c3.toast = ui.lastToast?.text || '';
  for (let i = 0; i < 60 && g.state === 'race'; i++) g.updateCrashedState(pl, 0.05);
  const arrest = {
    state: g.state, results: !!g.results, fuga: !!g.results?.fuga, eliminated: !!g.results?.eliminated,
    fugaArrested: !!g.results?.fugaArrested, lives: g.results?.fugaLives,
  };
  if (g.results) ui.showResults(g.results);
  const arrestUi = { title: document.getElementById('resultsTitle').textContent, kicker: document.getElementById('resultsKicker').textContent, sub: document.getElementById('resultsSub').textContent };
  // Escapar llegando a la meta con vidas: +120 monedas y resultados de escape
  g.toMenu(); g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  pl.crashed = false; pl.dead = false; pl.finished = false; pl.finishPlace = 0; pl.hp = pl.maxHp; pl.invuln = 5;
  pl.distance = g.raceDistance - 0.5; pl.speed = 32; pl.x = 0;
  g.updateRace(0.05, ctrl);
  const escape = {
    state: g.state, results: !!g.results, fuga: !!g.results?.fuga, eliminated: !!g.results?.eliminated,
    lives: g.results?.fugaLives, bonus: g.results?.fugaBonus, coins: g.results?.coinsEarned,
    newRecord: !!g.results?.newRecord,
  };
  if (g.results) ui.showResults(g.results);
  const escapeUi = { title: document.getElementById('resultsTitle').textContent, kicker: document.getElementById('resultsKicker').textContent, sub: document.getElementById('resultsSub').textContent };
  // Restaurar modo amistoso para las pruebas siguientes
  g.toMenu(); g.setCupMode(false); ui.refreshMenu(); g.selectRoute('mercayork');
  return {
    menu, copSpawn, chip, copDown, copCooldown, copAgain, catchUp, c1, c2, c3,
    arrest, arrestUi, escape, escapeUi,
    restored: {
      fuga: g.fugaMode, elim: g.eliminationMode, cup: g.cupMode,
      friendlyActive: document.getElementById('modeFriendly').classList.contains('active'),
      splitEnabled: !document.querySelector('#splitBtns [data-split="2"]').disabled,
      saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').fugaMode,
      infoHidden: document.getElementById('cupInfo').classList.contains('hidden'),
    },
  };
});
check('fuga callejera: modo en menú, La Tomba activa desde la largada, HUD de vidas, resucita y te vuelve a encontrar', fugaTest.menu.fuga && !fugaTest.menu.elim && !fugaTest.menu.cup && fugaTest.menu.saved === true && !fugaTest.menu.infoHidden && fugaTest.menu.info.includes('FUGA CALLEJERA') && fugaTest.menu.info.includes('3 VIDAS') && fugaTest.menu.start.includes('FUGA') && fugaTest.menu.active && !fugaTest.menu.friendlyActive && fugaTest.menu.splitDisabled && fugaTest.copSpawn.active && fugaTest.copSpawn.isCop && fugaTest.copSpawn.heat >= 3 && fugaTest.copSpawn.lives === 3 && !fugaTest.chip.hidden && fugaTest.chip.text.includes('FUGA') && fugaTest.chip.text.includes('3/3') && !fugaTest.chip.heatHidden && fugaTest.chip.heatText.includes('TOMBA') && fugaTest.copDown.crashed && fugaTest.copDown.heat >= 3 && fugaTest.copCooldown.respawnFlag && !fugaTest.copCooldown.active && fugaTest.copCooldown.cooldown > 1 && fugaTest.copCooldown.cooldown < 5 && fugaTest.copCooldown.heat >= 3 && fugaTest.copAgain.active && fugaTest.catchUp.active && fugaTest.catchUp.copDist > fugaTest.catchUp.playerDist - 40, JSON.stringify({ menu: fugaTest.menu, spawn: fugaTest.copSpawn, chip: fugaTest.chip, down: fugaTest.copDown, cd: fugaTest.copCooldown, catchUp: fugaTest.catchUp }));
check('fuga callejera: 3 caídas con La Tomba terminan esposado y llegar a la meta con vidas da escape +120 monedas', fugaTest.c1.before === 3 && fugaTest.c1.after === 2 && fugaTest.c1.crashed && !fugaTest.c1.dead && fugaTest.c1.banner.includes('TOMBA TE ATRAPÓ') && fugaTest.c2.before === 2 && fugaTest.c2.after === 1 && !fugaTest.c2.dead && fugaTest.c3.before === 1 && fugaTest.c3.after === 0 && fugaTest.c3.crashed && fugaTest.c3.dead && fugaTest.c3.arrested && fugaTest.c3.banner.includes('ESPOSADO') && fugaTest.c3.toast.includes('CALABOZO') && fugaTest.arrest.state === 'finished' && fugaTest.arrest.results && fugaTest.arrest.fuga && fugaTest.arrest.eliminated && fugaTest.arrest.fugaArrested && fugaTest.arrest.lives === 0 && fugaTest.arrestUi.title.includes('ESPOSADO') && fugaTest.arrestUi.kicker.includes('FUGA CALLEJERA') && fugaTest.arrestUi.sub.includes('LA TOMBA TE ATRAPÓ') && fugaTest.escape.state === 'finished' && fugaTest.escape.results && fugaTest.escape.fuga && !fugaTest.escape.eliminated && fugaTest.escape.lives === 3 && fugaTest.escape.bonus === 120 && fugaTest.escape.coins >= 120 && !fugaTest.escape.newRecord && fugaTest.escapeUi.title.includes('ESCAPASTE') && fugaTest.escapeUi.kicker.includes('TE PERDIERON') && fugaTest.escapeUi.sub.includes('ESCAPASTE CON 3') && !fugaTest.restored.fuga && !fugaTest.restored.elim && !fugaTest.restored.cup && fugaTest.restored.friendlyActive && fugaTest.restored.splitEnabled && fugaTest.restored.saved === false && fugaTest.restored.infoHidden, JSON.stringify({ c1: fugaTest.c1, c2: fugaTest.c2, c3: fugaTest.c3, arrest: fugaTest.arrest, arrestUi: fugaTest.arrestUi, escape: fugaTest.escape, escapeUi: fugaTest.escapeUi, restored: fugaTest.restored }));

// 12) Ruta nocturna y lluviosa se construyen sin errores
const routes = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  const out = {};
  for (const id of ['elchochal', 'pichinguillo', 'popayork', 'caucanistan', 'guatarilla', 'tuquerres']) {
    g.selectRoute(id);
    T.step(0.1);
    out[id] = {
      id: g.routeId, name: g.route.name, night: !!g.route.night, rain: !!g.route.rain,
      world: !!g.world?.group?.parent, hiddenRivals: g.racers.filter((r) => !r.isPlayer).every((r) => !r.group.visible),
      trafficHidden: g.traffic.every((c) => !c.group.visible),
      playerBeam: g.player.bike.beam.visible ? 1 : 0,
      skyChildren: g.world?.group?.children?.length || 0,
      length: g.route.length,
      info: document.getElementById('routeInfo').textContent,
    };
  }
  g.selectRoute('mercayork');
  return out;
});
check('las 8 rutas cargan completas: noche, lluvia, ciudad blanca, montaña, fiesta y nevado', routes.elchochal.night && routes.elchochal.playerBeam === 1 && routes.elchochal.skyChildren > 6 && routes.pichinguillo.rain && routes.pichinguillo.playerBeam === 0 && routes.popayork.world && routes.popayork.name === 'POPAYORK' && routes.popayork.info.includes('ciudad blanca') && routes.caucanistan.world && routes.caucanistan.name === 'CAUCANISTAN' && routes.caucanistan.info.includes('montaña') && routes.guatarilla.world && routes.guatarilla.name === 'GUATARILLA' && routes.guatarilla.info.includes('banderines') && routes.tuquerres.world && routes.tuquerres.name === 'TUQUERRES' && routes.tuquerres.info.includes('nieve') && [routes.elchochal, routes.pichinguillo, routes.popayork, routes.caucanistan, routes.guatarilla, routes.tuquerres].every((r) => r.world && r.hiddenRivals && r.trafficHidden), JSON.stringify(Object.fromEntries(Object.entries(routes).map(([k, v]) => [k, { name: v.name, world: v.world, info: v.info.slice(0, 42) }]))));
const routeLens = Object.values(routes).map((r) => r.length);
const minRouteLen = Math.min(...routeLens), maxRouteLen = Math.max(...routeLens);
const minEstSec = minRouteLen / (52 * 1.24);
check('carreras largas: rutas de 41-55 km que duran al menos 10 minutos', routeLens.length === 6 && routeLens.every((l) => l >= 40950 && l <= 55020) && minEstSec >= 600, JSON.stringify({ minRouteLen, maxRouteLen, minEstMin: +(minEstSec / 60).toFixed(1) }));

// 12a) Muerte del jugador: queda eliminado, no se levanta y termina la carrera
const deathTest = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  g.startRace();
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  const pl = g.player;
  pl.crashed = false; pl.dead = false; pl.eliminated = false; pl.stagger = 0; pl.finished = false; pl.invuln = 0;
  pl.hp = 5; pl.shield = 0; pl.attackCharging = false; pl.attackCharge = 0;
  g.damageRacer(pl, 20, null, 'test');
  const down = { dead: pl.dead, crashed: pl.crashed, hp: pl.hp };
  for (let i = 0; i < 45; i++) g.updateCrashedState(pl, 0.05);
  const out = {
    state: g.state, eliminated: !!g.results?.eliminated, resultDead: !!g.results?.dead,
    dead: pl.dead, crashed: pl.crashed, hp: pl.hp,
  };
  g.toMenu();
  return { down, out };
});
check('si matan al jugador queda eliminado, no se levanta y termina la carrera', deathTest.down.dead && deathTest.down.crashed && deathTest.down.hp === 0 && deathTest.out.eliminated && deathTest.out.resultDead && deathTest.out.dead && deathTest.out.crashed && deathTest.out.hp === 0 && deathTest.out.state === 'finished', JSON.stringify(deathTest));

// 12a2) Pantalla dividida local (hasta 4 jugadores en PC/Linux/Windows)
const splitMenu = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  g.toMenu();
  g.debugControls = null; g.debugControlsLocal = null;
  if (g.cupMode) g.setCupMode(false);
  const btns = [...document.querySelectorAll('#splitBtns [data-split]')];
  document.querySelector('#splitBtns [data-split="4"]').click();
  const four = {
    count: g.localPlayersCount, rec: g.records.localPlayers,
    saved: JSON.parse(localStorage.getItem('motor_tolo_save_v1') || '{}').localPlayers,
    active: [...document.querySelectorAll('#splitBtns .split-btn.active')].map((b) => b.dataset.split),
    locals: g.localPlayers.map((r) => [r.localIdx, r.cfg.name, r.isPlayer, r.isLocal]),
    rivals: g.racers.filter((r) => !r.isLocal).length,
    nemesisLocal: !!g.nemesis?.isLocal,
    distinctNames: new Set(g.localPlayers.map((r) => r.cfg.id)).size,
    palettes: g.localPlayers.map((r) => r.group.userData.bike?.bodyMat?.color.getHex()),
    gridSlots: g.racers.map((r) => r.gridSlot).sort(),
    info: document.getElementById('splitInfo').textContent,
    start: document.getElementById('startBtn').textContent,
    wrapSplit: document.querySelector('.menu-wrap').classList.contains('split-on'),
    layouts: [1, 2, 3, 4].map((n) => T.getSplitLayout(n)),
  };
  document.querySelector('#splitBtns [data-split="3"]').click();
  const three = { count: g.localPlayers.length, rivals: g.racers.filter((r) => !r.isLocal).length };
  document.querySelector('#splitBtns [data-split="2"]').click();
  const two = { count: g.localPlayers.length, rivals: g.racers.filter((r) => !r.isLocal).length };
  return { btns: btns.length, four, three, two };
});
const splitLayoutOk = (() => {
  const L = splitMenu.four.layouts;
  const area = (n) => L[n - 1].reduce((a, r) => a + r.w * r.h, 0);
  const two = L[1], four = L[3];
  return L[0].length === 1 && two.length === 2 && two.every((r) => r.w === 1 && r.h === 0.5) && L[2].length === 3 && four.length === 4 && four.every((r) => r.w === 0.5 && r.h === 0.5) && [1, 2, 3, 4].every((n) => Math.abs(area(n) - 1) < 1e-6);
})();
check('pantalla dividida: selector 1-4 jugadores en el menú, riders y paletas propias, grillas válidas', splitMenu.btns === 4 && splitMenu.four.count === 4 && splitMenu.four.rec === 4 && splitMenu.four.saved === 4 && splitMenu.four.active.join() === '4' && splitMenu.four.locals.length === 4 && splitMenu.four.locals.every((l, i) => l[0] === i && l[2] === (i === 0) && l[3] === true) && splitMenu.four.rivals === 2 && !splitMenu.four.nemesisLocal && splitMenu.four.distinctNames === 4 && new Set(splitMenu.four.palettes).size >= 3 && splitMenu.four.gridSlots.join() === '0,1,2,3,4,5' && splitMenu.four.info.includes('P1') && splitMenu.four.info.includes('P4') && splitMenu.four.info.includes('Mandos') && splitMenu.four.start.includes('4 JUGADORES') && splitMenu.four.wrapSplit && splitLayoutOk && splitMenu.three.count === 3 && splitMenu.three.rivals === 3 && splitMenu.two.count === 2 && splitMenu.two.rivals === 4, JSON.stringify({ four: { ...splitMenu.four, palettes: splitMenu.four.palettes.length, layouts: undefined }, three: splitMenu.three, two: splitMenu.two }));

const splitInput = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, inp = T.input;
  document.querySelector('#splitBtns [data-split="4"]').click();
  g.setSetting('autoAccel', false);
  g.debugControls = null; g.debugControlsLocal = null;
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  const press = (codes) => codes.forEach((c) => key(c, true));
  const release = (codes) => codes.forEach((c) => key(c, false));
  press(['KeyW', 'ArrowUp', 'KeyI', 'Numpad8']);
  const accel = inp.pollLocal(4).map((c) => c.accel);
  release(['KeyW', 'ArrowUp', 'KeyI', 'Numpad8']);
  press(['KeyA', 'ArrowLeft', 'KeyL', 'Numpad6']);
  const steer = inp.pollLocal(4).map((c) => c.steer);
  release(['KeyA', 'ArrowLeft', 'KeyL', 'Numpad6']);
  press(['KeyQ']); const p1Punch = inp.pollLocal(4)[0].punchLeft; release(['KeyQ']);
  press(['Comma']); const p2Punch = inp.pollLocal(4)[1].punchLeft; release(['Comma']);
  press(['KeyO']); const p3Punch = inp.pollLocal(4)[2].punchRight; release(['KeyO']);
  press(['Numpad7']); const p4Punch = inp.pollLocal(4)[3].punchLeft; release(['Numpad7']);
  press(['ShiftRight']); const p2Boost = inp.pollLocal(4)[1].boost; release(['ShiftRight']);
  press(['KeyY']); const p3Boost = inp.pollLocal(4)[2].boost; release(['KeyY']);
  press(['Numpad0']); const p4Boost = inp.pollLocal(4)[3].boost; release(['Numpad0']);
  press(['KeyF']); const p1Horn = inp.pollLocal(4)[0].horn; release(['KeyF']);
  press(['Slash']); const p2Horn = inp.pollLocal(4)[1].horn; release(['Slash']);
  press(['KeyH']); const p3Horn = inp.pollLocal(4)[2].horn; release(['KeyH']);
  press(['NumpadAdd']); const p4Horn = inp.pollLocal(4)[3].horn; release(['NumpadAdd']);
  // Mandos simulados: 1° mando -> P1, 2° mando -> P2 (con borde de golpe)
  const orig = navigator.getGamepads;
  const b = (v) => ({ pressed: !!v, value: v ? 1 : 0 });
  const mkPad = (steer, accel, punchR) => ({ connected: true, axes: [steer, 0], buttons: [b(0), b(punchR), b(0), b(0), b(0), b(0), b(0), b(accel), b(0), b(0)] });
  let padsOut = [mkPad(0.6, true, false), mkPad(-0.5, true, true)];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => padsOut });
  const pads1 = inp.pollLocal(4);
  const pads2 = inp.pollLocal(4);
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: orig });
  // Conducción real con teclado en partida de 4
  g.localPlayers.forEach((r, i) => { r.distance = 320; r.x = i === 0 ? -1.5 : i === 1 ? 1.5 : i === 2 ? -3 : 3; r.speed = 10; r.crashed = false; r.dead = false; });
  for (const r of g.racers) if (!r.isLocal) r.distance = 250;
  press(['KeyW', 'ArrowUp', 'KeyI', 'Numpad8']);
  for (let i = 0; i < 20; i++) g.update(0.05);
  release(['KeyW', 'ArrowUp', 'KeyI', 'Numpad8']);
  const speeds = g.localPlayers.map((r) => +r.speed.toFixed(1));
  return {
    accel, steer, p1Punch, p2Punch, p3Punch, p4Punch, p2Boost, p3Boost, p4Boost,
    p1Horn, p2Horn, p3Horn, p4Horn,
    pads: { p1: [pads1[0].accel, pads1[0].steer], p2: [pads1[1].accel, pads1[1].steer, pads1[1].punchRight, pads2[1].punchRight], p3: pads1[2].accel, p4: pads1[3].accel },
    speeds,
  };
});
check('pantalla dividida: teclado por jugador (WASD, flechas, IJKL, numpad) y mandos independientes', splitInput.accel.every((v, i) => v && splitInput.accel.filter(Boolean).length === 4) && splitInput.steer.join() === '-1,-1,1,1' && splitInput.p1Punch && splitInput.p2Punch && splitInput.p3Punch && splitInput.p4Punch && splitInput.p2Boost && splitInput.p3Boost && splitInput.p4Boost && splitInput.p1Horn && splitInput.p2Horn && splitInput.p3Horn && splitInput.p4Horn && splitInput.pads.p1[0] && Math.abs(splitInput.pads.p1[1] - 0.6) < 0.01 && splitInput.pads.p2[0] && splitInput.pads.p2[2] === true && splitInput.pads.p2[3] === false && !splitInput.pads.p3 && !splitInput.pads.p4 && splitInput.speeds.length === 4 && splitInput.speeds.every((s) => s > 11), JSON.stringify(splitInput));

const splitRace = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  // Seguir en la carrera de 4 iniciada en la prueba anterior; recargar estado limpio
  g.toMenu(); g.selectRider(0); g.setLocalPlayers(4); ui.refreshMenu();
  g.debugControls = null;
  g.debugControlsLocal = [
    { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false },
    { accel: true, brake: false, steer: 0.35, boost: false, punchLeft: false, punchRight: false, horn: false },
    { accel: true, brake: false, steer: -0.35, boost: false, punchLeft: false, punchRight: false, horn: false },
    { accel: true, brake: false, steer: 0.15, boost: false, punchLeft: false, punchRight: false, horn: false },
  ];
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  g.localPlayers.forEach((r, i) => { r.distance = 320; r.x = i === 0 ? -1.5 : i === 1 ? 1.5 : i === 2 ? -3 : 3; r.speed = 12; r.crashed = false; r.dead = false; });
  for (const r of g.racers) if (!r.isLocal) { r.distance = 280; r.x = 0; }
  T.step(0.6, 0.02);
  T.ui.update(0.1, g); T.updateCamera(0.016);
  const rendered = T.renderSplitFrame();
  const cells = [...document.querySelectorAll('#splitHud .split-cell')];
  const viewState = {
    splitClass: document.body.classList.contains('split-race'),
    hudHidden: getComputedStyle(document.getElementById('hud')).display,
    splitHudVisible: !document.getElementById('splitHud').classList.contains('hidden'),
    cells: cells.length,
    badges: cells.map((c) => c.querySelector('.split-badge').textContent),
    names: cells.map((c) => c.querySelector('.split-name').textContent),
    pos: cells.map((c) => c.querySelector('.split-pos').textContent),
    speeds: cells.map((c) => Number(c.querySelector('.split-speed').textContent)),
    rects: cells.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }),
    cams: T.splitCameras.slice(0, 4).map((c) => [Number(c.position.x.toFixed(1)), Number(c.position.z.toFixed(1)), Number(c.aspect.toFixed(2))]),
    rendered,
    moved: g.localPlayers.map((r) => +r.distance.toFixed(1)),
    distinct: new Set(g.localPlayers.map((r) => r.x.toFixed(1))).size,
  };
  // Pantalla de 3: abajo a lo ancho (aspecto doble que arriba)
  g.toMenu(); g.setLocalPlayers(3); ui.refreshMenu();
  g.debugControlsLocal = [
    { accel: true, steer: 0 }, { accel: true, steer: 0.2 }, { accel: true, steer: -0.2 },
  ];
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  T.step(0.35, 0.02); T.ui.update(0.1, g); T.updateCamera(0.016);
  const threeAspects = T.splitCameras.slice(0, 3).map((c) => +c.aspect.toFixed(2));
  // Pantalla de 2: dos vistas apiladas
  g.toMenu(); g.setLocalPlayers(2); ui.refreshMenu();
  g.debugControlsLocal = [{ accel: true, steer: 0 }, { accel: true, steer: 0.2 }];
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  T.step(0.35, 0.02); T.ui.update(0.1, g); T.updateCamera(0.016);
  const twoCells = [...document.querySelectorAll('#splitHud .split-cell')].map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  // Llegada en 2 jugadores: espera al último y recién ahí muestra resultados
  const [p1, p2] = g.localPlayers;
  const ctrls = [{ accel: true, steer: 0 }, { accel: true, steer: 0 }];
  p1.distance = g.raceDistance - 3; p1.speed = 34; p1.finished = false; p1.crashed = false; p1.dead = false;
  p2.distance = g.raceDistance - 80; p2.speed = 20; p2.finished = false; p2.crashed = false; p2.dead = false;
  for (let i = 0; i < 30 && !p1.finished; i++) g.updateRace(0.02, ctrls);
  const afterFirst = { p1Finished: p1.finished, state: g.state, results: !!g.results, place: p1.finishPlace };
  T.ui.update(0.1, g);
  const p1Alert = document.querySelector('#splitHud [data-split-cell="0"] .split-alert')?.textContent || '';
  p2.distance = g.raceDistance - 2; p2.speed = 34;
  for (let i = 0; i < 60 && g.state === 'race'; i++) g.updateRace(0.02, ctrls);
  const finish = {
    state: g.state, results: !!g.results, p2Finished: p2.finished,
    places: [p1.finishPlace, p2.finishPlace],
    board: (g.results?.board || []).slice(0, 3).map((r) => [r.place, r.name, r.localIdx]),
    localCount: g.results?.localCount,
  };
  // Volver a 1 jugador y limpiar
  g.toMenu(); g.debugControlsLocal = null; g.setLocalPlayers(1); ui.refreshMenu();
  return { viewState, threeAspects, twoCells, afterFirst, p1Alert, finish, restored: { count: g.localPlayers.length, splitClass: document.body.classList.contains('split-race'), splitOn: document.querySelector('.menu-wrap').classList.contains('split-on'), infoHidden: document.getElementById('splitInfo').classList.contains('hidden') } };
});
check('pantalla dividida: render 4/3/2 vistas, cámaras y HUD por jugador', splitRace.viewState.splitClass && splitRace.viewState.hudHidden === 'none' && splitRace.viewState.splitHudVisible && splitRace.viewState.cells === 4 && splitRace.viewState.badges.join() === 'P1,P2,P3,P4' && splitRace.viewState.names.length === 4 && splitRace.viewState.names[0].toUpperCase().includes('VITOR') && splitRace.viewState.pos.every((t) => /\d°\/6/.test(t)) && splitRace.viewState.speeds.every((s) => s > 20) && splitRace.viewState.rects.every((r) => r[2] >= 630 && r[3] >= 375) && splitRace.viewState.cams.length === 4 && new Set(splitRace.viewState.cams.map((c) => c[0] + ',' + c[1])).size >= 3 && splitRace.viewState.rendered && splitRace.viewState.moved.every((d) => d > 320) && splitRace.viewState.distinct >= 3 && Math.abs(splitRace.threeAspects[2] / splitRace.threeAspects[0] - 2) < 0.05 && splitRace.twoCells.length === 2 && splitRace.twoCells.every((r) => r[0] >= 1260 && r[1] >= 370), JSON.stringify({ v: splitRace.viewState, three: splitRace.threeAspects, two: splitRace.twoCells }));
check('pantalla dividida: la carrera espera al último jugador y los resultados marcan P1..P4', splitRace.afterFirst.p1Finished && splitRace.afterFirst.state === 'race' && !splitRace.afterFirst.results && splitRace.p1Alert.includes('META') && splitRace.finish.state === 'finished' && splitRace.finish.results && splitRace.finish.p2Finished && splitRace.finish.places.every((x) => x >= 1) && splitRace.finish.places[0] !== splitRace.finish.places[1] && splitRace.finish.board.length >= 2 && splitRace.finish.board[0][0] === 1 && splitRace.finish.board.some((r) => r[2] === 0) && splitRace.finish.board.some((r) => r[2] === 1) && splitRace.finish.localCount === 2 && splitRace.restored.count === 1 && !splitRace.restored.splitClass && !splitRace.restored.splitOn && splitRace.restored.infoHidden, JSON.stringify({ first: splitRace.afterFirst, alert: splitRace.p1Alert, finish: splitRace.finish, restored: splitRace.restored }));

// 12a3) FURIA y racha para los jugadores locales de pantalla dividida (P2..P4)
const splitFury = await p.evaluate(() => {
  const T = window.__TOLO__, g = T.game, ui = T.ui;
  g.toMenu(); g.selectRider(0); g.setLocalPlayers(2); ui.refreshMenu();
  g.debugControls = null; g.debugControlsLocal = null;
  g.startRace(); g.state = 'race';
  document.getElementById('countdown')?.classList.add('hidden');
  for (const c of g.traffic) { c.active = false; c.group.visible = false; }
  for (const q of g.potholes) { q.active = false; q.mesh.visible = false; }
  for (const r of g.ramps) { r.active = false; r.mesh.visible = false; }
  for (const p of g.nitroPads) { p.active = false; p.mesh.visible = false; }
  const [p1, p2] = g.localPlayers;
  const rival = g.racers.find((r) => !r.isLocal);
  for (const r of g.racers) if (r !== p1 && r !== p2 && r !== rival) { r.distance = 1500; r.crashed = false; r.dead = false; }
  p1.distance = 1000; p1.speed = 26; p1.x = -2; p1.crashed = false; p1.dead = false;
  p2.distance = 900; p2.x = 0; p2.speed = 26; p2.boost = 60; p2.crashed = false; p2.dead = false; p2.finished = false;
  p2.attackCd = 0; p2.attackAnim = 0; p2.attackCharging = false; p2.combo = 3; p2.comboTimer = 3.5; p2.furyTimer = 0; p2.hp = p2.maxHp;
  rival.distance = 900; rival.x = 1.0; rival.hp = rival.maxHp; rival.shield = 0; rival.stagger = 0; rival.crashed = false; rival.dead = false; rival.finished = false; rival.attackCd = 0; rival.invuln = 0;
  const ok = g.attemptAttack(p2, 1);
  const after = {
    hit: ok, combo: p2.combo, fury: p2.furyTimer, hasFury: g.hasFury(p2), p1Fury: g.hasFury(p1),
    hpDrop: rival.maxHp - rival.hp,
  };
  ui.updateSplitHUD(g);
  const cell = document.querySelector('#splitHud [data-split-cell="1"]');
  const alert = cell?.querySelector('.split-alert')?.textContent || '';
  const furyCls = !!cell?.classList.contains('fury');
  g.updateRacerVisual(p2, 0.016);
  const flame = { visible: p2.bike.flame.visible, color: p2.bike.flame.material.color.getHex() };
  p2.comboTimer = 0.01; g.updateCombo(0.05);
  const expired = { combo: p2.combo, timer: p2.comboTimer, furyStill: p2.furyTimer > 0 };
  g.toMenu(); g.setLocalPlayers(1); ui.refreshMenu();
  return { after, alert, furyCls, flame, expired };
});
check('furia y racha también para P2..P4 en pantalla dividida: combo x4 activa FURIA, HUD y llama dorada', splitFury.after.hit && splitFury.after.combo >= 4 && splitFury.after.fury > 6.5 && splitFury.after.hasFury && !splitFury.after.p1Fury && splitFury.after.hpDrop > 0 && splitFury.alert.includes('FURIA') && splitFury.furyCls && splitFury.flame.visible && splitFury.flame.color === 0xff9a3c && splitFury.expired.combo === 0 && splitFury.expired.timer === 0 && splitFury.expired.furyStill, JSON.stringify(splitFury));

// 12a4) Multijugador Android: EN RED, sala WiFi, Bluetooth y carrera con anfitrión
const netHost = await p.evaluate(async () => {
  const T = window.__TOLO__, g = T.game, ui = T.ui, net = T.net;
  const wait = () => new Promise((r) => setTimeout(r, 0));
  g.toMenu(); g.debugControls = null; g.debugControlsLocal = null; ui.refreshMenu();
  // Sin puente nativo (PC/escritorio) el modal avisa que es exclusivo de Android
  document.getElementById('netBtn').click();
  const modalOpen = !document.getElementById('netModal').classList.contains('hidden');
  const desktopWarn = document.querySelector('#netBody .net-warn')?.textContent || '';
  const hostDisabledDesktop = document.querySelector('#netBody [data-net="host"]')?.disabled === true;
  // Instalamos un puente AndroidNet de prueba
  const log = [];
  window.AndroidNet = {
    isNative: () => true,
    getLocalIp: () => '192.168.1.50',
    hasBluetoothPermission: () => true,
    requestBluetoothPermission: () => true,
    isBluetoothEnabled: () => true,
    getBluetoothName: () => 'MotoTolo Host',
    listBluetoothDevices: () => JSON.stringify({ devices: [{ name: 'Moto Amigo', address: 'AA:BB:CC:DD:EE:FF' }] }),
    startWifiHost: (p) => { log.push({ fn: 'startWifiHost', p }); setTimeout(() => window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'listening', transport: 'wifi', ip: '192.168.1.50', port: p })), 0); },
    joinWifi: (ip, p) => { log.push({ fn: 'joinWifi', ip, p }); setTimeout(() => window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'connected', conn: 0 })), 0); },
    startBluetoothHost: () => { log.push({ fn: 'startBluetoothHost' }); setTimeout(() => window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'listening', transport: 'bluetooth', ip: '', port: 0 })), 0); },
    joinBluetooth: (a) => { log.push({ fn: 'joinBluetooth', a }); },
    sendTo: (conn, line) => { log.push({ fn: 'sendTo', conn, line }); },
    broadcast: (line) => { log.push({ fn: 'broadcast', line }); },
    stop: () => { log.push({ fn: 'stop' }); },
  };
  ui.renderNet();
  const nativeReady = !document.querySelector('#netBody .net-warn') && !document.querySelector('#netBody [data-net="host"]')?.disabled;
  // Solapa Bluetooth: lista dispositivos emparejados y permite unirse
  document.querySelector('#netBody [data-net="transport"][data-value="bluetooth"]').click();
  document.querySelector('#netBody [data-net="bt-refresh"]').click();
  const btBody = document.getElementById('netBody').textContent;
  const btBtn = document.querySelector('#netBody [data-net="join-bt"]');
  btBtn?.click();
  const btJoinLog = log.find((x) => x.fn === 'joinBluetooth');
  net.leave(); ui.renderNet();
  // Sala WiFi: crear, conectarse 4 clientes (el 4° rebota por sala llena)
  document.querySelector('#netBody [data-net="transport"][data-value="wifi"]').click();
  document.querySelector('#netBody [data-net="host"]').click();
  await wait();
  const listening = { role: net.role, phase: net.phase, ip: net.ip, port: net.port, body: document.getElementById('netBody').textContent };
  const sendJoin = (conn, riderId, bikeChoice, style, neon) => window.__TOLO_NET__.onEvent(JSON.stringify({
    type: 'message', conn, line: JSON.stringify({ t: 'join', riderId, bikeChoice, style, neon }),
  }));
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'connected', conn: 7 }));
  sendJoin(7, 'jorge', 'sport_red', 'speed', 'cyan');
  await wait();
  sendJoin(8, 'juanca', 'naked_blue', 'brawler', 'red');
  sendJoin(9, 'lola', 'sport_futuristic', 'acrobat', 'pink');
  sendJoin(10, 'andres', 'cruiser_blue', 'balanced', 'gold');
  await wait();
  const fullError = log.find((x) => x.fn === 'sendTo' && x.conn === 10 && x.line.includes('Sala llena'));
  const joinedUi = document.getElementById('netBody').textContent;
  const players = net.players.map((pl) => ({ slot: pl.slot, name: pl.profile.name, id: pl.profile.riderId }));
  const canStart = net.canStartHost();
  const lobbyBroadcast = log.filter((x) => x.fn === 'broadcast' && x.line.includes('"lobby"')).length;
  // Iniciar carrera
  const startBtn = document.querySelector('#netBody [data-net="start"]');
  startBtn.click();
  await wait();
  const startMsg = log.find((x) => x.fn === 'sendTo' && x.conn === 7 && x.line.includes('"start"'));
  const startRace = {
    state: g.state, netMode: g.netMode, localSlot: g.player.netSlot, localId: g.player.cfg.id,
    modalHidden: document.getElementById('netModal').classList.contains('hidden'),
    racers: g.racers.map((r) => ({ slot: r.netSlot, id: r.cfg.id, local: r.isLocal, ctrl: r.netControlled, model: r.bike.modelId, style: r.styleId })),
    startMsg: startMsg ? JSON.parse(startMsg.line) : null,
  };
  T.step(3.6);
  const stateRace = g.state;
  const remote = g.racers.find((r) => r.netSlot === 1);
  const beforeInput = { speed: remote.speed, dist: remote.distance, x: remote.x };
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 7, line: JSON.stringify({ t: 'input', s: 1, a: 1, b: 0, n: 0, pl: 0, pr: 0, plh: 0, prh: 0, horn: 0 }) }));
  T.step(0.8);
  const afterInput = { speed: remote.speed, dist: remote.distance, x: remote.x, steer: remote.steer };
  const snapshots = log.filter((x) => x.fn === 'broadcast' && x.line.includes('"snapshot"')).length;
  const snapMsg = log.filter((x) => x.fn === 'broadcast' && x.line.includes('"snapshot"')).slice(-1)[0];
  const snapParsed = snapMsg ? JSON.parse(snapMsg.line) : null;
  // Desconectar cliente en carrera: la IA toma su moto y la sala sigue
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'disconnected', conn: 7 }));
  const afterDisc = { ctrl: remote.netControlled, players: net.players.length };
  g.toMenu();
  T.step(0.05);
  const afterMenu = { state: g.state, netMode: g.netMode, phase: net.phase, modalHidden: document.getElementById('netModal').classList.contains('hidden') };
  return {
    modalOpen, desktopWarn, hostDisabledDesktop, nativeReady, btBody, btJoined: btJoinLog?.a || '',
    listening, fullError: !!fullError, joinedUi, players, canStart, lobbyBroadcast,
    startRace, stateRace, beforeInput, afterInput, snapshots, snapPhase: snapParsed?.st, snapRows: snapParsed?.r?.length || 0,
    afterDisc, afterMenu, stopCalled: log.some((x) => x.fn === 'stop'),
  };
});
check('multijugador Android: EN RED avisa en PC y habilita WiFi/Bluetooth con puente nativo', netHost.modalOpen && netHost.desktopWarn.includes('Android') && netHost.hostDisabledDesktop && netHost.nativeReady && netHost.btBody.includes('Moto Amigo') && netHost.btBody.includes('AA:BB:CC:DD:EE:FF') && netHost.btJoined === 'AA:BB:CC:DD:EE:FF' && netHost.stopCalled, JSON.stringify({ modal: netHost.modalOpen, warn: netHost.desktopWarn.slice(0, 40), native: netHost.nativeReady, bt: netHost.btJoined }));
check('multijugador Android: sala WiFi crea lobby de hasta 4 humanos, rebota al 4° cliente y muestra la IP', netHost.listening.role === 'host' && netHost.listening.phase === 'lobby' && netHost.listening.ip === '192.168.1.50' && netHost.listening.body.includes('192.168.1.50:45873') && netHost.players.length === 4 && netHost.players.map((x) => x.name).join('|').includes('VITOR TOLO') && netHost.players.map((x) => x.name).join('|').includes('JORGE NITALES') && netHost.joinedUi.includes('4/4') && netHost.fullError && netHost.canStart && netHost.lobbyBroadcast >= 3, JSON.stringify({ listening: netHost.listening.ip, players: netHost.players, error: netHost.fullError }));
check('multijugador Android: anfitrión corre con perfiles remotos, recibe controles, envía snapshots y pasa a IA al desconectarse', netHost.startRace.state === 'countdown' && netHost.startRace.netMode === 'host' && netHost.startRace.localSlot === 0 && netHost.startRace.modalHidden && netHost.startRace.racers.length === 6 && netHost.startRace.racers.find((r) => r.slot === 1)?.id === 'jorge' && netHost.startRace.racers.find((r) => r.slot === 1)?.ctrl === true && netHost.startRace.racers.find((r) => r.slot === 1)?.model === 'sport_red' && netHost.startRace.racers.find((r) => r.slot === 1)?.style === 'speed' && netHost.startRace.racers.find((r) => r.slot === 0)?.local === true && netHost.startRace.startMsg?.yourSlot === 1 && netHost.startRace.startMsg?.roster?.length === 6 && netHost.startRace.startMsg.roster.filter((r) => !r.ai).length === 4 && netHost.stateRace === 'race' && netHost.afterInput.speed > 5 && netHost.afterInput.dist > 2 && netHost.afterInput.steer > 0.5 && netHost.afterInput.dist > netHost.beforeInput.dist && netHost.snapshots >= 10 && netHost.snapPhase === 'r' && netHost.snapRows === 6 && netHost.afterDisc.ctrl === false && netHost.afterDisc.players === 3 && netHost.afterMenu.state === 'menu' && netHost.afterMenu.netMode === null && netHost.afterMenu.phase === 'idle' && netHost.afterMenu.modalHidden, JSON.stringify({ start: netHost.startRace.state, racers: netHost.startRace.racers.map((r) => [r.slot, r.id, r.local, r.ctrl]), input: netHost.afterInput, snaps: netHost.snapshots, disc: netHost.afterDisc }));

// 12a5) Multijugador Android: cliente se une por WiFi, manda controles, aplica snapshots y termina al cruzar meta
const netClient = await p.evaluate(async () => {
  const T = window.__TOLO__, g = T.game, ui = T.ui, net = T.net;
  const wait = () => new Promise((r) => setTimeout(r, 0));
  g.toMenu(); ui.refreshMenu();
  const log = [];
  window.AndroidNet = {
    isNative: () => true, getLocalIp: () => '192.168.1.77',
    hasBluetoothPermission: () => true, requestBluetoothPermission: () => true, isBluetoothEnabled: () => true, getBluetoothName: () => 'Cliente',
    listBluetoothDevices: () => JSON.stringify({ devices: [] }),
    startWifiHost: () => {}, joinWifi: (ip, p) => { log.push({ fn: 'joinWifi', ip, p }); setTimeout(() => window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'connected', conn: 0 })), 0); },
    startBluetoothHost: () => {}, joinBluetooth: () => {}, sendTo: (conn, line) => { log.push({ fn: 'sendTo', conn, line }); },
    broadcast: () => {}, stop: () => { log.push({ fn: 'stop' }); },
  };
  ui.netTransport = 'wifi';
  document.getElementById('netBtn').click();
  const ipEl = document.getElementById('netIpInput');
  ipEl.value = '192.168.1.50';
  document.querySelector('#netBody [data-net="join-wifi"]').click();
  await wait();
  const joinMsg = log.find((x) => x.fn === 'sendTo' && x.line.includes('"join"'));
  const joinParsed = joinMsg ? JSON.parse(joinMsg.line) : null;
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'welcome', slot: 1, hostSlot: 0, hostName: 'VITOR TOLO' }) }));
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'lobby', hostName: 'VITOR TOLO', routeId: 'mercayork', difficulty: 'normal', players: [
    { slot: 0, isHost: true, name: 'VITOR TOLO', full: 'Vitor Tolo', riderId: 'vitor' },
    { slot: 1, name: 'JORGE NITALES', full: 'Jorge Nitales', riderId: 'jorge' },
  ] }) }));
  const lobbyText = document.getElementById('netBody').textContent;
  const localRider = T.RIDERS[g.riderIndex];
  const otherRider = T.RIDERS.find((r) => r.id !== localRider.id);
  const roster = [
    { slot: 0, riderId: otherRider.id, bikeChoice: 'auto', style: 'balanced', neon: 'off', ai: false, host: true },
    { slot: 1, riderId: localRider.id, bikeChoice: 'sport_red', style: 'speed', neon: 'cyan', ai: false },
    { slot: 2, riderId: T.RIDERS[(g.riderIndex + 1) % T.RIDERS.length].id, bikeChoice: 'auto', style: 'balanced', neon: 'off', ai: true },
    { slot: 3, riderId: T.RIDERS[(g.riderIndex + 2) % T.RIDERS.length].id, bikeChoice: 'auto', style: 'balanced', neon: 'off', ai: true },
    { slot: 4, riderId: T.RIDERS[(g.riderIndex + 3) % T.RIDERS.length].id, bikeChoice: 'auto', style: 'balanced', neon: 'off', ai: true },
    { slot: 5, riderId: T.RIDERS[(g.riderIndex + 4) % T.RIDERS.length].id, bikeChoice: 'auto', style: 'balanced', neon: 'off', ai: true },
  ];
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'start', routeId: 'mercayork', difficulty: 'normal', hostSlot: 0, yourSlot: 1, roster, seed: 123 }) }));
  await wait();
  const startInfo = {
    state: g.state, netMode: g.netMode, mySlot: net.mySlot, localSlot: g.player.netSlot, localId: g.player.cfg.id,
    localModel: g.player.bike.modelId, localStyle: g.player.styleId, modalHidden: document.getElementById('netModal').classList.contains('hidden'),
    racers: g.racers.map((r) => ({ slot: r.netSlot, local: r.isLocal, ctrl: r.netControlled })),
  };
  T.step(3.7);
  const inRace = g.state;
  const ownSlot = 1;
  const makeRows = (ownDist, ownHp, ownFlags, hostDist) => g.racers.map((r) => {
    const own = r.netSlot === ownSlot;
    const host = r.netSlot === 0;
    return [r.netSlot, own ? ownDist : (host ? hostDist : 50), own ? 0.5 : 0, own ? 30 : 28, own ? ownHp : 100, own ? 60 : 40, own ? ownFlags : 0, own && ownFlags & 8 ? 1 : 0, own && ownFlags & 8 ? 123.4 : 0, 0, 0, 'fists', own ? 2 : (host ? 1 : 3)];
  });
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'snapshot', st: 'r', cd: 0, tm: 5.5, r: makeRows(120, 77, 0, 150) }) }));
  const afterSnap = { ownHp: g.player.hp, ownBoost: g.player.boost, ownDist: g.player.distance, ownRank: g.player.rank, hostTarget: g.racers.find((r) => r.netSlot === 0)._netTargetDist };
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'snapshot', st: 'r', cd: 0, tm: 5.7, r: makeRows(121, 1, 2, 152) }) }));
  const crashedSync = { crashed: g.player.crashed, hp: g.player.hp };
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'snapshot', st: 'r', cd: 0, tm: 5.9, r: makeRows(122, 77, 0, 154) }) }));
  const revivedSync = { crashed: g.player.crashed };
  T.step(0.6);
  const hostRacer = g.racers.find((r) => r.netSlot === 0);
  const hostDistAfterStep = hostRacer.distance;
  const inputsSent = log.filter((x) => x.fn === 'sendTo' && x.line.includes('"input"')).length;
  window.__TOLO_NET__.onEvent(JSON.stringify({ type: 'message', conn: 0, line: JSON.stringify({ t: 'snapshot', st: 'f', cd: 0, tm: 123.4, r: makeRows(1000, 77, 8, 800) }) }));
  T.step(1.2);
  const finish = {
    state: g.state, results: g.results ? { place: g.results.place, time: g.results.time, net: g.results.net, transport: g.results.netTransport } : null,
    resultsVisible: !document.getElementById('resultsModal').classList.contains('hidden'),
    retry: document.getElementById('retryBtn').textContent,
    kicker: document.getElementById('resultsKicker').textContent,
    hudNet: document.getElementById('hudNet').textContent,
    hudNetHidden: document.getElementById('hudNet').classList.contains('hidden'),
  };
  document.getElementById('retryBtn').click();
  await wait();
  const afterRetry = { state: g.state, netMode: g.netMode, resultsHidden: document.getElementById('resultsModal').classList.contains('hidden'), menuVisible: !document.getElementById('menu').classList.contains('hidden'), stop: log.some((x) => x.fn === 'stop') };
  delete window.AndroidNet;
  return {
    joinSent: !!joinParsed, joinRider: joinParsed?.riderId, localRiderId: localRider.id,
    joinWifiLog: log.find((x) => x.fn === 'joinWifi'),
    lobbyText, startInfo, inRace, afterSnap, crashedSync, revivedSync, hostDist: hostDistAfterStep, inputsSent, finish, afterRetry,
  };
});
check('multijugador Android: cliente se une por WiFi, muestra la sala y arranca con su piloto en el slot asignado', netClient.joinSent && netClient.joinRider === netClient.localRiderId && netClient.joinWifiLog?.ip === '192.168.1.50' && netClient.joinWifiLog?.p === 45873 && netClient.lobbyText.includes('VITOR TOLO') && netClient.lobbyText.includes('VOS') && netClient.startInfo.state === 'countdown' && netClient.startInfo.netMode === 'client' && netClient.startInfo.mySlot === 1 && netClient.startInfo.localSlot === 1 && netClient.startInfo.localId === netClient.localRiderId && netClient.startInfo.localModel === 'sport_red' && netClient.startInfo.localStyle === 'speed' && netClient.startInfo.modalHidden && netClient.startInfo.racers.length === 6 && netClient.startInfo.racers.filter((r) => r.local).length === 1 && netClient.startInfo.racers.every((r) => r.ctrl === false), JSON.stringify({ join: netClient.joinRider, local: netClient.localRiderId, start: netClient.startInfo, wifi: netClient.joinWifiLog }));
check('multijugador Android: cliente envía controles a 20 Hz, aplica snapshots (vida, choque, meta) y vuelve al garaje', netClient.inRace === 'race' && netClient.afterSnap.ownHp === 77 && netClient.afterSnap.ownBoost === 60 && Math.abs(netClient.afterSnap.ownDist - 120) < 3 && netClient.afterSnap.ownRank === 2 && netClient.afterSnap.hostTarget === 150 && netClient.crashedSync.crashed === true && netClient.crashedSync.hp === 1 && netClient.revivedSync.crashed === false && netClient.hostDist > 154 && netClient.inputsSent >= 5 && netClient.finish.state === 'finished' && netClient.finish.results?.place === 1 && Math.abs(netClient.finish.results.time - 123.4) < 0.05 && netClient.finish.results.net === true && netClient.finish.results.transport === 'wifi' && netClient.finish.resultsVisible && netClient.finish.retry.includes('VOLVER AL GARAJE') && netClient.finish.kicker.includes('RED') && netClient.finish.kicker.includes('WIFI') && netClient.finish.hudNet.includes('WiFi') && !netClient.finish.hudNetHidden && netClient.afterRetry.state === 'menu' && netClient.afterRetry.netMode === null && netClient.afterRetry.resultsHidden && netClient.afterRetry.menuVisible && netClient.afterRetry.stop, JSON.stringify({ snap: netClient.afterSnap, crash: netClient.crashedSync, revived: netClient.revivedSync, host: netClient.hostDist, inputs: netClient.inputsSent, finish: netClient.finish, retry: netClient.afterRetry }));

// 12b) Modo táctil: auto-acelerar, golpes a la izquierda sobre flechas y nitro/freno a la derecha
const pTouch = await openPage('?low=1&touch=1&t=' + Date.now());
await pTouch.setViewport({ width: 844, height: 390 });
// Empezar con guardado limpio (como instalación nueva en Android)
await pTouch.evaluate(() => { try { localStorage.removeItem('motor_tolo_save_v1'); } catch (e) { /* noop */ } });
await pTouch.reload({ waitUntil: 'domcontentloaded' });
await pTouch.waitForFunction("document.getElementById('loading').classList.contains('hidden')", { timeout: 60000 });
await sleep(160);
const touch = await pTouch.evaluate(() => {
  const T = window.__TOLO__, g = T.game;
  T.renderer.setAnimationLoop(null);
  T.step(0.05);
  const bodyTouch = document.body.classList.contains('touch-mode');
  const autoDefault = { flag: g.autoAccel, rec: g.records.settings.autoAccel, touched: g.records.settings.autoAccelTouched, body: document.body.classList.contains('auto-accel') };
  g.debugControls = null;
  g.startRace();
  T.step(3.7);
  const tc = document.getElementById('touchControls');
  const visible = getComputedStyle(tc).display !== 'none' && document.body.classList.contains('racing');
  const btnCount = document.querySelectorAll('#touchControls [data-touch]').length;
  const accel = document.querySelector('[data-touch="accel"]');
  const accelHidden = getComputedStyle(accel).display === 'none';
  T.step(0.8);
  const moved = g.player.speed > 2; // acelera solo, sin tocar nada
  const rect = (sel) => {
    const r = document.querySelector(sel)?.getBoundingClientRect();
    return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } : null;
  };
  const visBtns = [...document.querySelectorAll('#touchControls .tbtn')].filter((b) => b.offsetParent !== null);
  const labels = visBtns.map((b) => b.querySelector('small').textContent);
  const actLabels = [...document.querySelectorAll('.touch-act .tbtn')].filter((b) => b.offsetParent !== null).map((b) => b.querySelector('small').textContent);
  const driveLabels = [...document.querySelectorAll('.touch-drive .tbtn')].filter((b) => b.offsetParent !== null).map((b) => b.querySelector('small').textContent);
  const pr = rect('#progressWrap'), hb = rect('#hudBottom'), tl = rect('#toastLayer');
  const stR = rect('.touch-steer'), drR = rect('.touch-drive'), actR = rect('.touch-act');
  const layout = pr && hb && tl && stR && drR && actR && pr.b <= hb.t + 2 && tl.l >= stR.r - 2 && tl.r <= drR.l + 2 &&
    actR.l < 120 && actR.r <= 844 / 2 && actR.b <= stR.t && stR.b > 300 && drR.l >= 844 / 2 && drR.b > 300;
  // Si se apaga auto-acelerar, vuelve a aparecer el botón de acelerar
  g.setSetting('autoAccel', false);
  const accelBack = getComputedStyle(accel).display !== 'none' && !document.body.classList.contains('auto-accel');
  g.setSetting('autoAccel', true);
  const accelGoneAgain = getComputedStyle(accel).display === 'none' && document.body.classList.contains('auto-accel');
  // Flechas táctiles siguen respondiendo
  const left = document.querySelector('[data-touch="left"]');
  left.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch' }));
  const heldLeft = !!T.input.touchHeld.left;
  left.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch' }));
  const releasedLeft = !T.input.touchHeld.left;
  T.ui.updateHUD(g);
  T.render();
  return { bodyTouch, autoDefault, visible, btnCount, accelHidden, moved, state: g.state, labels, actLabels, driveLabels, layout, rects: { pr, hb, tl, stR, drR, actR }, accelBack, accelGoneAgain, heldLeft, releasedLeft };
});
check('modo táctil: auto-acelerar por defecto, golpes a la izquierda sobre flechas y nitro/freno a la derecha', touch.bodyTouch && touch.autoDefault.flag && touch.autoDefault.rec === true && touch.autoDefault.touched === false && touch.autoDefault.body && touch.visible && touch.btnCount === 8 && touch.accelHidden && touch.moved && touch.state === 'race' && touch.labels.length === 7 && touch.labels.every((t) => t && t.length >= 3) && !touch.labels.includes('ACELERAR') && touch.labels.includes('NITRO') && touch.labels.includes('FRENO') && touch.actLabels.length === 3 && touch.actLabels.filter((t) => t === 'GOLPE').length === 2 && touch.actLabels.includes('BOCINA') && touch.driveLabels.length === 2 && touch.driveLabels.includes('NITRO') && touch.driveLabels.includes('FRENO') && touch.layout && touch.accelBack && touch.accelGoneAgain && touch.heldLeft && touch.releasedLeft, JSON.stringify({ labels: touch.labels, actLabels: touch.actLabels, driveLabels: touch.driveLabels, layout: touch.layout, auto: touch.autoDefault, rects: touch.rects }));
await pTouch.close();

// 12c) Calidad alta de escritorio: compositor con bloom, entorno PMREM y sombras reales
const pHq = await openPage('?low=0&t=' + Date.now());
const hq = await pHq.evaluate(() => {
  const T = window.__TOLO__;
  T.renderer.setAnimationLoop(null);
  T.step(0.05);
  let racerShadows = 0;
  for (const r of T.game.racers) {
    let cast = false;
    r.group.traverse((o) => { if (o.isMesh && o.castShadow) cast = true; });
    if (cast) racerShadows++;
  }
  return {
    low: T.lowQuality, composer: !!T.composer, bloom: !!T.bloomPass, passes: T.composer?.passes?.length || 0,
    shadows: T.renderer.shadowMap.enabled, env: !!T.scene.environment,
    envInt: T.scene.environmentIntensity, sunShadow: !!T.game.world?.sun?.castShadow,
    roadRecv: !!T.game.world?.road?.receiveShadow, racerShadows,
    shadowSize: T.game.world?.sun?.shadow?.mapSize?.x || 0,
    normalMap: !!T.game.world?.road?.material?.normalMap,
    roughnessMap: !!T.game.world?.road?.material?.roughnessMap,
    railMap: !!T.game.world?.group?.children?.find((o) => o.material?.map && o.material?.metalness > 0.5)?.material?.map,
    samples: T.composer?.renderTarget1?.samples || 0,
    exposure: T.renderer.toneMappingExposure,
  };
});
check('calidad alta: bloom, reflejos de entorno, sombras 2048, MSAA, asfalto con relieve y pintura física', hq.low === false && hq.composer && hq.bloom && hq.passes >= 3 && hq.shadows && hq.env && hq.envInt > 0.4 && hq.sunShadow && hq.roadRecv && hq.racerShadows === 6 && hq.shadowSize >= 2048 && hq.normalMap && hq.roughnessMap && hq.railMap && hq.samples >= 4, JSON.stringify(hq));
const realismTest = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  revive(pl);
  pl.distance = 700; pl.x = 0; pl.speed = 30; pl.steer = 0; pl.boost = 80; pl.boosting = false;
  pl.airborne = false; pl.airY = 0; pl.airVy = 0;
  pl.lateralVel = 0; pl.longAccel = 0; pl.susp = 0; pl.suspVel = 0; pl.pitch = 0;
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  const ctrl = (steer, extra = {}) => ({ accel: true, brake: false, steer, boost: false, punchLeft: false, punchRight: false, horn: false, ...extra });
  g.integrateRacer(pl, ctrl(1), 0.12);
  const during = { x: pl.x, lat: pl.lateralVel };
  g.integrateRacer(pl, ctrl(0), 0.12);
  const after = { x: pl.x, lat: pl.lateralVel };
  // un toque corto de dirección sigue deslizando un poco al soltar
  const inertia = during.x > 0.12 && during.lat > 0.6 && after.x > during.x + 0.05 && after.lat > 0.15;
  // frenada fuerte: la horquilla se hunde según la desaceleración real
  pl.x = 0; pl.speed = 40; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0; pl.pitch = 0;
  g.integrateRacer(pl, ctrl(0, { accel: false, brake: true }), 0.3);
  const brakePitch = pl.pitch;
  const brakeAccel = pl.longAccel;
  // suspensión: golpe de aterrizaje comprime y empieza a rebotar
  pl.speed = 20; pl.susp = 0; pl.suspVel = -3; pl.pitch = 0; pl.longAccel = 0;
  g.integrateRacer(pl, ctrl(0), 0.07);
  const susp = { y: pl.susp, vel: pl.suspVel };
  // el resorte vuelve cerca de su posición de reposo con el tiempo
  g.integrateRacer(pl, ctrl(0), 0.34);
  const settled = Math.abs(pl.susp) < 0.02;
  return { inertia, during, after, brakePitch, brakeAccel, susp, settled };
});
check('movimiento realista 2: inercia lateral al soltar el manillar, transferencia de peso al frenar y suspensión con rebote', realismTest.inertia && realismTest.brakePitch < -0.03 && realismTest.brakeAccel < -10 && realismTest.susp.y < -0.02 && realismTest.susp.vel > -3 && realismTest.settled, JSON.stringify({ during: realismTest.during, after: realismTest.after, brakePitch: +realismTest.brakePitch.toFixed(3), brakeAccel: +realismTest.brakeAccel.toFixed(1), susp: realismTest.susp }));

const realismTest2 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = (speed, x = 0) => {
    revive(pl);
    pl.distance = 800; pl.x = x; pl.speed = speed; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.lean = 0; pl.leanVel = 0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0;
  };
  const ctrl = (steer, extra = {}) => ({ accel: true, brake: false, steer, boost: false, punchLeft: false, punchRight: false, horn: false, ...extra });
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  // 1) el manillar responde más lento a alta velocidad
  reset(12, -3);
  g.integrateRacer(pl, ctrl(1), 0.08);
  const steerLow = pl.steer;
  reset(48, -3);
  g.integrateRacer(pl, ctrl(1), 0.08);
  const steerHigh = pl.steer;
  // 2) doblar fuerte come velocidad respecto a seguir recto acelerando
  reset(30, -3);
  g.integrateRacer(pl, ctrl(0), 0.22);
  const straightSpeed = pl.speed;
  reset(30, -3);
  g.integrateRacer(pl, ctrl(1), 0.22);
  const cornerSpeed = pl.speed;
  // 3) soltar gas a alta velocidad retiene más que a baja
  reset(45, -3);
  g.integrateRacer(pl, ctrl(0, { accel: false }), 0.2);
  const coastHighLoss = 45 - pl.speed;
  reset(10, -3);
  g.integrateRacer(pl, ctrl(0, { accel: false }), 0.2);
  const coastLowLoss = 10 - pl.speed;
  // 4) la inclinación tiene inercia propia: al soltar el manillar sigue un instante y luego se asienta
  reset(35, -4);
  for (let i = 0; i < 24; i++) g.integrateRacer(pl, ctrl(1, { accel: false }), 1 / 60);
  const leanHeld = pl.lean;
  for (let i = 0; i < 6; i++) g.integrateRacer(pl, ctrl(0, { accel: false, brake: true }), 1 / 60);
  const leanRelease = pl.lean;
  for (let i = 0; i < 70; i++) g.integrateRacer(pl, ctrl(0, { accel: false }), 1 / 60);
  const leanSettled = pl.lean;
  revive(pl);
  return { steerLow, steerHigh, straightSpeed, cornerSpeed, coastHighLoss, coastLowLoss, leanHeld, leanRelease, leanSettled };
});
check('movimiento realista 3: manillar más lento a alta velocidad, deriva en curva, freno de motor y resorte de inclinación', realismTest2.steerLow > realismTest2.steerHigh * 1.1 && realismTest2.cornerSpeed < realismTest2.straightSpeed - 0.15 && realismTest2.coastHighLoss > 1.0 && realismTest2.coastHighLoss > realismTest2.coastLowLoss * 1.35 && realismTest2.leanHeld < -0.1 && realismTest2.leanRelease < -0.03 && Math.abs(realismTest2.leanSettled) < 0.02, JSON.stringify({ steerLow: +realismTest2.steerLow.toFixed(3), steerHigh: +realismTest2.steerHigh.toFixed(3), straight: +realismTest2.straightSpeed.toFixed(2), corner: +realismTest2.cornerSpeed.toFixed(2), coastHigh: +realismTest2.coastHighLoss.toFixed(2), coastLow: +realismTest2.coastLowLoss.toFixed(2), leanHeld: +realismTest2.leanHeld.toFixed(3), leanRelease: +realismTest2.leanRelease.toFixed(3), leanSettled: +realismTest2.leanSettled.toFixed(3) }));

const realismTest3 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = (speed, x = -4) => {
    revive(pl);
    pl.distance = 900; pl.x = x; pl.speed = speed; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.lean = 0; pl.leanVel = 0; pl.loadGrip = 1; pl.braking = false; pl.throttleState = 1;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0;
  };
  const ctrl = (steer, extra = {}) => ({ accel: true, brake: false, steer, boost: false, punchLeft: false, punchRight: false, horn: false, ...extra });
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  // 1) en el aire la inercia lateral se conserva y el manillar solo corrige un poco
  reset(30, 0);
  pl.airborne = true; pl.airY = 3; pl.airVy = 0; pl.lateralVel = 4;
  g.integrateRacer(pl, ctrl(0, { accel: false }), 0.3);
  const airLat = pl.lateralVel;
  const airX = pl.x;
  reset(30, 0);
  pl.airborne = true; pl.airY = 3; pl.airVy = 0; pl.lateralVel = 0;
  g.integrateRacer(pl, ctrl(1, { accel: false }), 0.3);
  const airSteerLat = pl.lateralVel;
  // 2) transferencia de peso: el agarre sale de la aceleracion efectiva
  reset(30, -4);
  g.integrateRacer(pl, ctrl(0), 0.1);
  const accelGrip = pl.loadGrip;
  reset(40, -4);
  g.integrateRacer(pl, ctrl(0, { accel: false, brake: true }), 0.1);
  const brakeGrip = pl.loadGrip;
  // 3) frenada fuerte: la rueda trasera casi se bloquea respecto a la delantera
  reset(40, -4);
  g.integrateRacer(pl, ctrl(0), 0.02);
  const wf0 = pl.bike.wheelF.rotation.x, wr0 = pl.bike.wheelR.rotation.x;
  g.integrateRacer(pl, ctrl(0, { accel: false, brake: true }), 0.1);
  const frontTurn = Math.abs(pl.bike.wheelF.rotation.x - wf0);
  const rearTurn = Math.abs(pl.bike.wheelR.rotation.x - wr0);
  const braking = pl.braking;
  // 4) inclinada al limite, acelerar rinde un poco menos que derecho
  reset(35, -4);
  pl.airborne = false; pl.airY = 0;
  g.integrateRacer(pl, ctrl(1), 0.3);
  const leaned = { speed: pl.speed, lean: pl.lean };
  reset(35, -4);
  g.integrateRacer(pl, ctrl(0), 0.3);
  const upright = { speed: pl.speed, lean: pl.lean };
  revive(pl);
  return { airLat, airX, airSteerLat, accelGrip, brakeGrip, frontTurn, rearTurn, braking, leaned, upright };
});
check('movimiento realista 4: inercia en el aire, agarre por transferencia real, rueda trasera bloqueada al frenar y tracción al inclinarse', realismTest3.airLat > 2.8 && realismTest3.airX > 0.8 && realismTest3.airSteerLat > 0.05 && realismTest3.accelGrip < 0.97 && realismTest3.brakeGrip > 1.05 && realismTest3.braking && realismTest3.frontTurn > realismTest3.rearTurn * 2 && realismTest3.leaned.speed < realismTest3.upright.speed - 0.05, JSON.stringify({ airLat: +realismTest3.airLat.toFixed(2), airX: +realismTest3.airX.toFixed(2), airSteer: +realismTest3.airSteerLat.toFixed(3), accelGrip: +realismTest3.accelGrip.toFixed(3), brakeGrip: +realismTest3.brakeGrip.toFixed(3), frontTurn: +realismTest3.frontTurn.toFixed(2), rearTurn: +realismTest3.rearTurn.toFixed(2), leaned: +realismTest3.leaned.speed.toFixed(2), upright: +realismTest3.upright.speed.toFixed(2) }));

const realismTest4 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = (speed, x = -4) => {
    revive(pl);
    pl.distance = 950; pl.x = x; pl.speed = speed; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.throttleState = 1;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0;
  };
  const ctrl = (steer, extra = {}) => ({ accel: true, brake: false, steer, boost: false, punchLeft: false, punchRight: false, horn: false, ...extra });
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  // 1) la horquilla tiene resorte: se hunde al frenar, rebota y se asienta
  reset(40, -4);
  g.integrateRacer(pl, ctrl(0, { accel: false, brake: true }), 0.18);
  const dive = { pitch: pl.pitch, vel: pl.pitchVel };
  g.integrateRacer(pl, ctrl(0, { accel: false }), 0.7);
  const diveSettled = pl.pitch;
  // 2) al límite del apoyo lateral, el neumático pierde agarre y gira un poco menos
  reset(35, -4);
  pl.steer = 1; pl.lean = 0; pl.leanVel = 0; pl.speed = 35;
  g.integrateRacer(pl, ctrl(1), 0.1);
  const latUpright = pl.lateralVel;
  reset(35, -4);
  pl.steer = 1; pl.lean = 0.7; pl.leanVel = 0; pl.leanGrip = 0;
  g.integrateRacer(pl, ctrl(1), 0.1);
  const latFullLean = pl.lateralVel;
  // 3) el arrastre es cuadrático: soltar gas a 48 retiene mucho más que a 8
  reset(48, -4);
  g.integrateRacer(pl, ctrl(0, { accel: false }), 0.2);
  const dragHigh = 48 - pl.speed;
  reset(8, -4);
  g.integrateRacer(pl, ctrl(0, { accel: false }), 0.2);
  const dragLow = 8 - pl.speed;
  revive(pl);
  return { dive, diveSettled, latUpright, latFullLean, dragHigh, dragLow };
});
check('movimiento realista 5: resorte de horquilla al frenar, pérdida de agarre al límite del apoyo y arrastre cuadrático', realismTest4.dive.pitch < -0.05 && realismTest4.dive.vel < -0.2 && Math.abs(realismTest4.diveSettled) < 0.02 && realismTest4.latFullLean < realismTest4.latUpright * 0.95 && realismTest4.dragHigh > 0.9 && realismTest4.dragHigh > realismTest4.dragLow * 1.8, JSON.stringify({ pitch: +realismTest4.dive.pitch.toFixed(3), pitchVel: +realismTest4.dive.vel.toFixed(3), settled: +realismTest4.diveSettled.toFixed(3), latUp: +realismTest4.latUpright.toFixed(3), latLean: +realismTest4.latFullLean.toFixed(3), dragHigh: +realismTest4.dragHigh.toFixed(2), dragLow: +realismTest4.dragLow.toFixed(2) }));

const realismTest5 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const resetAir = () => {
    revive(pl);
    pl.distance = 980; pl.x = 0; pl.speed = 30; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.boost = 80; pl.boosting = false;
    pl.airborne = true; pl.airY = 4; pl.airVy = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0;
  };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  const ctrl = (extra = {}) => ({ accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false, ...extra });
  // en el aire: acelerar levanta la moto, frenar la baja (control de actitud)
  resetAir();
  for (let i = 0; i < 8; i++) g.integrateRacer(pl, ctrl({ accel: true }), 1 / 60);
  const throttlePitch = pl.bike.lean.rotation.x;
  const throttle = pl.airThrottle;
  resetAir();
  for (let i = 0; i < 8; i++) g.integrateRacer(pl, ctrl({ brake: true }), 1 / 60);
  const brakePitch = pl.bike.lean.rotation.x;
  const brake = pl.airThrottle;
  resetAir();
  pl.airborne = false; pl.airY = 0; pl.speed = 30;
  g.integrateRacer(pl, ctrl({ accel: true }), 0.05);
  const groundThrottle = pl.airThrottle;
  revive(pl);
  return { throttlePitch, brakePitch, throttle, brake, groundThrottle };
});
check('movimiento realista 6: control de actitud en el aire con acelerador y freno', realismTest5.throttle === 1 && realismTest5.brake === -1 && realismTest5.groundThrottle === 0 && realismTest5.throttlePitch > realismTest5.brakePitch + 0.03, JSON.stringify({ throttlePitch: +realismTest5.throttlePitch.toFixed(3), brakePitch: +realismTest5.brakePitch.toFixed(3), throttle: realismTest5.throttle, brake: realismTest5.brake, ground: realismTest5.groundThrottle }));

const realismTest6 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const oldRoute = g.route;
  const setRain = (on) => { g.route = on ? { ...oldRoute, rain: true } : oldRoute; };
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = (speed, x = -4) => {
    revive(pl);
    pl.distance = 1010; pl.x = x; pl.speed = speed; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.boost = 80; pl.boosting = false; pl.throttleState = 1;
    pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0;
  };
  const ctrl = (extra = {}) => ({ accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false, ...extra });
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  // 1) asfalto mojado conserva más la deriva lateral
  setRain(false); reset(30); pl.lateralVel = 4;
  g.integrateRacer(pl, ctrl({ accel: true }), 0.2); const dryLat = pl.lateralVel;
  setRain(true); reset(30); pl.lateralVel = 4;
  g.integrateRacer(pl, ctrl({ accel: true }), 0.2); const wetLat = pl.lateralVel;
  // 2) frena menos al mojado
  setRain(false); reset(40); g.integrateRacer(pl, ctrl({ brake: true }), 0.2); const dryBrake = pl.speed;
  setRain(true); reset(40); g.integrateRacer(pl, ctrl({ brake: true }), 0.2); const wetBrake = pl.speed;
  // 3) acelera un poco menos al mojado
  setRain(false); reset(10); g.integrateRacer(pl, ctrl({ accel: true }), 0.25); const dryAcc = pl.speed;
  setRain(true); reset(10); g.integrateRacer(pl, ctrl({ accel: true }), 0.25); const wetAcc = pl.speed;
  setRain(false); g.route = oldRoute; revive(pl);
  return { dryLat, wetLat, dryBrake, wetBrake, dryAcc, wetAcc };
});
check('movimiento realista 7: asfalto mojado de Pichinguillo desliza más, frena más largo y acelera un poco menos', realismTest6.wetLat > realismTest6.dryLat * 1.25 && realismTest6.wetBrake > realismTest6.dryBrake + 0.5 && realismTest6.wetAcc < realismTest6.dryAcc - 0.12, JSON.stringify({ dryLat: +realismTest6.dryLat.toFixed(2), wetLat: +realismTest6.wetLat.toFixed(2), dryBrake: +realismTest6.dryBrake.toFixed(2), wetBrake: +realismTest6.wetBrake.toFixed(2), dryAcc: +realismTest6.dryAcc.toFixed(2), wetAcc: +realismTest6.wetAcc.toFixed(2) }));

const realismTest7 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = (thr0) => {
    revive(pl);
    pl.distance = 1040; pl.x = -4; pl.speed = 10; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.throttleState = thr0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0;
  };
  const ctrl = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  reset(0);
  g.integrateRacer(pl, ctrl, 0.05);
  const cold = { speed: pl.speed, thr: pl.throttleState };
  reset(1);
  g.integrateRacer(pl, ctrl, 0.05);
  const warm = { speed: pl.speed, thr: pl.throttleState };
  reset(0);
  g.integrateRacer(pl, ctrl, 0.5);
  const spooled = { speed: pl.speed, thr: pl.throttleState };
  revive(pl);
  return { cold, warm, spooled };
});
check('movimiento realista 8: respuesta de acelerador progresiva (el motor no entrega todo de golpe)', realismTest7.cold.thr < 0.7 && realismTest7.warm.speed - realismTest7.cold.speed > 0.06 && realismTest7.spooled.thr > 0.98, JSON.stringify({ coldSpeed: +realismTest7.cold.speed.toFixed(2), warmSpeed: +realismTest7.warm.speed.toFixed(2), coldThr: +realismTest7.cold.thr.toFixed(2), spooledThr: +realismTest7.spooled.thr.toFixed(2) }));

const realismTest8 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = () => {
    revive(pl);
    pl.distance = 1060; pl.x = -4; pl.speed = 30; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.throttleState = 1;
    pl.riderLean = 0; pl.riderLeanVel = 0; pl.riderRoll = 0; pl.riderRollVel = 0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0; pl.riderMount.rotation.z = 0; pl.riderMount.rotation.x = 0;
  };
  const ctrl = (steer) => ({ accel: true, brake: false, steer, boost: false, punchLeft: false, punchRight: false, horn: false });
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  // 1) el torso del piloto entra al apoyo con resorte propio y sigue de largo un instante al soltar
  reset();
  for (let i = 0; i < 18; i++) g.integrateRacer(pl, ctrl(1), 1 / 60);
  const held = pl.riderMount.rotation.z;
  for (let i = 0; i < 4; i++) g.integrateRacer(pl, ctrl(0), 1 / 60);
  const afterRelease = pl.riderMount.rotation.z;
  for (let i = 0; i < 80; i++) g.integrateRacer(pl, ctrl(0), 1 / 60);
  const settled = pl.riderMount.rotation.z;
  // 2) choque lateral entre motos: impulso de costado y rebote de suspensión
  for (const r of g.racers) { revive(r); r.distance = 1400; r.x = -4; }
  const rival = g.racers.find((r) => r !== pl);
  revive(pl); revive(rival);
  pl.distance = 980; pl.x = 0; pl.speed = 32; pl.lateralVel = 0; pl.suspVel = 0; pl.susp = 0; pl.bumperCd = 0; pl.airborne = false;
  rival.distance = 980; rival.x = 0.7; rival.speed = 24; rival.lateralVel = 0; rival.suspVel = 0; rival.susp = 0; rival.bumperCd = 0; rival.airborne = false;
  g.resolveRacerCollisions(0.016);
  const kick = { pLat: pl.lateralVel || 0, rLat: rival.lateralVel || 0, pSusp: pl.suspVel || 0, rSusp: rival.suspVel || 0 };
  for (const r of g.racers) { revive(r); r.distance = 1400; r.x = -4; r.crashed = false; }
  return { held, afterRelease, settled, kick };
});
check('movimiento realista 9: torso del piloto con resorte propio y choque lateral entre motos con empuje e impacto de suspensión', Math.abs(realismTest8.held) > 0.04 && Math.abs(realismTest8.afterRelease) > Math.abs(realismTest8.held) * 0.25 && Math.sign(realismTest8.afterRelease) === Math.sign(realismTest8.held) && Math.abs(realismTest8.settled) < 0.02 && Math.abs(realismTest8.kick.pLat) > 0.25 && Math.abs(realismTest8.kick.rLat) > 0.25 && realismTest8.kick.pLat * realismTest8.kick.rLat < 0 && realismTest8.kick.pSusp < -0.3 && realismTest8.kick.rSusp < -0.3, JSON.stringify({ held: +realismTest8.held.toFixed(3), afterRelease: +realismTest8.afterRelease.toFixed(3), settled: +realismTest8.settled.toFixed(3), pLat: +realismTest8.kick.pLat.toFixed(2), rLat: +realismTest8.kick.rLat.toFixed(2), pSusp: +realismTest8.kick.pSusp.toFixed(2), rSusp: +realismTest8.kick.rSusp.toFixed(2) }));

const realismTest9 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = (damaged) => {
    revive(pl);
    pl.hp = damaged ? pl.maxHp * 0.2 : pl.maxHp;
    pl.distance = 1080; pl.x = -4; pl.speed = 30; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.throttleState = 1;
    pl.riderLean = 0; pl.riderLeanVel = 0; pl.riderRoll = 0; pl.riderRollVel = 0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.bob = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0; pl.riderMount.rotation.z = 0; pl.riderMount.rotation.x = 0;
  };
  const ctrl = { accel: true, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  reset(false);
  let healthyMax = 0;
  for (let i = 0; i < 25; i++) { g.integrateRacer(pl, ctrl, 1 / 60); healthyMax = Math.max(healthyMax, Math.abs(pl.lateralVel || 0)); }
  reset(true);
  let damagedMax = 0;
  for (let i = 0; i < 25; i++) { g.integrateRacer(pl, ctrl, 1 / 60); damagedMax = Math.max(damagedMax, Math.abs(pl.lateralVel || 0)); }
  pl.hp = pl.maxHp; revive(pl);
  return { healthyMax, damagedMax, hpRatio: pl.hp / pl.maxHp };
});
check('movimiento realista 10: malherida (≤30% de vida) la moto tiembla de manillar y pierde agarre', realismTest9.healthyMax < 0.01 && realismTest9.damagedMax > 0.04, JSON.stringify({ healthyMax: +realismTest9.healthyMax.toFixed(3), damagedMax: +realismTest9.damagedMax.toFixed(3) }));

const realismTest10 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = () => {
    revive(pl);
    pl.hp = pl.maxHp; pl.distance = 1100; pl.x = -4; pl.speed = 8; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.throttleState = 1; pl.wheelie = 0;
    pl.riderLean = 0; pl.riderLeanVel = 0; pl.riderRoll = 0; pl.riderRollVel = 0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.bob = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0; pl.riderMount.rotation.z = 0; pl.riderMount.rotation.x = 0;
  };
  const ctrl = (accel) => ({ accel, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false });
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  reset();
  let accelWheelie = 0;
  for (let i = 0; i < 20; i++) { g.integrateRacer(pl, ctrl(true), 1 / 60); accelWheelie = Math.max(accelWheelie, pl.wheelie || 0); }
  reset();
  let coastWheelie = 0;
  for (let i = 0; i < 20; i++) { g.integrateRacer(pl, ctrl(false), 1 / 60); coastWheelie = Math.max(coastWheelie, pl.wheelie || 0); }
  revive(pl);
  return { accelWheelie, coastWheelie };
});
check('movimiento realista 11: al acelerar fuerte desde baja velocidad la moto se empina un poco (caballito suave)', realismTest10.accelWheelie > 0.015 && realismTest10.coastWheelie === 0, JSON.stringify({ accelWheelie: +realismTest10.accelWheelie.toFixed(4), coastWheelie: +realismTest10.coastWheelie.toFixed(4) }));

const realismTest11 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const oldRoute = g.route;
  const setRain = (on) => { g.route = on ? { ...oldRoute, rain: true } : oldRoute; };
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const limit = oldRoute.roadHalf - 0.78;
  const reset = (speed, x = -4, lat = 0) => {
    revive(pl);
    pl.hp = pl.maxHp; pl.distance = 1120; pl.x = x; pl.speed = speed; pl.steer = 0; pl.lateralVel = lat; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.throttleState = 1; pl.wheelie = 0; pl.wallCd = 0; pl.wheelspin = 1;
    pl.riderLean = 0; pl.riderLeanVel = 0; pl.riderRoll = 0; pl.riderRollVel = 0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.bob = 0;
    pl.bike.lean.rotation.z = 0; pl.bike.lean.rotation.x = 0; pl.riderMount.rotation.z = 0; pl.riderMount.rotation.x = 0;
  };
  const ctrl = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  // 1) roce suave contra la baranda vs golpe seco
  reset(30, limit + 0.05, 1.2);
  g.integrateRacer(pl, ctrl, 1 / 60);
  const soft = { speed: pl.speed, lat: pl.lateralVel, susp: pl.suspVel };
  reset(30, limit + 0.05, 6);
  g.integrateRacer(pl, ctrl, 1 / 60);
  const hard = { speed: pl.speed, lat: pl.lateralVel, susp: pl.suspVel };
  // 2) lluvia + acelerador a baja velocidad: la rueda trasera patina (gira más)
  setRain(true); reset(10, -4, 0);
  g.integrateRacer(pl, { ...ctrl, accel: true }, 1 / 60);
  const wetSpin = pl.wheelspin;
  setRain(false); reset(10, -4, 0);
  g.integrateRacer(pl, { ...ctrl, accel: true }, 1 / 60);
  const drySpin = pl.wheelspin;
  setRain(false); g.route = oldRoute; revive(pl);
  return { soft, hard, wetSpin, drySpin };
});
check('movimiento realista 12: golpe seco contra la baranda frena más y sacude más que un roce, y con lluvia la rueda trasera patina al acelerar', realismTest11.hard.speed < realismTest11.soft.speed - 0.05 && Math.abs(realismTest11.hard.lat) > Math.abs(realismTest11.soft.lat) * 1.4 && realismTest11.soft.lat < 0 && realismTest11.hard.lat < 0 && realismTest11.hard.susp < realismTest11.soft.susp && realismTest11.wetSpin > 1.1 && realismTest11.drySpin === 1, JSON.stringify({ soft: { speed: +realismTest11.soft.speed.toFixed(2), lat: +realismTest11.soft.lat.toFixed(2), susp: +realismTest11.soft.susp.toFixed(2) }, hard: { speed: +realismTest11.hard.speed.toFixed(2), lat: +realismTest11.hard.lat.toFixed(2), susp: +realismTest11.hard.susp.toFixed(2) }, wetSpin: realismTest11.wetSpin, drySpin: realismTest11.drySpin }));
const realismTest12 = await pHq.evaluate(() => {
  const T = window.__TOLO__, g = T.game, pl = g.player;
  const revive = (r) => {
    r.crashed = false; r.dead = false; r.eliminated = false; r.stagger = 0; r.potholeCd = 0;
    r.finished = false; r.invuln = 0; r.crashTimer = 0; r.crashT = 0; r.slowTimer = 0; r.stunTimer = 0;
  };
  const reset = () => {
    revive(pl);
    pl.hp = pl.maxHp; pl.distance = 1140; pl.x = -4; pl.speed = 100; pl.steer = 0; pl.lateralVel = 0; pl.longAccel = 0;
    pl.susp = 0; pl.suspVel = 0; pl.pitch = 0; pl.pitchVel = 0; pl.lean = 0; pl.leanVel = 0;
    pl.loadGrip = 1; pl.braking = false; pl.airThrottle = 0; pl.throttleState = 1; pl.wheelie = 0; pl.wallCd = 0; pl.wheelspin = 1;
    pl.riderLean = 0; pl.riderLeanVel = 0; pl.riderRoll = 0; pl.riderRollVel = 0;
    pl.boost = 80; pl.boosting = false; pl.airborne = false; pl.airY = 0; pl.airVy = 0; pl.bob = 0; pl.slowTimer = 0; pl.stunTimer = 0;
  };
  const ctrl = { accel: false, brake: false, steer: 0, boost: false, punchLeft: false, punchRight: false, horn: false };
  g.state = 'race';
  for (const c of g.traffic) { c.active = false; }
  for (const q of g.potholes) { q.active = false; }
  g.slingshot = 0; g.furyTimer = 0; g.drafting = false; g.draftTime = 0;
  const others = g.racers.filter((r) => r !== pl);
  for (const o of others) { revive(o); o.distance = 0; o.speed = 50; }
  const lead = others[0];
  const run = (leadX) => {
    reset(); lead.distance = pl.distance + 6; lead.x = leadX;
    g.integrateRacer(pl, ctrl, 1 / 60);
    return pl.speed;
  };
  const noDraft = run(4);
  const withDraft = run(-4);
  // moto remota controlada por el host: mismo bono que su cliente
  const netMode0 = g.netMode;
  g.netMode = 'host'; g.player = others[1];
  pl.isPlayer = false; pl.isLocal = false; pl.netControlled = true;
  const remoteNo = run(4), remoteDraft = run(-4);
  // honda: aguanta el rebufo (recarga nitro), sale por el costado y queda disparado
  const honda = () => {
    pl.slingshot = 0; pl.draftTime = 0;
    reset(); pl.boost = 20; lead.distance = pl.distance + 6; lead.x = -4;
    for (let i = 0; i < 40; i++) g.updateDraft(1 / 60);
    const boost = pl.boost;
    lead.x = 4; g.updateDraft(1 / 60);
    const time = pl.slingshot;
    return { boost, time, speed: run(4) };
  };
  const remoteHonda = honda();
  pl.netControlled = false; g.updateDraft(1 / 60);
  const dropped = pl.slingshot; // se desconectó: la IA no hereda la honda
  g.netMode = null; pl.netControlled = true;
  const stale = honda(); // marca vieja fuera de red: sin bono
  pl.netControlled = false; pl.isLocal = true;
  const localHonda = honda(); // P2-P4 en pantalla dividida
  g.placeRacersOnGrid();
  const afterGrid = pl.slingshot;
  g.netMode = netMode0; g.player = pl;
  pl.isPlayer = true; pl.isLocal = true; pl.netControlled = false;
  revive(pl);
  return { noDraft, withDraft, remoteNo, remoteDraft, remoteHonda, dropped, stale, localHonda, afterGrid };
});
check('movimiento realista 13: ir en el rebufo da algo más de velocidad punta, también a los remotos en el host', realismTest12.withDraft > realismTest12.noDraft * 1.02 && realismTest12.remoteDraft > realismTest12.remoteNo * 1.02, JSON.stringify({ noDraft: +realismTest12.noDraft.toFixed(2), withDraft: +realismTest12.withDraft.toFixed(2) }));
check('honda y nitro del rebufo también para pilotos locales extra y remotos en el host, sin pasar a la IA ni a la próxima carrera', [realismTest12.remoteHonda, realismTest12.localHonda].every((h) => h.boost > 30 && h.time === 1.8 && h.speed > realismTest12.remoteNo * 1.06) && realismTest12.dropped === 0 && realismTest12.stale.boost === 20 && realismTest12.stale.time === 0 && realismTest12.afterGrid === 0, JSON.stringify(realismTest12));

await pHq.close();

// 13) Sin errores de consola/página
check('sin errores de consola/página', errors.length === 0, errors.slice(0, 3).join(' | '));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} pruebas OK`);
await p.close();
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
