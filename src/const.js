// ============================================================
//  MOTOR TOLO 3D — constantes del juego
//  Creado por DevPaul
// ============================================================

export const GAME_TITLE = 'MOTOR TOLO 3D';
export const MAX_RACERS = 6;

export const RIDER_SIZES = {
  big: { label: 'GRANDE', hp: 130, speed: 0.935, power: 1.2, scale: 1.08, stability: 1.32, damageTaken: 0.84 },
  normal: { label: 'NORMAL', hp: 110, speed: 1.0, power: 1.0, scale: 1.0, stability: 1.0, damageTaken: 1.0 },
  small: { label: 'HÁBIL', hp: 95, speed: 1.07, power: 0.88, scale: 0.92, stability: 0.78, damageTaken: 1.1 },
  tall: { label: 'ALTO', hp: 102, speed: 1.045, power: 0.93, scale: 1.14, stability: 0.88, damageTaken: 1.04 },
};

// Complexión extra: los gorditos aguantan más y embisten más duro;
// los flacos y pequeños corren más porque pesan menos, pero aguantan menos.
export const BODY_PROFILES = {
  fat: { hp: 12, speed: 0.955, power: 1.14, stability: 1.18, damageTaken: 0.88 },
  thin: { hp: -4, speed: 1.03, power: 0.94, stability: 0.86, damageTaken: 1.09 },
  normal: { hp: 0, speed: 1.0, power: 1.0, stability: 1.0, damageTaken: 1.0 },
};

export const CHARGE_TIME = 0.8;
export const CHARGE_HEAVY = 0.55;

function rider(o) {
  return {
    gender: 'male', bodyType: 'normal', build: 1, hairStyle: 'short', beard: false,
    mustache: false, bikeStyle: 'sport', ...o,
    kind: 'motor',
  };
}

const FOOTBALL_TEAMS = {
  verde: { label: 'VERDES PANADERAS', color: 0x2fa84f, dark: 0x145c2a, accent: 0xffd23f },
  amarillo: { label: 'AMARILLOS BUCARACHESTER', color: 0xffd23f, dark: 0x8a6a00, accent: 0x2f6df6 },
  rosa: { label: 'ROSADAS PAISA FE', color: 0xff5b8d, dark: 0x8f1d47, accent: 0x38e8ff },
  naranja: { label: 'NARANJAS CALLEJERAS', color: 0xff8a2a, dark: 0x8a3d00, accent: 0xffffff },
  morado: { label: 'MORADOS DEL BARRIO', color: 0x8b5cf6, dark: 0x3b1d7a, accent: 0x38e8ff },
  dorado: { label: 'DORADOS DEL CHOCO', color: 0xffb703, dark: 0x8a5a00, accent: 0x1b2440 },
};

// Los demás cracks del fútbol callejero, ahora también sobre dos ruedas.
function squadRider(id, full, teamKey, o = {}) {
  const t = FOOTBALL_TEAMS[teamKey];
  const size = o.size || 'normal';
  const bodyType = o.bodyType || 'normal';
  return rider({
    id,
    name: full.toUpperCase(),
    full,
    team: t.label,
    gender: o.gender || 'male',
    size,
    bodyType,
    build: o.build ?? 1,
    skin: o.skin,
    hair: o.hair,
    hairStyle: o.hairStyle || 'short',
    beard: !!o.beard,
    mustache: !!o.mustache,
    shirt: t.color,
    shorts: t.dark,
    accent: t.accent,
    bikeColor: o.bikeColor ?? t.color,
    bikeAccent: o.bikeAccent ?? t.accent,
    bikeStyle: o.bikeStyle || (bodyType === 'fat' ? 'cruiser' : size === 'small' ? 'sport' : 'touring'),
    bio: o.bio || `Crack de ${t.label}: llegó del fútbol callejero a romperla en moto.`,
  });
}

// Personajes diversos: los mismos nombres queridos del barrio, ahora en moto.
export const RIDERS = [
  rider({
    id: 'vitor', name: 'VITOR TOLO', full: 'Vitor Tolo', gender: 'male', team: 'ROJOS ABERICANOS', size: 'big',
    bodyType: 'normal', build: 1.07, skin: 0xe0b088, hair: 0x24170f, hairStyle: 'short',
    shirt: 0xe8352f, shorts: 0x1b2436, accent: 0xffd23f, bikeColor: 0xe8352f,
    bikeAccent: 0xffd23f, bikeModel: 'sport_red', bikeStyle: 'sport', bio: 'El patrón del barrio. Aguanta y pega duro.',
  }),
  rider({
    id: 'jorge', name: 'JORGE NITALES', full: 'Jorge Nitales', team: 'ROJOS ABERICANOS', size: 'small',
    bodyType: 'thin', build: 0.98, skin: 0x4b2d1d, hair: 0x17110c, hairStyle: 'receding',
    shirt: 0x3a4759, shorts: 0x1f2a44, accent: 0x38e8ff, bikeColor: 0x38bdf8,
    bikeAccent: 0x0e2a47, bikeStyle: 'sport', bio: 'Ratón de autopista: rápido y escurridizo.',
  }),
  rider({
    id: 'juanca', name: 'JUANCA CORRALES', full: 'Juanca Corrales', team: 'ROJOS ABERICANOS', size: 'normal',
    bodyType: 'normal', build: 0.98, skin: 0xf2c9a7, hair: 0x4a3524, hairStyle: 'bald',
    shirt: 0x2e8b57, shorts: 0x1f2a44, accent: 0xffd23f, bikeColor: 0x2e8b57,
    bikeAccent: 0xffd23f, bikeStyle: 'cruiser', bio: 'Corredor parejo, de los que no aflojan.',
  }),
  rider({
    id: 'andres', name: 'ANDRES BRAVOLAS', full: 'Andres Bravolas', team: 'ROJOS ABERICANOS', size: 'big',
    bodyType: 'fat', build: 1.12, skin: 0x7a4a33, hair: 0x17110c, hairStyle: 'short',
    beard: true, shirt: 0xe8352f, shorts: 0x1b2436, accent: 0xffd23f, bikeColor: 0xff6b35,
    bikeAccent: 0x2b1608, bikeStyle: 'touring',
    bio: 'Gordo y más pesado que una tractomula: empuja y reparte.',
  }),
  rider({
    id: 'lola', name: 'LOLA MERA', full: 'Lola Mera', gender: 'female', team: 'ROJOS ABERICANOS', size: 'small',
    bodyType: 'normal', build: 1.0, skin: 0x3f2619, hair: 0x141210, hairStyle: 'afro',
    shirt: 0x6b2fa0, shorts: 0x24103d, accent: 0x38e8ff, bikeColor: 0x9b5cf6,
    bikeAccent: 0x38e8ff, bikeStyle: 'sport', bio: 'Ágil como gato callejero en moto prestada.',
  }),
  rider({
    id: 'edgar', name: 'EDGAR GAJO', full: 'Edgar Gajo', team: 'ROJOS ABERICANOS', size: 'big', bodyType: 'fat',
    build: 1.02, skin: 0x6b3f28, hair: 0x120e0c, hairStyle: 'afro', beard: true,
    shirt: 0x3b3b4d, shorts: 0x2b2b38, accent: 0x9aa0a8, bikeColor: 0x4b5563,
    bikeAccent: 0x9aa0a8, bikeStyle: 'cruiser', bio: 'El tanque del combo: no corre, arrolla.',
  }),
  rider({
    id: 'cilia', name: 'CILIA PRETEL GALLO', full: 'Cilia Pretel Gallo', gender: 'female', team: 'AZULES SML',
    size: 'small', bodyType: 'thin', build: 0.94, skin: 0xffe0c8, hair: 0x8a2f3d,
    hairStyle: 'long', shirt: 0xff77c8, shorts: 0x2b2b38, accent: 0xffffff,
    bikeColor: 0xff77c8, bikeAccent: 0xffffff, bikeStyle: 'sport',
    bio: 'Pilota fina y veloz, especialista en curvas.',
  }),
  rider({
    id: 'davincho', name: 'DAVINCHO CHITO', full: 'Davincho Chito', team: 'AZULES SML', size: 'normal',
    bodyType: 'normal', build: 1.01, skin: 0x392317, hair: 0x0f0c0a, hairStyle: 'afro',
    beard: true, shirt: 0x2f6df6, shorts: 0x171d2b, accent: 0x38e8ff,
    bikeColor: 0x2f6df6, bikeAccent: 0xffd23f, bikeStyle: 'sport',
    bio: 'Combinado del barrio: corre, golpea y no perdona.',
  }),
  rider({
    id: 'elsa', name: 'ELSA POLINDO', full: 'Elsa Polindo', gender: 'female', team: 'AZULES SML', size: 'small',
    bodyType: 'thin', build: 0.95, skin: 0xffe6d0, hair: 0xd8dce2, hairStyle: 'long',
    shirt: 0xf1f5ff, shorts: 0x2b2b38, accent: 0x38e8ff, bikeColor: 0xe2e8f0,
    bikeAccent: 0x38e8ff, bikeStyle: 'touring',
    bio: 'Fría para manejar y más rápida que queja de suegra.',
  }),
  rider({
    id: 'aquiles', name: 'AQUILES CASTRO', full: 'Aquiles Castro', team: 'AZULES SML', size: 'big',
    bodyType: 'fat', build: 1.05, skin: 0x4e2f20, hair: 0x141414, hairStyle: 'bald',
    shirt: 0x2f6df6, shorts: 0x101623, accent: 0x38e8ff, bikeColor: 0x1d4ed8,
    bikeAccent: 0x38e8ff, bikeStyle: 'cruiser', bio: 'Mole de moto: donde pega, deja marca.',
  }),
  rider({
    id: 'rosa', name: 'ROSA MESA', full: 'Rosa Mesa', gender: 'female', team: 'AZULES SML', size: 'big',
    bodyType: 'fat', build: 1.0, skin: 0x7a4a33, hair: 0x1a120e, hairStyle: 'afro',
    shirt: 0x2fa84f, shorts: 0x1b2440, accent: 0xffd23f, bikeColor: 0x2fa84f,
    bikeAccent: 0xffd23f, bikeStyle: 'touring',
    bio: 'Pesada al golpear y con aguante de sobra.',
  }),
  rider({
    id: 'hetor', name: 'HETOR TOLEADO RICO', full: 'Hetor Toleado Rico', team: 'VERDES PANADERAS', size: 'big',
    bodyType: 'fat', build: 1.04, skin: 0xd0a37c, hair: 0x2a1a12, hairStyle: 'receding',
    mustache: true, shirt: 0x2fa84f, shorts: 0x173a22, accent: 0xffd23f,
    bikeColor: 0x15803d, bikeAccent: 0xffd23f, bikeStyle: 'cruiser',
    bio: 'Leyenda del rebusque sobre dos ruedas.',
  }),

  // ---- Los demás personajes del fútbol callejero (41 pilotos en total) ----
  // Verdes Panaderas
  squadRider('juanerexion', 'Juan Erexion', 'verde', {
    size: 'small', bodyType: 'thin', build: 0.98, skin: 0x3f2519, hair: 0x100c0a,
    hairStyle: 'afro', beard: false,
    bio: 'Extremo verdugo de las panaderías: pura velocidad y regate en moto.',
  }),
  squadRider('larrycapija', 'Larry Capija', 'verde', {
    size: 'normal', bodyType: 'normal', build: 1.0, skin: 0xf7d3b5, hair: 0x4a2f1c,
    hairStyle: 'bald', beard: true,
    bio: 'El capo de las panaderas: cabeza fría y mano pesada.',
  }),
  squadRider('larrycanonga', 'Larry Canonga', 'verde', {
    size: 'big', bodyType: 'fat', build: 1.06, skin: 0x5c3622, hair: 0x120e0c,
    hairStyle: 'straight',
    bio: 'Canonga de verdad: donde pone la moto, nadie pasa.',
  }),
  squadRider('mariconazo', 'Mari Conazo', 'verde', {
    gender: 'female', size: 'small', bodyType: 'normal', build: 0.95, skin: 0xffe3cc,
    hair: 0x2a1a12, hairStyle: 'long',
    bio: 'La reina de las panaderas: se mete por cualquier hueco.',
  }),
  // Amarillos Bucarachester
  squadRider('elvergadura', 'Elver Gadura', 'amarillo', {
    size: 'big', bodyType: 'fat', build: 1.04, skin: 0x3a2318, hair: 0x0d0b0a,
    hairStyle: 'afro', mustache: true,
    bio: 'Elver Gadura, el músculo amarillo que empuja sin pedir permiso.',
  }),
  squadRider('stevenoso', 'Steven Oso', 'amarillo', {
    size: 'big', bodyType: 'fat', build: 1.02, skin: 0xffe0c4, hair: 0x6b4a2e,
    hairStyle: 'straight', beard: true,
    bio: 'Oso de Bucarachester: abraza la curva y no suelta el acelerador.',
  }),
  squadRider('luchinbolanos', 'Luchin Bolanos', 'amarillo', {
    size: 'small', bodyType: 'thin', build: 1.02, skin: 0x2f1c14, hair: 0x0b0a09,
    hairStyle: 'bald',
    bio: 'Luchín es puro nervio: pasa pegado al tráfico como si nada.',
  }),
  squadRider('gabrielcholillo', 'Gabriel Cholillo', 'amarillo', {
    size: 'normal', bodyType: 'normal', build: 1.0, skin: 0xb57a52, hair: 0x24170f,
    hairStyle: 'receding', beard: true,
    bio: 'El Cholillo corre fino y golpea con la precisión de un reloj.',
  }),
  squadRider('yolarayo', 'Yola Rayo', 'amarillo', {
    gender: 'female', size: 'small', bodyType: 'thin', build: 0.96, skin: 0x8a5738,
    hair: 0x1a120e, hairStyle: 'bun',
    bio: 'Yola Rayo: literalmente un rayo amarillo sobre ruedas.',
  }),
  // Rosadas Paisa Fe
  squadRider('benitocamelo', 'Benito Camelo', 'rosa', {
    size: 'small', bodyType: 'thin', build: 0.96, skin: 0xffead4, hair: 0x3a2416,
    hairStyle: 'straight', beard: false,
    bio: 'Benito Camelo llega con hambre de podio y una sonrisa tramposa.',
  }),
  squadRider('robertgalarga', 'Robert Galarga', 'rosa', {
    size: 'big', bodyType: 'fat', build: 1.04, skin: 0x3c2318, hair: 0x100c0a,
    hairStyle: 'afro', mustache: true,
    bio: 'Galarga es pesado como bolsa de arena y empuja con todo.',
  }),
  squadRider('elsacapunta', 'Elsa Capunta', 'rosa', {
    gender: 'female', size: 'big', bodyType: 'fat', build: 0.95, skin: 0xd9a077,
    hair: 0x1a120e, hairStyle: 'long',
    bio: 'La jefa de las Paisa Fe: frena tarde y acelera temprano.',
  }),
  squadRider('yositokotukuka', 'Yositoko Tukuka', 'rosa', {
    gender: 'female', size: 'normal', bodyType: 'normal', build: 1.0, skin: 0x3a2418,
    hair: 0x0d0b0a, hairStyle: 'bun',
    bio: 'Yositoko sabe esperar el momento y aparecer en la última curva.',
  }),
  squadRider('ailentejas', 'Ailen Tejas', 'rosa', {
    gender: 'female', size: 'small', bodyType: 'thin', build: 0.95, skin: 0xffe4cf,
    hair: 0x18110c, hairStyle: 'straight',
    bio: 'Ailen Tejas es liviana, rápida y difícil de alcanzar.',
  }),
  // Morados del Barrio
  squadRider('elbaginon', 'Elba Ginon', 'morado', {
    gender: 'female', size: 'small', bodyType: 'thin', build: 0.95, skin: 0x6b3f28,
    hair: 0x14100c, hairStyle: 'long',
    bio: 'Elba Ginon maneja con clase y no le regala nada a nadie.',
  }),
  squadRider('elviolao', 'Elvio Lao', 'morado', {
    size: 'normal', bodyType: 'normal', build: 1.0, skin: 0xc98d63, hair: 0x1a120e,
    hairStyle: 'receding', beard: true,
    bio: 'Elvio Lao es el cerebro del pelotón morado: calcula y ejecuta.',
  }),
  squadRider('kerrycopito', 'Kerry Copito', 'morado', {
    gender: 'female', size: 'small', bodyType: 'thin', build: 0.95, skin: 0xf7d2b2,
    hair: 0x24170f, hairStyle: 'straight',
    bio: 'Kerry Copito es pura agilidad: se cuela donde nadie cabe.',
  }),
  squadRider('zoilacerda', 'Zoila Cerda', 'morado', {
    gender: 'female', size: 'big', bodyType: 'fat', build: 1.02, skin: 0x3a2318,
    hair: 0x0d0b0a, hairStyle: 'afro',
    bio: 'Zoila Cerda aguanta lo que le tiren y responde con intereses.',
  }),
  squadRider('monicagalindo', 'Monica Galindo', 'morado', {
    gender: 'female', size: 'big', bodyType: 'fat', build: 1.02, skin: 0x5e3a24,
    hair: 0x2a1a12, hairStyle: 'bun',
    bio: 'Mónica Galindo es el ancla del equipo morado: firme y sin miedo.',
  }),
  // Dorados del Chocó
  squadRider('pacogerte', 'Paco Gerte', 'dorado', {
    size: 'big', bodyType: 'fat', build: 1.04, skin: 0x4b2d1d, hair: 0x0e0c0a,
    hairStyle: 'afro', mustache: true,
    bio: 'Paco Gerte, el dorado bravo del Chocó: pega fuerte y corre más.',
  }),
  squadRider('rosamelpito', 'Rosa Melpito', 'dorado', {
    gender: 'female', size: 'small', bodyType: 'thin', build: 0.95, skin: 0xd9a077,
    hair: 0x120e0c, hairStyle: 'long',
    bio: 'Rosa Melpito es esbelta, rápida y no perdona una recta.',
  }),
  squadRider('susanaoria', 'Susana Oria', 'dorado', {
    gender: 'female', size: 'normal', bodyType: 'normal', build: 1.0, skin: 0x8a5738,
    hair: 0x2a1a12, hairStyle: 'straight',
    bio: 'Susana Oria mantiene el ritmo y aparece cuando hay que aparecer.',
  }),
  squadRider('teodoroelano', 'Teodoro Elano', 'dorado', {
    size: 'small', bodyType: 'thin', build: 0.96, skin: 0x3a2418, hair: 0x0d0b0a,
    hairStyle: 'bald', beard: true,
    bio: 'Teodoro Elano corre como alma que lleva el diablo.',
  }),
  squadRider('rosamelcacho', 'Rosa Melcacho', 'dorado', {
    gender: 'female', size: 'big', bodyType: 'fat', build: 1.02, skin: 0xc98d63,
    hair: 0x18110c, hairStyle: 'bun',
    bio: 'Rosa Melcacho es el tanque dorado: empuja y deja huella.',
  }),
  // Naranjas Callejeras
  squadRider('almamarcelagozo', 'Alma Marcela Gozo', 'naranja', {
    gender: 'female', size: 'normal', bodyType: 'normal', build: 1.0, skin: 0x5a3521,
    hair: 0x0e0c0a, hairStyle: 'bun',
    bio: 'Alma Marcela Gozo le pone sazón a cada curva.',
  }),
  squadRider('emamariarico', 'Ema Maria Rico', 'naranja', {
    gender: 'female', size: 'small', bodyType: 'thin', build: 0.95, skin: 0x342017,
    hair: 0x0c0a09, hairStyle: 'long',
    bio: 'Ema María Rico es chiquita pero deja a todos atrás.',
  }),
  squadRider('analisamelano', 'Ana Lisa Melano', 'naranja', {
    gender: 'female', size: 'normal', bodyType: 'normal', build: 1.0, skin: 0xf7d2b2,
    hair: 0x2a1a12, hairStyle: 'straight',
    bio: 'Ana Lisa Melano analiza la pista y ataca en el momento justo.',
  }),
  squadRider('cesarnoso', 'Cesar Noso', 'naranja', {
    size: 'big', bodyType: 'fat', build: 1.04, skin: 0x5a3521, hair: 0x1a120e,
    hairStyle: 'afro', mustache: true,
    bio: 'César Noso es el peso pesado naranja: aguanta y responde.',
  }),
  squadRider('deboramelo', 'Debora Melo', 'naranja', {
    gender: 'female', size: 'big', bodyType: 'fat', build: 1.02, skin: 0x5e3a24,
    hair: 0x120e0c, hairStyle: 'bun',
    bio: 'Débora Melo cierra el paso y defiende su carril con uñas y dientes.',
  }),
  // El personaje más pintoresco del barrio: alto, flaco, afro y muelón.
  rider({
    id: 'espantavirgen', name: 'NEGRO ESPANTA LA VIRGEN', full: 'Negro Espanta La Virgen',
    gender: 'male', team: 'ROJOS ABERICANOS', size: 'tall', bodyType: 'thin', build: 0.95,
    skin: 0x2c1b12, hair: 0x0b0908, hairStyle: 'afro', bigTeeth: true, camisilla: true,
    shirt: 0xf2efe4, shorts: 0x20242e, socks: 0xf4f4f4, shoe: 0x23262e,
    accent: 0x38e8ff, bikeColor: 0x1e293b, bikeAccent: 0x38e8ff, bikeModel: 'naked_blue', bikeStyle: 'sport',
    bio: 'Alto, flaco, afro y con un muelón gigante: sale en camisilla y espanta a todos al pasar.',
  }),
];

export const COP_CFG = rider({
  id: 'tomba', name: 'LA TOMBA', full: 'La Tomba', gender: 'male', size: 'normal',
  bodyType: 'normal', build: 1.0, skin: 0xc98d63, hair: 0x18120d, hairStyle: 'short',
  shirt: 0x1b2a4a, shorts: 0x0f172a, accent: 0x9fe7ff, bikeColor: 0x1b2a4a,
  bikeAccent: 0x9fe7ff, bikeStyle: 'touring',
  bio: 'La patrulla del barrio. Si te ve la cara, te persigue.',
});

export const ROUTES = [
  {
    id: 'mercayork', name: 'MERCAYORK', full: 'MERCAYORK', sub: 'Autopista capitalina',
    desc: 'Tráfico pesado, avisos luminosos y olor a frito. Ideal para abrir camino.',
    length: 44100, lanes: 4, roadHalf: 8.8,
    curve: { a1: 10, f1: 0.0042, a2: 4, f2: 0.011 },
    sky: { top: 0x18234f, bottom: 0xff8a4c, fog: 0xf09a6a, fogNear: 80, fogFar: 420 },
    ground: 0x4b4038, shoulder: 0x6b5a46, road: 0x2b2d33, weather: 'sunset',
    traffic: 13, scenery: 'city', rain: false, night: false,
  },
  {
    id: 'palogrande', name: 'PALO GRANDE', full: 'PALO GRANDE', sub: 'La carretera del palo',
    desc: 'Curvas entre árboles gigantes y polvo del camino viejo.',
    length: 50400, lanes: 4, roadHalf: 8.6,
    curve: { a1: 16, f1: 0.0055, a2: 6, f2: 0.013 },
    sky: { top: 0x1877d2, bottom: 0xbfe8ff, fog: 0xd7eef7, fogNear: 90, fogFar: 460 },
    ground: 0x4e7a3a, shoulder: 0x9a7b52, road: 0x30333a, weather: 'day',
    traffic: 9, scenery: 'country', rain: false, night: false,
  },
  {
    id: 'elchochal', name: 'EL CHOCHAL', full: 'EL CHOCHAL', sub: 'Noche entre montañas',
    desc: 'Oscuridad, neblina y curva traicionera. Las luces son tu única amiga.',
    length: 52500, lanes: 4, roadHalf: 8.2,
    curve: { a1: 20, f1: 0.0062, a2: 8, f2: 0.0145 },
    sky: { top: 0x03040e, bottom: 0x1a2548, fog: 0x0b1228, fogNear: 45, fogFar: 260 },
    ground: 0x1c2b25, shoulder: 0x3b4a3e, road: 0x23262c, weather: 'night',
    traffic: 8, scenery: 'mountain', rain: false, night: true,
  },
  {
    id: 'pichinguillo', name: 'PICHINGUILLO', full: 'PICHINGUILLO', sub: 'Lluvia junto al río',
    desc: 'Asfalto mojado, palmas y pescao frito. Cuidado con derrapar.',
    length: 40950, lanes: 4, roadHalf: 8.4,
    curve: { a1: 14, f1: 0.005, a2: 5, f2: 0.012 },
    sky: { top: 0x27405c, bottom: 0x9ab4c4, fog: 0x8aa0ad, fogNear: 55, fogFar: 330 },
    ground: 0x35584a, shoulder: 0x6d7463, road: 0x25292e, weather: 'rain',
    traffic: 10, scenery: 'river', rain: true, night: false,
  },
  {
    id: 'popayork', name: 'POPAYORK', full: 'POPAYORK', sub: 'La ciudad blanca y pan de bono',
    desc: 'Centro histórico de fachadas blancas, calles amplias y olor a pan recién hecho.',
    length: 48300, lanes: 4, roadHalf: 8.7,
    curve: { a1: 12, f1: 0.0048, a2: 5, f2: 0.0125 },
    sky: { top: 0x1a72c8, bottom: 0xeaf7ff, fog: 0xe2f2fb, fogNear: 90, fogFar: 470 },
    ground: 0x746b5f, shoulder: 0xa39882, road: 0x2e323a, weather: 'day',
    traffic: 12, scenery: 'city', rain: false, night: false,
    cityPalette: [0xf4f1e8, 0xe7e2d5, 0xf8f8f5, 0xdfe6ec, 0xf0e7d8, 0xd7dee6],
  },
  {
    id: 'caucanistan', name: 'CAUCANISTAN', full: 'CAUCANISTAN', sub: 'Corazón de montaña',
    desc: 'Carretera de montaña entre bosques verdes y curvas cerradas de pura cordillera.',
    length: 53550, lanes: 4, roadHalf: 8.1,
    curve: { a1: 18, f1: 0.0058, a2: 7, f2: 0.0138 },
    sky: { top: 0x176bb0, bottom: 0xd4efff, fog: 0xcfe8f3, fogNear: 80, fogFar: 420 },
    ground: 0x385a3d, shoulder: 0x7a7057, road: 0x2d3138, weather: 'day',
    traffic: 8, scenery: 'mountain', rain: false, night: false,
    leafColor: 0x1f4d2c, mountainColor: 0x476867,
  },
  {
    id: 'guatarilla', name: 'GUATARILLA', full: 'GUATARILLA', sub: 'Fiestas de mi pueblo',
    desc: 'Calles de pueblo engalanadas con banderines de fiesta, calor y mucho color.',
    length: 43050, lanes: 4, roadHalf: 8.5,
    curve: { a1: 13, f1: 0.0052, a2: 5, f2: 0.0128 },
    sky: { top: 0x263a72, bottom: 0xffad6b, fog: 0xf4a676, fogNear: 75, fogFar: 410 },
    ground: 0x5d7a3b, shoulder: 0x9a7b52, road: 0x2f3038, weather: 'sunset',
    traffic: 9, scenery: 'country', rain: false, night: false,
    leafColor: 0x2f9f55, festival: true,
  },
  {
    id: 'tuquerres', name: 'TUQUERRES', full: 'TUQUERRES', sub: 'Tierra de volcanes y nevado',
    desc: 'Aire frío, montañas con nieve en la cima y curvas largas rumbo al páramo.',
    length: 55020, lanes: 4, roadHalf: 8.0,
    curve: { a1: 21, f1: 0.006, a2: 8, f2: 0.0142 },
    sky: { top: 0x236aa8, bottom: 0xe9f5ff, fog: 0xd8ecf8, fogNear: 70, fogFar: 420 },
    ground: 0x466247, shoulder: 0x7c7a70, road: 0x2a2e36, weather: 'day',
    traffic: 7, scenery: 'mountain', rain: false, night: false,
    leafColor: 0x1c3a28, mountainColor: 0x5b7488, snowCaps: true,
  },
];

export const CUP_ROUTES = ['mercayork', 'palogrande', 'pichinguillo', 'elchochal'];
export const CUP_POINTS = [10, 7, 5, 3, 2, 1];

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
  extintor: {
    id: 'extintor', name: 'Extintor', icon: '🧯', damage: 8, reach: 4.2, cooldown: 1.05,
    uses: 3, hitSound: 'spray', knock: 0.6, area: true, slow: 2.2,
  },
  silla: {
    id: 'silla', name: 'Silla', icon: '🪑', damage: 30, reach: 2.35, cooldown: 0.68,
    uses: 2, hitSound: 'chair', knock: 1.55,
  },
  taser: {
    id: 'taser', name: 'Taser', icon: '⚡', damage: 12, reach: 2.6, cooldown: 0.85,
    uses: 2, hitSound: 'zap', knock: 0.5, stun: 1.35,
  },
  mortadela: {
    id: 'mortadela', name: 'Mortadela Voladora', icon: '🥓', damage: 16, reach: 3.1, cooldown: 0.5,
    uses: 3, hitSound: 'slap', knock: 0.8,
  },
  ladrillo: {
    id: 'ladrillo', name: 'Ladrillo', icon: '🧱', damage: 38, reach: 2.0, cooldown: 0.9,
    uses: 1, hitSound: 'brick', knock: 1.9,
  },
  pescado: {
    id: 'pescado', name: 'Pescado', icon: '🐟', damage: 15, reach: 2.35, cooldown: 0.42,
    uses: 5, hitSound: 'fish', knock: 0.7, slow: 1.8,
  },
  sarten: {
    id: 'sarten', name: 'Sartén', icon: '🍳', damage: 26, reach: 2.2, cooldown: 0.55,
    uses: 4, hitSound: 'pan', knock: 1.25,
  },
  manguera: {
    id: 'manguera', name: 'Manguera', icon: '🚿', damage: 5, reach: 4.0, cooldown: 1.0,
    uses: 3, hitSound: 'hose', knock: 0.5, area: true, slow: 2.4,
  },
  rastrillo: {
    id: 'rastrillo', name: 'Rastrillo', icon: '🧹', damage: 14, reach: 2.5, cooldown: 0.55,
    uses: 4, hitSound: 'rake', knock: 0.8, slow: 1.6,
  },
  bolillo: {
    id: 'bolillo', name: 'Bolillo de Tombo', icon: '🥖', damage: 14, reach: 2.5, cooldown: 0.36,
    uses: 6, hitSound: 'baton', knock: 0.75,
  },
  globo: {
    id: 'globo', name: 'Globo de Agua', icon: '🎈', damage: 6, reach: 4.2, cooldown: 0.95,
    uses: 2, hitSound: 'splash', knock: 0.9, area: true, slow: 2.6,
  },
  bomba: {
    id: 'bomba', name: 'Bomba de Humo', icon: '💣', damage: 5, reach: 4.5, cooldown: 1.15,
    uses: 2, hitSound: 'smoke', knock: 0.6, area: true, stun: 1.2,
  },
  platano: {
    id: 'platano', name: 'Cáscara de Plátano', icon: '🍌', damage: 10, reach: 2.1, cooldown: 0.45,
    uses: 3, hitSound: 'slap', knock: 0.6, slow: 2.2,
  },
  cruceta: {
    id: 'cruceta', name: 'Cruceta', icon: '🛠️', damage: 30, reach: 2.55, cooldown: 0.68,
    uses: 3, hitSound: 'wrench', knock: 1.45,
  },
};

export const PICKUP_POOL = [
  ['palo', 11], ['cadena', 8], ['martillo', 6], ['chancla', 9],
  ['pepino', 8], ['casco', 8], ['bocina', 5], ['pavo', 8],
  ['extintor', 7], ['silla', 6], ['taser', 4], ['mortadela', 7],
  ['ladrillo', 4], ['pescado', 7], ['sarten', 5], ['manguera', 6],
  ['rastrillo', 6], ['bolillo', 8], ['globo', 5], ['bomba', 4], ['platano', 7], ['cruceta', 6],
];

export const SPONSORS = [
  { name: 'MECHAS EL OTRO', sub: 'CON EL PATROCINIO DE', line: 'Con el patrocinio de Mechas el Otro.' },
  { name: 'LÁCTEOS BARMELAS', sub: 'PRUEBA EL MEJOR QUESO BARMELAS', line: 'Lácteos Barmelas: prueba el mejor queso Barmelas.' },
  { name: 'MASMELOS JALO', sub: 'DULCE COMO EL BARRIO', line: 'Masmelos Jalo.' },
  { name: 'AREPA NOCHAS', sub: 'AREPAS PARA TODA LA CARRERA', line: 'Arepa Nochas.' },
  { name: 'PANADERÍA LA OCHO', sub: 'LOS MEJORES PAN OCHOS DE LA CIUDAD', line: 'Panadería la Ocho: los mejores pan ochos de la ciudad.' },
];

export const CRUCETA_PICKUP_LINES = [
  '¿Quién sería el hijueputa para meterle esta cruceta por el culo?',
  '¡Cuidado, le meten esa cruceta en el Ortencio!',
  '¡Cuidado, le dañan el sin esquinas con esa cruceta!',
  '¡{p} te va a meter la cruceta por el Anastasio!',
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
  ['Q / E', 'Golpear (mantener = demoledor)'],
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
  nitro: {
    id: 'nitro', name: 'NITRO', icon: '🔥',
    desc: 'El nitro rinde más: gasta menos y recarga más rápido.',
    effect: (lv) => `+${lv * 12}% RECARGA · -${lv * 5}% GASTO`,
  },
};

export const NEON_OPTIONS = [
  { id: 'off', label: 'OFF', color: null },
  { id: 'cyan', label: 'CIAN', color: 0x38e8ff },
  { id: 'red', label: 'ROJO', color: 0xff4b42 },
  { id: 'green', label: 'VERDE', color: 0x49e37a },
  { id: 'purple', label: 'VIOLETA', color: 0xb06bff },
  { id: 'gold', label: 'ORO', color: 0xffd23f },
  { id: 'pink', label: 'ROSA', color: 0xff5bd0 },
];
export const NEON_BY_ID = Object.fromEntries(NEON_OPTIONS.map((n) => [n.id, n]));

export const PLAYER_STYLES = {
  balanced: {
    id: 'balanced', name: 'EQUILIBRADO', short: 'EQUIL', icon: '⚖️', color: '#ffd23f',
    desc: 'Sin bonus ni penalización: el estilo clásico del barrio.',
    bonus: 'BASE',
  },
  speed: {
    id: 'speed', name: 'VELOCISTA', short: 'VELOZ', icon: '💨', color: '#38e8ff',
    desc: '+15% de recarga de nitro y +5% de velocidad punta cuando usás nitro.',
    bonus: 'NITRO +15% · PUNTA +5%',
  },
  brawler: {
    id: 'brawler', name: 'MATÓN', short: 'MATÓN', icon: '👊', color: '#ff6b5a',
    desc: '+12% de daño con puños y armas, +8% de aguante y -8% de daño recibido.',
    bonus: 'DAÑO +12% · AGUANTE +8%',
  },
  acrobat: {
    id: 'acrobat', name: 'ACRÓBATA', short: 'ACRO', icon: '🛫', color: '#8df2aa',
    desc: '+15% de altura en rampas, +25% de nitro al aterrizar y más control en el aire.',
    bonus: 'SALTOS +15% · AIRE +CONTROL',
  },
};

export const STORAGE_KEY = 'motor_tolo_save_v1';
