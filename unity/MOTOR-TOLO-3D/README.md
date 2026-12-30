# MOTOR TOLO 3D — versión Unity 6 / C#

Migración nativa a **Unity 6.3 LTS (`6000.3.29f1`)** con **C#** de MOTOR TOLO 3D
(`motor_tolo`), la carrera callejera de motos a golpes para 1–4 jugadores locales.
La versión web/Electron/Android original de `motor_tolo/` queda intacta.

> **Estado:** el proyecto Unity está completo a nivel de código, escena, datos,
> assets y `.meta`, y pasó los checkers de `awesome-gamedev-agent-skills`.
> En la máquina donde se armó **no hay Unity Editor/Hub, dotnet, csc, mono ni msbuild**,
> así que **todavía no fue compilado ni ejecutado dentro de Unity**. El primer
> import/compilación/PlayMode se hace al abrirlo en Unity 6.3 (ver abajo).

---

## Cómo instalar Unity en Windows (Unity Hub)

1. Descargá e instalá **Unity Hub** desde `https://unity.com/download` (Windows x64).
2. Abrí Unity Hub, iniciá sesión con una cuenta Unity (gratuita) y andá a
   **Installs → Install Editor**.
3. Elegí **Unity 6.3 LTS — versión `6000.3.29f1`** (el `ProjectVersion.txt` de este
   proyecto exige esa versión; si Hub ofrece otra 6.3 LTS podés usarla y dejar que
   Unity actualice el proyecto).
4. En **Add modules** marcá **Windows Build Support (Mono)** (o IL2CPP si tenés
   Visual Studio Build Tools + Windows SDK). Para builds Linux agregá
   **Linux Build Support (Mono)**; para Android, **Android Build Support** con
   SDK/NDK/OpenJDK.
5. Instalá y esperá a que termine. No hacen falta paquetes externos: este proyecto
   sólo usa módulos integrados de Unity (`audio`, `imgui`, `jsonserialize`, `physics`).
6. En Unity Hub: **Add → Add project from disk** y elegí esta carpeta
   (`motor_tolo/unity/MOTOR-TOLO-3D`). Abrila con `6000.3.29f1`.
7. Esperá el primer import (Unity genera `Library/` y los `.csproj`).
8. Abrí `Assets/Scenes/Main.unity` y pulsá **Play**.
   - La escena es mínima (sólo una cámara). `MotorBootstrap` usa
     `[RuntimeInitializeOnLoadMethod]` y crea el mundo, las motos, las cámaras,
     el audio procedural y la UI al cargar. No hay que arrastrar prefabs.
9. Para compilar el `.exe`: menú **MOTOR TOLO → Compilar Windows x64**
   (genera `Builds/Windows/MotorTolo3D.exe`).

### Compilar por línea de comandos

```bash
UNITY="/ruta/a/Unity/6000.3.29f1/Editor/Unity"
"$UNITY" -batchmode -quit -projectPath "$(pwd)" \
  -executeMethod MotorTolo.MotorBuild.BuildWindowsFromCommandLine \
  -logFile build-windows.log
```

También existe `MotorTolo.MotorBuild.BuildLinuxFromCommandLine` y los menús
equivalentes para Linux x64. El método lanza una excepción si
`BuildPipeline.BuildPlayer` no termina en `BuildResult.Succeeded`.

---

## Controles

| Acción | P1 | P2 | P3 | P4 |
|---|---|---|---|---|
| Acelerar / Frenar | `W` / `S` | `↑` / `↓` | `I` / `K` | Numpad `8` / `5` |
| Manejar | `A` / `D` | `←` / `→` | `J` / `L` | Numpad `4` / `6` |
| Golpear izq. / der. | `Q` / `E` (o `J`/`K` en 1 jugador) | `,` / `.` | `U` / `O` | Numpad `7` / `9` |
| Nitro | `Espacio` / `Shift izq.` | `Shift der.` | `Y` | Numpad `0` |
| Bocina / pedo de guerra | `F` (o `H`) | `/` | `H` | Numpad `+` |

Globales: `Enter` empieza/revancha, `Esc` o `P` pausa, `M` silencia.
En pantalla dividida las teclas de P1 son sólo `WASD + Q/E`; las flechas pasan a P2.
Los botones del menú, pausa y resultados también funcionan con mouse (IMGUI).

---

## Qué está migrado a C#

- **Datos** (`Assets/Scripts/Core/MotorData.cs`): generado desde `src/const.js` por
  `tools/export_motor_unity_data.mjs`; **42 pilotos** con equipo, tamaño, complexión,
  colores, peinado y moto; **8 rutas** colombianas con longitud, curvas, tráfico,
  clima, paisaje, paleta y niebla; **22 objetos/armas** con daño, alcance, recarga,
  usos, empuje, ralentización, aturdimiento, curación y escudo; estilos de piloto,
  neones, mejoras, dificultades, patrocinadores y frases de pedo.
- **Núcleo** (`Core/MotorGame.cs`): estados menú / cuenta regresiva / carrera /
  pausa / terminada; 6 motos por carrera (1–4 locales + IA); garaje con 42 pilotos,
  8 rutas, 3 dificultades, 4 estilos, 7 neones, 5 modelos de moto con stats propias,
  taller de 4 mejoras (motor, carrocería, mano dura, nitro) y monedas/XP/rango;
  guardado con `PlayerPrefs` + `JsonUtility`.
- **Manejo y combate** (`Core/MotorGame.cs`): aceleración, frenado, derrape con
  bonus de nitro, nitro con drenaje/recarga y estilos, caballito, choques contra
  la baranda, tráfico en ambos sentidos, baches superficiales/hondos, rampas con
  física de salto y truco aéreo de 360°, placas de nitro, monedas de ruta, largada
  perfecta, combos/FURIA, escudo del casco, 22 objetos con efectos (área, curación,
  ralentizar, aturdir, empuje), K.O. con muerte permanente y reaparición tras caída.
  La física de moto suma **acelerador progresivo**, **inercia lateral** (carga apoyo, desliza y se endereza)
  y **en el aire conserva el impulso lateral** con corrección limitada de
  manillar y control de actitud con acelerador/freno, **manillar más lento a alta velocidad**, **carga longitudinal real**
  según la aceleración efectiva (acelerar desliza el tren trasero, frenar agarra
  el delantero), **pérdida de agarre al límite del apoyo** y de tracción al
  inclinarse, **deriva que come avance** en curva, **asfalto mojado de
  Pichinguillo** con menos agarre, derrape más fácil y frenada más larga,
  **freno de motor/arrastre cuadrático**, **rueda trasera casi bloqueada** al
  frenar fuerte o derrapar,
  **resorte de inclinación subamortiguado** y **resorte de horquilla** (se hunde,
  rebota y se asienta), **transferencia de peso** (hundida al frenar, agachada
  al acelerar), **suspensión de resorte amortiguado** con rebote en aterrizajes,
  baches y baranda, **choques laterales entre motos** con empuje lateral e impacto
  de suspensión, **caballito suave** al acelerar fuerte desde baja velocidad,
  baranda con roce suave vs golpe seco (más frenada y sacudida) y rueda trasera
  patinando con lluvia al acelerar a baja velocidad, malherida (≤30% de vida) con
  **manillar tembloroso**, menos agarre y más vibración, inclinación del piloto con **resorte propio de torso** y
  reflejo de suspensión en el modelo y el piloto.
- **IA** (`Gameplay/MotorAI` dentro de `MotorGame.cs`): los rivales aceleran, usan
  nitro, cambian de carril para buscar objetos, esquivan tráfico/baches/rivales y
  atacan a izquierda o derecha; rubber-band suave y dificultad por velocidad/agresión.
- **La Tomba** (`Core/MotorGame.cs`): patrulla que aparece cuando sube el calor o
  en Fuga Callejera, persigue, embiste, se puede tumbar a golpes y vuelve; lleva
  balizas roja/azul intermitentes y sirena procedural propia.
- **Modos**: Amistoso, **Eliminación Callejera** (cada 30 s vuela el último) y
  **Fuga Callejera** (3 vidas de fuga, La Tomba desde la largada, +120 monedas al
  escapar), además de **Copa del Barrio** y **Retos del Barrio**.
- **Pantalla dividida local 1–4** (`Core/MotorGame.cs` + `Gameplay/MotorCamera.cs`):
  hasta 4 cámaras/viewports (2 mitades, 3 vistas, 4 cuadrantes), HUD por jugador,
  pilotos distintos y cámara independiente por jugador local.
- **Mundo procedural** (`Gameplay/MotorWorld.cs`): 44 tramos reciclados alrededor
  del jugador (asfalto, líneas, bordes, hombros, terreno, edificios con ventanas y
  letreros de neón, montañas con nieve, ríos, árboles, postes reflectores, banderines,
  meta con arco) y ambiente (niebla, luz ambiental, cielo) por ruta. Sin texturas
  ni assets externos.
- **Motos y pilotos** (`Gameplay/MotorVisuals.cs`): las 5 motos GLB originales se
  cargan en runtime con `Utilities/GlbModel.cs` (cargador GLB 2.0 propio, sin
  glTFast) desde `Resources/Models/*.bytes`; si falta el modelo o falla la carga
  se usa la moto procedural anterior. Los pilotos siguen siendo procedurales para
  conservar colores de equipo, pelo, bigote, dientes, camisilla y tamaños.
- **Cámara** (`Gameplay/MotorCamera.cs`): persecución con curvas de la ruta, órbita
  de menú/meta, FOV dinámico con nitro, trauma/shake, inclinación por golpe/derrape.
- **Audio** (`Audio/MotorAudio.cs`): todos los sonidos sintetizados en runtime con
  `AudioClip.Create` (motor, golpes, choque, pickup, moneda, bocina, nitro, cuenta
  regresiva, victoria/derrota, pedo, curación, sirena, ambiente), con volúmenes
  independientes de música, efectos y voz guardados en `MotorSave`.
  `SetRouteAmbience`/`UpdateRouteAmbience` añaden ambiente procedural por ruta
  (tráfico y bocinas en MercaYork, campanas en PopaYork, montaña/pájaros en
  Caucanistan, río en Pichinguillo, fiesta en Guatarilla, frío en Tuquerres,
  granja en El Chochal y brisa del palo en Palo Grande).
  `Audio/MotorVoice.cs` muestra subtítulos/banners, se silencia con el volumen de voz
  en 0% (el TTS nativo no expone volumen por clip) y registra la voz en consola.
  Cada objeto golpea con su sonido propio (`WeaponInfo.hitSound`: palo, cadena,
  martillo, casco, chancla, pepino, extintor, silla, taser, ladrillo, pescado,
  sartén, manguera, rastrillo, bolillo, globo, bomba, bocina, etc.).
- **UI** (`UI/MotorUI.cs`): menú/garaje completo, HUD individual y por jugador en
  pantalla dividida (posición, tiempo, progreso, vida/escudo/nitro, arma, velocidad,
  racha/FURIA, calor/La Tomba, contador de eliminación, vidas de fuga), cuenta
  regresiva, banners, avisos, subtítulos, flash de daño, pausa con resumen en vivo
  (puesto, monedas de ruta, K.O., retos completados, racha máxima y tramo) y
  resultados con tabla de posiciones, monedas, XP y rango; al superar un tramo
  parpadea en el HUD `🏁 TRAMO n/4 · tiempo parcial · +10 🪙` durante ~1 s. Escala a 1920×1080 virtuales con
  `GUI.matrix`; estilos y texturas IMGUI cacheados.
- **Panel de Récords** (`UI/MotorUI.cs` + `MotorSave.riderWins/routeBestTimes/podiums/winStreak/bestWinStreak`):
  botón `🏆 RÉCORDS` que abre el resumen de carrera y muestra las 8 mejores marcas
  por ruta, las victorias de los 42 pilotos en dos columnas, los podios totales,
  la racha actual/mejor racha de victorias y la **última carrera** (ruta, puesto
  y tiempo); se actualiza al cerrar cada carrera y se limpia con el progreso.
- **Selector rápido de piloto** (`UI/MotorUI.cs` + `MotorGame.SelectRider`): botón
  `👥 ELEGIR` en la ficha del garaje que abre una grilla con los 42 pilotos; un
  toque cambia el piloto, reconstruye moto/piloto y guarda la elección (bloqueado
  en Copa).
- **Panel de Ajustes** (`UI/MotorUI.cs`, abierto desde el menú o la pausa, dos
  páginas): sliders de música, efectos y voz, subtítulos, auto-acelerar, silencio
  total y alto contraste (daltonismo); partículas/efectos, reducir movimiento,
  mostrar FPS, modo rendimiento (menos sombras/AA/luces), **calidad gráfica
  AUTO/ALTO/MEDIO/BAJO**, **ahorro de batería (30 FPS máx., sin sombras/AA,
  pantalla despierta solo en uso)**, botones **PROBAR SONIDO** / **PROBAR VOZ**,
  límite 30/60/120 FPS,
  modo zurdo y tamaño de botones táctiles (75–135%) y opacidad de botones
  táctiles (35–100%); restablecer ajustes y borrar progreso con confirmación en
  dos toques. El modo rendimiento aplica `QualitySettings` (sin sombras, AA 0,
  shadow distance 0 y 2 luces por píxel) y se guarda en `MotorSave.performanceMode`.
  El panel muestra además **diagnóstico en vivo** (`GPU`, RAM del sistema, memoria
  GC, FPS y calidad/ahorro activos, actualizado a 2 Hz).
  El modo alto contraste reemplaza texturas/estilos por fondos negros, texto
  blanco y acentos primarios (`MotorUI.BuildTheme`, persistido en
  `MotorSave.highContrast`). Todo se guarda al instante en
  `MotorSave` y se aplica con `MotorGame.ApplySettings()` (`MotorFx.SetEnabled`,
  `Application.targetFrameRate`, `MotorCamera.shakeEnabled` y volumen real del TTS
  nativo en Windows/Android); los controles táctiles escalan/migran desde sus
  anclas. `Esc` cierra el panel antes de reanudar o salir.
- **Escena y build**: `Assets/Scenes/Main.unity`, `EditorBuildSettings.asset`,
  `Scripts/Core/MotorBootstrap.cs` y `Scripts/Editor/MotorBuild.cs` (menús y
  métodos batch Windows/Linux x64).
- **Herramientas GLB y red** (`Utilities/GlbModel.cs`, `Core/MotorNet.cs`):
  cargador GLB 2.0 autocontenido (mallas, materiales/texturas embebidas, materiales
  double-sided y base para skin/animaciones) y multijugador LAN/WiFi por UDP.
- **Shader**: `Assets/Resources/MotorLit.shader` (`Motor/Lit`, Standard + GPU
  instancing, `_MainTex` y `_Cull` para modelos GLB).

## Optimizaciones aplicadas (mismo enfoque que TOLO CALLEJERO 3D)

- Primitivas creadas con mallas compartidas y **materiales cacheados** por color/
  metal/brillo (`MotorVisuals.Mat`), con `enableInstancing` activado.
- **Sin colliders ni Rigidbody**: toda la simulación es matemática en C#.
- **Sin shadow maps**: sombra blob por moto y `shadowCastingMode = Off`.
- Mundo por **tramos reciclados** (44 tiles) en vez de construir 40–55 km de ruta.
- Entidades (objetos, monedas, tráfico, baches, rampas, placas) **recicladas** por
  delante del jugador; listas y `MotorControl` reutilizados sin allocations por frame.
- Cámara y UI sin búsquedas por frame; estilos/texturas IMGUI creados una vez;
  HUD y mundo se actualizan una vez por frame; simulación limitada a `dt ≤ 0.05 s`.
- Audio 100% procedural generado una sola vez al inicio.
- **GLBs originales fuera de `Assets/`** (`ModelosGLB/`) para no inflar el build;
  el juego usa modelos procedurales.

## Pasada de contenido completada

- **Copa del Barrio**: 4 fechas (MercaYork → Palo Grande → Pichinguillo → El Chochal),
  puntos 10-7-5-3-2-1, tabla general persistente, bloqueo de garaje en copa,
  pantalla de campeón/subcampeón, botón siguiente fecha/nueva copa y abandono.
- **Retos del Barrio**: 3 retos por carrera (combate, habilidad y meta) con
  progreso en HUD, recompensa en monedas, XP extra, estado ✅/✖ en resultados y
  contador persistente.
- **Némesis**: indicador en HUD y resultados, bonus de 120 monedas + 80 XP y
  contador de victorias guardado.
- **Voz nativa**: `Audio/MotorNativeTts.cs` usa System.Speech vía PowerShell en
  Windows y `android.speech.tts.TextToSpeech` en Android; si falla queda el
  subtítulo. Se silencia con el botón de sonido/M.
- **Mandos y táctil**: `ProjectSettings/InputManager.asset` define ejes
  `Joy1X..Joy4Y`; P1–P4 usan mando (stick, A acelerar, B frenar, X/Y golpes,
  RB nitro, LB bocina, Start pausa) y en Android hay botones táctiles en pantalla
  (flechas, puños, bocina, nitro, freno) con auto-acelerar.
- **Clima y FX 3D**: lluvia en `LineRenderer` reciclado, charcos en la ruta de
  lluvia, relámpagos con flash de luz/cielo y trueno en rutas de lluvia o noche;
  cada rayo también cae sobre un rival al azar (`StrikeLightningRival`): chispas
  cian/blancas, humo, aviso y **-16 de vida** con frenazo al 72 % (paridad web);
  pool de partículas 3D sin allocations (`MotorFx`: chispas, humo, confeti, nitro
  y derrape).
- **Tráfico variado**: 5 siluetas (sedán, hatchback, SUV, pickup y taxi con
  letrero) con velocidades propias.
- **Pintura de moto**: 9 paletas de color+acento (más AUTO) con botones ◀ ▶
  en la ficha del piloto, aplicadas a la moto y persistidas en el guardado.
- **Tramos de ruta larga (paridad web)**: `MotorGame.UpdateCheckpoints` marca
  tres checkpoints al 25 %, 50 % y 75 % de la ruta: muestra el tiempo parcial
  (`🏁 TRAMO n/4`), suma +10 de nitro al instante, +10 monedas por tramo
  (`MotorRaceStats.splitBonus`, incluido en `coinsEarned`) y +15 XP por tramo
  (`stats.tramos * 15`), con el contador `stats.tramos` en resultados.
- **Rebufo y honda (paridad web)**: `MotorGame.UpdateSlipstream` detecta
  rivales a 1–11 m delante y en el mismo carril para dar **REBUFO**
  (`MotorRacer.slipstream`, +5 de recarga de nitro por segundo y aviso en HUD);
  tras aguantarlo ≥0,6 s y salir del rebufo con otro rival cerca se dispara
  **HONDA** durante 1,9 s (+8,5 % de velocidad máxima y +24 % de aceleración,
  aviso `💨 ¡HONDA!` y sacudida de cámara). En pantalla dividida cada jugador
  local tiene su propio estado de rebufo/honda y el HUD lo muestra por jugador.
- **Barrio 3D interactivo**: mapa urbano procedural de los 8 barrios con torres,
  árboles, río, montañas, lluvia/neón y etiquetas 3D; cámara orbital (girar/zoom)
  y modo caminata en primera persona (WASD/Q-E/Shift), selección de ruta y botón
  CORRER ACÁ renderizado con RenderTexture + IMGUI.
- **Pilotos y garaje**: 42 pilotos, 8 rutas, 22 objetos, 4 estilos, 7 neones,
  5 motos con stats, taller de 4 mejoras, monedas/XP/rango.
- **Multijugador LAN/WiFi** (`Core/MotorNet.cs` + panel `📡 EN RED` del menú):
  hasta 4 jugadores (anfitrión + 3 invitados) por UDP puerto 45873. El anfitrión
  simula la carrera y manda snapshots a 20 Hz; los invitados mandan su entrada y
  ven el estado interpolado. Los clientes reemplazan rivales IA con su piloto
  elegido. En Windows/Linux funciona en la misma red; en Android requiere activar
  **Internet Access = Require** en Player Settings.
- **Golpes y caídas con física**: reacción de moto y piloto con resortes amortiguados (roll/yaw/pitch, twist/lift del piloto), y al desmontar el piloto sale despedido con gravedad, giro, rebotes con pérdida de energía, fricción de rodadura, polvo en los impactos y rebote lateral de la moto, volviendo a la moto al reaparecer.
- **Motos GLB** en `Assets/Resources/Models/bike_*.bytes` (chopper_yellow,
  cruiser_blue, naked_blue, sport_futuristic, sport_red), cargadas por
  `Utilities/GlbModel.cs` sin paquetes externos.

## Qué falta / no migrado todavía

- **Compilar y probar en Unity**: no se pudo ejecutar PlayMode/EditMode acá por
  falta de Unity/dotnet. El primer paso al abrir Unity es revisar la consola de
  importación y jugar una carrera; los checkers estáticos ya pasaron.
- **Modelos GLB de personajes**: `ModelosGLB/` conserva los personajes Quaternius
  y `player_anims.glb`; la versión Unity usa pilotos procedurales para mantener
  personalización (colores de equipo, tamaños, camisilla, dientes, bigote). El
  cargador `GlbModel.cs` ya soporta skin, clips por nombre y `AppendClips` para
  enlazar animaciones externas (p. ej. `player_anims.glb`) si se quiere activar.
- **Bluetooth en Android**: el multijugador Unity usa WiFi/LAN UDP; Bluetooth
  clásico (RFCOMM) requiere un plugin nativo Android y pruebas en dispositivos
  reales. La versión web conserva su puente Bluetooth.
- **Voz grabada de la web**: la banca de 455 clips Opus no se importa a Unity;
  en Unity se usa TTS nativo + subtítulos.

## Validación estática

```bash
python3 ../awesome-gamedev-agent-skills/skills/unity/unity-csharp-scripting/scripts/check_unity_project.py --strict .
python3 ../awesome-gamedev-agent-skills/skills/unity/unity-build-size/scripts/check_unity_build_size.py .
```

Resultado: **0 errores, 0 warnings** en ambos checkers.

## Créditos y licencias

- Juego original y diseño: **DevPaul**.
- Motos GLB (Poly Pizza, CC BY 4.0): ver `ModelosGLB/bikes/LICENSE.txt`.
- Personajes/animaciones GLB (Quaternius, CC0): ver `ModelosGLB/LICENSE_*.txt`.
- `Assets/StreamingAssets/logo-motor-tolo.svg`: logo propio de MOTOR TOLO 3D.
