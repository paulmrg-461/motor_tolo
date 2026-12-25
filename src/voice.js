// ============================================================
//  Comentarista de voz en español:
//  1) Web Speech API / TTS nativo de Android
//  2) Respaldo interno con meSpeak/eSpeak si el sistema no tiene voces
// ============================================================
import meSpeak from 'mespeak';
import msConfig from 'mespeak/src/mespeak_config.json';
import esLA from 'mespeak/voices/es-la.json';
import { CRUCETA_PICKUP_LINES } from './const.js';

const POSSESSION_LINES = [
  '¡{p} tiene las bolas!',
  '¡{p} tiene la bola atras!',
  'Veris, {p}!',
  '¡La tiene {p}!',
  '¡{p} la pide!',
  '¡{p} quiere que se la metan!',
  '¡{p} quiere que se la metan adelante!',
  '¡{p} la quiere por atras!',
  '¡Ahí va {p}!',
  '¡Ahí va la ultima hembra!',
];

const PICKUP_LINES = [
  '¡{p} agarramela ver Gabriel {i}!',
  '¡{p} tocamela ver Gabriel {i}!',
  '¡{p} metemela ver Gabriel {i}!',
  '¡{i} para {p}!',
  '¡{i} pal pendejo de {p}!',
  '¡{p} se arma con {i}!',
  '¡{p} pilas que tiene {i}!',
  '¡{p} listo para matar cristianos con {i}!',
];

const BOCINA_PICKUP_LINES = [
  '¡A {p} se le entra el agua por el patio!',
  '¡A {p} le gusta que le empujen los frijoles!',
  '¡A {p} le florecen el Ortega!',
  '¡{p} se mea del susto con la bocina!',
  '¡{p} es más blando que arepa mojada!',
];

const CASCO_PICKUP_LINES = [
  'Saca las panochas, saca las panochas',
];

const PEPINO_PICKUP_LINES = [
  '¡Cuidado con ese pepino porque peligra el ortencio!',
  '¡Cuidado con ese pepino porque peligra el ortega!',
  '¡Cuidado con ese pepino porque peligra el Anuel doble A!',
  '¡Ese pepino se lo van a poner en el ortencio!',
];

const PALO_PICKUP_LINES = [
  '¡Cuidado con {p}, les va a meter el palo por el hojuelas!',
  '¡{p} les va a incrustar el palo largo por el anuel doble a!',
  '¡Cuidado y les meten el palo por el Ortencio!',
];

const PAVO_PICKUP_LINES = [
  '¡Mamá, esta presa!',
  '¡Mamá, la presa!',
  '¡Llegó el pavo!',
  '¡Mamá me lo dijo una vez!',
  '¡Melin y Melame son 2 hermanitos! ¡Melin es el grande y Melame el chiquito!',
];

const KILL_LINES = [
  '¡{k} mandó al hospital a {p}!',
  '¡{p} no se levanta más!',
  '¡{k} Le rompieron el anuel doble a!',
  '¡{k} Le quebraron el Ortencio!',
  '¡{k} Le quebraron el sin esquinas!',
  '¡{k} Le quebraron el anormal!',
  '¡{k} se chumó a {p}!',
];

const BIRD_LINES = [
  '¡Se metió el Pájaro Quema Maíz!',
  '¡Se metió el pájaro que mea garras!',
  '¡Se metió el pájaro que mea brasas!',
  '¡Se metió el pájaro que mea corrales!',
  '¡Se metió el pájaro con suelas!',
];

const STREAKER_LINES = [
  '¡Se metió un cristiano a la cancha!',
  '¡Un care caballo! ¡Agárrenlo!',
  '¡La hinchada se volvió loca loca, medio GAY!',
  '¡Se metio un man viringo y se le ve el ortencio!',
  '¡Se metio un pendejo en tanga!',
  '¡Un hombre desnudo en la cancha, metanle el bolillo por el ortega!',
];

const ABUELA_STREAKER_LINES = [
  '¡Se metió la abuela con la chancla!',
  '¡Abuela, no me pegue con la chancla!',
  '¡La abuela Melano se metió a la cancha!',
  '¡Cuidado con la chancla de la abuela!',
  '¡Hasta la abuela se armó la fiesta!',
];

const VENUE_LINES = {
  mercayork: '¡MercaYork, la capital del rebusque!',
  popayork: '¡PopaYork, ciudad blanca y pan de bono!',
  caucanistan: '¡Caucanistan, tierra de montañas y casas de colores!',
  guatarilla: '¡Guatarilla, fiestas de mi pueblo!',
  tuquerres: '¡Tuquerres, tierra de volcanes y nevado!',
  pichinguillo: '¡Pichinguillo, pescao frito junto al río!',
  elchochal: '¡El Chochal, finca y gol entre guaduales!',
};

const NURSE_LINES = [
  '¡Si como camina picha, qué dicha pa mi salchicha!',
  '¡Uy, qué curvas y yo sin frenos!',
  '¡Qué delicia para que me azucare el churro!',
  '¡Qué rico el burro!',
  '¡Quisiera ser baldosa para verte esa babosa!',
  '¡Qué delicia profesor, qué delicia!',
  '¡Está más buena que una quincena de un magistrado!',
];

const DRAFT_LINES = [
  '¡Agarró el rebufo, cuidado que sale disparado!',
  '¡Se pegó atrás, está tomando rebufo!',
  '¡Rebufo callejero, allá va el cohete!',
  '¡Va en la cola del rival, puro rebufo!',
];

const COP_LINES = [
  '¡Agárrenlo que se nos escapa!',
  '¡Pará ahí, motorizado!',
  '¡La tomba no perdona, entrégate!',
  '¡Te vamos a llevar al calabozo!',
  '¡No corras más que ya te tenemos!',
  '¡Bajate de esa moto ya mismo!',
];

const COP_DOWN_LINES = [
  '¡Pilas que nos cayeron los Tomson!',
  '¡Duro con los aguacates!',
  '¡Tombos desgraciados infelices!',
  '¡Se cayó La Tomba! ¡Pilas que nos cayeron los Tomson!',
  '¡Duro con los aguacates, que cayó la tomba!',
  '¡Tombos desgraciados infelices, se les acabó la fiesta!',
];

const COP_HIT_LINES = [
  '¡Al tombo le metieron el {o} por el ortega!',
  '¡Al tombo le desfrangullaron el ortencio!',
  '¡Metele el {o} por el Ortega al tombo!',
  '¡Dale al tombo por el Anuel doble A!',
  '¡Al tombo le metieron el {o} por el ortencio!',
  '¡Metele el {o} por el ortega, tombo desgraciado!',
  '¡Dale al tombo por el Anuel doble A con el {o}!',
  '¡Al tombo le desfrangullaron el ortencio con el {o}!',
  '¡{k} le metió el {o} al tombo por el Ortega!',
];

const FAT_POSSESSION_LINES = [
  'No le encuentran el rotico del culo al gordo',
  'Maten a ese hijueputa',
];

const WING_CARRY_LINES = [
  'Por la orilla, por la orilla, que se recupere Portilla',
];

const GOAL_CARRY_LINES = [
  'Por el medio, por el medio que Portilla ya no tiene remedio',
];

const COUNTER_LINES = [
  '¡Contragolpe!',
  '¡Salida rápida, contragolpe!',
  '¡Ojo al contragolpe!',
  '¡Se viene el contragolpe callejero!',
  '¡Corran todos, que hay contragolpe!',
];

const PARED_LINES = [
  '¡Pared callejera!',
  '¡Toque y devolución, pared callejera!',
  '¡De primera, pared y a correr!',
  '¡Pared de barrio, se entienden de memoria!',
  '¡Tiki taka en el barrio, pared callejera!',
];

const MOMENTUM_LINES = [
  '¡{t} está en racha, cuidado con ellos!',
  '¡Se calentó la hinchada de {t}, están imparables!',
  '¡{t} anda inspirado, ojo con ellos!',
  '¡Cuidado que {t} está enchufado!',
  '¡{t} está que no para, están en llamas!',
];

const MOOD_LINES = {
  paliza: [
    '¡Esto ya es una paliza, alguien llame a la ambulancia!',
    '¡Agarrá una escoba que hay barrida!',
    '¡No hay derecho, están jugando con una mano atada!',
  ],
  empateAgonico: [
    '¡Empate agónico! ¡Se viene la locura!',
    '¡Lo empató en la recta final, esto se pone bueno!',
    '¡Se le fue la ventaja, ahora sí hay partido!',
  ],
  voltereta: [
    '¡Le dio vuelta al partido, esto es de locos!',
    '¡Remontada callejera! ¡Se vino abajo la tribuna!',
    '¡Se le dio vuelta la tortilla, hermano!',
  ],
};

const GOAL_TAUNTS = [
  '¡Manos de mantequilla!',
  '¡Se chumó hasta la pecueca!',
  '¡Le rebota una mortadela en las patas!',
  '¡Sácalo, marrano!',
  '¡Cristo Lolaver!',
  '¡Verdad de Cristo!',
  '¡Un diablo se cayó al agua!',
  '¡Messi Medio sin Chumar!',
  '¡Messi Medio sin Campurrear!',
  '¡Boris el Animal!',
  '¡Abelardo frente panela!',
  '¡Abelardo gonorrea, el pueblo no copea!',
  '¡Si Dios fuera negro mi compai!',
  '¡Ese gol lo hace hasta mi abuelita en chanclas!',
  '¡Hasta la abuela Melano mete ese gol!',
];

const LIGHTNING_LINES = [
  '¡Ay, mira ese rempalago!',
  '¡Le cayó un rempalago a {p} y lo dejó achichorronado!',
  '¡Pobre {p}, le cayó un rayo en las polainas!',
  '¡Al {p} le cayó un rempalago en el ortencio!',
  '¡Le cayó un rayo a {p} y quedó frito!',
  '¡Rayos y centellas, {p} se electrocutó!',
  '¡Ese rempalago dejó todo desfrangullao a {p}!',
  '¡Con ese rayo {p} quedó todo entelerido!',
  '¡Ese rempalago se chumó a {p}!',
  '¡Ese rempalago le rompió el ortencio a {p}!',
  '¡Ese rempalago le desportilló el ortencio a {p}!',
];

const CHANCLA_LINES = [
  '¡Es que uste le pega muy duro con esa chancla!',
  '¡Es que uste le pega muy duro con esa chancla!',
  '¡Uste le pega muy duro con esa chancla!',
  '¡Friifriii!',
];

const SAVE_LINES = [
  'Salvadota del {p}!',
  '¡{p} voló y la sacó!',
  '¡Manos de pajuelo, {p}!',
];

const LOW_HEALTH_LINES = [
  '¡Yo ya me chume, yo ya ni sé!',
  '¡Quedé todo desfrangullao, quedé angarillo!',
  '¡{p} está todo desfrangullao, entelerido!',
  '¡{p} está todo desfrangullao!',
  '¡{p} pobre animal!',
  '¡{p} le rompieron el ortencio!',
  '¡{p} le rompieron el rasca y huele!',
  '¡{p} le rompieron el sin esquinas!',
  '¡{p} le rompieron el anuel doble a!',
  '¡Ya parece que no puede más, {p} está todo desfrangullao!',
];

const HIT_LINES = [
  '¡Me desfrangullaste el Anuel doble A!',
  '¡Me mataste gonorrea!',
  '¡No me vas a dejar tan desfrangullao!',
  '¡Me florecieron el Anastasio!',
  '¡Me dejaste desfrangullao!',
  '¡Me desfrangullaste el sin esquinas!',
  '¡Ay bruta, me pegaste muy duro!',
  '¡Bruusco animal!',
  '¡Estúpida, me pegaste duro!',
  '¡Chooo niño, así tan brusco no!',
  '¡Chooo niño, estarís caliente!',
  '¡Me asombra tu yegüismo!',
  '¡Calvo infeliz!',
  '¡A {p} le gusta que le desfrangullen el Anastasio!',
  '¡Chupame la tortola, cómo le vas a pegar así tan feo!',
  '¡Le quebró el sin hueso!',
  '¡Me descalabraste el cerebelo!',
  '¡Quedé caminando con las BasHue!',
  '¡Me dejaste viringo!',
  '¡Le quebraron el tres narices!',
  '¡Casi le quiebran la venavarice!',
  '¡Ese muchacho patea con las 2 patas!',
  '¡A {p} le gusta de res y de cerdo!',
  '¡A {p} se le entra el aguita por el patio!',
  '¡{k} a {p} le resmello las natas!',
  '¡Casi lo deshueva!',
  '¡Le pegaron por atras!',
  '¡Le dieron por atras!',
  '¡Abelardo gonorrea!',
  '¡Chupame la tortola!',
  '¡Le pegó en las polainas!',
  '¡Se chumó hasta la pecueca!',
  '¡Sácalo, marrano!',
  '¡Feliz Navidad, inmundo animal!',
  '¡Bienvenido a la Patria Milagro!',
  '¡Casi le arranca el tres narices!',
  '¡Infeliz desgraciado animal!',
  '¡Tócámela ver Gabriel!',
  '¡Sácamela ver Gabriel!',
  '¡Pónemela ver Gabriel!',
  '¡Mostramela ver Gabriel!',
  '¡Métemela ver Gabriel!',
  '¡Ven a Mbappé y se hacen popó!',
  '¡Manos de mantequilla!',
  '¡Le rebota una mortadela en las patas!',
  '¡Cristo Lolaver!',
  '¡Verdad de Cristo!',
  '¡Un diablo se cayó al agua!',
  '¡En la cabeza no, caballo!',
  '¡Care caballo infeliz desgraciado animal!',
  '¡Veseputa!',
  '¡Le rompieron el sin esquinas!',
  '¡Le rompieron el ortencio!',
  '¡Le rompieron el ortega!',
  '¡Le florecieron el Ortencio a {p}!',
  '¡Le florecieron el Ortega!',
  '¡Le florecieron el rasca y huele!',
  '¡Le quebraron el rasca y huele!',
  '¡Le dieron por atrás!',
  '¡Messi Medio sin Chumar!',
  '¡Messi Medio sin Campurrear!',
  '¡Boris el Animal!',
  '¡Me voa matar, wiiii!',
  '¡La hermana Zulay se fue de culo padre!',
];

export class Commentator {
  constructor() {
    // En el APK usamos el TTS nativo de Android (WebView no siempre
    // implementa speechSynthesis). En navegador usamos Web Speech API.
    this.native = (typeof window !== 'undefined' && window.AndroidTTS) ? window.AndroidTTS : null;
    this.web = typeof window !== 'undefined'
      && 'speechSynthesis' in window
      && typeof window.SpeechSynthesisUtterance !== 'undefined';
    this.supported = !!this.native || this.web;
    this.muted = false;
    this.volume = 1;
    this.voice = null;
    this.queue = [];
    this.speaking = false;
    this.current = null;
    this.lastPossession = -99;
    this.lastMood = -99;
    this.lastMomentum = -99;
    this.lastPared = -99;
    this.lastCounter = -99;
    this.lastCarryWing = -99;
    this.lastCarryGoal = -99;
    this.lastCarryAny = -99;
    this.lastFatPossession = -99;
    this.lastCop = -99;
    this.lastCopDown = -99;
    this.lastCopHit = -99;
    this.lastCopHit = -99;
    this.lastDraft = -99;
    this.lastHit = -99;
    this.lastGoal = -99;
    this.lastLowHealth = -99;
    this.lastPickup = -99;
    this.lastKill = -99;
    this.lastSave = -99;
    this.lastStreaker = -99;
    this.lastBird = -99;
    this.lastLightning = -99;
    this.lastDribble = -99;
    this.lastNurse = -99;
    this.lastRaceStart = -99;
    this.lastFinish = -99;
    this.lastVenue = '';
    this._nurseDeck = [];
    this._watchdog = null;
    this._voiceRetry = null;
    this._voicePolls = 0;
    this.voiceCount = 0;
    this.hasSpanishVoice = false;
    this.preferredVoice = '';
    this.onSay = null;
    this._ttsFailures = 0;
    this.meSpeak = null;
    this.meSpeakReady = false;
    this._meSpeakTried = false;
    if (this.web) {
      this._loadVoices();
      try {
        window.speechSynthesis.onvoiceschanged = () => this._loadVoices();
        if (window.speechSynthesis.addEventListener) {
          window.speechSynthesis.addEventListener('voiceschanged', () => this._loadVoices());
        }
      } catch (e) { /* algunos navegadores no lo permiten */ }
      this._voiceRetry = setInterval(() => {
        this._voicePolls++;
        this._loadVoices();
        if (this.voiceCount > 0 || this._voicePolls > 12) {
          clearInterval(this._voiceRetry);
          this._voiceRetry = null;
        }
      }, 500);
    }
  }

  _loadVoices() {
    if (!this.web) return;
    let voices = [];
    try {
      voices = window.speechSynthesis.getVoices() || [];
    } catch (e) {
      return;
    }
    this.voiceCount = voices.length;
    if (!voices.length) {
      this.voice = null;
      this.hasSpanishVoice = false;
      return;
    }
    const norm = (v) => String(v || '').toLowerCase().replace(/_/g, '-');
    const isSpanish = (v) => /^es([-]|$)/.test(norm(v.lang))
      || /(spanish|español|espanol|castellano)/.test(norm(v.name));
    const spanish = voices.filter(isSpanish);
    if (!spanish.length) {
      // En Windows/Electron a veces solo aparecen voces en inglés aunque el
      // sistema tenga español instalado. Nunca leemos español con voz inglesa:
      // mejor usamos la voz interna es-LA (meSpeak), que siempre es español.
      this.voice = null;
      this.hasSpanishVoice = false;
      return;
    }
    const rank = (v) => {
      const lang = norm(v.lang);
      const name = norm(v.name);
      let score = 0;
      if (/^es-(mx|us|419)([-]|$)/.test(lang)) score += 100;
      else if (/^es-(co|ar|cl|pe|ve|ec|gt|cr|pa|do|pr|uy|py|bo|ni|sv|hn)([-]|$)/.test(lang)) score += 85;
      else if (/^es([-]|$)/.test(lang)) score += 60;
      if (/(jorge|diego|raul|raúl|pablo|miguel|carlos|enrique|jesus|jesús|hombre|male)/.test(name)) score += 30;
      if (/(sabina|helena|laura|monica|mónica|paulina|female|mujer)/.test(name)) score += 5;
      if (/(natural|neural)/.test(name)) score += 8;
      if (/desktop/.test(name)) score += 4;
      return score;
    };
    spanish.sort((a, b) => rank(b) - rank(a));
    const pref = this.preferredVoice ? spanish.find((v) => v.name === this.preferredVoice) : null;
    this.voice = pref || spanish[0];
    this.hasSpanishVoice = true;
  }

  _spanishVoices() {
    if (!this.web) return [];
    let voices = [];
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { return []; }
    const norm = (v) => String(v || '').toLowerCase().replace(/_/g, '-');
    const rank = (v) => {
      const lang = norm(v.lang);
      const name = norm(v.name);
      let sc = 0;
      if (/^es-(mx|us|419)([-]|$)/.test(lang)) sc += 100;
      else if (/^es-(co|ar|cl|pe|ve|ec|gt|cr|pa|do|pr|uy|py|bo|ni|sv|hn)([-]|$)/.test(lang)) sc += 85;
      else if (/^es([-]|$)/.test(lang)) sc += 60;
      if (/(jorge|diego|raul|raúl|pablo|miguel|carlos|enrique|jesus|jesús|hombre|male)/.test(name)) sc += 30;
      if (/(natural|neural)/.test(name)) sc += 8;
      return sc;
    };
    return voices
      .filter((v) => /^es([-]|$)/.test(norm(v.lang)) || /(spanish|español|espanol|castellano)/.test(norm(v.name)))
      .sort((a, b) => rank(b) - rank(a));
  }

  getSpanishVoices() {
    return this._spanishVoices().map((v) => ({ name: v.name, lang: v.lang || 'es' }));
  }

  setPreferredVoice(name) {
    this.preferredVoice = String(name || '');
    if (this.web) {
      this._loadVoices();
      if (this.preferredVoice && this.voice && this.voice.name !== this.preferredVoice) {
        const match = this._spanishVoices().find((v) => v.name === this.preferredVoice);
        if (match) this.voice = match;
      }
    }
    return true;
  }

  _initMeSpeak() {
    if (this._meSpeakTried) return this.meSpeakReady;
    this._meSpeakTried = true;
    try {
      meSpeak.loadConfig(msConfig);
      meSpeak.loadVoice(esLA);
      meSpeak.setDefaultVoice('es-la');
      this.meSpeak = meSpeak;
      this.meSpeakReady = true;
    } catch (e) {
      this.meSpeakReady = false;
    }
    return this.meSpeakReady;
  }

  _shouldFallback() {
    if (this.native) return false;
    if (this.web && this.hasSpanishVoice && this.voice && this._ttsFailures < 2) return false;
    return this._initMeSpeak();
  }

  getVoiceInfo() {
    let system = this.voiceCount;
    try { system = this.web ? (window.speechSynthesis.getVoices() || []).length : 0; } catch (e) { /* noop */ }
    const spanish = !this.native && this.hasSpanishVoice && !!this.voice;
    const fallback = (!this.native && !spanish) ? this._initMeSpeak() : false;
    return {
      native: !!this.native,
      web: !!this.web,
      system,
      spanish,
      voice: spanish ? this.voice.name : null,
      lang: spanish ? this.voice.lang : null,
      fallback,
    };
  }

  // Desbloquea la voz dentro de un gesto del usuario (inicio de partida).
  prime() {
    if (this.native) {
      try { this.native.prime(); } catch (e) { /* noop */ }
      return;
    }
    if (this._shouldFallback()) {
      try {
        // Desbloquea el AudioContext interno de meSpeak dentro del gesto.
        this.meSpeak.speak(' ', { voice: 'es-la', volume: 0.01, speed: 160, pitch: 45 });
      } catch (e) { /* noop */ }
      return;
    }
    if (!this.web) return;
    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      const u = new window.SpeechSynthesisUtterance(' ');
      u.lang = this.voice?.lang || 'es-419';
      u.volume = 0.01;
      u.rate = 2;
      window.speechSynthesis.speak(u);
    } catch (e) { /* sin voz, no pasa nada */ }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v) || 0));
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.muted) this.cancel();
  }

  cancel() {
    this.queue.length = 0;
    this.speaking = false;
    this.current = null;
    if (this._watchdog) {
      clearTimeout(this._watchdog);
      this._watchdog = null;
    }
    if (this.native) {
      try { this.native.stop(); } catch (e) { /* noop */ }
      return;
    }
    if (this.web) {
      try { window.speechSynthesis.cancel(); } catch (e) { /* noop */ }
    }
    if (this.meSpeak) {
      try { this.meSpeak.resetQueue(); } catch (e) { /* noop */ }
    }
  }

  reset() {
    this.queue.length = 0;
    // No cortamos el "prime" del gesto de inicio; sí una frase vieja.
    if (this.speaking) this.cancel();
    if (this.native) {
      try { this.native.stop(); } catch (e) { /* noop */ }
    }
    this.lastPossession = -99;
    this.lastMood = -99;
    this.lastMomentum = -99;
    this.lastPared = -99;
    this.lastCounter = -99;
    this.lastCarryWing = -99;
    this.lastCarryGoal = -99;
    this.lastCarryAny = -99;
    this.lastFatPossession = -99;
    this.lastCop = -99;
    this.lastCopDown = -99;
    this.lastCopHit = -99;
    this.lastDraft = -99;
    this.lastHit = -99;
    this.lastGoal = -99;
    this.lastLowHealth = -99;
    this.lastPickup = -99;
    this.lastKill = -99;
    this.lastSave = -99;
    this.lastStreaker = -99;
    this.lastBird = -99;
    this.lastDribble = -99;
    this.lastNurse = -99;
    this.lastRaceStart = -99;
    this.lastFinish = -99;
    this.lastVenue = '';
  }

  _pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  say(text, opts = {}) {
    if (this.muted || !text) return false;
    if (this.web && !this.native && !this.hasSpanishVoice) this._loadVoices();
    if (typeof this.onSay === 'function') {
      try { this.onSay(text); } catch (e) { /* noop */ }
    }
    const {
      priority = 1, rate = 1.12, pitch = 0.82, volume = 0.95,
    } = opts;
    const finalVolume = Math.max(0, Math.min(1, volume * this.volume));
    // APK Android: TTS nativo, con cola y flush para los goles.
    if (this.native) {
      try {
        this.native.speak(text, rate, pitch, priority >= 3);
        return true;
      } catch (e) { /* si falla, probamos Web Speech */ }
    }
    if (!this.native && !this._shouldFallback() && !this.web) return false;
    // El gol manda: corta lo que esté diciendo.
    if (priority >= 3 && this.speaking) this.cancel();
    if (this.queue.length >= 3) {
      this.queue.sort((a, b) => a.priority - b.priority);
      this.queue.shift();
    }
    this.queue.push({ text, priority, rate, pitch, volume: finalVolume });
    this._pump();
    return true;
  }

  _pump() {
    if (this.muted || this.speaking || !this.queue.length) return;
    if (this._shouldFallback()) {
      const item = this.queue.shift();
      this._pumpMeSpeak(item);
      return;
    }
    if (!this.web) return;
    if (!this.voice) this._loadVoices();
    if (!this.hasSpanishVoice || !this.voice) {
      const item = this.queue.shift();
      if (item) this._pumpMeSpeak(item);
      return;
    }
    const item = this.queue.shift();
    const Utter = window.SpeechSynthesisUtterance;
    let u;
    try {
      u = new Utter(item.text);
    } catch (e) {
      return;
    }
    if (this.voice) u.voice = this.voice;
    u.lang = this.voice?.lang || 'es-419';
    try { if (window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e) { /* noop */ }
    u.rate = item.rate;
    u.pitch = item.pitch;
    u.volume = item.volume;
    this.current = u;
    this.speaking = true;

    const done = () => {
      if (this.current !== u) return;
      if (this._watchdog) {
        clearTimeout(this._watchdog);
        this._watchdog = null;
      }
      this.current = null;
      this.speaking = false;
      this._pump();
    };
    u.onend = done;
    u.onerror = () => {
      this._ttsFailures = (this._ttsFailures || 0) + 1;
      if (this._voicePolls <= 12) this._loadVoices();
      done();
    };
    // Por si el navegador nunca dispara onend.
    const ms = Math.max(1600, item.text.length * 135 + 1200);
    this._watchdog = setTimeout(done, ms);
    try {
      window.speechSynthesis.speak(u);
    } catch (e) {
      done();
    }
  }

  _pumpMeSpeak(item) {
    this.speaking = true;
    const done = () => {
      if (this._watchdog) {
        clearTimeout(this._watchdog);
        this._watchdog = null;
      }
      this.speaking = false;
      this._pump();
    };
    const ms = Math.max(2200, item.text.length * 135 + 1600);
    this._watchdog = setTimeout(() => {
      try { this.meSpeak.resetQueue(); } catch (e) { /* noop */ }
      done();
    }, ms);
    try {
      const opts = {
        voice: 'es-la',
        speed: Math.max(90, Math.min(260, Math.round(165 * (item.rate || 1)))),
        pitch: Math.max(20, Math.min(80, Math.round(55 * (item.pitch || 1)))),
        amplitude: 100,
        volume: Math.max(0, Math.min(1, item.volume)),
      };
      this.meSpeak.speak(item.text, opts, () => done());
    } catch (e) {
      try { this.meSpeak.resetQueue(); } catch (err) { /* noop */ }
      done();
    }
  }

  sponsor(line) {
    return this.say(line, { priority: 1, rate: 1.02, pitch: 0.84 });
  }

  fart(line) {
    return this.say(line, { priority: 3, rate: 1.04, pitch: 0.68 });
  }

  dog(line) {
    return this.say(line, { priority: 2, rate: 1.12, pitch: 0.76 });
  }

  possession(name, now) {
    if (now - this.lastPossession < 2.6) return false;
    const line = this._pick(POSSESSION_LINES).replace('{p}', name);
    const ok = this.say(line, { priority: 1, rate: 1.16, pitch: 0.9 });
    if (ok) this.lastPossession = now;
    return ok;
  }

  hit(now, itemType = null, name = null, attacker = null) {
    if (now - this.lastHit < 2.0) return false;
    const line = (itemType === 'chancla' ? this._pick(CHANCLA_LINES) : this._pick(HIT_LINES))
      .replace('{p}', name || 'ALGUIEN')
      .replace('{k}', attacker || 'ALGUIEN');
    const ok = this.say(line, { priority: 2, rate: 1.18, pitch: 0.78 });
    if (ok) this.lastHit = now;
    return ok;
  }

  pickup(name, item, now, type = null) {
    const special = type === 'pepino';
    const palo = type === 'palo';
    const pavo = type === 'pavo';
    const bocina = type === 'bocina';
    const casco = type === 'casco';
    const cruceta = type === 'cruceta';
    if (!special && !palo && !pavo && !bocina && !casco && !cruceta && now - this.lastPickup < 2.5) return false;
    const lines = cruceta ? CRUCETA_PICKUP_LINES
      : casco ? CASCO_PICKUP_LINES
      : bocina ? BOCINA_PICKUP_LINES
        : pavo ? PAVO_PICKUP_LINES
          : (palo ? PALO_PICKUP_LINES : (special ? PEPINO_PICKUP_LINES : PICKUP_LINES));
    const line = this._pick(lines)
      .replace('{p}', name)
      .replace('{i}', item);
    const ok = this.say(line, {
      priority: (special || palo || pavo || bocina || casco || cruceta) ? 2 : 1,
      rate: 1.12,
      pitch: special ? 0.78 : pavo ? 0.86 : palo ? 0.82 : bocina ? 0.8 : casco ? 0.84 : cruceta ? 0.8 : 0.86,
    });
    if (ok) this.lastPickup = now;
    return ok;
  }

  kill(victim, killer, now) {
    if (now - this.lastKill < 4.0) return false;
    const line = this._pick(KILL_LINES)
      .replace('{p}', victim)
      .replace('{k}', killer || 'La calle');
    const ok = this.say(line, { priority: 2, rate: 1.15, pitch: 0.8 });
    if (ok) this.lastKill = now;
    return ok;
  }

  save(name, now) {
    if (now - this.lastSave < 4.0) return false;
    const line = this._pick(SAVE_LINES).replace('{p}', name);
    const ok = this.say(line, { priority: 2, rate: 1.18, pitch: 0.9 });
    if (ok) this.lastSave = now;
    return ok;
  }

  bird(now) {
    if (now - this.lastBird < 6.0) return false;
    const ok = this.say(this._pick(BIRD_LINES), { priority: 2, rate: 1.12, pitch: 0.92 });
    if (ok) this.lastBird = now;
    return ok;
  }

  streaker(now, kind = 'pelado') {
    if (now - this.lastStreaker < 5.0) return false;
    const lines = kind === 'abuela' ? ABUELA_STREAKER_LINES : STREAKER_LINES;
    const ok = this.say(this._pick(lines), { priority: 2, rate: 1.12, pitch: kind === 'abuela' ? 0.78 : 0.9 });
    if (ok) this.lastStreaker = now;
    return ok;
  }

  venue(id) {
    const line = VENUE_LINES[id];
    if (!line || this.lastVenue === id) return false;
    const ok = this.say(line, { priority: 1, rate: 1.04, pitch: 0.84 });
    if (ok) this.lastVenue = id;
    return ok;
  }

  nurse(now) {
    if (now - this.lastNurse < 3.0) return null;
    if (!this._nurseDeck || !this._nurseDeck.length) {
      this._nurseDeck = NURSE_LINES.slice().sort(() => Math.random() - 0.5);
    }
    const line = this._nurseDeck.pop();
    const ok = this.say(line, { priority: 2, rate: 1.05, pitch: 0.72 });
    if (ok) this.lastNurse = now;
    return ok ? line : null;
  }

  lightning(name, now) {
    if (now - this.lastLightning < 1.2) return false;
    const line = this._pick(LIGHTNING_LINES).replace('{p}', name || 'ALGUIEN');
    const ok = this.say(line, { priority: 3, rate: 1.12, pitch: 0.74 });
    if (ok) this.lastLightning = now;
    return ok;
  }

  dribble(small, now) {
    if (now - this.lastDribble < 0.8) return false;
    const line = small ? '¡Olee Meloyito!' : '¡Oleee Meloyo!';
    const ok = this.say(line, { priority: 2, rate: 1.16, pitch: small ? 1.06 : 0.88 });
    if (ok) this.lastDribble = now;
    return ok;
  }

  lowHealth(name, now) {
    if (now - this.lastLowHealth < 6.0) return false;
    const line = this._pick(LOW_HEALTH_LINES).replace('{p}', name);
    const ok = this.say(line, { priority: 2, rate: 1.12, pitch: 0.76 });
    if (ok) this.lastLowHealth = now;
    return ok;
  }

  draft(now) {
    if (now - this.lastDraft < 5) return false;
    const ok = this.say(this._pick(DRAFT_LINES), { priority: 2, rate: 1.14, pitch: 0.86 });
    if (ok) this.lastDraft = now;
    return ok;
  }

  cop(now) {
    if (now - this.lastCop < 4.5) return false;
    const ok = this.say(this._pick(COP_LINES), { priority: 2, rate: 1.1, pitch: 0.76 });
    if (ok) this.lastCop = now;
    return ok;
  }

  copDown(now) {
    if (now - this.lastCopDown < 3.0) return false;
    const ok = this.say(this._pick(COP_DOWN_LINES), { priority: 3, rate: 1.12, pitch: 0.86 });
    if (ok) this.lastCopDown = now;
    return ok;
  }

  copHit(now, item = 'objeto', attacker = null) {
    if (now - this.lastCopHit < 1.7) return false;
    const line = this._pick(COP_HIT_LINES)
      .replace('{o}', item || 'objeto')
      .replace('{k}', attacker || 'alguien');
    const ok = this.say(line, { priority: 2, rate: 1.14, pitch: 0.82 });
    if (ok) this.lastCopHit = now;
    return ok;
  }

  fatPossession(now) {
    if (now - this.lastFatPossession < 8) return false;
    const ok = this.say(this._pick(FAT_POSSESSION_LINES), { priority: 2, rate: 1.1, pitch: 0.84 });
    if (ok) this.lastFatPossession = now;
    return ok;
  }

  carryWing(now) {
    if (now - this.lastCarryWing < 12 || now - this.lastCarryAny < 6) return false;
    const ok = this.say(this._pick(WING_CARRY_LINES), { priority: 2, rate: 1.16, pitch: 0.86 });
    if (ok) { this.lastCarryWing = now; this.lastCarryAny = now; }
    return ok;
  }

  carryGoal(now) {
    if (now - this.lastCarryGoal < 10 || now - this.lastCarryAny < 6) return false;
    const ok = this.say(this._pick(GOAL_CARRY_LINES), { priority: 2, rate: 1.14, pitch: 0.88 });
    if (ok) { this.lastCarryGoal = now; this.lastCarryAny = now; }
    return ok;
  }

  counter(now) {
    if (now - this.lastCounter < 4) return false;
    const ok = this.say(this._pick(COUNTER_LINES), { priority: 2, rate: 1.14, pitch: 0.9 });
    if (ok) this.lastCounter = now;
    return ok;
  }

  pared(now) {
    if (now - this.lastPared < 2.5) return false;
    const ok = this.say(this._pick(PARED_LINES), { priority: 2, rate: 1.12, pitch: 0.9 });
    if (ok) this.lastPared = now;
    return ok;
  }

  momentum(team, now) {
    if (now - this.lastMomentum < 7) return false;
    const line = this._pick(MOMENTUM_LINES).replace('{t}', team || 'EL BARRIO');
    const ok = this.say(line, { priority: 1, rate: 1.06, pitch: 0.88 });
    if (ok) this.lastMomentum = now;
    return ok;
  }

  mood(kind, now) {
    if (now - this.lastMood < 12) return false;
    const lines = MOOD_LINES[kind];
    if (!lines) return false;
    const ok = this.say(this._pick(lines), { priority: 2, rate: 1.1, pitch: 0.88 });
    if (ok) this.lastMood = now;
    return ok;
  }

  raceStart(now) {
    if (now - this.lastRaceStart < 2) return false;
    const lines = [
      '¡Se largó la carrera callejera, que nadie afloje!',
      '¡Arranquen esas motos, que se prendió el barrio!',
      '¡Abrance el que quiera llegar primero, aquí se pega y se corre!',
    ];
    const ok = this.say(this._pick(lines), { priority: 2, rate: 1.12, pitch: 0.84 });
    if (ok) this.lastRaceStart = now;
    return ok;
  }

  raceFinish(name, place, now) {
    if (now - this.lastFinish < 3) return false;
    const taunt = this._pick(GOAL_TAUNTS);
    const line = place === 1
      ? `¡${name} se llevó la carrera! ${taunt}`
      : `¡${name} cruzó la meta en el puesto ${place}! ${taunt}`;
    const ok = this.say(line, { priority: 3, rate: 1.04, pitch: 0.82 });
    if (ok) this.lastFinish = now;
    return ok;
  }

  goal(name, own, now, taunt = null) {
    if (now - this.lastGoal < 3) return false;
    const text = own
      ? `¡Gol en propia de ${name}!`
      : `¡Gooool de ${name}! ${taunt || this._pick(GOAL_TAUNTS)}`;
    const ok = this.say(text, { priority: 3, rate: 1.05, pitch: 0.8 });
    if (ok) this.lastGoal = now;
    return ok;
  }
}
