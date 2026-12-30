# MOTOR TOLO 3D

**Carrera callejera de motos a golpes**, 3D, offline y hecha en Colombia por **DevPaul**. Multijugador local en PC/Linux/Windows (pantalla dividida de hasta 4) y **carrera en red en Android por WiFi/LAN o Bluetooth** (hasta 4 pilotos).
Inspirada en el espíritu de *Road Rash Jailbreak* y *Road Redemption*: seis motociclistas
pelean por llegar primeros a la meta, golpeándose con lo que encuentren en la carretera.

![Menú y garaje actualizado de Motor Tolo 3D: piloto, moto, estilo, neón, ruta, pantalla dividida y EN RED](capturas/menu.png)

![Carrera callejera a golpes en MercaYork con palo, nitro, FURIA y HUD actualizado](capturas/carrera.png)

| Ruta nocturna en El Chochal | Persecución de La Tomba |
|---|---|
| ![Ruta nocturna en El Chochal con neón y tráfico](capturas/noche.png) | ![La Tomba persiguiendo en El Chochal](capturas/tomba.png) |

![Lluvia, charcos y rocío en Pichinguillo](capturas/lluvia.png)

| Pantalla dividida local (4 jugadores) | Carrera en red Android (WiFi/Bluetooth) |
|---|---|
| ![Pantalla dividida local de 4 jugadores con cámaras y HUD propios](capturas/split.png) | ![Sala WiFi de carrera en red en Android con 2 jugadores](capturas/red.png) |

![Ajustes actualizados de volumen, subtítulos, auto-acelerar y silencio](capturas/ajustes.png)

| Menú móvil horizontal | Carrera táctil Android |
|---|---|
| ![Menú móvil actualizado con moto, estilo, neón y EN RED](capturas/movil-menu.png) | ![Carrera táctil con auto-acelerar, GOLPE, BOCINA, NITRO y FRENO](capturas/movil-carrera.png) |


## Versión Unity 6 / C# (migración nativa)

Además de la versión web/Electron/Android, el proyecto incluye una migración nativa a **Unity 6.3 LTS (`6000.3.29f1`) con C#** en `unity/MOTOR-TOLO-3D/`:

- Abrila con **Unity Hub → Add project from disk** usando Unity `6000.3.29f1` con **Windows Build Support (Mono)** (ver `unity/MOTOR-TOLO-3D/README.md`).
- Escena `Assets/Scenes/Main.unity` + arranque automático (`MotorBootstrap`): menú/garaje, 42 pilotos, 8 rutas, 22 objetos, tráfico, rampas, placas de nitro, La Tomba, Eliminación y Fuga Callejera, pantalla dividida local 1–4, audio procedural y HUD/resultados IMGUI.
- Compilación desde el menú **MOTOR TOLO → Compilar Windows x64**.
- La carpeta `unity/MOTOR-TOLO-3D/ModelosGLB/` conserva los GLB y licencias fuera de `Assets/` para no inflar el build.

## Cómo jugar

- **Web/offline:** abrí `index.html` (o ejecutá `./JUGAR.sh` / `JUGAR.bat`), o levantá un servidor con `npm run serve` y entrá a `http://127.0.0.1:8099`.
- **Pruebas:** `npm install` y luego `npm test` (requiere Chromium/Chrome).
- **Windows nativo:** `windows/MOTOR-TOLO-3D-Setup.exe` (74,1 MB, instalador NSIS por usuario, Electron 32.3.3, acceso directo en escritorio/Inicio, sin navegador).
- **Linux nativo:** `linux/MOTOR-TOLO-3D-x86_64.AppImage` (90,4 MB), `linux/motor-tolo-3d_1.0.0_amd64.deb` (71 MB) o `linux/MOTOR-TOLO-3D-linux-x64.tar.xz` (71 MB, incluye `install.sh` y `uninstall.sh`).
- **Build web:** `npm run build` regenera `game.bundle.js` con los modelos GLB embebidos.
- **APK Android:** `apk/MOTOR-TOLO-3D.apk` (4,2 MB, firmado release, Android 7+). Se regenera con `npm run build:apk` usando el Android SDK. La app usa WebView acelerado por hardware, pantalla completa horizontal, TTS nativo en español, controles táctiles (auto-acelerar activado por defecto, golpes a la izquierda sobre las flechas y nitro/freno a la derecha), **multijugador en red por WiFi/LAN y Bluetooth** y funciona 100% offline (la red es local, sin internet).

### Controles

| Acción | Teclado | Mando | Táctil |
|---|---|---|---|
| Acelerar | W / ↑ | RT | Automático en táctil (botón 🏍️ solo si se apaga en Ajustes) |
| Frenar | S / ↓ | LT | 🛑 (derecha) |
| Manejar | A D / ← → | Stick | ◀ ▶ (izquierda abajo) |
| Golpear izquierda / derecha | Q / E (o J / K) | X / B | 👊👊 (izquierda arriba) |
| Nitro | ESPACIO / SHIFT | A | 🔥 (derecha) |
| Bocina / pedo de guerra | F (o H) | Y | 📣 (izquierda arriba) |
| Pausa | P / ESC | Start | II |
| Silenciar | M | — | botón en menú |

### Controles de pantalla dividida (teclado compartido)

| Jugador | Acelerar / Frenar | Girar | Golpear izq. / der. | Nitro | Bocina |
|---|---|---|---|---|---|
| **P1** | W / S | A / D | Q / E | ESPACIO o SHIFT IZQ | F |
| **P2** | ↑ / ↓ | ← / → | , / . | SHIFT DER | / |
| **P3** | I / K | J / L | U / O | Y | H |
| **P4** | NUMPAD 8 / 5 (o 2) | NUMPAD 4 / 6 | NUMPAD 7 / 9 | NUMPAD 0 | NUMPAD + |

Cada mando conectado maneja un jugador en orden de conexión (1° = P1, 2° = P2, 3° = P3, 4° = P4). En modo dividido las teclas de P1 son solo WASD+Q/E (las flechas pasan a P2).

## Gráficos

- **Cielo vivo que sigue a la cámara:** domo con degradado de tres tonos, sol/ luna con halo, nubes suaves, estrellas en la noche y horizonte que nunca se corta aunque avances por toda la ruta.
- **Ciudad con vida:** fachadas iluminadas con ventanas encendidas, skyline lejano en capas, carteles neón (MERCA YORK, MOTOR TOLO, BARRIO, SABOR...), vallas de patrocinadores y farolas con halos cálidos.
- **Carretera detallada:** textura de asfalto con desgaste de llantas, parches, grietas, doble línea amarilla, líneas blancas y reflejos de humedad en la ruta de lluvia; postes reflectores amarillos y barreras metálicas a los lados.
- **Motos y pilotos cuidados:** modelos GLB con sombras suaves, halos en el farol y la luz trasera, haz de luz y charco iluminado en la ruta nocturna, llama de nitro, caballito sutil al acelerar con nitro y humo de derrape. Los pilotos sujetan el manubrio real con las dos manos mediante IK de brazos y separan el brazo izquierdo o derecho al golpear con puño o con objeto.
- **Asfalto, tierra y lluvia con relieve:** mapa normal y mapa de rugosidad procedurales en la carretera (charquitos reflectantes en la ruta de lluvia), texturas de terreno/pasto/ripio por paisaje, barandas metálicas con remaches y reflectores, lluvia en líneas inclinadas y rocío levantado por la rueda trasera.
- **Cielo y reflejos más ricos:** nubes alargadas en movimiento lento, sol/ luna atenuados en días de lluvia, reflejos PMREM con luces de ventanas, farolas y neón, y halos de faros/luces traseras en el tráfico.
- **Calidad alta de escritorio (más realista):** reflejos de entorno **PMREM** generados para cada ruta (pintura, cromados, parabrisas y asfalto mojado reflejan el cielo), **bloom suave** con compositor HDR + **MSAA 4x**, **sombras direccionales reales de 2048 px** que siguen al jugador, pintura automotriz **clearcoat**, materiales físicos en motos/autos, inclinación de cámara al doblar y etiquetas de rivales que se desvanecen cuando están muy cerca de la cámara. En móvil/`?low=1` se desactiva para mantener rendimiento.
- **Rendimiento y memoria:** chispas y humo usan un pool fijo de partículas reutilizadas (sin crear objetos por efecto), los clips GLB se recortan a 22 pistas (rotaciones principales + pelvis) para reducir bindings de animación, y el HUD, leaderboard y progreso cachean nodos y textos en vez de reconstruir DOM por tick. El menú y la pausa se dibujan a 30/15 Hz, las sombras se refrescan con la cadencia de su luz y Electron usa rasterizado GPU, zero-copy y caché V8. El tráfico se agrupa fusionando por estilo carrocería (color por instancia con máscara `aTint`), opacos coloreados, ruedas/placas/letrero TAXI del atlas, luces emisivas (`aEmissive`) y cristales, y las superficies de **todos los estilos** se dibujan en un solo `BatchedMesh` (`USE_BATCHING_COLOR` con tinte por máscara) más una sombra global y un `Points` de halos (~3 draws con cualquier cantidad de estilos); las monedas de ruta usan un único `InstancedMesh` (32 mallas → 1 draw call) con el atlas dorado; los pilotos fusionan cuerpo, ojos, cejas/peinado/barba, toda la ropa y los **decals** de nombre/escudo (textura propia vía sampler `uDecalMap` + `aDecalUv` con `discard` de alfa) en una sola `SkinnedMesh` (`Kit_all`) con atlas piel+pelo+ojos, celda blanca para la ropa y colores por vértice (respaldo `BodyFace_all` + `Kit_all`; `Decals_all` queda como marcador oculto sin draw); las armas/pickups fusionan todas sus piezas opacas sin textura (estándar y `MeshBasic` de LED/brillos) en mallas con color por vértice y materiales compartidos (perfil dominante metal/mate + básico), lo que además unifica materiales entre tipos distintos; los pickups del camino se dibujan en **un lote dinámico fusionado por material** con `aSlot` + matrices por slot en el vertex shader (los modelos quedan en capa 2; los pickups activos pasan de ~8–12 draws a 3–4 según materiales); las motos GLB fusionan **todas** sus piezas opacas sin textura (incluida pintura y acento) en **1 sola malla** con atributos por vértice (`aRough`/`aMetal`/`aPart`) y colores de pintura/acento por uniforms del shader (`paintBike` sigue repintando en vivo), y los halos de faros pasan de 12 sprites a 2 `Points` y luego a **1 solo `Points`** con tamaño/color por punto (`aPointSize`), igual que los halos de faros/traseras del tráfico (2 `Points`→1); el mundo fusiona montañas, cuerdas y mobiliario estático por material, agrupa las mallas opacas sin textura con color por vértice y fusiona mallas opacas que comparten textura/material, además de empaquetar carteles de distancia, vallas, neones y los carteles SALIDA/META de las pórticas en atlas; también fusiona farolas (poste+brazo+bombilla) y postes+reflectores en un `InstancedMesh` cada uno y árboles/palmas (tronco+hojas con color por vértice) en 1 lote (63→17 mallas en ciudad y 16 en rutas con árboles); los baches (4-6 por ruta) fusionan plano y aro en **una sola `InstancedMesh`** con atlas de 3 celdas (superficial/hondo/aro blanco), atributos `aPart`/`aDeep`/`aPhase`, color del aro por profundidad y pulso/opacidad en el shader (3→1 draw); pickups, rampas y placas de nitro son lotes globales (anillos+haces fusionados por vértice con alfa en **1 draw**, rampas 3 draws, placas 3 draws con el borde luminoso fusionado en la placa y orientación horizontal corregida) con sombras de motos en un `InstancedMesh` (6→1); sol/luna, las nubes (4 en baja, 10–14 en alta) y las 420 estrellas de rutas nocturnas comparten **1 solo `Points`** con `aKind`, tamaño por punto y dos samplers (glow del sol y nube comprimida a la banda central, `aPointSize` + `projectionMatrix[1][1]`, estrellas de tamaño fijo en píxeles), y las nubes rotan por vértice sin mover el sol; las etiquetas de nombre/escudo de los rivales se dibujan en un **atlas 512×256** compartido y **1 solo `Points`** con rectángulo UV, tamaño y opacidad por punto (5–6 sprites → 1 draw y 1 textura). Los materiales transparentes a doble cara usan `forceSinglePass` (un solo pase en vez de frente+reverso para decals, haces/luces, anillos de pickups, baches y mundo), ahorrando ~10 draws por frame. Las nubes de chispas (420) y humo (120) se ocultan cuando sus pools están vacíos (`visible=false`, sin draw en calma/menú) y reaparecen al spawnear efectos. El lote de baches solo sube matrices/atributos al reciclarse o cambiar su visibilidad; el pulso del aro y su opacidad siguen en uniforms por frame (sin uploads GPU redundantes). Las rampas y placas de nitro separan sus mallas estáticas (plataforma/base) de las balizas animadas: las estáticas solo suben su buffer cuando cambia la lista activa o la visibilidad, mientras las balizas siguen pulsando por frame. Las monedas de ruta animan giro y flotación en el vertex shader (`aCoinPhase`/`aCoinYOff` + `uCoinTime`) y su lote instanciado solo sube matrices/fases al reciclar una línea, recoger una moneda o cambiar la visibilidad. En calidad baja el juego queda en ~46–49 draw calls en calma (~48–51 con efectos), ~48–51 geometrías y 44–45 texturas (más 3 internas del `BatchedMesh`; las estrellas fusionadas ahorran 1 draw extra en rutas nocturnas; antes ~360 draw calls).
- **🎨 Logo renovado (moto + piloto + pepino):** el menú, la pantalla de carga y el icono nativo de Windows/Linux/Android muestran un escudo ilustrado con una moto deportiva en caballito, el piloto con casco amarillo y un **pepino gigante en la mano** (el arma insignia del barrio), sobre un atardecer urbano con asfalto, línea amarilla y luces de neón. Se incluye el SVG fuente en `assets/logo-motor-tolo.svg`.
- **Combate vistoso:** chispas redondas con brillo, humo suave, números de daño flotantes, destello de impacto, luces rojas/azules intermitentes de La Tomba y líneas de velocidad en pantalla al hacer nitro o correr a fondo.

## Dinámicas

- **Carrera 6 motos:** 1 jugador humano + 5 rivales con IA que aceleran, derrapan, usan nitro, esquivan tráfico, buscan armas y atacan.
- **8 rutas colombianas largas (41-55 km, 10-15 min por carrera):** MercaYork (autopista al atardecer, 44,1 km), Palo Grande (curvas entre árboles, 50,4 km), El Chochal (noche con rayos, 52,5 km), Pichinguillo (lluvia junto al río, 40,95 km), **PopaYork** (ciudad blanca de fachadas claras, 48,3 km), **Caucanistan** (cordillera verde y curvas cerradas, 53,55 km), **Guatarilla** (pueblo en fiesta con banderines de colores, 43,05 km) y **Tuquerres** (montañas con nieve en la cima, 55,02 km). Cada una tiene su longitud, curvas, tráfico, clima, récord y narración de bienvenida propios; la grilla del menú muestra las 8 rutas en 4 columnas con su distancia en km. La duración estimada más rápida es de al menos 10 minutos incluso a fondo (las carreras normales duran 10-15 min).
- **42 pilotos diversos + La Tomba:** están todos los personajes del fútbol callejero, ahora en moto: los 12 originales (Vitor Tolo, Jorge Nitales, Juanca Corrales, Andres Bravolas, Lola Mera, Edgar Gajo, Cilia Pretel Gallo, Davincho Chito, Elsa Polindo, Aquiles Castro, Rosa Mesa, Hetor Toleado Rico), los demás cracks (Juan Erexion, Larry Capija, Larry Canonga, Mari Conazo, Elver Gadura, Steven Oso, Luchin Bolanos, Gabriel Cholillo, Yola Rayo, Benito Camelo, Robert Galarga, Elsa Capunta, Yositoko Tukuka, Ailen Tejas, Elba Ginon, Elvio Lao, Kerry Copito, Zoila Cerda, Monica Galindo, Paco Gerte, Rosa Melpito, Susana Oria, Teodoro Elano, Rosa Melcacho, Alma Marcela Gozo, Ema Maria Rico, Ana Lisa Melano, Cesar Noso y Debora Melo) y **Negro Espanta La Virgen**: un personaje **alto, flaco, afro, muelón (dientes gigantes) y en camisilla** blanca sin mangas, con moto naked azul oscuro. Hombres y mujeres, pieles y complexiones distintas (grandes, hábiles, altos y flacos, gorditos) repartidos en sus equipos/barrios (Verdes, Amarillos, Rosadas, Naranjas, Morados y Dorados), con stats propias y selector rápido en el garaje. **Sin números de camiseta ni dorsales**: como equipos de fútbol, cada corredor se identifica por su nombre, equipo, complexión y estilo.
- **Motos 3D GLB bonitas y variadas:** 5 modelos reales de Poly Pizza (deportiva roja, deportiva futurista, naked SV650, crucero clásico y chopper) normalizados, con pintura dinámica en 8 colores + color original del piloto, materiales mejorados, luces, nitro y anclajes de manubrio; elegí tu modelo favorito en el garaje. Créditos y licencia CC BY 4.0 en `assets/models/bikes/LICENSE.txt`.
- **💥 Golpes más reales y movimientos pronunciados:** cada impacto sacude la moto y al piloto con **retroceso físico y rebote amortiguado** (giro, inclinación, cabeceo, el piloto se sacude y se levanta del asiento), suma **chispas, polvillo, sonido corporal, marcador de golpe y sacudida de cámara**, y deja al rival **un instante sin control** (el golpe también cancela su carga de ataque). Al recibir un golpe el jugador siente **flash rojo más fuerte, inclinación/kick de cámara y tambaque**, con control reducido un instante. El comentarista suma frases nuevas como **“¡Me desfrangullaste el Anuel doble A!”, “¡Me mataste gonorrea!”, “¡No me vas a dejar tan desfrangullao!”, “¡Me florecieron el Anastasio!”, “¡Me dejaste desfrangullao!”**, **“¡Me desfrangullaste el sin esquinas!”** y **“¡La hermana Zulay se fue de culo padre!”**. Los golpes tienen amague, latigazo y seguimiento con todo el cuerpo.
- **Caídas con física realista:** al recibir un golpe fuerte la moto cae de costado con rebote elástico, raspado en el asfalto y giro residual; el piloto sale despedido con impulso lateral/vertical, gravedad, giro en el aire, rebotes que pierden energía, fricción de rodadura y polvo al impactar el piso. El golpe encadena amague, latigazo y retroceso con sacudida de cámara y flash, y al reaparecer el piloto vuelve a la moto con el impulso reiniciado.
- **Combate con caídas y muerte:** puñetazos a izquierda y derecha; los golpes bajan vida, empujan y muestran números de daño. Con **un par de golpes** (acumulando tambaque) o con **un objeto muy duro** (palo, martillo, silla, sartén, ladrillo) el rival **vuela de la moto** aunque le quede vida y, si sigue vivo, se vuelve a subir en unos segundos. Si la vida llega a **0 lo matan: queda tirado en el asfalto y no se levanta nunca más**; si matan al jugador queda eliminado y termina la carrera con pantalla de resultados.
- **22 objetos / armas (los mismos del fútbol):** pasá por encima para agarrarlos. 🪵 Palo Grueso, ⛓️ Cadena, 🔨 Martillo, 🪖 Casco (escudo), 🩴 Chancla, 🥒 Pepino Cohombro, 📣 Bocina (bocinazo en área), 🍗 Presa de Pavo (recupera vida), 🧯 Extintor (área que frena), 🪑 Silla, ⚡ Taser (aturde y bloquea ataques), 🥓 Mortadela Voladora, 🧱 Ladrillo, 🐟 Pescado (frena), 🍳 Sartén, 🚿 Manguera (área que frena), 🧹 Rastrillo (frena), 🥖 Bolillo de Tombo, 🎈 Globo de Agua (área que frena), 💣 Bomba de Humo (aturde en área), 🍌 Cáscara de Plátano (resbala y frena) y 🛠️ Cruceta (llave de cruz metálica de 3 usos: planazo pesado que zumba y manda a volar rivales; al agarrarla el comentarista dice frases propias como **“¿Quién sería el hijueputa para meterle esta cruceta por el culo?”**, **“¡Cuidado, le meten esa cruceta en el Ortencio!”**, **“¡Cuidado, le dañan el sin esquinas con esa cruceta!”** o **“¡[piloto] te va a meter la cruceta por el Anastasio!”**). Todos tienen modelo 3D, icono, usos y sonido propios; los efectos de **aturdimiento** y **resbalón** reducen velocidad/control y se ven con chispitas.
- **Tráfico pesado, lindo y en ambos sentidos:** autos más realistas y variados (sedán, hatchback, camioneta SUV, pickup y taxi) con silueta extruida, **llantas deportivas con rayos y pinza de freno roja**, pintura con clearcoat, vidrios, **molduras cromadas, manijas de puerta, faldones, parrilla con barra cromada, tiras LED delanteras y traseras, alerón, aleta de tiburón, escapes cromados (dobles en SUV/pickup), placas `MTL·3D`, letrero `TAXI` iluminado**, espejos, luces y halos. Hay **más vehículos** (14-30 según ruta y dificultad): **~40% viene en vía contraria** (de frente, un poco más lento y mirando al revés) y el resto en el mismo sentido; se reciclan delante del jugador y la IA esquiva ambos. Además hay **muy pocos baches** (4-6 por ruta): son más grandes, con **borde claro y un aro luminoso amarillo/naranja que pulsa** para verlos desde lejos de día o de noche. Los superficiales te **merman la velocidad**; los hondos solo te **tiran de la moto si vas muy lanzado** (más de ~130 km/h, o con nitro por encima de ~108 km/h): a velocidad normal te pegan un **frenazo fuerte y un volantazo** sin desmontarte. También afectan a los rivales. En la ruta nocturna caen rayos que lastiman a los rivales.
- **💀 Eliminación Callejera (modo 1 jugador):** cada **30 segundos** el corredor que va **último** sale despedido de la moto y queda fuera (aviso `💀 ¡... ELIMINADO!`); el HUD muestra el contador `💀 ELIMINA 30s` y parpadea en los últimos 5 segundos. Si sos el **último en pie** ganás la prueba (`👑 ¡ÚLTIMO EN PIE!`); si quedás último, quedás eliminado. No guarda récord de tiempo de ruta, es incompatible con copa y pantalla dividida (al activarlo vuelve a 1 jugador), y se desactiva al elegir Amistoso o Copa.
- **🚔 Fuga Callejera (modo 1 jugador con persecución):** La Tomba te persigue desde la largada con 3 estrellas de calor. Tenés **3 vidas de fuga** (HUD `🚔 FUGA · 3/3`): cada vez que La Tomba te hace caer perdés una vida y, si te quedás sin vidas, quedás **esposado** y fuera de carrera (`🚔 ¡ESPOSADO!`). Si la tumbás a golpes, vuelve a aparecer a los pocos segundos; si la dejás muy atrás, te vuelve a encontrar; además corre un poco más rápido y mantiene el calor de fuga. Si llegás a la meta con vidas de fuga, **escapás** (`🚔 ¡ESCAPASTE!`) y ganás **+120 🪙** y XP extra. Es de a 1 jugador (sin pantalla dividida, copa ni eliminación) y no guarda récord de tiempo de la ruta.
- **Copa del Barrio (campeonato de 4 fechas):** modo copa con MercaYork → Palo Grande → Pichinguillo → El Chochal. Puntos por fecha **10-7-5-3-2-1**, tabla general persistente, siguiente fecha desde resultados, campeón con trofeo y contador de copas. Mientras la copa está activa quedan fijos piloto, ruta y dificultad; podés abandonarla desde el menú para volver al modo amistoso.
- **Peso y resistencia reales:** los pilotos **grandes/gorditos** tienen más vida, reciben menos daño, aguantan más los empujones y necesitan más carga para ser desmontados; los **chiquitos/flacos** son más frágiles y salen volando antes, pero su moto **acelera y corre más** porque pesan menos. La diferencia se ve en el modelo 3D, las barras del garaje y las estadísticas internas.
- **Golpe cargado (mantener):** mantener `Q`/`E` o el botón táctil 👊 carga el golpe hasta 100% (barra `GOLPE` en el HUD). Al soltar, el daño sube hasta ×1,9 y el empuje mucho más; con carga suficiente (más fácil contra flacos/chiquitos, más difícil contra grandotes) el rival **vuela de la moto** aunque le quede vida. Los golpes rápidos siguen siendo normales y el comentarista avisa `💥 ¡GOLPE DEMOLEDOR!`.
- **Movimientos más reales:** la moto carga el apoyo y **desliza con inercia lateral** al soltar el manillar (el agarre baja con la velocidad y en derrape), con **manillar más lento a alta velocidad**, **carga longitudinal real** (la transferencia de peso sigue a la aceleración efectiva: acelerar descarga el tren trasero y desliza; frenar hace morder el delantero y dobla más cerrado), **pérdida de agarre al límite del apoyo** (inclinada al máximo gira un pelín menos), **tracción recortada al inclinarse**, **deriva que come avance** al doblar fuerte y **freno de motor/arrastre cuadrático** al soltar gas. El **acelerador tiene respuesta progresiva** (el motor no entrega todo de golpe al pisar a fondo). En el aire no hay agarre: la **inercia lateral se conserva** y el manillar solo corrige un poco la caída, mientras **acelerar levanta la moto y frenar la baja** (control de actitud para caer mejor). En la ruta **mojada de Pichinguillo el asfalto agarra menos**: desliza más, frena más largo, acelera un poco menos y el derrape aparece antes; al **frenar fuerte o derrapar la rueda trasera tiende a bloquearse** (gira mucho menos que la delantera). Se inclina de forma **más pronunciada** con un **resorte de inclinación subamortiguado** y la **horquilla tiene resorte propio de cabeceo** (se hunde al frenar, rebota y se asienta; se agacha al acelerar), la **suspensión es un resorte amortiguado con rebote** que absorbe aterrizajes, baches y roces con la baranda y acopla cabeceo, y hay vibración de motor y sacudidas físicas al recibir impactos. Además el piloto acompaña con el cuerpo mediante un **resorte propio de torso** (entra al apoyo con inercia y se asienta), se desplaza sobre el asiento, se echa atrás al cargar el golpe y hace un caballito más marcado con el nitro. Los **choques laterales entre motos** empujan de costado con inercia y hacen rebotar la suspensión. Al **acelerar fuerte desde baja velocidad la moto se empina un poco** (caballito suave; con nitro sigue siendo más marcado y el tren delantero pierde algo de agarre). Si la moto queda **malherida (≤30% de vida)**, el manillar **tiembla**, pierde algo de agarre y la suspensión vibra más. Los pilotos sujetan el manubrio con **los codos flexionados** (IK con margen de alcance ~87%) y el cuerpo tiene una **animación sutil de sujeción** (rebote, balanceo al doblar y empuje al acelerar) mientras las manos quedan clavadas en los puños.
- **Caídas con piloto despedido:** al tumbar una moto, el piloto sale volando de la moto, gira en el aire, rebota contra el asfalto y rueda; la moto derrapa de costado con chispas y humo antes de que el corredor se reincorpore si quedó vivo. Los grandotes tardan un poquito más en levantarse. Si lo mataron (vida en 0), el piloto y la moto quedan tirados en la pista y no vuelve a levantarse; la carrera sigue sin él.
- **🟢 Largada perfecta y luces de salida:** durante la cuenta regresiva se encienden **luces tipo semáforo de carrera** (1, 2 y 3 rojas; verde en el ¡YA!). Si esperás y acelerás en el **último ~0.7 s** antes del ¡YA!, arrancás con **LARGADA PERFECTA**: +30 de nitro, turbo automático de ~1.5 s, chispas, banner y aviso; si acelerás desde el principio, largada normal.
- **💥 Embestida con nitro:** si chocás de costado a un rival **con el nitro encendido** y le sacás más de ~6 m/s, lo **embestís**: daño extra (4-22), tambaque, chispas cian, combo y avance del reto de habilidad de embestidas; sin nitro el choque solo empuja como siempre.
- **⚡ Placas de nitro:** almohadillas luminosas azules con flechas chevron y balizas que laten sobre los carriles. Al pisarlas te dan **+34 de nitro**, un **impulso automático de ~1 segundo** (llama de nitro, +velocidad) y chispas; se reciclan delante del jugador y también las aprovechan los rivales. Suma XP extra y avanza el reto de habilidad de placas de nitro.
- **🛫 Rampas y saltos + Truco aéreo:** en la ruta aparecen **rampas metálicas amarillas** con franjas de peligro, flechas luminosas y balizas. Agarrarlas a más de ~35 km/h te lanza por los aires con **física de salto** (gravedad, inclinación de la moto, cámara que sigue la altura y menos control en el aire): **saltás baches y autos**, podés encadenar saltos y al **aterrizar limpio** ganás **+NITRO** (hasta +22), XP extra y avanza el reto de saltos. Mientras volás, **mantené NITRO** para hacer un **giro de 360°**: si completás el **truco aéreo** antes de aterrizar ganás **+18 de nitro extra**, chispas doradas, XP y avanza el reto de trucos aéreos. El HUD muestra `🛫 ¡EN EL AIRE!` con tiempo y progreso `🎪 %`; en pantalla dividida cada vista avisa `🛫 AIRE · 🎪 NITRO` / `🎪 TRUCO %` / `🎪 ¡TRUCO AÉREO!`. Los resultados registran saltos, trucos y mejor altura.
- **🏎️ Derrape con nitro:** frená y doblá fuerte a más de 65 km/h para **derrapar**: la moto frena mucho menos, gira más cerrado, se inclina más, levanta humo/chispas, suma nitro mientras derrapás y al soltar después de 1 s te da un bonus de nitro. También hay un reto de derrape.
- **🪙 Monedas de ruta:** líneas y arcos de **monedas doradas** sobre los carriles que se reciclan por delante del jugador. Cada moneda suma **+2 🪙** al premio final y **+2 de nitro**, con contador en el HUD y aviso cada 5 monedas.
- **🔥 Sprint Final:** al cruzar el **92%** de la ruta se dispara el sprint final: aviso en pantalla, **+25 de nitro**, chispas y los rivales aprietan el acelerador para disputar la llegada.
- **🗺️ Barrio 3D (mapa interactivo):** en el menú, **BARRIO 3D** convierte las 8 rutas en una **ciudad 3D explorable** (inspirada en la idea de SiteWorld de Alp Tuna, hecha 100% con Three.js offline): cada barrio es un distrito con torres deterministas (más altas cuanto más larga/importante es la ruta), calles con autos circulando, árboles según el paisaje, río, banderines de feria y montañas. Podés **girar/zoom** con el mouse, hacer **clic en un barrio** para elegirlo (o en su placa), ver su récord en el panel y correr desde ahí con **🏁 CORRER ACÁ**. Con **🚶 CAMINAR** pasás a una **vista a pie** en primera persona por la avenida: WASD/flechas (Shift para correr), arrastrar para mirar, D-pad en pantalla táctil y colisiones con edificios.
- **👑 Némesis del Barrio:** cada carrera elige al rival más fuerte como **NÉMESIS** (marcado con ★ en la pista y con corona en la tabla/HUD). Si lo tumbás o terminás delante de él ganás **+120 🪙 y +80 XP**; el HUD muestra una fila de némesis con su puesto o `VENCIDO`, y las victorias sobre némesis quedan guardadas en récords.
- **🎨 Garaje personalizable:** además del piloto, la pintura y la ruta, podés elegir tu **modelo de moto** entre **AUTO + 5 modelos GLB** (Deportiva, Futurista, SV650, Crucero y Chopper). La moto cambia en el garaje y en carrera, conserva la pintura elegida y la selección queda guardada.
- **🏍️ Motos con stats propias:** cada modelo GLB tiene un bonus de juego además de su diseño (pasá el mouse por el botón para verlo). **🎲 AUTO:** stats neutras. **🏎️ Deportiva:** +5% velocidad, +2% aceleración, -2% giro. **🤖 Futurista:** +20% recarga de nitro, -2% velocidad. **🏍️ SV650:** +12% giro, +8% aceleración, -4% velocidad. **🛵 Crucero:** +18 vida, +10% aguante, -5% velocidad. **⚙️ Chopper:** +9% velocidad punta, -10% giro. Se aplican a todos los jugadores locales en pantalla dividida; los rivales IA usan stats neutras.
- **🔦 Neón bajo la moto:** elegí el color de la luz neón que brilla debajo de la moto (OFF, CIAN, ROJO, VERDE, VIOLETA, ORO o ROSA). Queda guardado, pulsa suavemente, se intensifica con el nitro/FURIA y se aplica a todos los jugadores locales en pantalla dividida (los rivales IA van apagados).
- **🎭 Estilos de piloto:** elegí tu estilo de juego en el garaje, con botones de color e ícono propios y etiqueta en la ficha del piloto: **⚖️ Equilibrado** (base), **💨 Velocista** (+15% recarga de nitro y +5% velocidad punta con nitro), **👊 Matón** (+12% daño, +8% aguante y -8% daño recibido) y **🛫 Acróbata** (+15% altura en rampas, +25% nitro al aterrizar y más control en el aire). El estilo queda guardado y se aplica también a todos los jugadores locales en pantalla dividida.
- **🏍️ Auto-acelerar (ajuste):** en Ajustes podés activar que la moto acelere sola (útil en móvil); frenás con S/🛑 y el ajuste se guarda.
- **🎖️ Rango callejero (XP):** cada carrera otorga XP por puesto, KOs, retos, roces, tramos, FURIA y derrapes. La XP sube de nivel (**Novato del Barrio → Callejero → Matón → Pistolero → Leyenda Callejera → Rey del Asfalto**), con **monedas extra por nivel**. El rango y la barra de XP se ven en el menú, en resultados y en récords, y quedan guardados.
- **🔥 Furia Callejera:** al armar una racha de **x4**, el piloto entra en **FURIA** durante 7 segundos: **+35% de daño**, **+6% velocidad máxima**, recarga extra de nitro, llama dorada, chispas y HUD con temporizador. Si seguís golpeando, la furia se mantiene; al terminar se apaga y hay que volver a armar la racha.
- **🎯 Retos del Barrio:** cada carrera genera **3 retos** (uno de combate, uno de habilidad y uno de meta) con recompensa en monedas: tumbar rivales, racha, golpes, objetos, FURIA, roces, pickups, esquivar baches, velocidad punta, placas de nitro, rampas, embestidas con nitro, trucos aéreos, podio o terminar vivo. Se ven en el menú, progresan en vivo en el HUD, se cobran al cruzar la meta y aparecen en resultados; el total de retos completados queda guardado en récords.
- **🏁 Tramos de ruta larga:** las carreras de 41-55 km se dividen en **4 tramos** marcados en la barra de progreso. Cada tramo superado muestra el tiempo parcial (split), te da **+10 monedas** y un empujón de **+10 nitro**, con aviso en pantalla.
- **Rebufo y honda:** si te pegás detrás de un rival (a menos de ~11 m y en su mismo carril) entrás en **REBUFO**: recargás nitro más rápido y el HUD muestra una barra azul. Si aguantás el rebufo y salís por un costado, se dispara la **HONDA**: +8,5% de velocidad máxima y +24% de aceleración durante casi 2 segundos con aviso en pantalla y comentario.
- **Racha de combate:** los golpes y KOs seguidos arman un combo **x2…x9 RACHA CALLEJERA** con temporizador de 3,5 s; el comentarista avisa cuando subís la racha y al final suma monedas extra.
- **Roce con el tráfico:** pasar rozando un auto sin chocarlo te da **+12 de nitro**, aviso `💨 ¡ROCE! +NITRO` y monedas extra en el resultado.
- **La Tomba (persecución):** cada KO que hacés sube el **calor** (hasta 4 estrellas). Con 2+ estrellas sale a perseguirte una moto policial con sirena y luces intermitentes; si te alcanza, te embiste y te intenta atrapar. Podés tumbar a la tomba a golpes (baja el calor) o perderla si se queda atrás. Se muestra en el HUD como `🚨 TOMBA · ★★`. Cuando le pegás a La Tomba con un arma, el comentarista suelta frases como **“¡Al tombo le metieron el Palo Grueso por el ortega!”, “¡Al tombo le desfrangullaron el ortencio!”, “¡Metele el Palo Grueso por el Ortega al tombo!”** y **“¡Dale al tombo por el Anuel doble A!”**; y cuando La Tomba cae, **“¡Pilas que nos cayeron los Tomson!”, “¡Duro con los aguacates!”** y **“¡Tombos desgraciados infelices!”**.
- **Nitro:** acelera por encima del máximo durante unos segundos, con llama de escape visible y recarga automática. La tecla F hace sonar la bocina y empuja a los rivales cercanos.
- **Comentarista en español con las frases originales del barrio:** voz del sistema (Web Speech API en español) con respaldo interno meSpeak es-LA offline. Incluye las frases del casco **“Saca las panochas, saca las panochas”**, del gordito **“No le encuentran el rotico del culo al gordo” / “Maten a ese hijueputa”**, las de la orilla **“Por la orilla, por la orilla, que se recupere Portilla”**, la de llegar al arco **“Por el medio, por el medio que Portilla ya no tiene remedio”**, Palo Grueso, Presa de Pavo, Pepino, Bocina, Chancla, Chocante, Bocina, enfermera, contrincantes y todas las del comentarista callejero. Subtítulos en pantalla si activás/está visible.
- **HUD completo:** posición, tiempo, barra de progreso con puntos de los 6 pilotos y marcas de los 4 tramos, tablero de posiciones con vida, velocímetro, vida + escudo (parpadea en rojo crítico), nitro, arma y usos, tracker de retos, etiqueta de FURIA con barra, banner de eventos (tramos/furia/retos), avisos y subtítulos. Con vida baja la moto echa humo.
- **Garaje:** selector de piloto con flechas y lista rápida de los 42 pilotos, tarjeta de estadísticas (aguante, velocidad, fuerza), equipo/barrio, pintura de moto, selector de modelo de moto, selector de estilo de piloto, ruta y dificultad (Fácil, Normal, Duro).
- **Taller del Barrio (mejoras):** ganás monedas por puesto, KOs, golpes, armas, monedas de ruta, roces, racha máxima, retos y récords. En el taller mejorás **⚙️ Motor** (+2,5% velocidad máxima por nivel), **🛡️ Carrocería** (+8 vida máxima), **💪 Mano Dura** (+7% daño) y **🔥 Nitro** (+12% recarga y -5% gasto por nivel), hasta nivel 5 cada uno. Las monedas y mejoras quedan guardadas en `localStorage` y se aplican a tu piloto en la siguiente carrera.
- **Récords persistentes (localStorage):** mejor tiempo y puesto por ruta, carreras, victorias, KOs totales, victorias por piloto, monedas, mejoras del taller, XP/rango callejero, retos completados, némesis vencidos, modelo de moto, estilo de piloto y ajustes (incluido auto-acelerar).
- **👥 Pantalla dividida local (Windows / Linux / PC, hasta 4 jugadores):** desde el menú elegí **PANTALLA DIVIDIDA: 1 / 2 / 3 / 4**. Cada jugador local corre en la misma carrera con su propia moto, piloto, color, cámara y HUD, y **todos** pueden armar **racha y FURIA x4** (con llama dorada y aviso en su vista): **2 jugadores** en dos vistas apiladas, **3 jugadores** con dos arriba y una abajo a lo ancho, **4 jugadores** en grilla 2×2. Se comparte el mundo, el tráfico (con autos en vía contraria), las rampas, las monedas, las armas, los baches y los rivales IA: con 4 humanos quedan 2 rivales IA y con 2 quedan 4. La carrera termina cuando **todos los jugadores locales** cruzan la meta o quedan eliminados (P1 conserva XP, monedas, retos, némesis y récords; los upgrades del taller se aplican parejo a todos los locales). Los mandos se asignan en orden: **1° mando = P1, 2° = P2, 3° = P3, 4° = P4**, y también se juega con teclado compartido. En Android se sigue jugando de a 1 en local, y además se suma la carrera en red.
- **📡 Carrera en red (Android: WiFi / LAN y Bluetooth):** en el menú tocá **📡 EN RED** y elegí **📶 WiFi / LAN** o **🔵 Bluetooth**. Como **anfitrión** abrís una sala (WiFi muestra tu IP y puerto `45873`; Bluetooth usa RFCOMM y lista los dispositivos emparejados en Ajustes) y los demás se unen desde su teléfono. Hasta **4 pilotos humanos** en la carrera (anfitrión + 3 invitados); los puestos libres son rivales del barrio. Cada jugador lleva su piloto, moto, estilo y neón; el anfitrión simula la carrera (controles remotos a 20 Hz) y envía instantáneas a 15 Hz para que todos vean las posiciones, vida, nitro, choques y meta sincronizados. En red se corre **Carrera Rápida** sin mejoras del taller y sin La Tomba; si un invitado se desconecta, la IA toma su moto; al cruzar la meta se muestran resultados con etiqueta `📡 RED` y se vuelve al garaje. En PC/Linux/Windows el modal explica que la red es exclusiva de la app Android (ahí está la pantalla dividida local).
- **Android / Móvil:** **auto-acelerar activado por defecto** en táctil (se puede apagar en Ajustes; ahí reaparece el botón 🏍️ ACELERAR), botones de **GOLPE izquierda/derecha y BOCINA arriba a la izquierda sobre las flechas** de control y **a la derecha solo NITRO y FRENO**. Controles sin solaparse, calidad adaptada con `?low=1`, modo táctil automático (`?touch=1` lo fuerza) y D-pad a pie en Barrio 3D.

## Interfaz y experiencia (UI/UX)

- **Garaje claro y rápido:** selector desplegable agrupado por los 8 equipos/barrios, flechas ‹ ›, contador `1 / 42`, borde del color de la moto, etiquetas de complexión/equipo/rasgos (ALTO, FLACO, MUELÓN, CAMISILLA) y barras de aguante/velocidad/fuerza; sin dorsales ni números de camiseta.
- **Modos de juego:** 🎯 Amistoso, 🏆 Copa del Barrio, 💀 Eliminación Callejera y 🚔 Fuga Callejera en la misma fila de botones; cada uno muestra su explicación en el panel antes de arrancar.
- **Dificultad explicada:** al elegir Fácil/Normal/Duro se muestra una descripción de cómo cambia la carrera.
- **Pistas de control:** el menú muestra los atajos de teclado en escritorio y un texto guía en táctil; la pantalla de carga enseña un consejo útil al azar.
- **Ajustes persistentes:** sliders de música, efectos y voz; interruptores de subtítulos del comentarista y silencio total; se guardan en `localStorage` y afectan al audio en vivo. La tecla `M` y los botones de sonido del menú/pausa siguen funcionando y se sincronizan.
- **Modales más cómodos:** botón ✕ arriba a la derecha en ayuda, récords, taller, barrio 3D y ajustes; cierre con `Escape`; `H` abre ayuda y `R` abre récords desde el menú; foco visible para teclado.
- **Pausa útil:** muestra ruta, posición, tiempo, distancia restante, monedas y mejor marca, más un consejo de rebufo/honda/racha y botón de sonido.
- **Resultados con podio y medallas:** el modal cambia de color para 1°, 2° y 3° puesto con medallas 🥇🥈🥉; muestra tiempo, KOs, golpes, **saltos**, velocidad máxima, monedas ganadas, racha/roces/FURIA/mejor aire, lista de retos completados/fallidos con su recompensa y tabla de posiciones; `Enter` corre de nuevo.
- **HUD más legible:** barra de progreso con puntos de los 6 pilotos, medidor de velocidad con subrayado dinámico, contador de cuenta regresiva con animación, avisos sin duplicados y subtítulos con ícono de diálogo.
- **Táctil cuidado:** flechas `IZQ`/`DER` abajo a la izquierda con los golpes `GOLPE` (izquierda/derecha) y `BOCINA` encima; a la derecha solo `NITRO` y `FRENO`; la moto acelera sola por defecto en Android (el botón `ACELERAR` solo aparece si se apaga). HUD reorganizado sin solapes, avisos en el hueco inferior central y menú compacto en dos columnas para celular horizontal.
- **Accesibilidad:** respeto por `prefers-reduced-motion` (sin animaciones de líneas de velocidad ni saltos), foco visible y controles de formulario con `color-scheme: dark`.

## Cómo correr las versiones nativas de Windows y Linux

Las versiones nativas son aplicaciones **Electron 32.3.3** que ya incluyen su propio motor gráfico y el juego embebido (`app.asar`): **no necesitás navegador, Node.js ni internet** para jugar. En PC/Linux/Windows tenés pantalla dividida local de hasta 4 jugadores (teclado compartido o mandos) y la carrera en red queda para la app Android.

### 🪟 Windows 10/11 x64 (instalador `.exe`)

1. Descargá **`windows/MOTOR-TOLO-3D-Setup.exe`** (74 MB).
2. Hacé **doble clic** en el instalador. Si Windows SmartScreen muestra *“Windows protegió tu PC”*, tocá **Más información → Ejecutar de todas formas** (el instalador es por usuario y no tiene firma de pago).
3. Seguí el asistente en español: se instala **sin permisos de administrador** en `%LOCALAPPDATA%\Programs\MOTOR TOLO 3D` y crea accesos directos en el **Escritorio** y en el **menú Inicio → MOTOR TOLO 3D**.
4. Abrí **MOTOR TOLO 3D** desde el acceso directo del escritorio o desde Inicio (en la última pantalla del instalador también podés marcar *“Jugar MOTOR TOLO 3D ahora”*). El juego usa GPU dedicada/ANGLE D3D11 y `F11` alterna entre pantalla completa y ventana.
5. Para desinstalar: **Inicio → MOTOR TOLO 3D → Desinstalar MOTOR TOLO 3D**, o **Ajustes → Aplicaciones → MOTOR TOLO 3D → Desinstalar**.

### 🐧 Linux x64 (AppImage, `.deb` o `tar.xz`)

Requisitos: escritorio Linux x86_64 con GPU/OpenGL (X11 o Wayland). Elegí **una** de las tres opciones:

**Opción A — AppImage portable (cualquier distribución):**
```bash
chmod +x linux/MOTOR-TOLO-3D-x86_64.AppImage
./linux/MOTOR-TOLO-3D-x86_64.AppImage
```
También podés hacer doble clic después de darle permiso de ejecución. Si aparece un error de FUSE, instalá FUSE 2 (`sudo apt install libfuse2` en Ubuntu/Debian, `sudo dnf install fuse-libs` en Fedora) o ejecutalo sin montar:
```bash
./linux/MOTOR-TOLO-3D-x86_64.AppImage --appimage-extract-and-run
```

**Opción B — Paquete `.deb` (Debian, Ubuntu, Mint, Pop!_OS):**
```bash
sudo apt install ./linux/motor-tolo-3d_1.0.0_amd64.deb
motor-tolo-3d
```
Instala en `/opt/motor-tolo-3d`, agrega el comando `motor-tolo-3d` y la entrada **MOTOR TOLO 3D** en el menú de aplicaciones. Si preferís `dpkg`: `sudo dpkg -i ./linux/motor-tolo-3d_1.0.0_amd64.deb && sudo apt -f install`. Para desinstalar: `sudo apt remove motor-tolo-3d`.

**Opción C — `tar.xz` portable (sin root):**
```bash
tar -xJf linux/MOTOR-TOLO-3D-linux-x64.tar.xz
cd MOTOR-TOLO-3D-linux-x64
./app/motor-tolo-3d      # ejecutar directo desde la carpeta extraída
# o instalarlo para tu usuario (crea lanzador en ~/.local/bin y en el menú de apps):
./install.sh
```
Si usás `./install.sh`, se instala en `~/.local/share/motor-tolo-3d` y el lanzador queda en `~/.local/bin/motor-tolo-3d` (agregá `~/.local/bin` al `PATH` si no lo tenés). Para desinstalar la instalación de usuario: `./uninstall.sh` o `~/.local/share/motor-tolo-3d/uninstall.sh`.

### 🔧 Regenerar los paquetes nativos (desde el código)
```bash
npm install
npm run build            # genera game.bundle.js con GLB y audio embebidos
npm run build:windows    # windows/MOTOR-TOLO-3D-Setup.exe (requiere makensis/NSIS)
npm run build:linux      # linux/MOTOR-TOLO-3D-linux-x64.tar.xz y .deb
APPIMAGETOOL=/ruta/a/AppRun npm run build:appimage   # linux/MOTOR-TOLO-3D-x86_64.AppImage
```
Los scripts están en `windows/build-windows.mjs`, `linux/build-linux.mjs` y `linux/build-appimage.mjs`; los lanzadores nativos usan `windows/main.cjs` y los iconos `windows/icon.png` / `windows/icon.ico`.

## Android

- APK firmado: `apk/MOTOR-TOLO-3D.apk` (`com.devpaul.motortolo`, minSdk 24, target 35).
- Proyecto nativo en `android/`: `MainActivity.java` con WebView, prioridad de renderer, inmersivo, pausa al salir, TTS nativo (`AndroidTTS`) y pantalla siempre encendida.
- Multijugador en red Android en `android/src/com/devpaul/motortolo/NetBridge.java` (`AndroidNet`): sockets TCP para WiFi/LAN (un anfitrión y hasta 3 clientes) y RFCOMM (servidor/cliente con UUID fijo) para Bluetooth, con lista de dispositivos emparejados, permiso runtime `BLUETOOTH_CONNECT` en Android 12+ y mensajes JSON por línea. El puente se expone a JS como `window.AndroidNet`; la lógica de sala, sincronización y UI está en `src/net.js` y `src/ui.js`.
- Assets empaquetados: `index.html`, `game.bundle.js`, `css/estilo.css`.
- Firma release: `android/motor-release.keystore` (alias `motortolo`; se puede sobreescribir por variables `MOTOR_RELEASE_*`).

## Personajes y motos

Los pilotos usan los GLB embebidos de Quaternius (CC0) con pose de conducción e IK de brazos para agarrar el manubrio. Las motos usan 5 modelos GLB de Poly Pizza bajo CC BY 4.0 (Poly by Google, Paul Spooner y jeremy; ver `assets/models/bikes/LICENSE.txt`). Las armas, autos de tráfico, baches y escenarios se generan proceduralmente con Three.js. Cada piloto tiene su moto, estilo, nombre, equipo y colores de barrio.

## Pruebas

`npm test` levanta Chromium headless y valida 108 pruebas de humo (incluye rutas largas de 10+ min, caídas por golpes/objetos, muerte permanente, baches reducidos y visibles, luces de salida y largada perfecta, embestida con nitro, truco aéreo con giro 360° y bonus, motos con stats propias, neón bajo la moto, FURIA/racha para P2..P4 en pantalla dividida, multijugador Android en red WiFi/Bluetooth con puente nativo simulado: lobby, límite de 4 humanos, perfiles remotos, controles, snapshots, desconexión a IA y llegada del cliente, Fuga Callejera con La Tomba desde la largada, 3 vidas de fuga, resurrección de la patrulla, arresto y escape con +120 🪙, golpes más reales con resortes de moto/piloto, retroceso, descontrol, cámara/flash y frases nuevas de impacto, placas de nitro con impulso automático, rampas de salto con física aérea y aterrizaje con nitro, tráfico pesado realista con autos detallados y en vía contraria, manos en el manubrio, brazos flexionados y animados, brazos al golpear, retos del barrio, FURIA, tramos, derrape, rango/XP, selector de moto, estilos de piloto, auto-acelerar, némesis, monedas de ruta, sprint final, mejora de nitro, Barrio 3D determinista con vista aérea/clic/caminata, pantalla dividida local de 2/3/4 jugadores con teclado/mandos/cámaras/HUD/llegada y modo táctil Android con auto-acelerar y botones reubicados):

- arranque, carga y menú;
- 6 motos 3D con pilotos GLB, motos GLB variadas, manos en el manubrio, codos flexionados con cuerpo animado, brazos al pegar y garaje;
- Barrio 3D determinista: 8 distritos, torres por ruta, clic para elegir, vista aérea con arrastre/zoom y caminata a pie con WASD/D-pad;
- retos del barrio, FURIA, tramos, derrape, rango/XP, selector de moto, estilos de piloto (bonus, guardado y pantalla dividida), auto-acelerar, némesis, monedas de ruta, sprint final y mejora de nitro;
- cambio de piloto (incluye a Andres Bravolas gordo y moreno, a los 42 pilotos del fútbol y a Negro Espanta La Virgen con afro, muelón y camisilla sin números), pintura y ruta;
- ayuda, récords, taller con monedas/mejoras y pausa con resumen de carrera;
- UI/UX: ajustes de volumen/subtítulos/silencio persistentes, descripción de dificultad, pistas de control y pie completo;
- selector rápido agrupado por equipos y elección de Cesar Noso, Kerry Copito, Rosa Melpito y Benito Camelo;
- cuenta regresiva, aceleración, HUD y manejo con límite de barrera;
- nitro, recogida de armas, combate con palo, escudo del casco, bocina en área, KO y reaparición;
- tráfico y choque, autos detallados y ~40% en vía contraria;
- rampas de salto: despegue, HUD EN EL AIRE, salto de baches, aterrizaje con nitro y estadística en resultados;
- placas de nitro: impulso automático, +34 nitro, reto/estadística y reciclaje delante;
- luces de salida 1-2-3 rojas/verde y largada perfecta con timing (+turbo), y salida temprana sin bonus;
- embestida con nitro: daño extra, tambaque, combo y reto, sin daño si no hay turbo;
- truco aéreo: mantener nitro en el aire completa el giro 360° y da +18 nitro con reto, sin nitro no hay truco;
- motos con stats propias: Deportiva, Futurista, SV650, Crucero y Chopper aplican sus bonus y AUTO vuelve a neutro;
- neón bajo la moto: 7 opciones, color aplicado/guardado, visible en locales y apagado en rivales;
- FURIA y racha para P2..P4 en pantalla dividida con combo x4, HUD, llama dorada y expiración;
- frases originales del comentarista (casco, gordo, orilla, meta, etc.), frases al pegarle y al caer La Tomba (objeto por el ortega/ortencio, Anuel doble A, Tomson, aguacates, tombos desgraciados) y subtítulos;
- logo renovado de moto con piloto y pepino en el menú, la carga y los iconos nativos;
- contexto de carrera (orilla, meta, líder, rayo) y llegada a meta con resultados y récords;
- rutas nocturna y lluviosa;
- rebufo, honda, racha x2, roce con tráfico, La Tomba y frases nuevas;
- peso/resistencia, golpe sostenido con carga (media carga vs grandote, carga completa demoledora), caída real con piloto despedido y reaparición;
- movimiento realista: inercia lateral y en el aire con control de actitud, manillar por velocidad, carga longitudinal real, agarre al límite del apoyo, tracción al inclinarse, deriva en curva, asfalto mojado con menos agarre, freno de motor con arrastre cuadrático, rueda trasera bloqueada al frenar/derrapar, suspensión con rebote, resortes de inclinación y horquilla, transferencia de peso, inclinación de moto/piloto y cabeceo;
- golpes más reales: resortes de moto/piloto al recibir, retroceso, descontrol breve, flash/sacudida de cámara y frases nuevas de impacto (Anuel doble A, gonorrea, desfrangullao, Anastasio, sin esquinas, hermana Zulay);
- Copa del Barrio completa: 4 fechas, puntos, tabla persistente, campeón, nueva copa y abandono;
- Eliminación Callejera: entrada en menú, HUD con contador, último eliminado cada 30 s, derrota del jugador y victoria de último en pie;
- Fuga Callejera: entrada en menú, La Tomba activa desde la largada, HUD de vidas de fuga, resurrección y reencuentro de la patrulla, arresto tras 3 caídas y escape con +120 monedas;
- pantalla dividida: selector 1-4 en el menú, riders/paletas propias, grillas 2/3/4 válidas, teclado por jugador, mandos, render de 4/3/2 vistas con cámaras y HUD propios, y llegada esperando al último;
- carrera en red Android: aviso en PC sin puente nativo, pestañas WiFi/Bluetooth con dispositivos emparejados, sala WiFi con IP y límite de 4 humanos (el 4° cliente rebota), perfiles remotos (piloto/moto/estilo/neón), inicio de carrera del anfitrión, controles remotos que mueven la moto, snapshots a 15 Hz, desconexión que pasa la moto a IA, y flujo cliente (unirse, lobby, controles a 20 Hz, snapshots de vida/choque/meta, resultados en red y vuelta al garaje);
- modo táctil en 844×390: auto-acelerar por defecto, golpes/bocina a la izquierda sobre las flechas, nitro/freno a la derecha y sin solapes;
- 22 objetos con modelos 3D, taser que aturde, extintor y bomba en área, y frases propias de la cruceta al recogerla;
- calidad alta: compositor bloom, entorno PMREM, sombras reales, MSAA, mapas de asfalto y pintura física; sin errores de consola.

## Créditos

Creado por **DevPaul**. Modelos de personajes: Quaternius (CC0). Three.js (MIT), meSpeak (GPL/LGPL según distribución), esbuild (MIT). Ver `THIRD_PARTY_NOTICES.md` y licencias en `assets/models/`.

## Créditos de modelos 3D

- Motos: *Motorcycle* por Poly by Google (`bike_sport_red.glb`, `bike_cruiser_blue.glb`, `bike_chopper_yellow.glb`), *Motorcycle, Suzuki SV650* por Paul Spooner (`bike_naked_blue.glb`) y *Motorcycle* por jeremy (`bike_sport_futuristic.glb`), descargadas de [Poly Pizza](https://poly.pizza) bajo licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Detalle en `assets/models/bikes/LICENSE.txt`.
- Pilotos: Quaternius Universal Base Characters (CC0), ver `assets/models/LICENSE_Universal_Base_Characters.txt`.
