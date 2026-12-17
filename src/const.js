// ============================================================
//  MOTOR TOLO 3D — constantes del juego
//  Creado por DevPaul
// ============================================================

export const GAME_TITLE = 'MOTOR TOLO 3D';
export const MAX_RACERS = 6;

export const RIDER_SIZES = {
  big: { label: 'GRANDE', hp: 130, speed: 0.955, power: 1.18, scale: 1.06 },
  normal: { label: 'NORMAL', hp: 110, speed: 1.0, power: 1.0, scale: 1.0 },
  small: { label: 'HÁBIL', hp: 95, speed: 1.055, power: 0.9, scale: 0.95 },
};

// Complexión extra: los gorditos aguantan más y embisten más duro.
export const BODY_PROFILES = {
  fat: { hp: 12, speed: 0.965, power: 1.12 },
  thin: { hp: -4, speed: 1.025, power: 0.96 },
  normal: { hp: 0, speed: 1.0, power: 1.0 },
};

function rider(o) {
  return {
    gender: 'male', bodyType: 'normal', build: 1, hairStyle: 'short', beard: false,
    mustache: false, number: 7, bikeStyle: 'sport', ...o,
    kind: 'motor',
  };
}

// Personajes diversos: los mismos nombres queridos del barrio, ahora en moto.
export const RIDERS = [
  rider({
    id: 'vitor', name: 'VITOR TOLO', full: 'Vitor Tolo', gender: 'male', size: 'big',
    bodyType: 'normal', build: 1.07, skin: 0xe0b088, hair: 0x24170f, hairStyle: 'short',
    shirt: 0xe8352f, shorts: 0x1b2436, accent: 0xffd23f, bikeColor: 0xe8352f,
    bikeAccent: 0xffd23f, number: 7, bikeStyle: 'sport', bio: 'El patrón del barrio. Aguanta y pega duro.',
  }),
  rider({
    id: 'jorge', name: 'JORGE NITALES', full: 'Jorge Nitales', size: 'small',
    bodyType: 'thin', build: 0.98, skin: 0x4b2d1d, hair: 0x17110c, hairStyle: 'receding',
    shirt: 0x3a4759, shorts: 0x1f2a44, accent: 0x38e8ff, bikeColor: 0x38bdf8,
    bikeAccent: 0x0e2a47, number: 3, bikeStyle: 'sport', bio: 'Ratón de autopista: rápido y escurridizo.',
  }),
  rider({
    id: 'juanca', name: 'JUANCA CORRALES', full: 'Juanca Corrales', size: 'normal',
    bodyType: 'normal', build: 0.98, skin: 0xf2c9a7, hair: 0x4a3524, hairStyle: 'bald',
    shirt: 0x2e8b57, shorts: 0x1f2a44, accent: 0xffd23f, bikeColor: 0x2e8b57,
    bikeAccent: 0xffd23f, number: 11, bikeStyle: 'cruiser', bio: 'Corredor parejo, de los que no aflojan.',
  }),
  rider({
    id: 'andres', name: 'ANDRES BRAVOLAS', full: 'Andres Bravolas', size: 'big',
    bodyType: 'fat', build: 1.12, skin: 0x7a4a33, hair: 0x17110c, hairStyle: 'short',
    beard: true, shirt: 0xe8352f, shorts: 0x1b2436, accent: 0xffd23f, bikeColor: 0xff6b35,
    bikeAccent: 0x2b1608, number: 14, bikeStyle: 'touring',
    bio: 'Gordo y más pesado que una tractomula: empuja y reparte.',
  }),
  rider({
    id: 'lola', name: 'LOLA MERA', full: 'Lola Mera', gender: 'female', size: 'small',
    bodyType: 'normal', build: 1.0, skin: 0x3f2619, hair: 0x141210, hairStyle: 'afro',
    shirt: 0x6b2fa0, shorts: 0x24103d, accent: 0x38e8ff, bikeColor: 0x9b5cf6,
    bikeAccent: 0x38e8ff, number: 1, bikeStyle: 'sport', bio: 'Ágil como gato callejero en moto prestada.',
  }),
  rider({
    id: 'edgar', name: 'EDGAR GAJO', full: 'Edgar Gajo', size: 'big', bodyType: 'fat',
    build: 1.02, skin: 0x6b3f28, hair: 0x120e0c, hairStyle: 'afro', beard: true,
    shirt: 0x3b3b4d, shorts: 0x2b2b38, accent: 0x9aa0a8, bikeColor: 0x4b5563,
    bikeAccent: 0x9aa0a8, number: 10, bikeStyle: 'cruiser', bio: 'El tanque del combo: no corre, arrolla.',
  }),
  rider({
    id: 'cilia', name: 'CILIA PRETEL GALLO', full: 'Cilia Pretel Gallo', gender: 'female',
    size: 'small', bodyType: 'thin', build: 0.94, skin: 0xffe0c8, hair: 0x8a2f3d,
    hairStyle: 'long', shirt: 0xff77c8, shorts: 0x2b2b38, accent: 0xffffff,
    bikeColor: 0xff77c8, bikeAccent: 0xffffff, number: 8, bikeStyle: 'sport',
    bio: 'Pilota fina y veloz, especialista en curvas.',
  }),
  rider({
    id: 'davincho', name: 'DAVINCHO CHITO', full: 'Davincho Chito', size: 'normal',
    bodyType: 'normal', build: 1.01, skin: 0x392317, hair: 0x0f0c0a, hairStyle: 'afro',
    beard: true, shirt: 0x2f6df6, shorts: 0x171d2b, accent: 0x38e8ff,
    bikeColor: 0x2f6df6, bikeAccent: 0xffd23f, number: 9, bikeStyle: 'sport',
    bio: 'Combinado del barrio: corre, golpea y no perdona.',
  }),
  rider({
    id: 'elsa', name: 'ELSA POLINDO', full: 'Elsa Polindo', gender: 'female', size: 'small',
    bodyType: 'thin', build: 0.95, skin: 0xffe6d0, hair: 0xd8dce2, hairStyle: 'long',
    shirt: 0xf1f5ff, shorts: 0x2b2b38, accent: 0x38e8ff, bikeColor: 0xe2e8f0,
    bikeAccent: 0x38e8ff, number: 4, bikeStyle: 'touring',
    bio: 'Fría para manejar y más rápida que queja de suegra.',
  }),
  rider({
    id: 'aquiles', name: 'AQUILES CASTRO', full: 'Aquiles Castro', size: 'big',
    bodyType: 'fat', build: 1.05, skin: 0x4e2f20, hair: 0x141414, hairStyle: 'bald',
    shirt: 0x2f6df6, shorts: 0x101623, accent: 0x38e8ff, bikeColor: 0x1d4ed8,
    bikeAccent: 0x38e8ff, number: 5, bikeStyle: 'cruiser', bio: 'Mole de moto: donde pega, deja marca.',
  }),
  rider({
    id: 'rosa', name: 'ROSA MESA', full: 'Rosa Mesa', gender: 'female', size: 'big',
    bodyType: 'fat', build: 1.0, skin: 0x7a4a33, hair: 0x1a120e, hairStyle: 'afro',
    shirt: 0x2fa84f, shorts: 0x1b2440, accent: 0xffd23f, bikeColor: 0x2fa84f,
    bikeAccent: 0xffd23f, number: 6, bikeStyle: 'touring',
    bio: 'Pesada al golpear y con aguante de sobra.',
  }),
  rider({
    id: 'hetor', name: 'HETOR TOLEADO RICO', full: 'Hetor Toleado Rico', size: 'big',
    bodyType: 'fat', build: 1.04, skin: 0xd0a37c, hair: 0x2a1a12, hairStyle: 'receding',
    mustache: true, shirt: 0x2fa84f, shorts: 0x173a22, accent: 0xffd23f,
    bikeColor: 0x15803d, bikeAccent: 0xffd23f, number: 13, bikeStyle: 'cruiser',
    bio: 'Leyenda del rebusque sobre dos ruedas.',
  }),
];

export const COP_CFG = rider({
  id: 'tomba', name: 'LA TOMBA', full: 'La Tomba', gender: 'male', size: 'normal',
  bodyType: 'normal', build: 1.0, skin: 0xc98d63, hair: 0x18120d, hairStyle: 'short',
  shirt: 0x1b2a4a, shorts: 0x0f172a, accent: 0x9fe7ff, bikeColor: 0x1b2a4a,
  bikeAccent: 0x9fe7ff, number: 0, bikeStyle: 'touring',
  bio: 'La patrulla del barrio. Si te ve la cara, te persigue.',
});

export const ROUTES = [
  {
    id: 'mercayork', name: 'MERCAYORK', full: 'MERCAYORK', sub: 'Autopista capitalina',
    desc: 'Tráfico pesado, avisos luminosos y olor a frito. Ideal para abrir camino.',
    length: 2100, lanes: 4, roadHalf: 8.8,
    curve: { a1: 10, f1: 0.0042, a2: 4, f2: 0.011 },
    sky: { top: 0x18234f, bottom: 0xff8a4c, fog: 0xf09a6a, fogNear: 80, fogFar: 420 },
    ground: 0x4b4038, shoulder: 0x6b5a46, road: 0x2b2d33, weather: 'sunset',
    traffic: 13, scenery: 'city', rain: false, night: false,
  },
  {
    id: 'palogrande', name: 'PALO GRANDE', full: 'PALO GRANDE', sub: 'La carretera del palo',
    desc: 'Curvas entre árboles gigantes y polvo del camino viejo.',
    length: 2400, lanes: 4, roadHalf: 8.6,
    curve: { a1: 16, f1: 0.0055, a2: 6, f2: 0.013 },
    sky: { top: 0x1877d2, bottom: 0xbfe8ff, fog: 0xd7eef7, fogNear: 90, fogFar: 460 },
    ground: 0x4e7a3a, shoulder: 0x9a7b52, road: 0x30333a, weather: 'day',
    traffic: 9, scenery: 'country', rain: false, night: false,
  },
  {
    id: 'elchochal', name: 'EL CHOCHAL', full: 'EL CHOCHAL', sub: 'Noche entre montañas',
    desc: 'Oscuridad, neblina y curva traicionera. Las luces son tu única amiga.',
    length: 2500, lanes: 4, roadHalf: 8.2,
    curve: { a1: 20, f1: 0.0062, a2: 8, f2: 0.0145 },
    sky: { top: 0x03040e, bottom: 0x1a2548, fog: 0x0b1228, fogNear: 45, fogFar: 260 },
    ground: 0x1c2b25, shoulder: 0x3b4a3e, road: 0x23262c, weather: 'night',
    traffic: 8, scenery: 'mountain', rain: false, night: true,
  },
  {
    id: 'pichinguillo', name: 'PICHINGUILLO', full: 'PICHINGUILLO', sub: 'Lluvia junto al río',
    desc: 'Asfalto mojado, palmas y pescao frito. Cuidado con derrapar.',
    length: 1950, lanes: 4, roadHalf: 8.4,
    curve: { a1: 14, f1: 0.005, a2: 5, f2: 0.012 },
    sky: { top: 0x27405c, bottom: 0x9ab4c4, fog: 0x8aa0ad, fogNear: 55, fogFar: 330 },
    ground: 0x35584a, shoulder: 0x6d7463, road: 0x25292e, weather: 'rain',
    traffic: 10, scenery: 'river', rain: true, night: false,
  },
];

export const DIFFICULTIES = {
  facil: { label: 'FÁCIL', aiSpeed: 0.9, aiAggro: 0.45, aiHp: 0.88, traffic: 0.75 },
  normal: { label: 'NORMAL', aiSpeed: 0.975, aiAggro: 0.75, aiHp: 1.0, traffic: 1.0 },
  duro: { label: 'DURO', aiSpeed: 1.025, aiAggro: 1.0, aiHp: 1.12, traffic: 1.22 },
};

export const WEAPONS = {
  fists: {
    id: 'fists', name: 'Puños', icon: '👊', damage: 10, reach: 1.9, cooldown: 0.36,
    uses: Infinity, hitSound: 'default', knock: 0.65, hitLines: true,
  },
  palo: {
    id: 'palo', name: 'Palo Grueso', icon: '🪵', damage: 24, reach: 2.7, cooldown: 0.56,
    uses: 6, hitSound: 'stick', knock: 1.1,
  },
  cadena: {
    id: 'cadena', name: 'Cadena', icon: '⛓️', damage: 18, reach: 3.1, cooldown: 0.46,
    uses: 6, hitSound: 'chain', knock: 0.9,
  },
  martillo: {
    id: 'martillo', name: 'Martillo', icon: '🔨', damage: 33, reach: 2.2, cooldown: 0.76,
    uses: 3, hitSound: 'hammer', knock: 1.7,
  },
  casco: {
    id: 'casco', name: 'Casco', icon: '🪖', damage: 15, reach: 1.9, cooldown: 0.48,
    uses: 4, hitSound: 'helmet', knock: 0.95, shield: 25,
  },
  chancla: {
    id: 'chancla', name: 'Chancla', icon: '🩴', damage: 14, reach: 2.0, cooldown: 0.3,
    uses: 8, hitSound: 'slap', knock: 0.55,
  },
  pepino: {
    id: 'pepino', name: 'Pepino Cohombro', icon: '🥒', damage: 19, reach: 2.35, cooldown: 0.44,
    uses: 5, hitSound: 'pepino', knock: 0.85,
  },
  bocina: {
    id: 'bocina', name: 'Bocina', icon: '📣', damage: 12, reach: 4.4, cooldown: 0.92,
    uses: 3, hitSound: 'horn', knock: 1.4, area: true,
  },
  pavo: {
    id: 'pavo', name: 'Presa de Pavo', icon: '🍗', damage: 0, heal: 38,
    reach: 0, cooldown: 0, uses: 1, pickupOnly: true,
  },
};

export const PICKUP_POOL = [
  ['palo', 16], ['cadena', 12], ['martillo', 9], ['chancla', 13],
  ['pepino', 12], ['casco', 13], ['bocina', 8], ['pavo', 12],
];

export const SPONSORS = [
  { name: 'MECHAS EL OTRO', sub: 'CON EL PATROCINIO DE', line: 'Con el patrocinio de Mechas el Otro.' },
  { name: 'LÁCTEOS BARMELAS', sub: 'PRUEBA EL MEJOR QUESO BARMELAS', line: 'Lácteos Barmelas: prueba el mejor queso Barmelas.' },
  { name: 'MASMELOS JALO', sub: 'DULCE COMO EL BARRIO', line: 'Masmelos Jalo.' },
  { name: 'AREPA NOCHAS', sub: 'AREPAS PARA TODA LA CARRERA', line: 'Arepa Nochas.' },
  { name: 'PANADERÍA LA OCHO', sub: 'LOS MEJORES PAN OCHOS DE LA CIUDAD', line: 'Panadería la Ocho: los mejores pan ochos de la ciudad.' },
];

export const FART_PHRASES = [
  '¡Salve el alma, porque el cuerpo ya está podrido!',
  '¡Cochino hijueputa!',
  '¡Me hizo llorar ese pedo!',
  '¡Sin cagarse, eso no es leal!',
  '¡Se cagaron y no fue de la risa!',
  '¡Hacete coger puntos!',
  '¡Se derrando, mano!',
  '¡Anda limpiate!',
  '¡El joyeye está llorando!',
  '¡Si el gato ronrronea es porque quiere leche!',
];

export const KEY_HELP = [
  ['W / ↑', 'Acelerar'],
  ['S / ↓', 'Frenar'],
  ['A D / ← →', 'Manejar'],
  ['Q / E', 'Golpear izquierda / derecha'],
  ['ESPACIO', 'Nitro'],
  ['F', 'Bocina / pedo de guerra'],
  ['P / ESC', 'Pausa'],
  ['M', 'Silenciar'],
];

export const MAX_UPGRADE_LEVEL = 5;
export const UPGRADE_COSTS = [60, 110, 170, 240, 320];
export const UPGRADES = {
  engine: {
    id: 'engine', name: 'MOTOR', icon: '⚙️',
    desc: 'Aumenta la velocidad máxima de tu moto.',
    effect: (lv) => `+${(lv * 2.5).toFixed(1)}% VELOCIDAD MÁXIMA`,
  },
  armor: {
    id: 'armor', name: 'CARROCERÍA', icon: '🛡️',
    desc: 'Más aguante para ti y para la moto.',
    effect: (lv) => `+${lv * 8} VIDA MÁXIMA`,
  },
  weapon: {
    id: 'weapon', name: 'MANO DURA', icon: '💪',
    desc: 'Tus puños y armas pegan más duro.',
    effect: (lv) => `+${lv * 7}% DAÑO`,
  },
};

export const STORAGE_KEY = 'motor_tolo_save_v1';
