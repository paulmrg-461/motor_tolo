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
  clima, paisaje, paleta y niebla; **21 objetos/armas** con daño, alcance, recarga,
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
  perfecta, combos/FURIA, escudo del casco, 21 objetos con efectos (área, curación,
  ralentizar, aturdir, empuje), K.O. con muerte permanente y reaparición tras caída.
- **IA** (`Gameplay/MotorAI` dentro de `MotorGame.cs`): los rivales aceleran, usan
  nitro, cambian de carril para buscar objetos, esquivan tráfico/baches/rivales y
  atacan a izquierda o derecha; rubber-band suave y dificultad por velocidad/agresión.
- **La Tomba** (`Core/MotorGame.cs`): patrulla que aparece cuando sube el calor o
  en Fuga Callejera, persigue, embiste, se puede tumbar a golpes y vuelve.
- **Modos**: Amistoso, **Eliminación Callejera** (cada 30 s vuela el último) y
  **Fuga Callejera** (3 vidas de fuga, La Tomba desde la largada, +120 monedas al
  escapar). *(Copa del Barrio y retos del Barrio quedan como siguiente iteración.)*
- **Pantalla dividida local 1–4** (`Core/MotorGame.cs` + `Gameplay/MotorCamera.cs`):
  hasta 4 cámaras/viewports (2 mitades, 3 vistas, 4 cuadrantes), HUD por jugador,
  pilotos distintos y cámara independiente por jugador local.
- **Mundo procedural** (`Gameplay/MotorWorld.cs`): 44 tramos reciclados alrededor
  del jugador (asfalto, líneas, bordes, hombros, terreno, edificios con ventanas y
  letreros de neón, montañas con nieve, ríos, árboles, postes reflectores, banderines,
  meta con arco) y ambiente (niebla, luz ambiental, cielo) por ruta. Sin texturas
  ni assets externos.
- **Motos y pilotos** (`Gameplay/MotorVisuals.cs`): motos y pilotos procedurales
  con colores del piloto, casco, pelo, bigote, dientes, camisilla, variantes de moto
  (sport/cruiser/touring), ruedas que giran, neón, sombra blob y arma en la mano.
- **Cámara** (`Gameplay/MotorCamera.cs`): persecución con curvas de la ruta, órbita
  de menú/meta, FOV dinámico con nitro, trauma/shake, inclinación por golpe/derrape.
- **Audio** (`Audio/MotorAudio.cs`): todos los sonidos sintetizados en runtime con
  `AudioClip.Create` (motor, golpes, choque, pickup, moneda, bocina, nitro, cuenta
  regresiva, victoria/derrota, pedo, curación, sirena, ambiente).
  `Audio/MotorVoice.cs` muestra subtítulos/banners y registra la voz en consola.
- **UI** (`UI/MotorUI.cs`): menú/garaje completo, HUD individual y por jugador en
  pantalla dividida (posición, tiempo, progreso, vida/escudo/nitro, arma, velocidad,
  racha/FURIA, calor/La Tomba, contador de eliminación, vidas de fuga), cuenta
  regresiva, banners, avisos, subtítulos, flash de daño, pausa y resultados con
  tabla de posiciones, monedas, XP y rango. Escala a 1920×1080 virtuales con
  `GUI.matrix`; estilos y texturas IMGUI cacheados.
- **Escena y build**: `Assets/Scenes/Main.unity`, `EditorBuildSettings.asset`,
  `Scripts/Core/MotorBootstrap.cs` y `Scripts/Editor/MotorBuild.cs` (menús y
  métodos batch Windows/Linux x64).
- **Shader**: `Assets/Resources/MotorLit.shader` (`Motor/Lit`, Standard + GPU
  instancing).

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

## Qué falta / no migrado todavía

- **Compilar y probar en Unity**: no se pudo ejecutar PlayMode/EditMode acá por
  falta de Unity/dotnet. El primer paso al abrir Unity es revisar la consola de
  importación y jugar una carrera; los checkers estáticos ya pasaron.
- **Modelos GLB originales**: `ModelosGLB/` (en la raíz del proyecto Unity, fuera de
  `Assets/`) contiene las 5 motos (`bikes/*.glb` + licencia CC BY 4.0), los
  personajes Quaternius (`player_male.glb`, `player_female.glb`, `player_anims.glb`),
  licencias y `logo-motor-tolo.svg`. Para usarlos hay que instalar **glTFast**
  (`com.unity.cloud.gltfast`, compatible con Unity 6.3), copiarlos a
  `Assets/StreamingAssets/Models/` y cargarlos desde
  `Application.streamingAssetsPath + "/Models/..."`; `link.xml` ya preserva todo
  `Assembly-CSharp` por si se compila con IL2CPP.
- **Voz TTS nativa** (SAPI/Windows o Android): sólo hay subtítulos/banners y
  `Debug.Log("[MOTOR VOZ] ...")`; la banca de clips grabados de la web todavía no
  se importa a Unity.
- **Multijugador en red Android** (WiFi/LAN/Bluetooth), **táctil/mandos**,
  **Copa del Barrio**, **retos del Barrio**, **Némesis** (los datos y la lógica
  básica de rivales existen, falta la UI de retos/copa), **Barrio 3D caminable**,
  **clima dinámico** (lluvia/rayos visuales, charcos), **modelos GLB con IK real**,
  **tráfico con modelos variados** y **detalles de FX 3D** (chispas, humo, confeti)
  quedan como siguientes iteraciones.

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
