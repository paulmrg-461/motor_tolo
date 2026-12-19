// ============================================================
//  Pantalla dividida local (hasta 4 jugadores) para escritorio
//  Layouts normalizados en coordenadas CSS (origen arriba-izquierda).
// ============================================================
// Layouts precalculados y compartidos: se consultan en cada frame en
// pantalla dividida sin crear arrays/objetos nuevos.
const LAYOUTS = [
  [{ x: 0, y: 0, w: 1, h: 1 }],
  // Dos vistas apiladas: arriba P1, abajo P2 (horizonte ancho para carrera)
  [
    { x: 0, y: 0, w: 1, h: 0.5 },
    { x: 0, y: 0.5, w: 1, h: 0.5 },
  ],
  // Arriba P1 y P2 lado a lado; abajo P3 a lo ancho
  [
    { x: 0, y: 0, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0, w: 0.5, h: 0.5 },
    { x: 0, y: 0.5, w: 1, h: 0.5 },
  ],
  // 4 jugadores: grilla 2x2
  [
    { x: 0, y: 0, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0, w: 0.5, h: 0.5 },
    { x: 0, y: 0.5, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
  ],
];

export function getSplitLayout(count) {
  const n = Math.max(1, Math.min(4, Math.floor(Number(count) || 1)));
  return LAYOUTS[n - 1];
}

// Esquemas de teclado para multijugador local. Las teclas de P1 usan
// WASD+Q/E+Espacio+F; P2 las flechas + coma/punto; P3 IJKL + U/O; P4 numpad.
export const LOCAL_KEYS = [
  {
    accel: ['KeyW'], brake: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    punchL: ['KeyQ'], punchR: ['KeyE'], boost: ['Space', 'ShiftLeft'], horn: ['KeyF'],
  },
  {
    accel: ['ArrowUp'], brake: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    punchL: ['Comma'], punchR: ['Period'], boost: ['ShiftRight'], horn: ['Slash'],
  },
  {
    accel: ['KeyI'], brake: ['KeyK'], left: ['KeyJ'], right: ['KeyL'],
    punchL: ['KeyU'], punchR: ['KeyO'], boost: ['KeyY'], horn: ['KeyH'],
  },
  {
    accel: ['Numpad8'], brake: ['Numpad5', 'Numpad2'], left: ['Numpad4'], right: ['Numpad6'],
    punchL: ['Numpad7'], punchR: ['Numpad9'], boost: ['Numpad0'], horn: ['NumpadAdd'],
  },
];

export const LOCAL_PLAYER_COLORS = ['#ffd23f', '#38e8ff', '#8df2aa', '#ff9d5c'];

export const LOCAL_CONTROLS = [
  { id: 0, label: 'P1', color: '#ffd23f', short: 'WASD · Q/E golpe · ESPACIO nitro · F bocina', keys: 'W A S D · Q/E golpe · ESPACIO nitro · F bocina' },
  { id: 1, label: 'P2', color: '#38e8ff', short: 'FLECHAS · , y . golpe · SHIFT DER nitro · / bocina', keys: '← ↑ ↓ → · , y . golpe · SHIFT DER nitro · / bocina' },
  { id: 2, label: 'P3', color: '#8df2aa', short: 'I/K · J/L girar · U/O golpe · Y nitro · H bocina', keys: 'I/K acelerar-frenar · J/L girar · U/O golpe · Y nitro · H bocina' },
  { id: 3, label: 'P4', color: '#ff9d5c', short: 'NUMPAD 8/5 · 4/6 girar · 7/9 golpe · 0 nitro · + bocina', keys: 'NUMPAD 8/5/4/6 acelerar-frenar-girar · 7/9 golpe · 0 nitro · + bocina' },
];

export function localPlayerPaletteIndex(localIdx) {
  // Paletas distintas para P2..P4 (AZUL, VERDE, NARANJA)
  return [0, 2, 3, 5][localIdx] ?? 0;
}
