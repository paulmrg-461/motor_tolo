using System.Collections.Generic;
using UnityEngine;

namespace MotorTolo
{
    // Nucleo de MOTOR TOLO 3D para Unity: menu/garaje, carrera de 6 motos,
    // combate con 21 objetos, trafico, baches, rampas, placas de nitro, La Tomba,
    // modos Eliminacion y Fuga Callejera, pantalla dividida local (1-4) y
    // guardado con PlayerPrefs. Optimizado sin allocs en el bucle de juego.
    public class MotorGame : MonoBehaviour
    {
        public static MotorGame Instance;

        private static readonly System.Comparison<MotorRacer> RacerCompare = CompareRacers;

        public MotorSave save;
        public string state = "menu";
        public MotorInput input;
        public MotorNet net;
        public MotorVoice voice;
        public MotorAudio audio;
        public MotorWorld world;
        public MotorUI ui;

        public readonly List<MotorRacer> racers = new List<MotorRacer>();
        public readonly List<MotorRacer> localPlayers = new List<MotorRacer>();
        private readonly List<MotorRacer> sorted = new List<MotorRacer>();
        public MotorRacer player;
        public MotorRacer cop;
        public MotorRacer nemesis;

        public readonly List<PickupEntity> pickups = new List<PickupEntity>();
        public readonly List<TrafficEntity> traffic = new List<TrafficEntity>();
        public readonly List<PotholeEntity> potholes = new List<PotholeEntity>();
        public readonly List<RampEntity> ramps = new List<RampEntity>();
        public readonly List<NitroPadEntity> nitroPads = new List<NitroPadEntity>();

        public MotorRaceStats stats = new MotorRaceStats();
        public MotorRaceResult results = new MotorRaceResult();

        // HUD / avisos
        public float countdown;
        public int countdownNum = 4;
        public float raceTime;
        public string toastText = "";
        public string toastKind = "info";
        public float toastTimer;
        public string bannerText = "";
        public string bannerSub = "";
        public float bannerTimer;
        public float bannerDuration = 2f;
        public float hurtFlash;
        public float combo;
        public float comboTimer;
        public int comboMax;
        public float furyTimer;
        public int elimCount;
        public float elimTimer;
        public int tramo;
        public float splitStartTime;
        public float splitFlash;
        public float lastSplitTime;
        public int fugaLives;
        public bool fugaArrested;
        public float heat;
        public float copCooldown;
        public float copSirenTimer;
        public float hornCd;
        public string pausedFrom = "";
        public bool resultShown;
        public float resultTimer;
        public int finishCounter;

        // Camaras
        private Camera mainCamera;
        private MotorCamera mainRig;
        private readonly List<MotorCamera> extraRigs = new List<MotorCamera>();

        private Transform racersRoot;
        private Transform entitiesRoot;

        // Lanes reutilizados (sin allocations por frame)
        private readonly float[] laneCenters = new float[10];
        private int laneCount = 4;

        // Distancias locales del cuadro
        private float frontDist;
        private float backDist;

        // Estado de mundo
        private string currentRouteId = "";
        private float copSideFlip;
        private Light sunLight;
        private float sunBaseIntensity = 1f;
        private Color sunBaseColor = Color.white;
        private Color skyBaseColor = Color.white;
        private float lightningTimer = 5f;
        private float lightningFlash;
        public MotorFx fx;
        private static readonly int[] PaintColors = { 0x2f6df6, 0xe8352f, 0x2fa84f, 0xffd23f, 0xff5b8d, 0x8a2be2, 0xff8a2a, 0x38e8ff, 0xf5f5f5 };
        private static readonly int[] PaintAccents = { 0xffd23f, 0xf5f5f5, 0xffd23f, 0x1b2440, 0x38e8ff, 0xffd23f, 0x1b2440, 0x1b2440, 0xe8352f };
        private MotorCityMap cityMap;
        public bool MapOpen { get { return cityMap != null && cityMap.IsOpen; } }
        public bool MapWalking { get { return cityMap != null && cityMap.Walking; } }
        public RenderTexture MapTexture { get { return cityMap != null && cityMap.IsOpen ? cityMap.Texture : null; } }
        public readonly List<MotorChallenge> challenges = new List<MotorChallenge>(3);

        public RouteInfo Route
        {
            get { return MotorData.Routes[Mathf.Clamp(save.route, 0, MotorData.Routes.Length - 1)]; }
        }

        public DifficultyInfo Difficulty()
        {
            return MotorData.Difficulty(save.difficulty);
        }

        public bool InFuga
        {
            get { return save.fugaMode && !save.eliminationMode; }
        }

        public bool InElimination
        {
            get { return save.eliminationMode && !save.fugaMode; }
        }

        public bool InCup
        {
            get { return save.cupMode && save.cup != null && save.cup.active; }
        }

        private bool CupLocked
        {
            get { return save.cupMode && save.cup != null && save.cup.active; }
        }

        private void Awake()
        {
            Instance = this;
            Application.targetFrameRate = -1;
            QualitySettings.vSyncCount = 1;
            QualitySettings.shadows = ShadowQuality.Disable;
            QualitySettings.antiAliasing = 0;
            QualitySettings.pixelLightCount = 1;
            save = MotorSettings.Load();
            input = new MotorInput();
            net = new MotorNet(this);
            voice = new MotorVoice();
            audio = new MotorAudio();
            audio.Init(gameObject);
            ApplySettings();

            racersRoot = new GameObject("Racers").transform;
            racersRoot.SetParent(transform, false);
            entitiesRoot = new GameObject("Entities").transform;
            entitiesRoot.SetParent(transform, false);

            EnsureMainCamera();
            SetupLighting();
            fx = new MotorFx();
            fx.Init(transform);
            ApplySettings();
            cityMap = new MotorCityMap();
            cityMap.Init(MotorData.Routes);
            lightningTimer = Random.Range(4f, 8f);
            world = new MotorWorld();
            currentRouteId = Route.id;
            world.Build(Route, transform);

            ui = GetComponent<MotorUI>();
            if (ui == null) ui = gameObject.AddComponent<MotorUI>();

            SetupRacers();
            ResetEntities();
            EnterMenu();
        }

        private void OnDestroy()
        {
            if (net != null) net.Dispose();
            if (voice != null) voice.Shutdown();
            if (cityMap != null) cityMap.Dispose();
            if (Instance == this) Instance = null;
        }

        public void OpenCityMap()
        {
            if (state != "menu") return;
            if (cityMap == null) { cityMap = new MotorCityMap(); cityMap.Init(MotorData.Routes); }
            cityMap.Open(save.route);
            audio.Play("ui");
        }

        public void CloseCityMap()
        {
            if (cityMap != null) cityMap.Close();
            audio.Play("ui");
        }

        public void ToggleCityWalk()
        {
            if (cityMap != null && cityMap.IsOpen) { cityMap.ToggleWalk(); audio.Play("ui"); }
        }

        public void CityMapSelectRoute(int index)
        {
            if (cityMap == null || !cityMap.IsOpen) return;
            SaveRouteIndex(index);
            cityMap.SetSelected(save.route);
        }

        public void CityMapStartRace()
        {
            if (cityMap != null) cityMap.Close();
            StartRace();
        }

        private void EnsureMainCamera()
        {
            mainCamera = Camera.main;
            if (mainCamera == null)
            {
                Camera found = FindFirstObjectByType<Camera>();
                if (found != null) mainCamera = found;
            }
            if (mainCamera == null)
            {
                GameObject camGo = new GameObject("Main Camera");
                camGo.tag = "MainCamera";
                mainCamera = camGo.AddComponent<Camera>();
            }
            if (mainCamera.GetComponent<AudioListener>() == null)
                mainCamera.gameObject.AddComponent<AudioListener>();
            mainRig = new MotorCamera();
            mainRig.Init(mainCamera);
            mainRig.shakeEnabled = save == null || !save.reducedMotion;
            mainRig.SetViewport(new Rect(0f, 0f, 1f, 1f), true);
        }

        private void SetupLighting()
        {
            GameObject sunGo = new GameObject("SolDireccional");
            sunGo.transform.SetParent(transform, false);
            sunLight = sunGo.AddComponent<Light>();
            sunLight.type = LightType.Directional;
            sunLight.shadows = LightShadows.None;
            sunLight.renderMode = LightRenderMode.Auto;
            sunLight.transform.rotation = Quaternion.Euler(48f, -30f, 0f);
            ApplyLighting();
        }

        private void ApplyLighting()
        {
            if (sunLight == null) return;
            lightningFlash = 0f;
            RouteInfo r = Route;
            skyBaseColor = MotorVisuals.C(r.skyBottom);
            if (r.night)
            {
                sunLight.color = new Color(0.55f, 0.66f, 1f, 1f);
                sunLight.intensity = 0.62f;
                sunLight.transform.rotation = Quaternion.Euler(62f, -40f, 0f);
            }
            else if (r.rain)
            {
                sunLight.color = new Color(0.78f, 0.86f, 1f, 1f);
                sunLight.intensity = 0.88f;
                sunLight.transform.rotation = Quaternion.Euler(52f, -30f, 0f);
            }
            else if (r.weather == "sunset")
            {
                sunLight.color = new Color(1f, 0.78f, 0.55f, 1f);
                sunLight.intensity = 1.22f;
                sunLight.transform.rotation = Quaternion.Euler(38f, -24f, 0f);
            }
            else
            {
                sunLight.color = new Color(1f, 0.96f, 0.88f, 1f);
                sunLight.intensity = 1.15f;
                sunLight.transform.rotation = Quaternion.Euler(48f, -30f, 0f);
            }
            sunBaseColor = sunLight.color;
            sunBaseIntensity = sunLight.intensity;
            ApplyLightningVisual();
        }

        private void ApplyLightningVisual()
        {
            float f = Mathf.Clamp01(lightningFlash);
            if (sunLight != null)
            {
                sunLight.intensity = sunBaseIntensity + f * 2.4f;
                sunLight.color = Color.Lerp(sunBaseColor, Color.white, f);
            }
            Color bg = Color.Lerp(skyBaseColor, Color.white, f * 0.62f);
            if (mainCamera != null) mainCamera.backgroundColor = bg;
            for (int i = 0; i < extraRigs.Count; i++)
            {
                if (extraRigs[i] != null && extraRigs[i].cam != null && extraRigs[i].cam.enabled)
                    extraRigs[i].cam.backgroundColor = bg;
            }
            RenderSettings.fogColor = Color.Lerp(MotorVisuals.C(Route.fog), Color.white, f * 0.5f);
        }

        private void UpdateLightning(float dt)
        {
            if (state == "race" && (Route.rain || Route.night))
            {
                lightningTimer -= dt;
                if (lightningTimer <= 0f && lightningFlash <= 0f)
                {
                    lightningTimer = Random.Range(4.5f, 8.5f);
                    lightningFlash = 1f;
                    audio.Play("thunder");
                    AddCameraTrauma(0.22f);
                    StrikeLightningRival();
                }
            }
            if (lightningFlash > 0f)
            {
                lightningFlash = Mathf.Max(0f, lightningFlash - dt * 3.4f);
                ApplyLightningVisual();
            }
        }

        // Rayo sobre un rival (paridad web): chispas, aviso y -16 de vida/frenazo.
        private void StrikeLightningRival()
        {
            if (racers == null || racers.Count == 0) return;
            MotorRacer target = null;
            int pool = 0;
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r == null || r.isLocal || r.crashed || r.finished || r.dead || !r.active) continue;
                pool++;
                if (Random.Range(0, pool) == 0) target = r;
            }
            if (target == null) return;
            Vector3 fp = RacerFxPos(target, 1.0f);
            if (fx != null)
            {
                fx.Sparks(fp, 0x9fdcff, 22, 12f);
                fx.Sparks(fp + Vector3.up * 0.4f, 0xffffff, 8, 6f);
                fx.SmokePuff(fp, 0xcfd9e2, 3);
            }
            if (voice != null)
                voice.Banner("¡RAYO EN " + (target.cfg.name ?? "").ToUpperInvariant() + "!", "El rival pierde 16 de vida y frena", 2.2f);
            if (target.invuln <= 0f)
            {
                DamageRacer(target, 16f, null, null, 0, false);
                target.speed *= 0.72f;
            }
        }

        // ---------------------------------------------------------
        //  Menu / seleccion
        // ---------------------------------------------------------
        public int PaintCount { get { return PaintColors.Length + 1; } }

        public string PaintName()
        {
            if (save.paint < 0 || save.paint >= PaintColors.Length) return "AUTO";
            return "COLOR " + (save.paint + 1) + "/" + PaintColors.Length;
        }

        public void CyclePaint(int dir)
        {
            if (CupLocked) { ShowToast("🔒 En Copa el garaje está bloqueado", "info"); return; }
            int n = PaintColors.Length + 1;
            int cur = Mathf.Clamp(save.paint + 1, 0, n - 1);
            cur = ((cur + dir) % n + n) % n;
            save.paint = cur - 1;
            MotorSettings.Save(save);
            audio.Play("ui");
            SetupRacers();
            SetMenuVisibility();
        }

        private static RiderInfo WithPaint(RiderInfo cfg, int color, int accent)
        {
            RiderInfo r = new RiderInfo();
            r.id = cfg.id; r.name = cfg.name; r.full = cfg.full; r.team = cfg.team; r.gender = cfg.gender;
            r.size = cfg.size; r.bodyType = cfg.bodyType; r.hairStyle = cfg.hairStyle; r.bikeStyle = cfg.bikeStyle;
            r.bikeModel = cfg.bikeModel; r.bio = cfg.bio; r.skin = cfg.skin; r.hair = cfg.hair;
            r.shirt = cfg.shirt; r.shorts = cfg.shorts; r.accent = cfg.accent;
            r.bikeColor = color; r.bikeAccent = accent; r.build = cfg.build;
            r.beard = cfg.beard; r.mustache = cfg.mustache; r.bigTeeth = cfg.bigTeeth; r.camisilla = cfg.camisilla;
            return r;
        }

        public void SelectRider(int index)
        {
            if (CupLocked) { ShowToast("🔒 En Copa el garaje está bloqueado", "info"); return; }
            int len = MotorData.Riders.Length;
            int next = ((index % len) + len) % len;
            if (next == save.rider) return;
            save.rider = next;
            MotorSettings.Save(save);
            audio.Play("ui");
            SetupRacers();
            ResetEntities();
            SetMenuVisibility();
        }

        public void CycleRider(int dir)
        {
            if (CupLocked) { ShowToast("🔒 En Copa el garaje está bloqueado", "info"); return; }
            SelectRider(save.rider + dir);
        }

        public void CycleRoute(int dir)
        {
            if (CupLocked) { ShowToast("🔒 En Copa la ruta está fijada", "info"); return; }
            save.route = ((save.route + dir) % MotorData.Routes.Length + MotorData.Routes.Length) % MotorData.Routes.Length;
            MotorSettings.Save(save);
            audio.Play("ui");
            RebuildWorld();
            SetupRacers();
            ResetEntities();
            SetMenuVisibility();
        }

        public void SetDifficulty(int index)
        {
            if (CupLocked) { ShowToast("🔒 En Copa la dificultad está fijada", "info"); return; }
            save.difficulty = Mathf.Clamp(index, 0, MotorData.Difficulties.Length - 1);
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void SetHumans(int count)
        {
            save.humans = Mathf.Clamp(count, 1, 4);
            if (save.fugaMode) save.humans = 1;
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void SetStyle(string id)
        {
            if (CupLocked) { ShowToast("🔒 En Copa el estilo está fijado", "info"); return; }
            save.style = id;
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void SetNeon(string id)
        {
            if (CupLocked) { ShowToast("🔒 En Copa el garaje está bloqueado", "info"); return; }
            save.neon = id;
            MotorSettings.Save(save);
            audio.Play("ui");
            SetupRacers();
            SetMenuVisibility();
        }

        public void SetBikeModel(string id)
        {
            if (CupLocked) { ShowToast("🔒 En Copa el garaje está bloqueado", "info"); return; }
            save.bikeModel = id;
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void SetModeNormal()
        {
            bool wasCup = save.cupMode || save.cup != null;
            save.eliminationMode = false;
            save.fugaMode = false;
            save.cupMode = false;
            save.cup = null;
            MotorSettings.Save(save);
            audio.Play("ui");
            if (wasCup && state == "menu") { SetupRacers(); ResetEntities(); SetMenuVisibility(); }
            ShowToast("🎯 MODO AMISTOSO", "info");
        }

        public void ToggleElimination()
        {
            bool wasCup = save.cupMode || save.cup != null;
            save.eliminationMode = !save.eliminationMode;
            if (save.eliminationMode)
            {
                save.fugaMode = false;
                save.cupMode = false;
                save.cup = null;
                if (save.humans > 1) save.humans = 1;
            }
            MotorSettings.Save(save);
            audio.Play("ui");
            if (wasCup && save.eliminationMode && state == "menu") { SetupRacers(); ResetEntities(); SetMenuVisibility(); }
            ShowToast(save.eliminationMode ? "💀 ELIMINACIÓN CALLEJERA activada" : "🎯 MODO AMISTOSO", "info");
        }

        public void ToggleFuga()
        {
            bool wasCup = save.cupMode || save.cup != null;
            save.fugaMode = !save.fugaMode;
            if (save.fugaMode)
            {
                save.eliminationMode = false;
                save.cupMode = false;
                save.cup = null;
                save.humans = 1;
            }
            MotorSettings.Save(save);
            audio.Play("ui");
            if (wasCup && save.fugaMode && state == "menu") { SetupRacers(); ResetEntities(); SetMenuVisibility(); }
            ShowToast(save.fugaMode ? "🚔 FUGA CALLEJERA: escapá de La Tomba con 3 vidas" : "🎯 MODO AMISTOSO", "info");
        }

        public void ToggleCup()
        {
            if (CupLocked) { ShowToast("🏆 Copa en curso · usa ABANDONAR COPA en el panel derecho", "info"); return; }
            save.eliminationMode = false;
            save.fugaMode = false;
            save.humans = 1;
            BeginCup();
        }

        public void AbandonCup()
        {
            save.cupMode = false;
            if (save.cup != null) save.cup.active = false;
            save.cup = null;
            MotorSettings.Save(save);
            audio.Play("ui");
            if (state == "menu") { SetupRacers(); ResetEntities(); SetMenuVisibility(); }
            ShowToast("🏆 Copa abandonada · modo amistoso", "info");
        }

        public void BeginCup()
        {
            if (state != "menu" && state != "finished") return;
            save.eliminationMode = false;
            save.fugaMode = false;
            save.humans = 1;
            if (racers.Count == 0) SetupRacers();
            MotorCupState cup = new MotorCupState();
            cup.active = true;
            cup.stage = 0;
            cup.standings = new MotorCupStanding[6];
            cup.history = new string[0];
            int idx = 0;
            MotorRacer local = null;
            for (int i = 0; i < racers.Count; i++) if (racers[i].isLocal) { local = racers[i]; break; }
            if (local == null) local = CreateMenuRacerInfo();
            cup.standings[idx] = new MotorCupStanding { id = local.cfg.id, name = local.cfg.full, isPlayer = true, points = 0 };
            idx++;
            for (int i = 0; i < racers.Count && idx < 6; i++)
            {
                MotorRacer r = racers[i];
                if (r.isLocal) continue;
                bool dup = false;
                for (int j = 0; j < idx; j++) if (cup.standings[j].id == r.cfg.id) dup = true;
                if (dup) continue;
                cup.standings[idx] = new MotorCupStanding { id = r.cfg.id, name = r.cfg.full, isPlayer = false, points = 0 };
                idx++;
            }
            for (int k = 0; k < MotorData.Riders.Length && idx < 6; k++)
            {
                RiderInfo ri = MotorData.Riders[k];
                bool dup = false;
                for (int j = 0; j < idx; j++) if (cup.standings[j].id == ri.id) dup = true;
                if (dup) continue;
                cup.standings[idx] = new MotorCupStanding { id = ri.id, name = ri.full, isPlayer = false, points = 0 };
                idx++;
            }
            save.cup = cup;
            save.cupMode = true;
            save.route = Mathf.Clamp(FindRouteIndex(MotorData.CupRouteIds[0]), 0, MotorData.Routes.Length - 1);
            MotorSettings.Save(save);
            RebuildWorld();
            SetupRacers();
            ResetEntities();
            SetMenuVisibility();
            audio.Play("ui");
            ShowToast("🏆 COPA DEL BARRIO: 4 fechas · puntos 10-7-5-3-2-1", "info");
        }

        private MotorRacer CreateMenuRacerInfo()
        {
            RiderInfo ri = MotorData.Riders[Mathf.Clamp(save.rider, 0, MotorData.Riders.Length - 1)];
            RiderSizeInfo size = FindSize(ri.size);
            BodyProfileInfo body = FindBody(ri.bodyType);
            MotorRacer r = new MotorRacer();
            r.cfg = ri;
            r.isPlayer = true;
            r.isLocal = true;
            r.localIdx = 0;
            r.maxHp = Mathf.Max(40, Mathf.RoundToInt(size.hp + body.hp));
            r.hp = r.maxHp;
            r.baseMaxSpeed = 52f;
            r.power = size.power * body.power;
            r.stability = size.stability * body.stability;
            return r;
        }

        public void NextCupStage()
        {
            if (save.cup == null || !CupLocked) return;
            if (save.cup.stage >= MotorData.CupRouteIds.Length - 1) return;
            save.cup.stage++;
            int ri = FindRouteIndex(MotorData.CupRouteIds[save.cup.stage]);
            if (ri >= 0) save.route = ri;
            MotorSettings.Save(save);
            RebuildWorld();
            SetupRacers();
            ResetEntities();
            SetMenuVisibility();
            StartRace();
        }

        public void NewCup()
        {
            save.cup = null;
            save.cupMode = false;
            save.route = Mathf.Clamp(FindRouteIndex(MotorData.CupRouteIds[0]), 0, MotorData.Routes.Length - 1);
            state = "menu";
            RebuildWorld();
            SetupRacers();
            ResetEntities();
            SetMenuVisibility();
            BeginCup();
            StartRace();
        }

        private int FindRouteIndex(string id)
        {
            for (int i = 0; i < MotorData.Routes.Length; i++)
                if (MotorData.Routes[i].id == id) return i;
            return -1;
        }

        private int FindRiderIndex(string id)
        {
            for (int i = 0; i < MotorData.Riders.Length; i++)
                if (MotorData.Riders[i].id == id) return i;
            return -1;
        }

        // ---------------------------------------------------------
        //  Retos del Barrio
        // ---------------------------------------------------------
        private void AddChallenge(string id, string icon, string label, float target, int reward)
        {
            MotorChallenge c = new MotorChallenge();
            c.id = id; c.icon = icon; c.label = label; c.target = target; c.reward = reward;
            challenges.Add(c);
        }

        private void PrepareChallenges()
        {
            challenges.Clear();
            int m = Mathf.Clamp(save.difficulty, 0, 2);
            int routeIdx = Mathf.Clamp(save.route, 0, MotorData.Routes.Length - 1);
            int seed = (save.races * 3 + routeIdx * 2 + save.rider + m * 5) & 0x7fffffff;
            int ci = seed % 5;
            if (ci == 0) AddChallenge("kos", "💥", "Tumbá a " + (1 + m) + (m == 0 ? " rival" : " rivales"), 1 + m, 55 + m * 15);
            else if (ci == 1) AddChallenge("combo", "🔥", "Alcanzá racha x" + (3 + m), 3 + m, 50 + m * 15);
            else if (ci == 2) AddChallenge("hits", "👊", "Conectá " + (6 + m * 4) + " golpes", 6 + m * 4, 40 + m * 10);
            else if (ci == 3) AddChallenge("weaponsHit", "🪵", "Golpeá " + (1 + m) + (m == 0 ? " vez" : " veces") + " con objeto", 1 + m, 45 + m * 10);
            else AddChallenge("fury", "⚡", "Activá FURIA " + (1 + m) + (m == 0 ? " vez" : " veces"), 1 + m, 50 + m * 10);

            int si = (seed + routeIdx + seed / 3 + 1) % 7;
            if (si == 0) AddChallenge("pickups", "🎁", "Agarrá " + (2 + m) + " objetos", 2 + m, 45 + m * 10);
            else if (si == 1) AddChallenge("potholesDodged", "🕳️", "Esquivá " + (2 + m * 2) + " baches", 2 + m * 2, 45 + m * 10);
            else if (si == 2) AddChallenge("topSpeed", "🏎️", "Llegá a " + (150 + m * 20) + " km/h", 150 + m * 20, 40 + m * 10);
            else if (si == 3) AddChallenge("drift", "💫", "Derrapá " + (3 + m * 2) + " segundos", 3 + m * 2, 50 + m * 10);
            else if (si == 4) AddChallenge("jumps", "🛫", "Saltá " + (1 + m) + (m == 0 ? " rampa" : " rampas"), 1 + m, 55 + m * 10);
            else if (si == 5) AddChallenge("nitroPads", "⚡", "Agarrá " + (1 + m) + (m == 0 ? " placa" : " placas") + " de nitro", 1 + m, 50 + m * 10);
            else AddChallenge("rams", "💥", "Embestí " + (1 + m) + (m == 0 ? " rival" : " rivales") + " con nitro", 1 + m, 55 + m * 10);

            int mi = (seed + save.rider + routeIdx + 1) % 2;
            if (mi == 0) AddChallenge("finishTop", "🏁", "Terminá entre los " + (m == 2 ? 2 : 3) + " primeros", m == 2 ? 2 : 3, 80 + m * 15);
            else AddChallenge("noDeath", "🛡️", "Terminá vivo, sin morir", 1, 75);
        }

        public void AdvanceChallenge(string id, float amount, bool absolute = false)
        {
            if (string.IsNullOrEmpty(id) || state != "race") return;
            for (int i = 0; i < challenges.Count; i++)
            {
                MotorChallenge c = challenges[i];
                if (c.id != id || c.done || c.failed) continue;
                if (absolute) c.progress = Mathf.Max(c.progress, amount);
                else c.progress += amount;
                if (c.progress >= c.target) AwardChallenge(c);
                return;
            }
        }

        private void AwardChallenge(MotorChallenge c)
        {
            if (c == null || c.awarded) return;
            c.awarded = true;
            c.done = true;
            c.progress = c.target;
            stats.challengeCoins += c.reward;
            stats.challengesDone++;
            ShowToast("✅ RETO: " + c.label + " · +" + c.reward + " 🪙", "pickup");
            audio.Play("pickup");
        }

        public float f4Progress(float distance)
        {
            float len = Route.length;
            return len > 0f ? Mathf.Clamp01(distance / len) : 0f;
        }

        public void SaveRouteIndex(int index)
        {
            if (CupLocked) { ShowToast("🔒 En Copa la ruta está fijada", "info"); return; }
            index = Mathf.Clamp(index, 0, MotorData.Routes.Length - 1);
            if (index == save.route) return;
            save.route = index;
            MotorSettings.Save(save);
            audio.Play("ui");
            RebuildWorld();
            SetupRacers();
            ResetEntities();
            SetMenuVisibility();
        }

        public bool BuyUpgrade(string id)
        {
            if (save.eliminationMode || save.fugaMode || CupLocked) return false;
            bool ok = MotorSettings.BuyUpgrade(save, id);
            if (ok) audio.Play("pickup");
            else audio.Play("ui");
            return ok;
        }

        public void ResetProgress()
        {
            save.coins = 120;
            save.xp = 0;
            save.races = 0;
            save.wins = 0;
            save.kos = 0;
            save.bestRoute = -1;
            save.bestTime = 0f;
            save.bestRouteTime = -1;
            save.bestRouteBest = 0f;
            save.riderWins = new int[MotorData.Riders.Length];
            save.routeBestTimes = new float[MotorData.Routes.Length];
            save.podiums = 0;
            save.winStreak = 0;
            save.bestWinStreak = 0;
            save.eliminationMode = false;
            save.fugaMode = false;
            save.cupMode = false;
            save.cup = null;
            save.cups = 0;
            save.challengesDone = 0;
            save.challengeCoins = 0;
            save.nemesisWins = 0;
            save.humans = 1;
            save.upgrades = new MotorUpgrades();
            MotorSettings.Save(save);
            audio.Play("ui");
            if (state == "menu") { SetupRacers(); ResetEntities(); SetMenuVisibility(); }
            ShowToast("Progreso reiniciado", "info");
        }

        public void ToggleMute()
        {
            save.muted = !save.muted;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
            ShowToast(save.muted ? "🔇 Sonido silenciado" : "🔊 Sonido activado", "info");
        }

        public void ApplySettings()
        {
            if (save == null) return;
            if (audio != null)
            {
                audio.SetMuted(save.muted);
                audio.SetVolumes(save.musicVolume, save.sfxVolume);
            }
            if (voice != null)
            {
                voice.SetMuted(save.muted);
                voice.SetVolume(save.voiceVolume);
            }
            if (fx != null) fx.SetEnabled(save.particles);
            int gq = Mathf.Clamp(save.graphicsQuality, 0, 3);
            bool low = save.performanceMode || save.batterySaver || gq == 3 ||
                (gq == 0 && Application.isMobilePlatform);
            bool medium = !low && (gq == 2 || (gq == 0 && Application.isMobilePlatform));
            int cap = save.batterySaver ? Mathf.Min(30, save.fpsLimit) : save.fpsLimit;
            Application.targetFrameRate = Mathf.Clamp(cap, 30, 120);
            if (mainRig != null) mainRig.shakeEnabled = !save.reducedMotion;
            for (int i = 0; i < extraRigs.Count; i++)
                if (extraRigs[i] != null) extraRigs[i].shakeEnabled = !save.reducedMotion;
            QualitySettings.shadows = low ? ShadowQuality.Disable : (medium ? ShadowQuality.HardOnly : ShadowQuality.All);
            QualitySettings.antiAliasing = low ? 0 : (medium ? 0 : 2);
            QualitySettings.shadowDistance = low ? 0f : (medium ? 24f : 45f);
            QualitySettings.pixelLightCount = low ? 2 : (medium ? 3 : 4);
            Screen.sleepTimeout = save.batterySaver ? SleepTimeout.SystemSetting : SleepTimeout.NeverSleep;
        }

        public void SetMusicVolume(float v)
        {
            save.musicVolume = Mathf.Clamp01(v);
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
        }

        public void SetSfxVolume(float v)
        {
            save.sfxVolume = Mathf.Clamp01(v);
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
        }

        public void SetVoiceVolume(float v)
        {
            save.voiceVolume = Mathf.Clamp01(v);
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
        }

        public void ToggleSubtitles()
        {
            save.subtitles = !save.subtitles;
            MotorSettings.Save(save);
            audio.Play("ui");
            ShowToast(save.subtitles ? "Subtítulos activados" : "Subtítulos desactivados", "info");
        }

        public void ToggleAutoThrottle()
        {
            save.autoThrottle = !save.autoThrottle;
            MotorSettings.Save(save);
            audio.Play("ui");
            ShowToast(save.autoThrottle ? "Auto-acelerar activado" : "Auto-acelerar desactivado", "info");
        }

        public void ToggleHighContrast()
        {
            save.highContrast = !save.highContrast;
            MotorSettings.Save(save);
            audio.Play("ui");
            ShowToast(save.highContrast ? "Alto contraste activado" : "Alto contraste desactivado", "info");
        }

        public void ToggleParticles()
        {
            save.particles = !save.particles;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
            ShowToast(save.particles ? "Partículas activadas" : "Partículas desactivadas", "info");
        }

        public void ToggleReducedMotion()
        {
            save.reducedMotion = !save.reducedMotion;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
            ShowToast(save.reducedMotion ? "Movimiento reducido" : "Movimiento normal", "info");
        }

        public void ToggleShowFps()
        {
            save.showFps = !save.showFps;
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void ToggleLeftHanded()
        {
            save.leftHanded = !save.leftHanded;
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void SetTouchScale(float v)
        {
            save.touchScale = Mathf.Clamp(v, 0.75f, 1.35f);
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void SetTouchOpacity(float v)
        {
            save.touchOpacity = Mathf.Clamp(v, 0.35f, 1f);
            MotorSettings.Save(save);
            audio.Play("ui");
        }

        public void TogglePerformanceMode()
        {
            save.performanceMode = !save.performanceMode;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
            ShowToast(save.performanceMode ? "Modo rendimiento activado" : "Modo rendimiento desactivado", "info");
        }

        public void CycleGraphicsQuality()
        {
            save.graphicsQuality = (Mathf.Clamp(save.graphicsQuality, 0, 3) + 1) % 4;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
        }

        public void ToggleBatterySaver()
        {
            save.batterySaver = !save.batterySaver;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
            ShowToast(save.batterySaver ? "Ahorro de bateria: 30 FPS" : "Ahorro de bateria desactivado", "info");
        }

        public void SetFpsLimit(int fps)
        {
            if (fps != 30 && fps != 60 && fps != 120) fps = 120;
            save.fpsLimit = fps;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
        }

        public void TestSound()
        {
            if (audio != null) { audio.Play("hit", 0.9f); audio.Play("coin", 0.7f); }
        }

        public void TestVoice()
        {
            if (voice != null)
            {
                voice.Say("Probando la voz del comentarista en español.", "Comentarista en español", 2.4f, false);
                voice.Banner("VOZ DE PRUEBA", "Comentarista en español", 1.8f);
            }
        }

        public void ResetSettings()
        {
            save.muted = false;
            save.subtitles = true;
            save.autoThrottle = false;
            save.musicVolume = 0.7f;
            save.sfxVolume = 0.85f;
            save.voiceVolume = 0.95f;
            save.particles = true;
            save.reducedMotion = false;
            save.highContrast = false;
            save.performanceMode = false;
            save.graphicsQuality = 0;
            save.batterySaver = false;
            save.showFps = false;
            save.fpsLimit = 120;
            save.touchScale = 1f;
            save.touchOpacity = 1f;
            save.leftHanded = false;
            MotorSettings.Save(save);
            ApplySettings();
            audio.Play("ui");
            ShowToast("Ajustes restablecidos", "info");
        }

        private void RebuildWorld()
        {
            currentRouteId = Route.id;
            if (audio != null) audio.SetRouteAmbience(Route.id);
            world.Build(Route, transform);
            world.SetCameraBackground(mainCamera);
            for (int i = 0; i < extraRigs.Count; i++)
                if (extraRigs[i].cam != null) world.SetCameraBackground(extraRigs[i].cam);
            ApplyLighting();
        }

        public void EnterMenu()
        {
            state = "menu";
            countdown = 0f;
            pausedFrom = "";
            results.valid = false;
            resultShown = false;
            if (currentRouteId != Route.id) RebuildWorld();
            else world.ResetToStart();
            ResetCamerasToMain();
            world.SetCameraBackground(mainCamera);
            ApplyLighting();
            motorSetupMenuRacers();
            ResetEntities();
            SetMenuVisibility();
            mainRig.Reset();
            audio.StartAmbient();
            audio.UpdateEngine(0.12f, false);
            if (voice != null) voice.Clear();
        }

        private void motorSetupMenuRacers()
        {
            if (racers.Count == 0) SetupRacers();
        }

        public void ToMenu()
        {
            if (net != null)
            {
                if (net.mode == "client") net.Leave();
                else if (net.mode == "host") net.SendMenu();
            }
            DeactivateCop();
            EnterMenu();
            audio.Play("ui");
        }

        public void EnterMenuFromNet()
        {
            DeactivateCop();
            EnterMenu();
        }

        public void RestartRace()
        {
            state = "menu";
            StartRace();
        }

        public void StartRace()
        {
            audio.Play("ui");
            if (cityMap != null && cityMap.IsOpen) cityMap.Close();
            if (save.cupMode)
            {
                save.eliminationMode = false;
                save.fugaMode = false;
                save.humans = 1;
                if (!InCup)
                {
                    state = "menu";
                    BeginCup();
                }
                else
                {
                    int wantRoute = FindRouteIndex(MotorData.CupRouteIds[Mathf.Clamp(save.cup.stage, 0, MotorData.CupRouteIds.Length - 1)]);
                    if (wantRoute >= 0 && save.route != wantRoute) save.route = wantRoute;
                }
            }
            if (InFuga) save.humans = 1;
            save.humans = Mathf.Clamp(save.humans, 1, 4);
            MotorSettings.Save(save);

            if (currentRouteId != Route.id) RebuildWorld();
            else world.ResetToStart();
            results.valid = false;
            resultShown = false;
            results.board.Clear();
            raceTime = 0f;
            finishCounter = 0;
            combo = 0f;
            comboTimer = 0f;
            comboMax = 0;
            furyTimer = 0f;
            tramo = 0;
            splitStartTime = 0f;
            splitFlash = 0f;
            lastSplitTime = 0f;
            hurtFlash = 0f;
            hornCd = 0f;
            countdown = 3.2f;
            countdownNum = 4;
            elimTimer = InElimination ? 30f : 0f;
            elimCount = 0;
            fugaLives = InFuga ? 3 : 0;
            fugaArrested = false;
            heat = InFuga ? 3f : 0f;
            copCooldown = 0f;
            copSirenTimer = 0f;
            stats.Reset();
            PrepareChallenges();
            toastTimer = 0f;
            bannerTimer = 0f;
            lightningTimer = Random.Range(4f, 8f);
            lightningFlash = 0f;

            SetupRacers();
            if (net != null && net.mode == "host") net.SendStartRoster();
            PlaceRacersOnGrid(true);
            ResetEntities();
            SetupRaceCameras();
            ApplyLighting();
            state = "countdown";
            SetMenuVisibility();
            audio.StartAmbient();
            audio.SetRouteAmbience(Route.id);
            if (InElimination) ShowBanner("💀 ELIMINACIÓN CALLEJERA", "cada 30 s vuela el último", 2.4f);
            else if (InFuga) ShowBanner("🚔 FUGA CALLEJERA", "escapá de La Tomba · 3 vidas de fuga", 2.6f);
            else if (InCup) ShowBanner("🏆 COPA DEL BARRIO · FECHA " + (save.cup.stage + 1) + "/" + MotorData.CupRouteIds.Length, Route.name, 2.3f);
            else if (nemesis != null) ShowBanner("👑 NÉMESIS: " + nemesis.cfg.name, "vencelo para +120 monedas y +80 XP", 2.2f);
            ShowToast("¡Abrance la carrera!", "info");
            if (voice != null) voice.Say("¡Que comience la carrera en " + Route.name + "!");
        }

        // ---------------------------------------------------------
        //  Configuracion de corredores
        // ---------------------------------------------------------
        private void RecomputeLanes()
        {
            laneCount = Mathf.Clamp(Route.lanes, 1, laneCenters.Length);
            float usable = (Route.roadHalf - 1.85f) * 2f;
            float w = usable / laneCount;
            float start = -usable * 0.5f + w * 0.5f;
            for (int i = 0; i < laneCount; i++) laneCenters[i] = start + i * w;
        }

        private void ClearRacers()
        {
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r != null && r.visual != null) MotorVisuals.DestroyVisual(r.visual);
            }
            racers.Clear();
            localPlayers.Clear();
            player = null;
            nemesis = null;
            if (cop != null)
            {
                if (cop.visual != null) MotorVisuals.DestroyVisual(cop.visual);
                cop = null;
            }
        }

        private void SetupRacers()
        {
            ClearRacers();
            RecomputeLanes();
            float[] gridX = new float[6];
            float[] gridD = new float[6];
            gridX[0] = laneCenters[0]; gridD[0] = 0f;
            gridX[1] = laneCenters[Mathf.Min(1, laneCount - 1)]; gridD[1] = 0f;
            gridX[2] = laneCenters[Mathf.Min(2, laneCount - 1)]; gridD[2] = 0f;
            gridX[3] = laneCenters[Mathf.Min(3, laneCount - 1)]; gridD[3] = 0f;
            gridX[4] = (gridX[0] + gridX[1]) * 0.5f; gridD[4] = -4.4f;
            gridX[5] = (gridX[2] + gridX[3]) * 0.5f; gridD[5] = -4.4f;

            int localN = Mathf.Clamp(save.humans, 1, 4);
            if (InFuga || InCup) localN = 1;
            bool netHost = net != null && net.mode == "host" && net.clients.Count > 0;
            if (netHost) localN = 1;

            RiderInfo[] localCfgs = new RiderInfo[4];
            localCfgs[0] = MotorData.Riders[Mathf.Clamp(save.rider, 0, MotorData.Riders.Length - 1)];
            if (InCup && save.cup != null && save.cup.standings != null)
            {
                for (int i = 0; i < save.cup.standings.Length; i++)
                {
                    if (save.cup.standings[i] != null && save.cup.standings[i].isPlayer)
                    {
                        int prIdx = FindRiderIndex(save.cup.standings[i].id);
                        if (prIdx >= 0) localCfgs[0] = MotorData.Riders[prIdx];
                        break;
                    }
                }
            }
            int localCount = 1;
            if (InCup) localN = 1;
            for (int k = 1; k < MotorData.Riders.Length && localCount < localN; k++)
            {
                RiderInfo cand = MotorData.Riders[(save.rider + k) % MotorData.Riders.Length];
                bool dup = false;
                for (int j = 0; j < localCount; j++) if (localCfgs[j].id == cand.id) dup = true;
                if (!dup) localCfgs[localCount++] = cand;
            }
            localN = localCount;

            int needRivals = 6 - localN;
            RiderInfo[] rivalCfgs = new RiderInfo[6];
            int rivalCount = 0;
            if (netHost) needRivals = 6 - localN - net.clients.Count;
            if (InCup && save.cup != null && save.cup.standings != null)
            {
                for (int i = 0; i < save.cup.standings.Length && rivalCount < needRivals; i++)
                {
                    MotorCupStanding st = save.cup.standings[i];
                    if (st == null || st.isPlayer) continue;
                    int rIdx = FindRiderIndex(st.id);
                    if (rIdx < 0) continue;
                    bool dupCup = false;
                    for (int j = 0; j < localCount; j++) if (localCfgs[j].id == MotorData.Riders[rIdx].id) dupCup = true;
                    for (int j = 0; j < rivalCount; j++) if (rivalCfgs[j].id == MotorData.Riders[rIdx].id) dupCup = true;
                    if (!dupCup) rivalCfgs[rivalCount++] = MotorData.Riders[rIdx];
                }
            }
            for (int step = 1; step < MotorData.Riders.Length * 2 && rivalCount < needRivals; step++)
            {
                RiderInfo cand = MotorData.Riders[(save.rider + step * 2) % MotorData.Riders.Length];
                bool used = false;
                for (int j = 0; j < localN; j++) if (localCfgs[j].id == cand.id) used = true;
                for (int j = 0; j < rivalCount; j++) if (rivalCfgs[j].id == cand.id) used = true;
                if (!used) rivalCfgs[rivalCount++] = cand;
            }
            for (int k = 0; k < MotorData.Riders.Length && rivalCount < needRivals; k++)
            {
                RiderInfo cand = MotorData.Riders[k];
                bool used = false;
                for (int j = 0; j < localN; j++) if (localCfgs[j].id == cand.id) used = true;
                for (int j = 0; j < rivalCount; j++) if (rivalCfgs[j].id == cand.id) used = true;
                if (!used) rivalCfgs[rivalCount++] = cand;
            }

            int[] localSlots = { 4, 5, 2, 3 };
            bool[] slotUsed = new bool[6];
            for (int i = 0; i < localN; i++)
            {
                int slot = localSlots[i];
                slotUsed[slot] = true;
                MotorRacer r = CreateRacer(localCfgs[i], true, i, i, slot, gridX[slot], gridD[slot], false);
                racers.Add(r);
                localPlayers.Add(r);
                if (i == 0) player = r;
            }
            if (netHost)
            {
                int[] remoteSlots = { 0, 1, 2 };
                for (int ci = 0; ci < net.clients.Count && ci < 3; ci++)
                {
                    MotorNetPeer peer = net.clients[ci];
                    RiderInfo rcfg = MotorData.Riders[Mathf.Clamp(peer.riderIdx, 0, MotorData.Riders.Length - 1)];
                    int slot = remoteSlots[ci];
                    if (slotUsed[slot]) continue;
                    slotUsed[slot] = true;
                    MotorRacer rr = CreateRacer(rcfg, false, -1, racers.Count, slot, gridX[slot], gridD[slot], false);
                    rr.netControlled = true;
                    rr.netSlot = peer.id;
                    rr.isPlayer = false;
                    rr.isLocal = false;
                    rr.ctrl.Clear();
                    peer.racerIndex = racers.Count;
                    racers.Add(rr);
                }
            }
            int rSlot = 0;
            for (int i = 0; i < rivalCount; i++)
            {
                while (rSlot < 6 && slotUsed[rSlot]) rSlot++;
                if (rSlot >= 6) rSlot = 5;
                slotUsed[rSlot] = true;
                MotorRacer r = CreateRacer(rivalCfgs[i], false, -1, racers.Count, rSlot, gridX[rSlot], gridD[rSlot], false);
                racers.Add(r);
            }
            for (int i = 0; i < racers.Count; i++) racers[i].id = i;

            // Nemesis: el rival mas fuerte (solo IA, no jugadores remotos)
            MotorRacer best = null;
            float bestScore = -1f;
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r.isLocal || r.netControlled) continue;
                float sc = r.baseMaxSpeed * r.power;
                if (sc > bestScore) { bestScore = sc; best = r; }
            }
            nemesis = best;
            if (nemesis != null) nemesis.isNemesis = true;

            CreateCop();
            UpdateRanks();
            if (state == "menu") SetMenuVisibility();
        }

        private MotorRacer CreateRacer(RiderInfo cfg, bool isLocal, int localIdx, int idx, int gridSlot, float gridX, float gridD, bool isCopRacer)
        {
            RiderSizeInfo size = FindSize(cfg.size);
            BodyProfileInfo body = FindBody(cfg.bodyType);
            bool local = isLocal && !isCopRacer;

            string styleId = local ? save.style : "balanced";
            if (MotorData.Style(styleId) == null) styleId = "balanced";

            int engineLv = local ? MotorSettings.UpgradeLevel(save, "engine") : 0;
            int armorLv = local ? MotorSettings.UpgradeLevel(save, "armor") : 0;
            int weaponLv = local ? MotorSettings.UpgradeLevel(save, "weapon") : 0;
            int nitroLv = local ? MotorSettings.UpgradeLevel(save, "nitro") : 0;

            MotorRacer r = new MotorRacer();
            r.cfg = cfg;
            r.id = idx;
            r.gridSlot = gridSlot;
            r.localIdx = local ? localIdx : -1;
            r.isLocal = local;
            r.isPlayer = local && localIdx == 0;
            r.isCop = isCopRacer;
            r.styleId = styleId;
            r.maxHp = Mathf.Max(40, Mathf.RoundToInt(size.hp + body.hp)) + armorLv * 8;
            r.hp = r.maxHp;
            r.baseMaxSpeed = 52f * size.speed * body.speed * (1f + engineLv * 0.025f);
            float accelBase = 14.2f + (cfg.size == "small" ? 1.05f : cfg.size == "big" ? -0.85f : cfg.size == "tall" ? 0.55f : 0f)
                + (cfg.bodyType == "fat" ? -0.3f : cfg.bodyType == "thin" ? 0.25f : 0f);
            r.accel = accelBase;
            r.stability = size.stability * body.stability * (styleId == "brawler" ? 1.08f : 1f);
            r.damageMul = size.damageTaken * body.damageTaken * (styleId == "brawler" ? 0.92f : 1f);
            r.power = size.power * body.power * (1f + weaponLv * 0.07f) * (styleId == "brawler" ? 1.12f : 1f);
            r.boostMul = styleId == "speed" ? 1.24f * 1.05f : 1.24f;
            r.boostRegenMul = (1f + nitroLv * 0.12f) * (styleId == "speed" ? 1.15f : 1f);
            r.boostDrainMul = Mathf.Max(0.5f, 1f - nitroLv * 0.05f);
            r.jumpMul = styleId == "acrobat" ? 1.15f : 1f;
            r.airSteerMul = styleId == "acrobat" ? 0.5f : 0.35f;
            if (local) ApplyBikeMods(r, save.bikeModel);
            r.invuln = local ? 0.8f : 0.4f;
            r.x = gridX;
            r.distance = gridD;
            r.weapon = "fists";
            r.uses = -1;
            r.boost = 100f;
            r.aiLaneTimer = Random.Range(1.0f, 2.4f);
            r.aiThinkTimer = 0f;
            r.aiTargetX = gridX;
            r.aiDesiredX = gridX;
            r.aiDanger = false;
            r.aiBoostTimer = Random.Range(1f, 4f);
            r.aiAttackTimer = Random.Range(0.6f, 2f);
            r.aiAggro = (0.45f + Random.value * 0.4f) * Difficulty().aiAggro;
            r.aiLane = Mathf.Clamp(Mathf.Round((gridX + Route.roadHalf) / (Route.roadHalf * 2f / Mathf.Max(1, laneCount))), 0, laneCount - 1);
            r.jumpMul = styleId == "acrobat" ? 1.15f : 1f;

            NeonOption neon = local ? MotorData.Neon(save.neon) : null;
            string bikeModel = local ? save.bikeModel : "auto";
            RiderInfo paintCfg = cfg;
            if (local && save.paint >= 0 && save.paint < PaintColors.Length)
                paintCfg = WithPaint(cfg, PaintColors[save.paint], PaintAccents[save.paint]);
            r.visual = MotorVisuals.BuildBike(racersRoot, paintCfg, local ? localIdx : 99, styleId, neon, bikeModel, isCopRacer);
            if (r.visual != null && r.visual.root != null)
            {
                r.visual.root.gameObject.SetActive(false);
                r.visual.root.position = new Vector3(MotorMath.RoadCenter(Route, r.distance) + r.x, 0.02f, -r.distance);
                r.visual.root.rotation = Quaternion.Euler(0f, MotorMath.RoadYawDeg(Route, r.distance) + 180f, 0f);
            }
            return r;
        }

        private static void ApplyBikeMods(MotorRacer r, string model)
        {
            switch (model)
            {
                case "sport_red":
                    r.baseMaxSpeed *= 1.05f;
                    r.accel *= 1.02f;
                    r.steerMul *= 0.98f;
                    break;
                case "sport_futuristic":
                    r.boostRegenMul *= 1.20f;
                    r.baseMaxSpeed *= 0.98f;
                    break;
                case "naked_blue":
                    r.steerMul *= 1.12f;
                    r.accel *= 1.08f;
                    r.baseMaxSpeed *= 0.96f;
                    break;
                case "cruiser_blue":
                    r.maxHp += 18;
                    r.hp = r.maxHp;
                    r.stability *= 1.10f;
                    r.baseMaxSpeed *= 0.95f;
                    break;
                case "chopper_yellow":
                    r.baseMaxSpeed *= 1.09f;
                    r.steerMul *= 0.90f;
                    break;
            }
        }

        private RiderSizeInfo FindSize(string id)
        {
            for (int i = 0; i < MotorData.RiderSizes.Length; i++)
                if (MotorData.RiderSizes[i].id == id) return MotorData.RiderSizes[i];
            return MotorData.RiderSizes[MotorData.RiderSizes.Length - 1];
        }

        private BodyProfileInfo FindBody(string id)
        {
            for (int i = 0; i < MotorData.BodyProfiles.Length; i++)
                if (MotorData.BodyProfiles[i].id == id) return MotorData.BodyProfiles[i];
            return MotorData.BodyProfiles[MotorData.BodyProfiles.Length - 1];
        }

        private void CreateCop()
        {
            RiderInfo copCfg = new RiderInfo();
            copCfg.id = "tomba";
            copCfg.name = "LA TOMBA";
            copCfg.full = "La Tomba";
            copCfg.team = "PATRULLA";
            copCfg.gender = "male";
            copCfg.size = "normal";
            copCfg.bodyType = "normal";
            copCfg.build = 1f;
            copCfg.skin = 0xc98d63;
            copCfg.hair = 0x18120d;
            copCfg.hairStyle = "short";
            copCfg.shirt = 0x1b2a4a;
            copCfg.shorts = 0x0f172a;
            copCfg.accent = 0x9fe7ff;
            copCfg.bikeColor = 0x1b2a4a;
            copCfg.bikeAccent = 0x9fe7ff;
            copCfg.bikeStyle = "touring";
            copCfg.bikeModel = "auto";

            MotorRacer r = CreateRacer(copCfg, false, -1, 99, 5, 0f, -34f, true);
            r.isCop = true;
            r.maxHp = 82;
            r.hp = 82;
            r.active = false;
            r.copSide = Random.value < 0.5f ? 1 : -1;
            r.weapon = "fists";
            r.uses = -1;
            cop = r;
            if (cop.visual != null && cop.visual.root != null)
                cop.visual.root.gameObject.SetActive(false);
        }

        private void PlaceRacersOnGrid(bool resetStats)
        {
            RecomputeLanes();
            float[] gridX = new float[6];
            float[] gridD = new float[6];
            gridX[0] = laneCenters[0]; gridD[0] = 0f;
            gridX[1] = laneCenters[Mathf.Min(1, laneCount - 1)]; gridD[1] = 0f;
            gridX[2] = laneCenters[Mathf.Min(2, laneCount - 1)]; gridD[2] = 0f;
            gridX[3] = laneCenters[Mathf.Min(3, laneCount - 1)]; gridD[3] = 0f;
            gridX[4] = (gridX[0] + gridX[1]) * 0.5f; gridD[4] = -4.4f;
            gridX[5] = (gridX[2] + gridX[3]) * 0.5f; gridD[5] = -4.4f;

            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                int slot = Mathf.Clamp(r.gridSlot, 0, 5);
                r.x = gridX[slot];
                r.distance = gridD[slot];
                ResetRacerForGrid(r, resetStats);
            }
            UpdateRanks();
        }

        private void ResetRacerForGrid(MotorRacer r, bool resetStats)
        {
            r.airborne = false;
            r.airY = 0f;
            r.airVy = 0f;
            r.airTime = 0f;
            r.airMax = 0f;
            r.padTurbo = 0f;
            r.trickProgress = 0f;
            r.trickDone = false;
            r.startEarly = false;
            r.startLate = false;
            r.perfectStart = false;
            r.combo = 0f;
            r.comboTimer = 0f;
            r.furyTimer = 0f;
            r.slipstream = false;
            r.slipTime = 0f;
            r.hondaTimer = 0f;
            r.speed = 0f;
            r.steer = 0f;
            r.lean = 0f;
            r.pitch = 0f;
            r.hp = r.maxHp;
            r.shield = 0f;
            r.boost = 100f;
            r.boosting = false;
            r.weapon = "fists";
            r.uses = -1;
            MotorVisuals.SetHeldWeapon(r.visual, "fists");
            r.crashed = false;
            r.crashTimer = 0f;
            r.crashT = 0f;
            r.crashRoll = 0f;
            r.invuln = 1.0f;
            r.attackCd = 0f;
            r.attackAnim = 0f;
            r.attackSide = 1;
            r.stagger = 0f;
            r.dead = false;
            r.eliminated = false;
            r.deadT = 0f;
            r.potholeCd = 0f;
            r.drifting = false;
            r.driftTime = 0f;
            r.slowTimer = 0f;
            r.stunTimer = 0f;
            r.carCd = 0f;
            r.bumperCd = 0f;
            r.ResetReaction();
            r.finished = false;
            r.finishPlace = 0;
            r.finishTime = 0f;
            r.aiTargetX = r.x;
            r.aiDesiredX = r.x;
            r.aiThinkTimer = 0f;
            r.aiDanger = false;
            r.aiLaneTimer = Random.Range(1.0f, 2.2f);
            r.aiBoostTimer = Random.Range(1f, 4f);
            r.aiAttackTimer = Random.Range(0.6f, 2f);
            if (resetStats) { r.kos = 0; r.hits = 0; r.pickups = 0; }
            if (r.visual != null && r.visual.root != null)
            {
                r.visual.root.gameObject.SetActive(true);
                r.visual.root.position = new Vector3(MotorMath.RoadCenter(Route, r.distance) + r.x, 0.02f, -r.distance);
                r.visual.root.rotation = Quaternion.Euler(0f, MotorMath.RoadYawDeg(Route, r.distance) + 180f, 0f);
                if (r.visual.model != null)
                {
                    r.visual.model.localRotation = Quaternion.identity;
                    r.visual.model.localPosition = Vector3.zero;
                }
                if (r.visual.riderRoot != null)
                {
                    r.visual.riderRoot.localRotation = Quaternion.identity;
                    r.visual.riderRoot.localPosition = Vector3.zero;
                }
            }
        }

        private void SetMenuVisibility()
        {
            bool menu = state == "menu";
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r.visual == null || r.visual.root == null) continue;
                if (r.isPlayer)
                {
                    r.visual.root.gameObject.SetActive(true);
                    if (menu)
                    {
                        r.x = 0.15f;
                        r.distance = -1.6f;
                        r.speed = 0f;
                        r.steer = 0f;
                        r.crashed = false;
                        r.dead = false;
                        r.eliminated = false;
                        r.finished = false;
                        r.hp = r.maxHp;
                        r.ResetReaction();
                        r.lean = 0f;
                        r.pitch = 0f;
                        r.visual.root.position = new Vector3(MotorMath.RoadCenter(Route, r.distance) + r.x, 0.02f, -r.distance);
                        r.visual.root.rotation = Quaternion.Euler(0f, MotorMath.RoadYawDeg(Route, r.distance) + 180f, 0f);
                        if (r.visual.model != null)
                        {
                            r.visual.model.localRotation = Quaternion.identity;
                            r.visual.model.localPosition = Vector3.zero;
                        }
                        if (r.visual.riderRoot != null)
                        {
                            r.visual.riderRoot.localRotation = Quaternion.identity;
                            r.visual.riderRoot.localPosition = Vector3.zero;
                        }
                    }
                }
                else
                {
                    r.visual.root.gameObject.SetActive(!menu);
                }
            }
            bool showEntities = !menu;
            for (int i = 0; i < pickups.Count; i++) SetEntityVisible(pickups[i].go, showEntities && pickups[i].active);
            for (int i = 0; i < traffic.Count; i++) SetEntityVisible(traffic[i].go, showEntities && traffic[i].active);
            for (int i = 0; i < potholes.Count; i++) SetEntityVisible(potholes[i].go, showEntities && potholes[i].active);
            for (int i = 0; i < ramps.Count; i++) SetEntityVisible(ramps[i].go, showEntities && ramps[i].active);
            for (int i = 0; i < nitroPads.Count; i++) SetEntityVisible(nitroPads[i].go, showEntities && nitroPads[i].active);
            if (cop != null && cop.visual != null && cop.visual.root != null)
                cop.visual.root.gameObject.SetActive(showEntities && cop.active);
        }

        private static void SetEntityVisible(GameObject go, bool visible)
        {
            if (go != null && go.activeSelf != visible) go.SetActive(visible);
        }

        // ---------------------------------------------------------
        //  Entidades: pickups, trafico, baches, rampas, placas
        // ---------------------------------------------------------
        private void ClearEntities()
        {
            pickups.Clear();
            traffic.Clear();
            potholes.Clear();
            ramps.Clear();
            nitroPads.Clear();
            if (entitiesRoot != null) Destroy(entitiesRoot.gameObject);
            entitiesRoot = new GameObject("Entities").transform;
            entitiesRoot.SetParent(transform, false);
        }

        private void ResetEntities()
        {
            ClearEntities();
            SpawnPickups();
            SpawnCoins();
            SpawnTraffic();
            SpawnPotholes();
            SpawnRamps();
            SpawnNitroPads();
        }

        private string WeightedPickup()
        {
            int total = 0;
            for (int i = 0; i < MotorData.PickupPool.Length; i++) total += MotorData.PickupPool[i].weight;
            int roll = Random.Range(0, Mathf.Max(1, total));
            int acc = 0;
            for (int i = 0; i < MotorData.PickupPool.Length; i++)
            {
                acc += MotorData.PickupPool[i].weight;
                if (roll < acc) return MotorData.PickupPool[i].id;
            }
            return MotorData.PickupPool[0].id;
        }

        private GameObject BuildPickupVisual(string type)
        {
            GameObject go = new GameObject("Pickup_" + type);
            go.transform.SetParent(entitiesRoot, false);
            if (type == "coin")
            {
                MotorVisuals.Prim(go.transform, PrimitiveType.Sphere, "Moneda", new Vector3(0f, 0.9f, 0f),
                    new Vector3(0.38f, 0.38f, 0.38f), MotorVisuals.C(0xffd23f), 0.7f, 0.7f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Aro", new Vector3(0f, 0.9f, 0f),
                    new Vector3(0.26f, 0.05f, 0.26f), MotorVisuals.C(0xffb347), 0.5f, 0.6f).transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                return go;
            }
            int col = (int)MotorVisuals.WeaponColor(type);
            Color c = new Color(((col >> 16) & 255) / 255f, ((col >> 8) & 255) / 255f, (col & 255) / 255f, 1f);
            Vector3 scale = new Vector3(0.36f, 0.95f, 0.36f);
            if (type == "palo" || type == "cadena" || type == "bolillo" || type == "martillo") scale = new Vector3(0.24f, 1.15f, 0.24f);
            else if (type == "silla" || type == "sarten" || type == "ladrillo" || type == "bocina" || type == "extintor" || type == "globo" || type == "bomba") scale = new Vector3(0.62f, 0.62f, 0.62f);
            else if (type == "pavo" || type == "pepino" || type == "pescado" || type == "platano" || type == "mortadela") scale = new Vector3(0.48f, 0.72f, 0.48f);
            else if (type == "cruceta") scale = new Vector3(0.56f, 0.56f, 0.56f);
            GameObject core = MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Arma", new Vector3(0f, 1.05f, 0f), scale, c, 0.25f, 0.46f);
            core.transform.localRotation = Quaternion.Euler(0f, 0f, 18f);
            if (type == "cruceta")
            {
                core.SetActive(false);
                Vector3 cp = new Vector3(0f, 1.08f, 0f);
                Color steel = MotorVisuals.C(0xb8c2d0);
                Color dark = MotorVisuals.C(0x4d5663);
                Color accent = MotorVisuals.C(0xffd23f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "BrazoY", cp, new Vector3(0.085f, 0.5f, 0.085f), steel, 0.8f, 0.3f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "BrazoX", cp, new Vector3(0.085f, 0.5f, 0.085f), steel, 0.8f, 0.3f).transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Sphere, "Cubo", cp, new Vector3(0.2f, 0.2f, 0.2f), dark, 0.8f, 0.35f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Boca0", cp + new Vector3(0f, 0.52f, 0f), new Vector3(0.18f, 0.06f, 0.18f), dark, 0.7f, 0.35f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Boca1", cp + new Vector3(0f, -0.52f, 0f), new Vector3(0.18f, 0.06f, 0.18f), dark, 0.7f, 0.35f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Boca2", cp + new Vector3(0.52f, 0f, 0f), new Vector3(0.18f, 0.06f, 0.18f), dark, 0.7f, 0.35f).transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Boca3", cp + new Vector3(-0.52f, 0f, 0f), new Vector3(0.18f, 0.06f, 0.18f), dark, 0.7f, 0.35f).transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Aro", cp, new Vector3(0.2f, 0.03f, 0.2f), accent, 0.3f, 0.4f).transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            }
            MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Base", new Vector3(0f, 0.16f, 0f),
                new Vector3(0.85f, 0.05f, 0.85f), MotorVisuals.C(0xffd23f), 0.2f, 0.5f);
            return go;
        }

        private GameObject BuildTrafficVisual(int style)
        {
            GameObject go = new GameObject("Traffic_" + style);
            go.transform.SetParent(entitiesRoot, false);
            int[] palette = Route.cityPalette;
            int hex = style == 4 ? 0xffd23f : (palette != null && palette.Length > 0 ? palette[Random.Range(0, palette.Length)] : 0x2f6df6);
            Color bodyCol = MotorVisuals.C(hex);
            float len = 4.0f, bw = 1.8f, bh = 0.68f, by = 0.72f, cabW = 1.6f, cabH = 0.56f, cabL = 2.0f, cabZ = -0.1f, cabY = 1.28f;
            if (style == 1) { len = 3.5f; bw = 1.72f; bh = 0.7f; by = 0.72f; cabW = 1.55f; cabH = 0.6f; cabL = 1.8f; cabZ = -0.15f; cabY = 1.3f; }
            else if (style == 2) { len = 4.4f; bw = 1.95f; bh = 0.86f; by = 0.84f; cabW = 1.78f; cabH = 0.64f; cabL = 2.4f; cabZ = -0.1f; cabY = 1.56f; }
            else if (style == 3) { len = 4.7f; bw = 1.9f; bh = 0.76f; by = 0.78f; cabW = 1.72f; cabH = 0.62f; cabL = 1.55f; cabZ = 0.62f; cabY = 1.44f; }
            else if (style == 4) { len = 4.1f; bw = 1.84f; bh = 0.7f; by = 0.75f; cabW = 1.62f; cabH = 0.56f; cabL = 2.05f; cabZ = -0.1f; cabY = 1.32f; }
            MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Carroceria", new Vector3(0f, by, 0f),
                new Vector3(bw, bh, len), bodyCol, 0.25f, 0.55f);
            MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Cabina", new Vector3(0f, cabY, cabZ),
                new Vector3(cabW, cabH, cabL), MotorVisuals.C(0x1b2534), 0.35f, 0.72f);
            if (style == 3)
            {
                MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Platon", new Vector3(0f, 1.12f, -1.35f),
                    new Vector3(1.68f, 0.4f, 1.75f), MotorVisuals.C(0x232a36), 0.2f, 0.45f);
                MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Carga", new Vector3(0f, 1.36f, -1.35f),
                    new Vector3(1.3f, 0.32f, 1.2f), MotorVisuals.C(0xb07a45), 0f, 0.25f);
            }
            if (style == 4)
            {
                MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "TaxiSign", new Vector3(0f, cabY + cabH * 0.5f + 0.14f, cabZ),
                    new Vector3(0.56f, 0.18f, 0.32f), MotorVisuals.C(0xfff2c9), 0.1f, 0.55f);
            }
            float wheelX = bw * 0.5f + 0.02f;
            float wheelZ = len * 0.33f;
            for (int sx = -1; sx <= 1; sx += 2)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                {
                    MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Rueda", new Vector3(sx * wheelX, 0.36f, sz * wheelZ),
                        new Vector3(0.22f, 0.66f, 0.66f), MotorVisuals.C(0x111318), 0f, 0.25f);
                }
            }
            MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "LuzDel", new Vector3(0f, by, len * 0.5f + 0.03f),
                new Vector3(bw * 0.65f, 0.2f, 0.08f), MotorVisuals.C(0xfff2c9), 0.2f, 0.65f);
            MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "LuzTra", new Vector3(0f, by + 0.02f, -len * 0.5f - 0.03f),
                new Vector3(bw * 0.65f, 0.18f, 0.08f), MotorVisuals.C(0xff3b3b), 0.2f, 0.55f);
            return go;
        }

        private GameObject BuildPotholeVisual(bool deep)
        {
            GameObject go = new GameObject("Bache");
            go.transform.SetParent(entitiesRoot, false);
            float r = deep ? 0.94f : 0.8f;
            MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Hueco", new Vector3(0f, 0.03f, 0f),
                new Vector3(r * 2f, 0.025f, r * 2f), MotorVisuals.C(deep ? 0x0a0b0e : 0x17191f), 0f, 0.1f);
            MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Aviso", new Vector3(0f, 0.045f, 0f),
                new Vector3(r * 1.55f, 0.02f, r * 1.55f), MotorVisuals.C(deep ? 0xff5b4a : 0xffd23f), 0f, 0.4f);
            return go;
        }

        private GameObject BuildRampVisual()
        {
            GameObject go = new GameObject("Rampa");
            go.transform.SetParent(entitiesRoot, false);
            GameObject deck = MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "RampaDeck", new Vector3(0f, 0.55f, 0f),
                new Vector3(3.2f, 0.18f, 3.6f), MotorVisuals.C(0xff8a3d), 0.2f, 0.5f);
            deck.transform.localRotation = Quaternion.Euler(-16f, 0f, 0f);
            for (int sx = -1; sx <= 1; sx += 2)
            {
                MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "RampaPoste", new Vector3(sx * 1.3f, 0.35f, 0f),
                    new Vector3(0.14f, 0.7f, 0.14f), MotorVisuals.C(0x2b3038), 0.4f, 0.45f);
            }
            MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "RampaFlecha", new Vector3(0f, 1.05f, 0f),
                new Vector3(1.1f, 0.08f, 0.5f), MotorVisuals.C(0xffd23f), 0.2f, 0.6f);
            return go;
        }

        private GameObject BuildNitroPadVisual()
        {
            GameObject go = new GameObject("PlacaNitro");
            go.transform.SetParent(entitiesRoot, false);
            MotorVisuals.Prim(go.transform, PrimitiveType.Cylinder, "Placa", new Vector3(0f, 0.035f, 0f),
                new Vector3(2.1f, 0.03f, 1.5f), MotorVisuals.C(0x38e8ff), 0.2f, 0.7f);
            MotorVisuals.Prim(go.transform, PrimitiveType.Cube, "Rayo", new Vector3(0f, 0.075f, 0f),
                new Vector3(0.5f, 0.04f, 0.9f), MotorVisuals.C(0xffd23f), 0.2f, 0.7f).transform.localRotation = Quaternion.Euler(0f, 28f, 0f);
            return go;
        }

        private void PlaceEntity(GameObject go, float distance, float x, float yawOffset = 0f, bool faceForward = false)
        {
            if (go == null) return;
            float yaw = MotorMath.RoadYawDeg(Route, distance);
            if (faceForward) yaw += 180f;
            go.transform.position = new Vector3(MotorMath.RoadCenter(Route, distance) + x, 0f, -distance);
            go.transform.rotation = Quaternion.Euler(0f, yaw + yawOffset, 0f);
        }

        private void SpawnPickups()
        {
            float s = 130f;
            for (int i = 0; i < 12; i++)
            {
                string type = WeightedPickup();
                float x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.55f, 0.55f), -(Route.roadHalf - 1.6f), Route.roadHalf - 1.6f);
                PickupEntity p = new PickupEntity();
                p.type = type;
                p.x = x;
                p.distance = s;
                p.phase = Random.Range(0f, 6.28f);
                p.active = true;
                p.go = BuildPickupVisual(type);
                PlaceEntity(p.go, p.distance, p.x);
                pickups.Add(p);
                s += Random.Range(115f, 175f);
            }
        }

        private void SpawnCoins()
        {
            float s = 190f;
            for (int line = 0; line < 5; line++)
            {
                float x = laneCenters[Random.Range(0, laneCount)];
                for (int j = 0; j < 4; j++)
                {
                    PickupEntity p = new PickupEntity();
                    p.type = "coin";
                    p.x = x;
                    p.distance = s + j * 4.5f;
                    p.active = true;
                    p.go = BuildPickupVisual("coin");
                    PlaceEntity(p.go, p.distance, p.x);
                    pickups.Add(p);
                }
                s += Random.Range(420f, 620f);
            }
        }

        private void SpawnTraffic()
        {
            float s = 110f;
            int count = Mathf.Clamp(Mathf.RoundToInt(Route.traffic * 0.65f * Difficulty().traffic), 5, 14);
            for (int i = 0; i < count; i++)
            {
                TrafficEntity c = new TrafficEntity();
                c.x = laneCenters[Random.Range(0, laneCount)];
                c.distance = s + Random.Range(-20f, 20f);
                c.dir = Random.value < 0.42f ? -1 : 1;
                c.style = Random.Range(0, 5);
                c.speed = c.dir > 0 ? (c.style == 4 ? Random.Range(19f, 28f) : Random.Range(15f, 24f)) : Random.Range(-24f, -14f);
                c.active = true;
                c.go = BuildTrafficVisual(c.style);
                PlaceEntity(c.go, c.distance, c.x, 0f, c.dir > 0);
                traffic.Add(c);
                s += Random.Range(150f, 260f);
            }
        }

        private void SpawnPotholes()
        {
            float s = 160f;
            for (int i = 0; i < 6; i++)
            {
                PotholeEntity p = new PotholeEntity();
                p.deep = i % 4 == 1;
                p.radius = p.deep ? 0.94f : 0.8f;
                p.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.95f, 0.95f), -(Route.roadHalf - 2.1f), Route.roadHalf - 2.1f);
                p.distance = s;
                p.active = true;
                p.go = BuildPotholeVisual(p.deep);
                PlaceEntity(p.go, p.distance, p.x, Random.Range(-12f, 12f));
                potholes.Add(p);
                s += Random.Range(190f, 310f);
            }
        }

        private void SpawnRamps()
        {
            float s = 260f;
            for (int i = 0; i < 7; i++)
            {
                RampEntity r = new RampEntity();
                r.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.4f, 0.4f), -(Route.roadHalf - 1.9f), Route.roadHalf - 1.9f);
                r.distance = s;
                r.active = true;
                r.go = BuildRampVisual();
                PlaceEntity(r.go, r.distance, r.x, 0f, true);
                ramps.Add(r);
                s += Random.Range(360f, 560f);
            }
        }

        private void SpawnNitroPads()
        {
            float s = 220f;
            for (int i = 0; i < 6; i++)
            {
                NitroPadEntity p = new NitroPadEntity();
                p.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.35f, 0.35f), -(Route.roadHalf - 1.9f), Route.roadHalf - 1.9f);
                p.distance = s;
                p.active = true;
                p.go = BuildNitroPadVisual();
                PlaceEntity(p.go, p.distance, p.x);
                nitroPads.Add(p);
                s += Random.Range(420f, 650f);
            }
        }

        private void ComputeLocalRange()
        {
            if (localPlayers.Count == 0)
            {
                frontDist = player != null ? player.distance : 0f;
                backDist = frontDist;
                return;
            }
            float front = float.MinValue;
            float back = float.MaxValue;
            for (int i = 0; i < localPlayers.Count; i++)
            {
                float d = localPlayers[i].distance;
                if (d > front) front = d;
                if (d < back) back = d;
            }
            frontDist = front;
            backDist = back;
        }

        private void MovePickupAhead(PickupEntity p)
        {
            float target = Mathf.Min(Route.length - 30f, frontDist + Random.Range(130f, 280f));
            if (target < 60f) target = 60f;
            p.distance = target;
            p.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.55f, 0.55f), -(Route.roadHalf - 1.6f), Route.roadHalf - 1.6f);
            if (p.type == "coin") p.x = laneCenters[Random.Range(0, laneCount)];
            p.active = true;
            p.respawn = 0f;
            if (p.go != null) p.go.SetActive(true);
            PlaceEntity(p.go, p.distance, p.x);
        }

        private void UpdatePickups(float dt)
        {
            for (int i = 0; i < pickups.Count; i++)
            {
                PickupEntity p = pickups[i];
                if (p.go != null)
                {
                    p.phase += dt * 2.4f;
                    Vector3 wp = p.go.transform.position;
                    wp.y = 0.06f + Mathf.Sin(p.phase) * 0.08f;
                    p.go.transform.position = wp;
                }
                if (!p.active)
                {
                    p.respawn -= dt;
                    if (p.respawn <= 0f) MovePickupAhead(p);
                    continue;
                }
                if (p.distance < backDist - 90f)
                {
                    MovePickupAhead(p);
                    continue;
                }
                if (state != "race") continue;
                for (int j = 0; j < racers.Count; j++)
                {
                    MotorRacer r = racers[j];
                    if (r.crashed || r.dead || r.finished) continue;
                    if (Mathf.Abs(r.distance - p.distance) > 2.2f || Mathf.Abs(r.x - p.x) > 1.35f) continue;
                    CollectPickup(r, p);
                    break;
                }
            }
        }

        private void CollectPickup(MotorRacer r, PickupEntity p)
        {
            if (p.type == "coin")
            {
                r.boost = Mathf.Min(100f, r.boost + 6f);
                if (r.isLocal)
                {
                    stats.rutaCoins++;
                    stats.coinPickups++;
                    audio.Play("coin");
                    if (r.isPlayer) AddCameraTrauma(0.04f);
                }
                p.active = false;
                p.respawn = 5f;
                if (p.go != null) p.go.SetActive(false);
                return;
            }
            WeaponInfo info = MotorData.Weapon(p.type);
            bool found = false;
            for (int i = 0; i < MotorData.Weapons.Length; i++)
                if (MotorData.Weapons[i].id == p.type) { info = MotorData.Weapons[i]; found = true; break; }
            if (!found) return;
            if (info.pickupOnly)
            {
                r.hp = Mathf.Min(r.maxHp, r.hp + Mathf.RoundToInt(info.heal));
                if (r.isPlayer) { ShowToast("🍗 " + info.name.ToUpper() + " +" + Mathf.RoundToInt(info.heal) + " VIDA", "pickup"); audio.Play("heal"); }
            }
            else
            {
                r.weapon = p.type;
                r.uses = info.uses;
                if (info.shield > 0f) r.shield = Mathf.Max(r.shield, info.shield);
                MotorVisuals.SetHeldWeapon(r.visual, p.type);
                if (r.isPlayer)
                {
                    ShowToast(info.icon + " " + info.name.ToUpper(), "pickup");
                    audio.Play("pickup");
                    if (p.type == "cruceta" && voice != null)
                    {
                        string line = MotorData.CrucetaPickupLines[Random.Range(0, MotorData.CrucetaPickupLines.Length)];
                        voice.Say(line.Replace("{p}", r.cfg.full));
                    }
                }
            }
            if (fx != null) fx.Sparks(new Vector3(MotorMath.RoadCenter(Route, p.distance) + p.x, 1.1f, -p.distance), 0xffd23f, 8, 4.5f);
            if (r.isLocal)
            {
                r.pickups++;
                stats.pickups++;
                if (r.isPlayer)
                {
                    AddCameraTrauma(0.05f);
                    AdvanceChallenge("pickups", 1f);
                }
            }
            p.active = false;
            p.respawn = 5f;
            if (p.go != null) p.go.SetActive(false);
        }

        private void UpdateTraffic(float dt)
        {
            for (int i = 0; i < traffic.Count; i++)
            {
                TrafficEntity c = traffic[i];
                if (!c.active) continue;
                c.distance += c.speed * dt;
                if (c.distance < backDist - 140f || c.distance > frontDist + 1200f)
                {
                    c.distance = frontDist + Random.Range(260f, 450f);
                    c.x = laneCenters[Random.Range(0, laneCount)];
                    c.dir = Random.value < 0.42f ? -1 : 1;
                    c.speed = c.dir > 0 ? (c.style == 4 ? Random.Range(19f, 28f) : Random.Range(15f, 24f)) : Random.Range(-24f, -14f);
                }
                PlaceEntity(c.go, c.distance, c.x, 0f, c.dir > 0);
                if (state != "race") continue;
                for (int j = 0; j < racers.Count; j++)
                {
                    MotorRacer r = racers[j];
                    if (r.crashed || r.finished || r.dead || r.carCd > 0f || r.invuln > 0f) continue;
                    if (Mathf.Abs(r.distance - c.distance) > c.halfL || Mathf.Abs(r.x - c.x) > c.halfW + 0.35f) continue;
                    r.carCd = 2.4f;
                    if (fx != null) fx.Crash(new Vector3(MotorMath.RoadCenter(Route, c.distance) + c.x, 0.8f, -c.distance));
                    if (r.isLocal)
                    {
                        stats.crashes++;
                        AddCameraTrauma(0.45f);
                        if (r.isPlayer) { hurtFlash = Mathf.Max(hurtFlash, 0.55f); ShowToast("💥 ¡CHOQUE CON EL TRÁFICO!", "danger"); }
                        audio.Play("crash");
                    }
                    DamageRacer(r, 24f, null, null, r.x >= c.x ? 1 : -1, false);
                    if (!r.crashed && !r.dead) BeginCrash(r, null, false);
                    break;
                }
            }
        }

        private void UpdatePotholes(float dt)
        {
            bool racing = state == "race";
            for (int i = 0; i < potholes.Count; i++)
            {
                PotholeEntity p = potholes[i];
                if (!p.active) continue;
                if (p.distance < backDist - 110f || p.distance > frontDist + 1000f)
                {
                    if (p.distance < backDist - 110f && !p.hitByPlayer && state == "race") AdvanceChallenge("potholesDodged", 1f);
                    p.hitByPlayer = false;
                    float ns = Mathf.Min(Route.length - 40f, frontDist + Random.Range(200f, 340f));
                    if (ns < 80f) ns = 80f;
                    p.distance = ns;
                    p.deep = Random.value < 0.25f;
                    p.radius = p.deep ? 0.94f : 0.8f;
                    p.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.95f, 0.95f), -(Route.roadHalf - 2.1f), Route.roadHalf - 2.1f);
                    PlaceEntity(p.go, p.distance, p.x, Random.Range(-12f, 12f));
                }
                if (!racing) continue;
                for (int j = 0; j < racers.Count; j++)
                {
                    MotorRacer r = racers[j];
                    if (r.crashed || r.finished || r.dead || r.potholeCd > 0f || r.airY > 0.45f) continue;
                    if (Mathf.Abs(r.distance - p.distance) > 1.35f || Mathf.Abs(r.x - p.x) > p.radius + 0.35f) continue;
                    r.potholeCd = 1.3f;
                    r.speed *= p.deep ? 0.46f : 0.66f;
                    r.suspVel -= p.deep ? 4.1f : 2.7f;
                    r.steer = Mathf.Clamp(r.steer + Random.Range(-0.24f, 0.24f), -1f, 1f);
                    r.lateralVel += r.steer * (p.deep ? 2.4f : 1.7f);
                    if (r.isPlayer)
                    {
                        p.hitByPlayer = true;
                        stats.crashes++;
                        AddCameraTrauma(p.deep ? 0.55f : 0.4f);
                        hurtFlash = Mathf.Max(hurtFlash, 0.3f);
                        audio.Play("crash");
                        if (fx != null) fx.SmokePuff(RacerFxPos(r, 0.2f), 0xbfae94, 3);
                        ShowToast(p.deep ? "🕳️ ¡BACHE HONDO! FRENAZO" : "🕳️ ¡BACHE! PERDISTE VELOCIDAD", "danger");
                    }
                }
            }
        }

        private void LaunchRamp(MotorRacer r)
        {
            if (r == null || r.airborne || r.crashed || r.finished || r.speed < 10f) return;
            r.airborne = true;
            r.airY = 0.02f;
            r.airVy = (4.3f + Mathf.Min(3.4f, r.speed * 0.09f)) * r.jumpMul;
            r.airTime = 0f;
            r.airMax = 0f;
            r.trickProgress = 0f;
            r.trickDone = false;
            if (r.isPlayer)
            {
                audio.Play("nitro");
                AddCameraTrauma(0.18f);
                ShowToast("🛫 ¡RAMPA! A VOLAR", "pickup");
            }
        }

        private void LandRamp(MotorRacer r)
        {
            float air = r.airTime;
            float height = r.airMax;
            bool trick = r.trickDone;
            r.airY = 0f;
            r.airVy = 0f;
            r.airTime = 0f;
            r.airborne = false;
            r.airMax = 0f;
            r.trickProgress = 0f;
            r.trickDone = false;
            r.airThrottle = 0f;
            r.suspVel -= 2.4f + Mathf.Min(3.2f, height * 1.35f);
            if (r.isLocal)
            {
                int bonus = Mathf.Min(r.styleId == "acrobat" ? 30 : 22, Mathf.RoundToInt((10f + height * 4f) * (r.styleId == "acrobat" ? 1.25f : 1f)));
                int trickBonus = trick ? 18 : 0;
                r.boost = Mathf.Min(100f, r.boost + bonus + trickBonus);
                if (r.isPlayer)
                {
                    stats.jumps++;
                    AdvanceChallenge("jumps", 1f);
                    stats.airTime += air;
                    stats.bestAir = Mathf.Max(stats.bestAir, height);
                    if (trick)
                    {
                        stats.tricks++;
                        AdvanceChallenge("tricks", 1f);
                        ShowToast("🎪 ¡TRUCO AÉREO! +" + (bonus + trickBonus) + " NITRO", "pickup");
                    }
                    else
                    {
                        ShowToast("🛬 ¡SALTO LIMPIO! +" + bonus + " NITRO", "pickup");
                    }
                }
                AddCameraTrauma(0.16f);
                audio.Play("pickup");
                if (fx != null) fx.SmokePuff(RacerFxPos(r, 0.15f), 0xcfd9e2, 4);
            }
        }

        private void UpdateRamps(float dt)
        {
            bool racing = state == "race";
            for (int i = 0; i < ramps.Count; i++)
            {
                RampEntity ramp = ramps[i];
                if (!ramp.active) continue;
                if (ramp.pulse > 0f) ramp.pulse = Mathf.Max(0f, ramp.pulse - dt * 2.2f);
                if (ramp.distance < backDist - 90f || ramp.distance > frontDist + 1100f)
                {
                    float ns = Mathf.Min(Route.length - 110f, frontDist + Random.Range(330f, 640f));
                    if (ns < frontDist + 120f) ns = frontDist + 150f;
                    if (ns > Route.length - 110f) ns = Route.length - 110f;
                    ramp.distance = ns;
                    ramp.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.4f, 0.4f), -(Route.roadHalf - 1.9f), Route.roadHalf - 1.9f);
                    PlaceEntity(ramp.go, ramp.distance, ramp.x, 0f, true);
                }
                if (!racing) continue;
                for (int j = 0; j < racers.Count; j++)
                {
                    MotorRacer r = racers[j];
                    if (r.crashed || r.finished || r.airborne || r.speed < 10f) continue;
                    if (Mathf.Abs(r.distance - ramp.distance) <= 1.35f && Mathf.Abs(r.x - ramp.x) <= 1.55f)
                    {
                        ramp.pulse = 1f;
                        LaunchRamp(r);
                    }
                }
            }
        }

        private void CollectNitroPad(MotorRacer r, NitroPadEntity p)
        {
            if (r == null || r.crashed || r.finished || r.dead) return;
            p.active = false;
            p.respawn = 2.2f;
            if (p.go != null) p.go.SetActive(false);
            r.boost = Mathf.Min(100f, r.boost + 34f);
            r.padTurbo = Mathf.Max(r.padTurbo, 1.8f);
            if (fx != null) fx.Sparks(new Vector3(MotorMath.RoadCenter(Route, p.distance) + p.x, 0.5f, -p.distance), 0x38e8ff, 10, 5f);
            if (r.isPlayer)
            {
                stats.nitroPads++;
                AdvanceChallenge("nitroPads", 1f);
                audio.Play("nitro");
                AddCameraTrauma(0.12f);
                ShowToast("⚡ ¡PLACA DE NITRO! +34", "pickup");
            }
        }

        private void UpdateNitroPads(float dt)
        {
            bool racing = state == "race";
            for (int i = 0; i < nitroPads.Count; i++)
            {
                NitroPadEntity p = nitroPads[i];
                if (!p.active)
                {
                    p.respawn -= dt;
                    if (p.respawn <= 0f)
                    {
                        float ns = Mathf.Min(Route.length - 60f, frontDist + Random.Range(160f, 300f));
                        if (ns < 80f) ns = 80f;
                        p.distance = ns;
                        p.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.35f, 0.35f), -(Route.roadHalf - 1.9f), Route.roadHalf - 1.9f);
                        p.active = true;
                        if (p.go != null) p.go.SetActive(!(state == "menu"));
                        PlaceEntity(p.go, p.distance, p.x);
                    }
                    continue;
                }
                if (p.distance < backDist - 90f || p.distance > frontDist + 1000f)
                {
                    float ns = Mathf.Min(Route.length - 60f, frontDist + Random.Range(220f, 360f));
                    if (ns < 80f) ns = 80f;
                    p.distance = ns;
                    p.x = Mathf.Clamp(laneCenters[Random.Range(0, laneCount)] + Random.Range(-0.35f, 0.35f), -(Route.roadHalf - 1.9f), Route.roadHalf - 1.9f);
                    PlaceEntity(p.go, p.distance, p.x);
                }
                if (!racing) continue;
                for (int j = 0; j < racers.Count; j++)
                {
                    MotorRacer r = racers[j];
                    if (r.crashed || r.finished || r.dead) continue;
                    if (Mathf.Abs(r.distance - p.distance) <= 1.35f && Mathf.Abs(r.x - p.x) <= 1.35f)
                    {
                        CollectNitroPad(r, p);
                        break;
                    }
                }
            }
        }

        // ---------------------------------------------------------
        //  Bucle principal
        // ---------------------------------------------------------
        private void Update()
        {
            float dt = Mathf.Min(Time.deltaTime, 0.05f);
            if (audio != null) audio.UpdateRouteAmbience(dt, state == "race" || state == "countdown" || state == "menu" || state == "finished");
            if (Input.GetKeyDown(KeyCode.M)) ToggleMute();
            if (net != null) net.Tick(dt);
            if (state == "menu" && ui != null && Input.GetKeyDown(KeyCode.Escape) && ui.HandleBack()) return;
            if (state == "menu" && MapOpen)
            {
                if (Input.GetKeyDown(KeyCode.Escape)) { CloseCityMap(); return; }
                if (Input.GetKeyDown(KeyCode.F)) { ToggleCityWalk(); }
                if (cityMap != null) cityMap.Update(dt);
            }
            bool enter = Input.GetKeyDown(KeyCode.Return) || Input.GetKeyDown(KeyCode.KeypadEnter);
            if (state == "menu" && enter)
            {
                if (MapOpen) CityMapStartRace();
                else StartRace();
                return;
            }
            if (state == "finished" && resultShown && enter)
            {
                if (results.cupActive && !results.cupComplete && save.cup != null && save.cup.active) NextCupStage();
                else if (results.cupComplete) NewCup();
                else RestartRace();
                return;
            }
            if (state == "finished" && resultShown && Input.GetKeyDown(KeyCode.Escape))
            {
                ToMenu();
                return;
            }
            if (Input.GetKeyDown(KeyCode.Escape) || Input.GetKeyDown(KeyCode.P) || MotorInput.GamepadStartPressed())
            {
                if (ui != null && ui.HandleBack()) { }
                else if (state == "race" || state == "countdown" || state == "paused") TogglePause();
            }
            if (state == "paused")
            {
                audio.UpdateEngine(0f, false);
                voice.Update(dt);
                return;
            }
            if (fx != null) fx.Update(dt);
            UpdateLightning(dt);
            if (world != null) world.UpdateWeather(dt, player != null ? player.distance : 0f);
            if (state == "menu")
            {
                UpdateMenu(dt);
                UpdateTimers(dt);
                voice.Update(dt);
                return;
            }
            if (net != null && net.mode == "client" && (state == "countdown" || state == "race"))
            {
                if (state == "countdown") countdown = Mathf.Max(0f, countdown - dt);
                if (fx != null) fx.Update(dt);
                if (world != null) world.UpdateWeather(dt, player != null ? player.distance : 0f);
                net.ClientFrame(dt);
                UpdateTimers(dt);
                voice.Update(dt);
                return;
            }
            if (state == "countdown")
            {
                UpdateCountdown(dt);
                UpdateAllVisuals(dt);
                UpdateCameras(dt);
                world.Update(player != null ? player.distance : 0f, player != null ? player.distance : 0f);
                UpdateTimers(dt);
                voice.Update(dt);
                return;
            }
            if (state == "race")
            {
                raceTime += dt;
                UpdateRace(dt);
            }
            else if (state == "finished")
            {
                UpdateFinished(dt);
            }
            UpdateTimers(dt);
            voice.Update(dt);
        }

        private void UpdateTimers(float dt)
        {
            if (toastTimer > 0f) toastTimer = Mathf.Max(0f, toastTimer - dt);
            if (bannerTimer > 0f) bannerTimer = Mathf.Max(0f, bannerTimer - dt);
            if (hurtFlash > 0f) hurtFlash = Mathf.Max(0f, hurtFlash - dt * 1.3f);
        }

        public int RiderIndex(RiderInfo cfg)
        {
            if (cfg == null) return 0;
            for (int i = 0; i < MotorData.Riders.Length; i++)
                if (MotorData.Riders[i].id == cfg.id) return i;
            return 0;
        }

        public void ReleaseNetRacer(int clientId)
        {
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r != null && r.netSlot == clientId)
                {
                    r.netControlled = false;
                    r.netSlot = -1;
                    r.ctrl.Clear();
                    r.aiLaneTimer = 0.4f;
                    r.aiThinkTimer = 0f;
                    r.aiTargetX = r.x;
                    r.aiDesiredX = r.x;
                }
            }
        }

        public void StartNetClientRace()
        {
            if (net == null || net.mode != "client") return;
            ClearRacers();
            RecomputeLanes();
            save.route = Mathf.Clamp(net.pendingRoute, 0, MotorData.Routes.Length - 1);
            save.difficulty = Mathf.Clamp(net.pendingDiff, 0, 2);
            if (currentRouteId != Route.id) RebuildWorld();
            else world.ResetToStart();
            results.valid = false;
            resultShown = false;
            results.board.Clear();
            raceTime = 0f;
            finishCounter = 0;
            combo = 0f;
            comboTimer = 0f;
            comboMax = 0;
            furyTimer = 0f;
            hurtFlash = 0f;
            hornCd = 0f;
            countdown = 3.2f;
            countdownNum = 4;
            elimTimer = 0f;
            elimCount = 0;
            fugaLives = 0;
            fugaArrested = false;
            heat = 0f;
            copCooldown = 0f;
            copSirenTimer = 0f;
            stats.Reset();
            PrepareChallenges();
            toastTimer = 0f;
            bannerTimer = 0f;
            lightningTimer = Random.Range(4f, 8f);
            lightningFlash = 0f;

            float[] gridX = new float[6];
            float[] gridD = new float[6];
            gridX[0] = laneCenters[0]; gridD[0] = 0f;
            gridX[1] = laneCenters[Mathf.Min(1, laneCount - 1)]; gridD[1] = 0f;
            gridX[2] = laneCenters[Mathf.Min(2, laneCount - 1)]; gridD[2] = 0f;
            gridX[3] = laneCenters[Mathf.Min(3, laneCount - 1)]; gridD[3] = 0f;
            gridX[4] = (gridX[0] + gridX[1]) * 0.5f; gridD[4] = -4.4f;
            gridX[5] = (gridX[2] + gridX[3]) * 0.5f; gridD[5] = -4.4f;
            localPlayers.Clear();
            player = null;
            for (int i = 0; i < net.pendingRacerCount; i++)
            {
                RiderInfo cfg = MotorData.Riders[Mathf.Clamp(net.pendingRiderIdx[i], 0, MotorData.Riders.Length - 1)];
                int slot = Mathf.Clamp(net.pendingGrid[i], 0, 5);
                MotorRacer r = CreateRacer(cfg, false, -1, i, slot, gridX[slot], gridD[slot], false);
                r.isLocal = false;
                r.netControlled = false;
                r.isPlayer = net.pendingIsPlayer[i];
                r.netHasTarget = false;
                if (r.isPlayer)
                {
                    r.localIdx = -1;
                    player = r;
                    localPlayers.Add(r);
                }
                racers.Add(r);
            }
            if (player == null && racers.Count > 0)
            {
                player = racers[0];
                player.isPlayer = true;
                localPlayers.Add(player);
            }
            for (int i = 0; i < racers.Count; i++) racers[i].id = i;
            PlaceRacersOnGrid(true);
            ResetEntities();
            SetupRaceCameras();
            ApplyLighting();
            state = "countdown";
            SetMenuVisibility();
            audio.StartAmbient();
            ShowToast("¡CONECTADO! A CORRER EN RED", "info");
        }

        public void FinishNetClient()
        {
            if (state == "finished") return;
            if (player == null && racers.Count > 0) player = racers[0];
            if (player == null) return;
            if (player.finishPlace <= 0) player.finishPlace = 1;
            if (state == "countdown") state = "race";
            FinishRace(player, player.dead || player.eliminated);
        }

        public void NetClientVisuals(float dt)
        {
            ComputeLocalRange();
            UpdateRanks();
            UpdateAllVisuals(dt);
            UpdateCameras(dt);
            if (world != null) world.Update(frontDist, backDist);
            if (audio != null && player != null)
                audio.UpdateEngine(state == "race" ? player.speed / 58f : 0.15f, state == "race");
        }

        private void UpdateMenu(float dt)
        {
            if (world != null) world.Update(-10f, -10f);
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r.isPlayer)
                {
                    r.steer = Mathf.Sin(Time.time * 0.7f) * 0.3f;
                    r.speed = 0f;
                }
            }
            UpdateAllVisuals(dt);
            mainRig.UpdateOrbit(dt, Route, -1.6f, -2.0f, true);
        }

        private void UpdateCountdown(float dt)
        {
            if (player != null)
            {
                for (int i = 0; i < localPlayers.Count; i++)
                {
                    MotorRacer r = localPlayers[i];
                    MotorControl c = input.Read(r.localIdx, Mathf.Max(1, localPlayers.Count));
                    if (c.throttle > 0.1f)
                    {
                        if (countdown > 0.75f) r.startEarly = true;
                        else if (countdown > 0.015f) r.startLate = true;
                    }
                }
            }
            countdown -= dt;
            int n = Mathf.Max(0, Mathf.CeilToInt(countdown));
            if (n != countdownNum)
            {
                countdownNum = n;
                if (n > 0)
                {
                    audio.Play("tick");
                }
                else
                {
                    state = "race";
                    audio.Play("go");
                    ApplyStartBonuses();
                    ShowToast("¡SE LARGÓ LA CARRERA!", "go");
                    string sponsor = MotorData.Sponsors[Random.Range(0, MotorData.Sponsors.Length)];
                    voice.Say(sponsor);
                    audio.UpdateEngine(0.35f, true);
                }
            }
            else
            {
                audio.UpdateEngine(0.2f + Mathf.PingPong(Time.time * 0.1f, 0.12f), false);
            }
        }

        private void ApplyStartBonuses()
        {
            bool any = false;
            for (int i = 0; i < localPlayers.Count; i++)
            {
                MotorRacer r = localPlayers[i];
                if (!r.startLate || r.startEarly || r.crashed) continue;
                r.boost = Mathf.Min(100f, r.boost + 30f);
                r.padTurbo = Mathf.Max(r.padTurbo, 1.5f);
                r.perfectStart = true;
                stats.perfectStarts++;
                any = true;
                audio.Play("nitro");
                if (r.isPlayer) ShowBanner("🟢 ¡LARGADA PERFECTA! +30 NITRO", "", 1.9f);
            }
            if (any && player != null) AddCameraTrauma(0.1f);
        }

        private void UpdateRace(float dt)
        {
            UpdateCombo(dt);
            hornCd = Mathf.Max(0f, hornCd - dt);
            if (copCooldown > 0f) copCooldown -= dt;
            ComputeLocalRange();

            // 1) Timers, fisica de golpes y pilotos
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                r.attackCd = Mathf.Max(0f, r.attackCd - dt);
                r.invuln = Mathf.Max(0f, r.invuln - dt);
                r.bumperCd = Mathf.Max(0f, r.bumperCd - dt);
                r.carCd = Mathf.Max(0f, r.carCd - dt);
                r.slowTimer = Mathf.Max(0f, r.slowTimer - dt);
                r.stunTimer = Mathf.Max(0f, r.stunTimer - dt);
                r.potholeCd = Mathf.Max(0f, r.potholeCd - dt);
                r.stagger = Mathf.Max(0f, r.stagger - dt * 0.1f);
                r.hondaTimer = Mathf.Max(0f, r.hondaTimer - dt);
                if (r.attackAnim > 0f) r.attackAnim = Mathf.Max(0f, r.attackAnim - dt);
                UpdateHitPhysics(r, dt);
                if (r.crashed)
                {
                    UpdateCrashed(r, dt);
                    continue;
                }
                if (r.finished)
                {
                    MotorControl done = r.ctrl;
                    done.Clear();
                    done.brake = 1f;
                    IntegrateRacer(r, done, dt);
                    continue;
                }
                if (r.isLocal)
                {
                    MotorControl c = input.Read(r.localIdx, Mathf.Max(1, localPlayers.Count));
                    if (save.autoThrottle && c.brake <= 0.1f) c.throttle = 1f;
                    if ((c.hitL || c.hitR) && r.attackCd <= 0f && r.stunTimer <= 0f)
                    {
                        StartAttack(r, c.hitL ? -1 : 1);
                        c.hitL = false;
                        c.hitR = false;
                    }
                    if (c.horn) HornBlast(r);
                    IntegrateRacer(r, c, dt);
                }
                else if (r.netControlled)
                {
                    MotorControl c = r.ctrl;
                    if ((c.hitL || c.hitR) && r.attackCd <= 0f && r.stunTimer <= 0f)
                    {
                        StartAttack(r, c.hitL ? -1 : 1);
                    }
                    if (c.horn) HornBlast(r);
                    c.hitL = false;
                    c.hitR = false;
                    c.horn = false;
                    IntegrateRacer(r, c, dt);
                }
                else
                {
                    UpdateAI(r, dt);
                    IntegrateRacer(r, r.ctrl, dt);
                }
            }
            if (state != "race") return;
            UpdateSlipstream(dt);
            UpdateCheckpoints(dt);

            // Efectos de estela de nitro y derrape (solo jugadores locales)
            if (fx != null)
            {
                for (int i = 0; i < localPlayers.Count; i++)
                {
                    MotorRacer lp = localPlayers[i];
                    if (lp.crashed || lp.finished) continue;
                    if (lp.boosting && Random.value < dt * 22f)
                        fx.Sparks(new Vector3(MotorMath.RoadCenter(Route, lp.distance) + lp.x, 0.35f, -lp.distance + 0.9f), 0x66d9ff, 1, 2.4f);
                    if (lp.drifting && Random.value < dt * 18f)
                        fx.SmokePuff(new Vector3(MotorMath.RoadCenter(Route, lp.distance) + lp.x, 0.16f, -lp.distance + 0.5f), 0xcfd9e2, 1);
                }
            }

            // 2) Entidades y mundo
            UpdateRamps(dt);
            UpdateNitroPads(dt);
            UpdateTraffic(dt);
            if (state != "race") return;
            UpdatePotholes(dt);
            UpdatePickups(dt);
            UpdateCop(dt);
            if (state != "race") return;
            ResolveRacerCollisions();
            if (state != "race") return;
            UpdateRanks();
            if (InElimination) UpdateElimination(dt);
            if (state != "race") return;
            CheckFinish();
            if (state != "race") return;

            // 3) Visuales, camaras, mundo
            UpdateAllVisuals(dt);
            UpdateCameras(dt);
            world.Update(frontDist, backDist);

            // 4) Motor sonoro
            MotorRacer p = player;
            if (p != null) audio.UpdateEngine(p.speed / 58f, true);
        }

        private void UpdateFinished(float dt)
        {
            if (resultTimer > 0f)
            {
                resultTimer -= dt;
                if (resultTimer <= 0f)
                {
                    resultTimer = 0f;
                    resultShown = true;
                }
            }
            UpdateAllVisuals(dt);
            if (player != null)
            {
                mainRig.UpdateOrbit(dt, Route, player.distance, 0f, false);
                world.Update(player.distance, player.distance);
            }
            audio.UpdateEngine(0f, false);
        }

        private void UpdateElimination(float dt)
        {
            elimTimer -= dt;
            if (elimTimer > 0f) return;
            elimTimer = 30f;
            MotorRacer last = null;
            float minD = float.MaxValue;
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r.dead || r.eliminated || r.finished || r.crashed) continue;
                if (r.distance < minD) { minD = r.distance; last = r; }
            }
            if (last == null) return;
            elimCount++;
            if (last.isPlayer) ShowBanner("💀 ELIMINADO", "quedaste último en la calle", 2f);
            else ShowBanner("💀 " + last.cfg.name.ToUpper() + " VUELA", "eliminación callejera", 1.8f);
            BeginCrash(last, null, true);
        }

        private void CheckFinish()
        {
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r.finished || r.dead || r.eliminated) continue;
                if (r.distance >= Route.length)
                {
                    r.finished = true;
                    r.finishPlace = ++finishCounter;
                    r.finishTime = raceTime;
                    r.speed = 0f;
                    r.boosting = false;
                    if (r.isPlayer && localPlayers.Count <= 1)
                    {
                        FinishRace(r, false);
                        return;
                    }
                }
            }
            if (localPlayers.Count > 1 && player != null)
            {
                bool playerDone = player.finished || player.dead || player.eliminated;
                if (!playerDone) return;
                for (int i = 0; i < localPlayers.Count; i++)
                {
                    MotorRacer lp = localPlayers[i];
                    if (!lp.finished && !lp.dead && !lp.eliminated) return;
                }
                FinishRace(player, player.dead || player.eliminated);
            }
        }

        // ---------------------------------------------------------
        //  Integracion fisica de la moto
        // ---------------------------------------------------------
        private void IntegrateRacer(MotorRacer r, MotorControl c, float dt)
        {
            float wet = Route.rain ? 1f : 0f;
            r.wallCd = Mathf.Max(0f, r.wallCd - dt);
            float diffAi = Difficulty().aiSpeed;
            bool isAI = !r.isLocal && !r.isCop && !r.netControlled;
            float aiMax = isAI ? r.baseMaxSpeed * diffAi : r.baseMaxSpeed;
            float rubber = 1f;
            if (isAI && player != null)
            {
                float gap = player.distance - r.distance;
                if (gap > 180f) rubber = 1.035f;
                else if (gap < -220f) rubber = 0.97f;
            }
            float targetMax = aiMax * rubber;
            bool reeling = r.hitStun > 0f;
            bool stunned = r.stunTimer > 0f;
            float statusMul = Mathf.Max(0.3f, (stunned ? 0.5f : 1f) * (r.slowTimer > 0f ? 0.66f : 1f) * (reeling ? 0.86f : 1f));
            bool fury = r.isPlayer && furyTimer > 0f;
            bool honda = r.isLocal && r.hondaTimer > 0f;

            bool drifting = c.brake > 0.1f && Mathf.Abs(c.steer) > 0.35f && r.speed > (18f - 4f * wet) && !stunned && !reeling && !r.airborne;
            r.drifting = drifting;
            if (drifting)
            {
                r.driftTime += dt;
                if (r.isLocal)
                {
                    r.boost = Mathf.Min(100f, r.boost + 5f * dt);
                    r.driftSndCd -= dt;
                    if (r.driftSndCd <= 0f) { r.driftSndCd = 0.35f; audio.Play("crash"); }
                    if (r.isPlayer) { stats.driftTime += dt; AdvanceChallenge("drift", dt); }
                }
            }
            else
            {
                if (r.isLocal && r.driftTime > 1.0f)
                {
                    int bonus = Mathf.Min(14, Mathf.RoundToInt(r.driftTime * 2.2f));
                    r.boost = Mathf.Min(100f, r.boost + bonus);
                    if (r.isPlayer)
                    {
                        stats.drifts++;
                        ShowToast("🏎️ ¡DERRAPE! +" + bonus + " NITRO", "pickup");
                    }
                }
                r.driftTime = 0f;
            }

            float capSpeed = targetMax * statusMul * (fury ? 1.06f : 1f) * (honda ? 1.085f : 1f) * (r.slipstream ? 1.03f : 1f);
            float maxSpeed = capSpeed * (r.boosting ? r.boostMul : 1f);
            if (r.padTurbo > 0f) r.padTurbo = Mathf.Max(0f, r.padTurbo - dt);
            bool boostInput = c.nitroHeld || r.padTurbo > 0f;
            if (boostInput && r.boost > 3f && r.speed > 7f && !stunned)
            {
                if (!r.boosting)
                {
                    r.boosting = true;
                    if (r.isLocal)
                    {
                        audio.Play("nitro");
                        AddCameraTrauma(0.12f);
                    }
                }
                r.boost = Mathf.Max(0f, r.boost - 30f * (r.isLocal ? r.boostDrainMul : 1f) * dt);
                if (r.boost <= 0f) r.boosting = false;
            }
            else
            {
                r.boosting = false;
                float regen = 7.5f * (r.isLocal ? r.boostRegenMul : 1f) + (fury ? 9f : 0f) + (r.slipstream ? 5f : 0f);
                r.boost = Mathf.Min(100f, r.boost + regen * dt);
            }
            maxSpeed = capSpeed * (r.boosting ? r.boostMul : 1f);

            // respuesta de acelerador progresiva: el motor no entrega todo de golpe
            float thrTarget = c.throttle > 0.1f && c.brake <= 0.1f && !stunned ? 1f : 0f;
            r.throttleState = MotorMath.Damp(r.throttleState, thrTarget, thrTarget > 0f ? 10f : 16f, dt);
            float thr = 0.4f + 0.6f * r.throttleState;
            float speedBefore = r.speed;
            if (r.airborne)
            {
                if (r.speed > maxSpeed) r.speed -= 8f * dt;
            }
            else if (c.throttle > 0.1f && c.brake <= 0.1f && !stunned)
            {
                float leanLoad = Mathf.Clamp01(Mathf.Abs(r.lean) / 0.7f);
                float acc = (r.boosting ? 26f : r.accel) * statusMul * (honda ? 1.24f : 1f) * (1f - 0.14f * leanLoad) * (1f - 0.08f * wet) * thr;
                r.speed += acc * Mathf.Max(0.06f, 1f - (r.speed / Mathf.Max(1f, maxSpeed)) * 0.88f) * dt;
            }
            else if (stunned)
            {
                r.speed -= 9f * dt;
            }
            else if (c.brake > 0.1f)
            {
                r.speed -= (drifting ? 11f : 34f) * (1f - 0.22f * wet) * dt;
            }
            else
            {
                // freno de motor + arrastre cuadratico: a mas velocidad, mas retencion
                r.speed -= (2.2f + r.speed * r.speed * 0.0018f) * dt;
            }
            if (!r.airborne && !r.boosting && r.speed > capSpeed) r.speed -= 16f * dt;
            r.speed = Mathf.Clamp(r.speed, 0f, Mathf.Max(maxSpeed, 10f));

            // manejo lateral con inercia: carga apoyo, desliza y se endereza.
            // El manillar responde mas lento a alta velocidad, como una moto real.
            // malherida (<=30% de vida): el manillar tiembla y cuesta mantener la linea
            bool damaged = r.hp > 0 && r.hp <= r.maxHp * 0.3f;
            float wobble = damaged ? Mathf.Sin(r.bob * 8.5f + r.id * 1.7f) * 0.26f : 0f;
            float targetSteer = Mathf.Clamp(c.steer, -1f, 1f) * (stunned ? 0.25f : (reeling ? 0.42f : 1f)) + wobble;
            float steerResp = 9.6f - 3.2f * Mathf.Clamp01(r.speed / 52f);
            r.steer = MotorMath.Damp(r.steer, targetSteer, steerResp, dt);
            // al limite del apoyo lateral el neumatico pierde algo de agarre
            float leanGripLoss = 1f - 0.07f * Mathf.Clamp01(Mathf.Abs(r.lean) / 0.7f);
            float lateralTarget = r.steer * (3.45f + r.speed * 0.082f) * (drifting ? 1.55f : 1f) * r.steerMul * leanGripLoss;
            if (r.airborne)
            {
                // en el aire no hay agarre: sigue la inercia lateral y el manillar solo corrige
                r.lateralVel = r.lateralVel * Mathf.Exp(-0.35f * dt) + r.steer * 2.2f * r.airSteerMul * dt;
            }
            else
            {
                // carga longitudinal real: la transferencia de peso sigue a la
                // aceleracion efectiva (acelerar desliza, frenar agarra y cierra).
                float driveAccel = Mathf.Clamp((r.speed - speedBefore) / Mathf.Max(dt, 0.001f), -42f, 32f);
                float accelLoad = Mathf.Clamp01(driveAccel / 32f);
                float brakeLoad = Mathf.Clamp01(-driveAccel / 34f);
                float loadGrip = (1f - 0.18f * accelLoad) * (1f + 0.13f * brakeLoad);
                r.loadGrip = loadGrip;
                float gripRate = (drifting ? 4.6f : Mathf.Clamp(9.6f - r.speed * 0.045f, 6.8f, 9.6f)) * loadGrip * (1f - 0.24f * wet) * (damaged ? 0.9f : 1f) * (r.wheelie > 0.02f ? 0.92f : 1f);
                r.lateralVel = MotorMath.Damp(r.lateralVel, lateralTarget, gripRate, dt);
            }
            r.x += r.lateralVel * dt;
            r.braking = c.brake > 0.1f && c.throttle <= 0.1f && !r.airborne && r.speed > 6f;
            r.airThrottle = r.airborne ? ((c.throttle > 0.1f && c.brake <= 0.1f ? 1f : 0f) - (c.brake > 0.1f && c.throttle <= 0.1f ? 1f : 0f)) : 0f;

            // deriva por curva: doblar fuerte a velocidad come algo de avance
            if (!r.airborne && r.speed > 4f)
            {
                float scrub = Mathf.Abs(r.lateralVel) * 0.11f + Mathf.Abs(r.steer) * Mathf.Min(1f, r.speed / 40f) * 0.55f;
                r.speed = Mathf.Max(0f, r.speed - scrub * dt);
            }

            // transferencia de peso real: cabeceo derivado de la aceleracion
            float accelNow = Mathf.Clamp((r.speed - speedBefore) / Mathf.Max(dt, 0.001f), -42f, 32f);
            r.longAccel = MotorMath.Damp(r.longAccel, accelNow, 6f, dt);
            float pitchTarget = r.airborne ? 0f : Mathf.Clamp(r.longAccel * 0.0032f, -0.115f, 0.072f) + (r.boosting ? 0.012f : 0f);
            // horquilla con resorte propio: se hunde, rebota y se asienta
            int pSteps = Mathf.Max(1, Mathf.CeilToInt(dt / 0.016f));
            float pStep = dt / pSteps;
            for (int pi = 0; pi < pSteps; pi++)
            {
                r.pitchVel += (-115f * (r.pitch - pitchTarget) - 14f * r.pitchVel) * pStep;
                r.pitch = Mathf.Clamp(r.pitch + r.pitchVel * pStep, -0.17f, 0.13f);
            }
            r.wheelie = r.airborne ? 0f : Mathf.Clamp((r.longAccel - 6f) * 0.012f, 0f, 0.06f);

            // suspension: resorte amortiguado para aterrizajes, baches y golpes
            int suspSteps = Mathf.Max(1, Mathf.CeilToInt(dt / 0.016f));
            float sh = dt / suspSteps;
            for (int si = 0; si < suspSteps; si++)
            {
                r.suspVel += (-95f * r.susp - 12.5f * r.suspVel) * sh;
                r.susp = Mathf.Clamp(r.susp + r.suspVel * sh, -0.24f, 0.16f);
            }

            r.wheelspin = (!r.airborne && wet > 0f && c.throttle > 0.1f && c.brake <= 0.1f && r.throttleState > 0.4f && r.speed < 28f) ? 1.22f : 1f;
            float limit = Route.roadHalf - 0.78f;
            if (Mathf.Abs(r.x) > limit)
            {
                float side = Mathf.Sign(r.x);
                r.x = Mathf.Clamp(r.x, -limit, limit);
                float intoWall = Mathf.Max(0f, r.lateralVel * side);
                float impact = Mathf.Clamp01(intoWall / 8f);
                if (intoWall > 0f) r.lateralVel *= -(0.24f + 0.12f * impact);
                if (r.speed > 8f)
                {
                    // roce suave vs golpe seco contra la baranda
                    r.speed *= 1f - (0.003f + 0.012f * impact);
                    r.suspVel -= 0.85f + impact * 1.2f;
                    if (impact > 0.45f && r.wallCd <= 0f)
                    {
                        r.wallCd = 0.25f;
                        r.speed *= 1f - Mathf.Min(0.1f, intoWall * 0.012f);
                        if (r.isLocal) AddCameraTrauma(0.14f + impact * 0.2f);
                    }
                    if (r.isLocal) AddCameraTrauma(0.1f);
                }
            }
            r.distance += r.speed * dt;

            if (r.airborne || r.airY > 0f)
            {
                r.airVy -= 11.5f * dt;
                r.airY += r.airVy * dt;
                r.airTime += dt;
                if (r.airY > r.airMax) r.airMax = r.airY;
                if (r.airborne && c.nitroHeld && r.boost > 1f && r.airY > 0.12f && !r.trickDone)
                {
                    r.trickProgress = Mathf.Min(1f, r.trickProgress + dt * 1.9f);
                    if (r.trickProgress >= 1f)
                    {
                        r.trickDone = true;
                        if (r.isPlayer) audio.Play("nitro");
                    }
                }
                if (r.airY <= 0f) LandRamp(r);
            }
            if (r.isPlayer)
            {
                stats.topSpeed = Mathf.Max(stats.topSpeed, r.speed * 3.6f);
                AdvanceChallenge("topSpeed", Mathf.RoundToInt(r.speed * 3.6f), true);
            }
        }

        // ---------------------------------------------------------
        //  IA rival
        // ---------------------------------------------------------
        private void UpdateAI(MotorRacer r, float dt)
        {
            MotorControl c = r.ctrl;
            c.Clear();
            if (r.crashed || r.finished || r.dead) { c.brake = 1f; return; }
            if (r.stunTimer > 0f) return;

            // La IA piensa a 20 Hz (barrido de carriles, trafico, baches y ataque);
            // el volante y el nitro se aplican cada frame con el ultimo objetivo.
            r.aiThinkTimer -= dt;
            if (r.aiThinkTimer <= 0f)
            {
                r.aiThinkTimer = 0.05f;
                const float step = 0.05f;
                r.aiLaneTimer -= step;
                r.aiBoostTimer -= step;
                r.aiAttackTimer -= step;

                if (r.aiLaneTimer <= 0f)
                {
                    r.aiLaneTimer = Random.Range(1.5f, 3.2f);
                    int lane = Random.Range(0, laneCount);
                    float bestPd = 70f;
                    for (int i = 0; i < pickups.Count; i++)
                    {
                        PickupEntity p = pickups[i];
                        if (!p.active || p.type == "coin") continue;
                        float pd = p.distance - r.distance;
                        if (pd > 10f && pd < bestPd)
                        {
                            int bestI = 0;
                            float bd = 999f;
                            for (int l = 0; l < laneCount; l++)
                            {
                                float dd = Mathf.Abs(laneCenters[l] - p.x);
                                if (dd < bd) { bd = dd; bestI = l; }
                            }
                            if (bd < 5f) { lane = bestI; bestPd = pd; }
                        }
                    }
                    if (bestPd >= 70f && Random.value < 0.4f && player != null && !player.crashed && Mathf.Abs(player.distance - r.distance) < 80f && r.aiAggro > 0.55f)
                    {
                        int bestI = 0;
                        float bd = 999f;
                        for (int l = 0; l < laneCount; l++)
                        {
                            float dd = Mathf.Abs(laneCenters[l] - player.x);
                            if (dd < bd) { bd = dd; bestI = l; }
                        }
                        lane = bestI;
                    }
                    r.aiLane = Mathf.Clamp(lane, 0, laneCount - 1);
                    int li = Mathf.Clamp((int)r.aiLane, 0, laneCount - 1);
                    r.aiDesiredX = Mathf.Clamp(laneCenters[li] + Random.Range(-0.4f, 0.4f), -(Route.roadHalf - 1.1f), Route.roadHalf - 1.1f);
                }

                // Esquivar trafico, baches y rivales lentos delante
                bool danger = false;
                for (int i = 0; i < traffic.Count && !danger; i++)
                {
                    TrafficEntity car = traffic[i];
                    if (!car.active) continue;
                    float dS = car.distance - r.distance;
                    float look = car.dir < 0 ? 60f : 30f;
                    if (dS > 2f && dS < look + car.halfL * 2f && Mathf.Abs(car.x - r.x) < car.halfW + 1.05f) danger = true;
                }
                if (!danger)
                {
                    for (int i = 0; i < potholes.Count && !danger; i++)
                    {
                        PotholeEntity p = potholes[i];
                        if (!p.active) continue;
                        float dS = p.distance - r.distance;
                        if (dS > 2f && dS < 28f && Mathf.Abs(p.x - r.x) < p.radius + 1.0f) danger = true;
                    }
                }
                if (!danger)
                {
                    for (int i = 0; i < racers.Count && !danger; i++)
                    {
                        MotorRacer o = racers[i];
                        if (o == r || o.crashed) continue;
                        float dS = o.distance - r.distance;
                        if (dS > 1f && dS < 9f && Mathf.Abs(o.x - r.x) < 1.7f && o.speed < r.speed - 1f) danger = true;
                    }
                }
                if (danger)
                {
                    int bestLane = 0;
                    float bestScore = -1e9f;
                    for (int l = 0; l < laneCount; l++)
                    {
                        float lx = laneCenters[l];
                        float score = 0f;
                        for (int i = 0; i < traffic.Count; i++)
                        {
                            TrafficEntity car = traffic[i];
                            if (!car.active) continue;
                            float dS = car.distance - r.distance;
                            float look = car.dir < 0 ? 60f : 30f;
                            if (dS > 0f && dS < look + car.halfL * 2f && Mathf.Abs(car.x - lx) < car.halfW + 1.15f)
                                score -= 100f - dS;
                        }
                        for (int i = 0; i < potholes.Count; i++)
                        {
                            PotholeEntity p = potholes[i];
                            if (!p.active) continue;
                            float dS = p.distance - r.distance;
                            if (dS > 0f && dS < 30f && Mathf.Abs(p.x - lx) < p.radius + 1.1f)
                                score -= 80f - dS;
                        }
                        score -= Mathf.Abs(lx - r.x) * 0.4f;
                        if (score > bestScore) { bestScore = score; bestLane = l; }
                    }
                    r.aiLane = bestLane;
                    r.aiDesiredX = laneCenters[bestLane];
                    r.aiLaneTimer = 1.1f;
                }
                r.aiDanger = danger;

                if (r.aiBoostTimer <= 0f)
                {
                    r.aiBoostTimer = Random.Range(2f, 5.5f);
                    r.wantBoost = Random.value < (0.32f * r.aiAggro + 0.18f);
                }

                if (r.aiAttackTimer <= 0f)
                {
                    r.aiAttackTimer = Random.Range(0.7f, 2.1f) / Mathf.Max(0.4f, r.aiAggro);
                    if (r.attackCd <= 0f)
                    {
                        MotorRacer best = null;
                        float bestScore = 999f;
                        for (int i = 0; i < racers.Count; i++)
                        {
                            MotorRacer o = racers[i];
                            if (o == r || o.crashed || o.dead || o.finished || o.invuln > 0f) continue;
                            float dd = Mathf.Abs(o.distance - r.distance);
                            float dxo = Mathf.Abs(o.x - r.x);
                            if (dd < 2.2f && dxo < 2.0f)
                            {
                                float score = dd * 2f + dxo;
                                if (score < bestScore) { bestScore = score; best = o; }
                            }
                        }
                        if (best != null) StartAttack(r, best.x >= r.x ? 1 : -1);
                    }
                }
            }

            r.aiTargetX = MotorMath.Damp(r.aiTargetX, r.aiDesiredX, 1.8f, dt);
            c.steer = Mathf.Clamp((r.aiTargetX - r.x) * 0.9f, -1f, 1f);
            c.throttle = 1f;
            c.nitroHeld = r.wantBoost && r.boost > 20f && !r.aiDanger && r.stunTimer <= 0f;
        }

        // ---------------------------------------------------------
        //  Combate y objetos
        // ---------------------------------------------------------
        private Vector3 RacerFxPos(MotorRacer r, float y = 1.05f)
        {
            return new Vector3(MotorMath.RoadCenter(Route, r.distance) + r.x, y, -r.distance);
        }

        private bool WeaponInfoFor(string id, out WeaponInfo info)
        {
            for (int i = 0; i < MotorData.Weapons.Length; i++)
            {
                if (MotorData.Weapons[i].id == id)
                {
                    info = MotorData.Weapons[i];
                    return true;
                }
            }
            info = null;
            return false;
        }

        private void StartAttack(MotorRacer r, int side)
        {
            if (r == null || r.crashed || r.finished || r.dead || r.attackCd > 0f) return;
            WeaponInfo info = null;
            float dmg = 12f;
            float reach = 2.1f;
            float knock = 0.5f;
            bool area = false;
            float cooldown = 0.34f;
            if (r.weapon != "fists" && WeaponInfoFor(r.weapon, out info))
            {
                dmg = info.damage;
                reach = Mathf.Max(1.8f, info.reach);
                knock = info.knock;
                area = info.area;
                cooldown = Mathf.Max(0.28f, info.cooldown);
            }
            r.attackCd = cooldown;
            r.attackAnim = 0.34f;
            r.attackSide = side >= 0 ? 1 : -1;

            if (r.weapon != "fists" && r.uses > 0)
            {
                r.uses--;
                if (r.uses <= 0)
                {
                    r.weapon = "fists";
                    r.uses = -1;
                    MotorVisuals.SetHeldWeapon(r.visual, "fists");
                }
            }

            bool hitAny = false;
            if (area)
            {
                for (int i = 0; i < racers.Count; i++)
                {
                    MotorRacer o = racers[i];
                    if (!CanHitTarget(r, o, side, reach, true)) continue;
                    if (ApplyAttackHit(r, o, dmg, info, side)) hitAny = true;
                }
                if (cop != null && cop.active && CanHitTarget(r, cop, side, reach, true))
                    if (ApplyAttackHit(r, cop, dmg, info, side)) hitAny = true;
            }
            else
            {
                MotorRacer best = null;
                float bestScore = 999f;
                for (int i = 0; i < racers.Count; i++)
                {
                    MotorRacer o = racers[i];
                    if (!CanHitTarget(r, o, side, reach, false)) continue;
                    float score = Mathf.Abs(o.distance - r.distance) * 2f + Mathf.Abs(o.x - r.x);
                    if (score < bestScore) { bestScore = score; best = o; }
                }
                if (cop != null && cop.active && CanHitTarget(r, cop, side, reach, false))
                {
                    float score = Mathf.Abs(cop.distance - r.distance) * 2f + Mathf.Abs(cop.x - r.x);
                    if (score < bestScore) { bestScore = score; best = cop; }
                }
                if (best != null)
                {
                    if (ApplyAttackHit(r, best, dmg, info, side)) hitAny = true;
                }
            }

            if (hitAny)
            {
                r.hits++;
                if (r.isPlayer)
                {
                    stats.hits++;
                    AdvanceChallenge("hits", 1f);
                    if (info != null) AdvanceChallenge("weaponsHit", 1f);
                    combo++;
                    comboTimer = 4f;
                    if (combo > comboMax)
                    {
                        comboMax = (int)combo;
                        stats.comboMax = comboMax;
                    }
                    AdvanceChallenge("combo", combo, true);
                    if (combo >= 4f && furyTimer <= 0f)
                    {
                        furyTimer = 8f;
                        stats.furyCount++;
                        AdvanceChallenge("fury", 1f);
                        ShowToast("🔥 ¡FURIA CALLEJERA!", "pickup");
                    }
                }
                if (info != null && info.id == "pavo") audio.Play("heal");
                else
                {
                    string hs = info != null && !string.IsNullOrEmpty(info.hitSound) ? info.hitSound : "default";
                    audio.Play(hs);
                }
                if (r.isPlayer) AddCameraTrauma(Mathf.Clamp(knock * 0.16f, 0.08f, 0.3f));
            }
            else
            {
                audio.Play("ui");
            }
        }

        private bool CanHitTarget(MotorRacer attacker, MotorRacer target, int side, float reach, bool area)
        {
            if (target == null || target == attacker || target.crashed || target.dead || target.finished || target.invuln > 0f) return false;
            float dd = Mathf.Abs(target.distance - attacker.distance);
            float dx = target.x - attacker.x;
            if (area)
            {
                return dd <= reach + 1.0f && Mathf.Abs(dx) <= reach;
            }
            if (dd > 2.3f) return false;
            return dx * side >= -0.5f && Mathf.Abs(dx) <= reach;
        }

        private bool ApplyAttackHit(MotorRacer attacker, MotorRacer target, float dmg, WeaponInfo info, int side)
        {
            if (!CanHitTarget(attacker, target, side, 99f, true)) return false;
            int dir = target.x >= attacker.x ? 1 : -1;
            if (Mathf.Abs(target.x - attacker.x) < 0.06f) dir = side;
            float finalDmg = dmg;
            if (attacker.isPlayer && furyTimer > 0f) finalDmg *= 1.15f;
            bool didHit = DamageRacer(target, finalDmg, attacker, info, dir, false);
            if (didHit && fx != null)
            {
                bool heavy = attacker.isPlayer && (furyTimer > 0f || (info != null && info.knock >= 1.2f));
                fx.Hit(RacerFxPos(target), heavy ? 0xffb347 : 0xffe08a, heavy);
            }
            return didHit;
        }

        private void HitReaction(MotorRacer t, int dir, float force)
        {
            if (t == null || t.crashed) return;
            float sizeMul = t.cfg.size == "big" ? 0.82f : (t.cfg.size == "tall" ? 0.88f : (t.cfg.size == "small" ? 1.14f : 1f));
            float f = MotorMath.Clamp(force * sizeMul / Mathf.Max(0.72f, t.stability), 0.25f, 2.4f);
            t.hitStun = Mathf.Max(t.hitStun, 0.09f + f * 0.11f);
            t.knockX += dir * (2.2f + f * 1.25f) * 0.55f;
            t.hitRollVel += dir * (2.0f + f * 1.6f);
            t.hitYawVel += dir * (1.6f + f * 1.25f);
            t.riderRollVel += dir * (2.6f + f * 2.0f);
            t.riderPitchVel += (f > 1f ? 2.1f : 1.15f) * (1.3f + f * 1.4f);
            t.riderTwistVel -= dir * (2.8f + f * 1.8f);
            t.riderLiftVel += (f > 1f ? 1.15f : 0.75f) * (1.0f + f);
            t.attackCd = Mathf.Max(t.attackCd, 0.09f + Mathf.Min(0.12f, f * 0.06f));
        }

        private bool DamageRacer(MotorRacer target, float dmg, MotorRacer attacker, WeaponInfo info, int dir, bool knockdown)
        {
            if (target == null || target.crashed || target.finished || target.dead || target.invuln > 0f) return false;
            if (target.shield > 0f)
            {
                float absorbed = Mathf.Min(target.shield, dmg);
                target.shield -= absorbed;
                dmg -= absorbed;
                if (target.shield <= 0f) target.shield = 0f;
            }
            if (dmg <= 0f)
            {
                HitReaction(target, dir, 0.5f);
                return true;
            }
            int loss = Mathf.Max(1, Mathf.RoundToInt(dmg * target.damageMul));
            target.hp -= loss;
            target.hitFlash = 0.34f;
            HitReaction(target, dir, info != null ? Mathf.Clamp(info.knock, 0.3f, 2.2f) : 0.6f);
            if (info != null)
            {
                if (info.slow > 0f) target.slowTimer = Mathf.Max(target.slowTimer, info.slow);
                if (info.stun > 0f) target.stunTimer = Mathf.Max(target.stunTimer, info.stun);
            }
            if (target.isPlayer)
            {
                hurtFlash = Mathf.Max(hurtFlash, 0.45f);
                AddCameraTrauma(0.24f);
            }
            if (target.hp <= 0f)
            {
                target.hp = 0;
                BeginCrash(target, attacker, true);
            }
            else if (knockdown)
            {
                BeginCrash(target, attacker, false);
            }
            return true;
        }

        private void UpdateHitPhysics(MotorRacer r, float dt)
        {
            r.hitFlash = Mathf.Max(0f, r.hitFlash - dt * 2.8f);
            r.hitStun = Mathf.Max(0f, r.hitStun - dt);
            if (r.crashed)
            {
                r.knockX = 0f;
                return;
            }
            if (Mathf.Abs(r.knockX) > 0.005f)
            {
                float lim = Route.roadHalf - 0.78f;
                r.x = Mathf.Clamp(r.x + r.knockX * dt, -lim, lim);
                r.knockX *= Mathf.Exp(-4.6f * dt);
            }
            else r.knockX = 0f;
            float h = Mathf.Min(0.04f, dt);
            r.hitRollVel += (-72f * r.hitRoll - 8.5f * r.hitRollVel) * h;
            r.hitRoll = MotorMath.Clamp(r.hitRoll + r.hitRollVel * h, -0.78f, 0.78f);
            r.hitYawVel += (-55f * r.hitYaw - 7.5f * r.hitYawVel) * h;
            r.hitYaw = MotorMath.Clamp(r.hitYaw + r.hitYawVel * h, -0.62f, 0.62f);
            r.riderRollVel += (-46f * r.riderRoll - 7.4f * r.riderRollVel) * h;
            r.riderRoll = MotorMath.Clamp(r.riderRoll + r.riderRollVel * h, -0.88f, 0.88f);
            r.riderPitchVel += (-58f * r.riderPitch - 8f * r.riderPitchVel) * h;
            r.riderPitch = MotorMath.Clamp(r.riderPitch + r.riderPitchVel * h, -0.85f, 0.9f);
            r.riderTwistVel += (-52f * r.riderTwist - 7.6f * r.riderTwistVel) * h;
            r.riderTwist = MotorMath.Clamp(r.riderTwist + r.riderTwistVel * h, -0.8f, 0.8f);
            r.riderLiftVel += (-38f * r.riderLift - 9f * r.riderLiftVel) * h;
            r.riderLift = MotorMath.Clamp(r.riderLift + r.riderLiftVel * h, -0.05f, 0.34f);
        }

        private void BeginCrash(MotorRacer r, MotorRacer attacker, bool lethal)
        {
            if (r == null || r.finished || r.eliminated || r.dead) return;
            if (r.crashed)
            {
                if (lethal) { r.dead = true; r.eliminated = true; r.dead = true; }
                return;
            }
            bool dies = lethal || r.hp <= 0;
            float preSpeed = r.speed;
            if (dies) r.hp = 0;
            r.crashed = true;
            r.crashT = 0f;
            r.crashTimer = dies ? 0f : 2.8f;
            r.dead = dies;
            r.eliminated = dies && !r.isCop;
            r.deadT = 0f;
            r.crashSpeed = Mathf.Max(8f, preSpeed) * (dies ? 1.12f : 0.88f);
            r.speed = 0f;
            r.boosting = false;
            r.airborne = false;
            r.airY = 0f;
            r.airVy = 0f;
            r.attackCd = 1f;
            r.attackAnim = 0f;
            if (attacker != null && attacker != r) r.crashSide = r.x >= attacker.x ? 1 : -1;
            else r.crashSide = r.x >= 0f ? -1 : 1;
            r.crashRoll = 0f;
            // El piloto sale despedido de la moto con impulso, giro y rebote.
            if (r.visual != null && r.visual.riderRoot != null && r.visual.root != null)
            {
                if (r.visual.model != null && r.visual.riderRoot.parent == r.visual.model)
                    r.visual.riderRoot.SetParent(r.visual.root, false);
                r.visual.riderRoot.localPosition = Vector3.zero;
                r.visual.riderRoot.localRotation = Quaternion.identity;
                r.crashRiderDetached = true;
                r.crashRiderPos = new Vector3(0f, 0.34f, 0.15f);
                r.crashRiderVel = new Vector3(
                    r.crashSide * Random.Range(2.0f, 4.2f) + (dies ? r.crashSide * 1.2f : 0f),
                    Random.Range(3.1f, 4.6f) + (dies ? 1.0f : 0f),
                    -Random.Range(1.8f, 4.2f) - (dies ? 1.8f : 0f));
                r.crashRiderSpin = new Vector3(Random.Range(-5f, 5f), Random.Range(-4f, 4f),
                    r.crashSide * Random.Range(4f, 8f) + (dies ? r.crashSide * 2.4f : 0f));
                r.crashRiderRot = Vector3.zero;
            }
            if (fx != null)
            {
                Vector3 cpos = RacerFxPos(r, 0.7f);
                fx.Crash(cpos);
                if (dies && attacker != null && attacker.isPlayer) fx.Confetti(RacerFxPos(r, 1.4f), 10);
            }

            if (attacker != null && attacker != r)
            {
                attacker.kos++;
                if (attacker.isPlayer)
                {
                    stats.kos++;
                    AdvanceChallenge("kos", 1f);
                    audio.Play("crash");
                    if (r.isCop) ShowToast("🚨 ¡TOMBA AL PISO!", "ko");
                    else if (r.isNemesis) ShowToast("👑 ¡NÉMESIS DERRIBADO!", "ko");
                    else ShowToast("💥 ¡K.O. " + r.cfg.name.ToUpper() + "!", "ko");
                }
            }

            if (r.isCop)
            {
                heat = Mathf.Max(0f, heat - 1f);
                copCooldown = 7f;
                if (attacker != null && attacker.isPlayer)
                {
                    stats.cops++;
                    ShowBanner("🚨 ¡TOMBA AL PISO!", "La patrulla queda atrás", 1.8f);
                    voice.Say("¡La Tomba se fue al piso!");
                }
                return;
            }

            if (r.isPlayer)
            {
                stats.crashes++;
                if (InFuga && dies)
                {
                    fugaLives--;
                    if (fugaLives > 0)
                    {
                        r.dead = false;
                        r.eliminated = false;
                        r.crashed = false;
                        r.crashT = 0f;
                        r.deadT = 0f;
                        r.hp = r.maxHp;
                        r.invuln = 3f;
                        r.speed = 12f;
                        r.crashSide = 1;
                        r.ResetReaction();
                        AddCameraTrauma(0.4f);
                        audio.Play("heal");
                        ShowBanner("🚔 ¡ESCAPASTE POR POCO!", "quedan " + fugaLives + " vidas de fuga", 2.2f);
                        return;
                    }
                    fugaArrested = true;
                    FinishRace(r, true);
                    return;
                }
                if (dies)
                {
                    FinishRace(r, true);
                    return;
                }
                ShowBanner("💥 ¡CAÍSTE!", "volvés a la moto en unos segundos", 1.6f);
                AddCameraTrauma(0.5f);
                audio.Play("crash");
            }
            else if (dies && r.isNemesis && player != null)
            {
                ShowToast("👑 ¡NÉMESIS ELIMINADO!", "pickup");
            }
        }

        private void UpdateCrashed(MotorRacer r, float dt)
        {
            r.crashT += dt;
            if (r.dead)
            {
                r.deadT += dt;
                return;
            }
            r.crashTimer -= dt;
            if (r.crashTimer <= 0f)
            {
                r.crashed = false;
                r.dead = false;
                r.hp = Mathf.Max(1, r.maxHp / 2);
                r.invuln = 1.5f;
                r.speed = 0f;
                r.steer = 0f;
                r.crashT = 0f;
                r.ResetReaction();
            }
        }

        private void HornBlast(MotorRacer r)
        {
            if (hornCd > 0f) return;
            hornCd = 1.2f;
            audio.Play("horn");
            if (r.isPlayer)
            {
                audio.Play("fart");
                string phrase = MotorData.FartPhrases[Random.Range(0, MotorData.FartPhrases.Length)];
                voice.Say(phrase);
            }
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer o = racers[i];
                if (o == r || o.crashed || o.dead || o.finished || o.invuln > 0f) continue;
                if (Mathf.Abs(o.distance - r.distance) > 5.5f || Mathf.Abs(o.x - r.x) > 2.8f) continue;
                o.slowTimer = Mathf.Max(o.slowTimer, 1.4f);
                int dir = o.x >= r.x ? 1 : -1;
                o.knockX += dir * 1.6f;
                o.speed *= 0.9f;
            }
        }

        private void ResolveRacerCollisions()
        {
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer a = racers[i];
                if (a.crashed || a.finished || a.dead) continue;
                for (int j = i + 1; j < racers.Count; j++)
                {
                    MotorRacer b = racers[j];
                    if (b.crashed || b.finished || b.dead) continue;
                    if (Mathf.Abs(a.distance - b.distance) > 1.55f) continue;
                    float dx = b.x - a.x;
                    if (Mathf.Abs(dx) > 1.2f) continue;
                    float dir = dx >= 0f ? 1f : -1f;
                    float push = (1.2f - Mathf.Abs(dx)) * 0.5f;
                    float limit = Route.roadHalf - 0.78f;
                    a.x = Mathf.Clamp(a.x - dir * push, -limit, limit);
                    b.x = Mathf.Clamp(b.x + dir * push, -limit, limit);
                    if (a.bumperCd <= 0f && b.bumperCd <= 0f)
                    {
                        a.bumperCd = 0.65f;
                        b.bumperCd = 0.65f;
                        a.speed *= 0.97f;
                        b.speed *= 0.97f;
                        float ma = 1f / Mathf.Max(0.55f, a.stability);
                        float mb = 1f / Mathf.Max(0.55f, b.stability);
                        float wa = (2f * ma) / (ma + mb);
                        float wb = (2f * mb) / (ma + mb);
                        float kick = Mathf.Min(3.2f, 1.2f + Mathf.Abs(a.speed - b.speed) * 0.05f);
                        a.lateralVel -= dir * kick * wa;
                        b.lateralVel += dir * kick * wb;
                        a.suspVel -= 1.1f;
                        b.suspVel -= 1.1f;
                        if (a.isPlayer || b.isPlayer)
                        {
                            stats.rams++;
                            AdvanceChallenge("rams", 1f);
                            AddCameraTrauma(0.16f);
                            if (a.isPlayer) audio.Play("hit");
                        }
                        DamageRacer(b, 3f, a, null, dir >= 0f ? 1 : -1, false);
                        if (state != "race") return;
                        DamageRacer(a, 3f, b, null, dir >= 0f ? -1 : 1, false);
                        if (state != "race") return;
                    }
                }
            }
        }

        private void UpdateSlipstream(float dt)
        {
            for (int i = 0; i < localPlayers.Count; i++)
            {
                MotorRacer r = localPlayers[i];
                if (r == null) continue;
                if (r.crashed || r.finished || r.dead || r.eliminated)
                {
                    r.slipstream = false;
                    r.slipTime = 0f;
                    continue;
                }
                bool drafting = false, nearAhead = false;
                if (r.speed > 8f && !r.airborne && r.stunTimer <= 0f)
                {
                    for (int j = 0; j < racers.Count; j++)
                    {
                        MotorRacer o = racers[j];
                        if (o == null || o == r || o.crashed || o.finished || o.dead || o.eliminated) continue;
                        float gap = o.distance - r.distance;
                        if (gap > 1f && gap < 11f && Mathf.Abs(o.x - r.x) < 1.8f) drafting = true;
                        if (gap > -2f && gap < 18f) nearAhead = true;
                    }
                }
                if (drafting)
                {
                    r.slipstream = true;
                    r.slipTime += dt;
                }
                else
                {
                    if (r.slipstream && r.slipTime >= 0.6f && r.hondaTimer <= 0f && nearAhead && r.speed > 14f)
                    {
                        r.hondaTimer = 1.9f;
                        if (r.isPlayer)
                        {
                            ShowToast("💨 ¡HONDA! +8.5% VELOCIDAD", "pickup");
                            audio.Play("nitro");
                            AddCameraTrauma(0.16f);
                        }
                    }
                    r.slipstream = false;
                    r.slipTime = 0f;
                }
            }
        }

        private void UpdateCheckpoints(float dt)
        {
            if (splitFlash > 0f) splitFlash = Mathf.Max(0f, splitFlash - dt);
            MotorRacer p = player;
            if (p == null || state != "race") return;
            while (tramo < 3)
            {
                float nextDist = Route.length * ((tramo + 1f) / 4f);
                if (p.distance < nextDist) break;
                if (p.dead || p.eliminated) { tramo++; continue; }
                tramo++;
                float split = Mathf.Max(0f, raceTime - splitStartTime);
                splitStartTime = raceTime;
                lastSplitTime = split;
                int bonus = 10;
                stats.splitBonus += bonus;
                stats.tramos = tramo;
                splitFlash = 1f;
                p.boost = Mathf.Min(100f, p.boost + 10f);
                audio.Play("pickup");
                ShowToast("🏁 TRAMO " + tramo + "/4 · " + MotorMath.FormatTime(split) + " · +" + bonus + " 🪙", "pickup");
            }
        }

        private void UpdateCombo(float dt)
        {
            if (comboTimer > 0f)
            {
                comboTimer -= dt;
                if (comboTimer <= 0f)
                {
                    comboTimer = 0f;
                    combo = 0f;
                }
            }
            if (furyTimer > 0f) furyTimer = Mathf.Max(0f, furyTimer - dt);
        }

        // ---------------------------------------------------------
        //  La Tomba
        // ---------------------------------------------------------
        public void SpawnCop()
        {
            if (cop == null || player == null) return;
            cop.active = true;
            cop.crashed = false;
            cop.crashTimer = 0f;
            cop.crashT = 0f;
            cop.dead = false;
            cop.eliminated = false;
            cop.deadT = 0f;
            cop.maxHp = 82;
            cop.hp = 82;
            cop.shield = 0f;
            cop.speed = Mathf.Max(28f, player.speed + 9f);
            cop.distance = player.distance - 34f;
            cop.x = Mathf.Clamp(player.x + Random.Range(-2.2f, 2.2f), -(Route.roadHalf - 1.4f), Route.roadHalf - 1.4f);
            cop.steer = 0f;
            cop.ramCd = 1.1f;
            cop.boosting = false;
            cop.attackCd = 0f;
            cop.attackAnim = 0f;
            cop.hitFlash = 0f;
            cop.slowTimer = 0f;
            cop.stunTimer = 0f;
            cop.invuln = 0.6f;
            cop.copSide = Random.value < 0.5f ? 1 : -1;
            copSideFlip = Time.time + Random.Range(2.4f, 4.2f);
            copSirenTimer = 0f;
            cop.ResetReaction();
            if (cop.visual != null && cop.visual.root != null)
            {
                cop.visual.root.gameObject.SetActive(true);
                cop.visual.model.localRotation = Quaternion.identity;
            }
            audio.Play("siren");
            voice.Say("¡Viene La Tomba! ¡Sacale ventaja!");
            ShowToast("🚨 ¡VIENE LA TOMBA!", "danger");
        }

        public void DeactivateCop()
        {
            if (cop == null) return;
            cop.active = false;
            cop.crashed = false;
            cop.dead = false;
            cop.crashT = 0f;
            if (cop.visual != null && cop.visual.root != null)
                cop.visual.root.gameObject.SetActive(false);
        }

        private void UpdateCop(float dt)
        {
            if (cop == null || player == null) return;
            if (!cop.active)
            {
                if (state == "race" && !player.finished && (InFuga || heat >= 2f) && copCooldown <= 0f)
                {
                    if (InFuga) heat = Mathf.Max(3f, heat);
                    SpawnCop();
                }
                return;
            }
            cop.ramCd = Mathf.Max(0f, cop.ramCd - dt);
            cop.invuln = Mathf.Max(0f, cop.invuln - dt);
            cop.slowTimer = Mathf.Max(0f, cop.slowTimer - dt);
            cop.stunTimer = Mathf.Max(0f, cop.stunTimer - dt);
            cop.attackCd = Mathf.Max(0f, cop.attackCd - dt);
            if (cop.attackAnim > 0f) cop.attackAnim = Mathf.Max(0f, cop.attackAnim - dt);
            UpdateHitPhysics(cop, dt);
            if (cop.crashed)
            {
                UpdateCrashed(cop, dt);
                if (cop.dead && cop.deadT > 2.8f) DeactivateCop();
                return;
            }
            if (Time.time > copSideFlip)
            {
                copSideFlip = Time.time + Random.Range(2.6f, 4.6f);
                cop.copSide = -(cop.copSide == 0 ? 1 : cop.copSide);
            }
            float limit = Route.roadHalf - 1.15f;
            float targetX = Mathf.Clamp(player.x + cop.copSide * 1.7f, -limit, limit);
            float diff = player.distance - cop.distance;
            float targetSpeed = player.speed + Mathf.Clamp(diff * 0.55f, -5f, 11f);
            if (diff > 46f) targetSpeed = player.speed + 11f;
            else if (diff < -8f) targetSpeed = player.speed - 5f;
            if (player.crashed) targetSpeed = Mathf.Max(16f, player.speed - 4f);
            if (save.difficulty == 2) targetSpeed *= 1.03f;
            else if (save.difficulty == 0) targetSpeed *= 0.96f;
            if (InFuga) targetSpeed *= 1.035f;
            cop.boosting = Mathf.Abs(diff) > 14f && cop.boost > 10f;
            if (cop.boosting) cop.boost = Mathf.Max(0f, cop.boost - 22f * dt);
            else cop.boost = Mathf.Min(100f, cop.boost + 9f * dt);
            if (cop.boosting) targetSpeed *= 1.07f;
            cop.speed = MotorMath.Damp(cop.speed, Mathf.Clamp(targetSpeed, 0f, 68f), 1.8f, dt);
            cop.distance += cop.speed * dt;
            if (cop.distance > player.distance + 10f) cop.distance = player.distance + 10f;
            float oldX = cop.x;
            cop.x = MotorMath.Damp(cop.x, targetX, 2.3f, dt);
            cop.steer = Mathf.Clamp((targetX - cop.x) * 0.7f + ((cop.x - oldX) / Mathf.Max(dt, 0.001f)) * 0.045f, -1f, 1f);

            if (player.distance - cop.distance > 150f)
            {
                if (InFuga)
                {
                    cop.distance = player.distance - 12f;
                    cop.x = Mathf.Clamp(player.x + cop.copSide * 1.8f, -limit, limit);
                    cop.speed = Mathf.Max(player.speed + 2f, 22f);
                    cop.ramCd = Mathf.Max(cop.ramCd, 1.0f);
                    ShowToast("🚔 ¡LA TOMBA TE VOLVIÓ A ENCONTRAR!", "danger");
                }
                else
                {
                    DeactivateCop();
                    copCooldown = 8f;
                    heat = Mathf.Max(0f, heat - 1f);
                    ShowToast("¡PERDISTE A LA TOMBA!", "go");
                    return;
                }
            }

            float dS = Mathf.Abs(player.distance - cop.distance);
            float dX = Mathf.Abs(player.x - cop.x);
            if (!player.crashed && cop.ramCd <= 0f && dS < 2.15f && dX < 2.05f)
            {
                cop.ramCd = 1.35f;
                int pushDir = player.x >= cop.x ? 1 : -1;
                player.x = Mathf.Clamp(player.x + pushDir * 0.55f, -(Route.roadHalf - 0.9f), Route.roadHalf - 0.9f);
                player.speed *= 0.94f;
                audio.Play("hit");
                AddCameraTrauma(0.42f);
                hurtFlash = Mathf.Max(hurtFlash, 0.5f);
                voice.Say("¡La Tomba te está encima!");
                float copDmg = save.difficulty == 2 ? 10f : (save.difficulty == 0 ? 5f : 7f);
                DamageRacer(player, copDmg, cop, null, pushDir, false);
            }

            copSirenTimer -= dt;
            if (copSirenTimer <= 0f)
            {
                copSirenTimer = 0.9f;
                audio.Play("siren");
            }
        }

        // ---------------------------------------------------------
        //  Ranking y resultados
        // ---------------------------------------------------------
        private static int CompareRacers(MotorRacer a, MotorRacer b)
        {
            if (a.finished && b.finished) return a.finishPlace.CompareTo(b.finishPlace);
            if (a.finished) return -1;
            if (b.finished) return 1;
            if (a.dead != b.dead) return a.dead ? 1 : -1;
            if (a.eliminated != b.eliminated) return a.eliminated ? 1 : -1;
            return b.distance.CompareTo(a.distance);
        }

        private void UpdateRanks()
        {
            sorted.Clear();
            for (int i = 0; i < racers.Count; i++) sorted.Add(racers[i]);
            sorted.Sort(RacerCompare);
            for (int i = 0; i < sorted.Count; i++) sorted[i].rank = i + 1;
        }

        private static int PlaceBonus(int place)
        {
            switch (place)
            {
                case 1: return 120;
                case 2: return 80;
                case 3: return 60;
                case 4: return 40;
                case 5: return 25;
                default: return 15;
            }
        }

        private static int PlaceXp(int place)
        {
            switch (place)
            {
                case 1: return 150;
                case 2: return 110;
                case 3: return 80;
                case 4: return 55;
                case 5: return 35;
                default: return 20;
            }
        }

        private void FinishRace(MotorRacer p, bool eliminated)
        {
            if (state == "finished") return;
            if (p == null) p = player;
            if (p == null) return;
            if (eliminated)
            {
                p.dead = true;
                p.eliminated = true;
                p.crashed = true;
                p.speed = 0f;
                if (p.finishPlace == 0) p.finishPlace = racers.Count;
            }
            UpdateRanks();
            int place = eliminated ? (p.finishPlace > 0 ? p.finishPlace : p.rank) : (p.finishPlace > 0 ? p.finishPlace : p.rank);
            place = Mathf.Clamp(place, 1, Mathf.Max(1, racers.Count));
            state = "finished";
            pausedFrom = "";
            resultTimer = 0.75f;
            resultShown = false;
            DeactivateCop();
            audio.UpdateEngine(0f, false);

            bool cupAtStart = InCup;
            bool fugaWin = InFuga && !eliminated;
            int fugaBonus = fugaWin ? 120 : 0;
            bool newRecord = !eliminated && !InFuga && !InElimination && !cupAtStart &&
                             (save.bestRoute != save.route || save.bestTime <= 0f || raceTime < save.bestTime);
            if (newRecord)
            {
                save.bestRoute = save.route;
                save.bestTime = raceTime;
            }

            // Retos del Barrio: cerrar los meta y marcar los no cumplidos
            for (int i = 0; i < challenges.Count; i++)
            {
                MotorChallenge ch = challenges[i];
                if (ch.done || ch.failed) continue;
                if (ch.id == "finishTop" && !eliminated && place <= Mathf.RoundToInt(ch.target)) AwardChallenge(ch);
                else if (ch.id == "noDeath" && !eliminated && !p.dead) AwardChallenge(ch);
                else ch.failed = true;
            }
            int challengeCoins = stats.challengeCoins;
            int challengesDoneCount = stats.challengesDone;

            // Copa del Barrio: puntos por fecha, tabla general y campeon
            bool cupActiveRes = false, cupComplete = false, cupChampion = false;
            int cupStage = 0, cupPoints = 0;
            string cupNextRoute = "";
            if (cupAtStart && save.cup != null && save.cup.standings != null)
            {
                MotorCupState cup = save.cup;
                cupStage = cup.stage;
                for (int i = 0; i < sorted.Count && i < cup.standings.Length; i++)
                {
                    MotorRacer r = sorted[i];
                    int pts = MotorData.CupPoints[Mathf.Min(i, MotorData.CupPoints.Length - 1)];
                    for (int j = 0; j < cup.standings.Length; j++)
                    {
                        MotorCupStanding st = cup.standings[j];
                        if (st != null && st.id == r.cfg.id) { st.points += pts; break; }
                    }
                }
                for (int i = 0; i < cup.standings.Length; i++)
                {
                    MotorCupStanding st = cup.standings[i];
                    if (st != null && st.isPlayer) { cupPoints = st.points; break; }
                }
                if (eliminated)
                {
                    cup.active = false;
                    save.cupMode = false;
                }
                else if (cup.stage >= MotorData.CupRouteIds.Length - 1)
                {
                    cupComplete = true;
                    MotorCupStanding bestSt = null;
                    for (int i = 0; i < cup.standings.Length; i++)
                    {
                        MotorCupStanding st = cup.standings[i];
                        if (st == null) continue;
                        if (bestSt == null || st.points > bestSt.points ||
                            (st.points == bestSt.points && st.isPlayer && !bestSt.isPlayer)) bestSt = st;
                    }
                    cupChampion = bestSt != null && bestSt.isPlayer;
                    cup.active = false;
                    save.cupMode = false;
                    if (cupChampion) save.cups++;
                }
                else
                {
                    cupActiveRes = true;
                    int nextRi = FindRouteIndex(MotorData.CupRouteIds[cup.stage + 1]);
                    if (nextRi >= 0) cupNextRoute = MotorData.Routes[nextRi].name;
                }
                string[] oldHist = cup.history ?? new string[0];
                string[] newHist = new string[oldHist.Length + 1];
                for (int i = 0; i < oldHist.Length; i++) newHist[i] = oldHist[i];
                newHist[oldHist.Length] = "Fecha " + (cup.stage + 1) + ": " + place + "° · +" + cupPoints + " pts";
                cup.history = newHist;
            }

            bool nemesisBeaten = false;
            if (nemesis != null && !eliminated)
            {
                if (nemesis.dead || nemesis.eliminated) nemesisBeaten = true;
                else if (p.finished) nemesisBeaten = !nemesis.finished || p.finishPlace < nemesis.finishPlace;
            }
            int nemesisBonus = nemesisBeaten ? 120 : 0;
            if (nemesisBeaten) save.nemesisWins++;
            int coinsEarned = PlaceBonus(place) + stats.kos * 25 + stats.hits * 3 + stats.pickups * 5 +
                              stats.rutaCoins + comboMax * 8 + (newRecord ? 25 : 0) + fugaBonus + nemesisBonus +
                              challengeCoins + stats.splitBonus;
            int xpGained = Mathf.Max(10, (eliminated ? 25 : 60) + PlaceXp(place) + stats.kos * 22 +
                              stats.rutaCoins * 2 + comboMax * 4 + (newRecord ? 30 : 0) + (fugaWin ? 45 : 0) +
                              (nemesisBeaten ? 80 : 0) + challengesDoneCount * 35 + (cupComplete ? 60 : 0) +
                              stats.tramos * 15);
            save.races++;
            if (save.riderWins == null || save.riderWins.Length != MotorData.Riders.Length)
            {
                int[] rw = new int[MotorData.Riders.Length];
                if (save.riderWins != null)
                    for (int i = 0; i < rw.Length && i < save.riderWins.Length; i++) rw[i] = save.riderWins[i];
                save.riderWins = rw;
            }
            if (save.routeBestTimes == null || save.routeBestTimes.Length != MotorData.Routes.Length)
            {
                float[] rt = new float[MotorData.Routes.Length];
                if (save.routeBestTimes != null)
                    for (int i = 0; i < rt.Length && i < save.routeBestTimes.Length; i++) rt[i] = save.routeBestTimes[i];
                save.routeBestTimes = rt;
            }
            if (!eliminated && place <= 3) save.podiums++;
            if (place == 1 && !eliminated)
            {
                save.wins++;
                save.winStreak++;
                if (save.winStreak > save.bestWinStreak) save.bestWinStreak = save.winStreak;
                int ridx = Mathf.Clamp(save.rider, 0, save.riderWins.Length - 1);
                save.riderWins[ridx]++;
            }
            else
            {
                save.winStreak = 0;
            }
            if (!eliminated)
            {
                int rti = Mathf.Clamp(save.route, 0, save.routeBestTimes.Length - 1);
                if (save.routeBestTimes[rti] <= 0f || raceTime < save.routeBestTimes[rti])
                    save.routeBestTimes[rti] = raceTime;
            }
            save.kos += stats.kos;
            save.challengesDone += challengesDoneCount;
            save.challengeCoins += challengeCoins;
            save.coins += coinsEarned;
            save.xp += xpGained;
            save.lastRacePlace = place;
            save.lastRaceTime = raceTime;
            save.lastRaceRoute = MotorData.Routes[Mathf.Clamp(save.route, 0, MotorData.Routes.Length - 1)].name;
            MotorSettings.Save(save);

            MotorRaceResult res = results;
            res.valid = true;
            res.place = place;
            res.total = racers.Count;
            res.time = raceTime;
            res.bestTime = save.bestRoute == save.route && save.bestTime > 0f ? save.bestTime : raceTime;
            res.eliminated = eliminated;
            res.newRecord = newRecord;
            res.elimination = InElimination;
            res.fuga = InFuga;
            res.fugaArrested = fugaArrested;
            res.elimCount = elimCount;
            res.fugaLives = fugaLives;
            res.fugaBonus = fugaBonus;
            res.coinsEarned = coinsEarned;
            res.coinsTotal = save.coins;
            res.xpGained = xpGained;
            res.xpTotal = save.xp;
            res.rankName = MotorSettings.RankName(save);
            res.rider = p.cfg.full;
            res.route = Route.name;
            res.difficulty = Difficulty().label;
            res.kos = stats.kos;
            res.hits = stats.hits;
            res.pickups = stats.pickups;
            res.topSpeed = Mathf.RoundToInt(stats.topSpeed);
            res.comboMax = comboMax;
            res.rutaCoins = stats.rutaCoins;
            res.jumps = stats.jumps;
            res.bestAir = stats.bestAir;
            res.nitroPads = stats.nitroPads;
            res.rams = stats.rams;
            res.tramos = stats.tramos;
            res.cops = stats.cops;
            res.nemesisBeaten = nemesisBeaten;
            res.nemesisName = nemesis != null ? nemesis.cfg.name : "";
            res.cupActive = cupAtStart;
            res.cupComplete = cupComplete;
            res.cupChampion = cupChampion;
            res.cupStage = cupStage;
            res.cupPoints = cupPoints;
            res.cupNextRoute = cupNextRoute;
            res.challengesDone = challengesDoneCount;
            res.challengeCoins = challengeCoins;
            res.board.Clear();
            for (int i = 0; i < sorted.Count; i++)
            {
                MotorRacer r = sorted[i];
                MotorBoardRow row = new MotorBoardRow();
                row.place = r.finished ? r.finishPlace : r.rank;
                row.name = r.cfg.name;
                row.isPlayer = r.isPlayer;
                row.dead = r.dead;
                row.finished = r.finished;
                row.time = r.finishTime;
                res.board.Add(row);
            }
            ResetCamerasToMain();
            mainRig.Reset();
            if (fx != null)
            {
                if (!eliminated) fx.Confetti(RacerFxPos(p, 1.6f), 26);
                else fx.Crash(RacerFxPos(p, 0.8f));
            }
            audio.Play(eliminated ? "lose" : "win");
            if (voice != null)
            {
                if (eliminated) voice.Say("¡Qué mala suerte! Otra vez será.");
                else if (place == 1) voice.Say("¡Primer puesto para " + p.cfg.full + "!");
                else voice.Say("¡Llegaste en el puesto " + place + "!");
            }
        }

        // ---------------------------------------------------------
        //  Visuales de motos y pilotos
        // ---------------------------------------------------------
        private void UpdateAllVisuals(float dt)
        {
            for (int i = 0; i < racers.Count; i++)
            {
                MotorRacer r = racers[i];
                if (r.visual == null || r.visual.root == null || !r.visual.root.gameObject.activeSelf) continue;
                UpdateRacerVisual(r, dt);
            }
            if (cop != null && cop.active && cop.visual != null && cop.visual.root != null && cop.visual.root.gameObject.activeSelf)
                UpdateRacerVisual(cop, dt);
        }

        private void UpdateRacerVisual(MotorRacer r, float dt)
        {
            if (r == null || r.visual == null || r.visual.root == null) return;
            r.bob += dt * 12f;
            float cx = MotorMath.RoadCenter(Route, r.distance);
            float yaw = MotorMath.RoadYawDeg(Route, r.distance);
            float speedRatio = Mathf.Clamp01(r.speed / 42f);
            bool damagedV = r.hp > 0 && r.hp <= r.maxHp * 0.3f;
            float vib = (Mathf.Sin(r.bob * 2.3f + r.id) * 0.010f + Mathf.Sin(r.bob * 6.1f) * 0.0045f) * speedRatio
                + (damagedV ? Mathf.Sin(r.bob * 11.3f + r.id) * 0.008f : 0f);
            float jitterX = 0f;
            float jitterRot = 0f;
            if (r.hitFlash > 0f)
            {
                float k = Mathf.Clamp01(r.hitFlash / 0.34f);
                jitterX = Mathf.Sin((Time.time + r.id) * 92f) * 0.032f * k;
                jitterRot = Mathf.Sin((Time.time + r.id) * 118f) * 0.03f * k * Mathf.Rad2Deg;
            }
            if (r.crashed)
            {
                float ct = r.crashT;
                float hop = Mathf.Max(0f, Mathf.Sin(Mathf.Clamp01(ct / 0.4f) * Mathf.PI)) * 0.12f
                    + Mathf.Max(0f, Mathf.Sin(Mathf.Clamp01(Mathf.Max(0f, ct - 0.42f) / 0.32f) * Mathf.PI)) * 0.035f;
                r.visual.root.position = new Vector3(cx + r.x + r.crashSide * Mathf.Min(1.2f, ct * 2.4f), 0.02f + hop, -r.distance);
                float crashYawWob = Mathf.Sin(ct * 8f) * 4f * Mathf.Exp(-ct * 3f);
                r.visual.root.rotation = Quaternion.Euler(0f, yaw + 180f + r.crashSide * Mathf.Min(25f, ct * 45f) + crashYawWob, 0f);
                if (r.visual.model != null)
                {
                    float wob = Mathf.Sin(ct * 12.5f) * 0.11f * Mathf.Exp(-ct * 4.2f);
                    float pitchWob = Mathf.Cos(ct * 10.5f) * 0.06f * Mathf.Exp(-ct * 3.6f);
                    r.crashRoll = MotorMath.Damp(r.crashRoll, r.crashSide * 78f + wob * Mathf.Rad2Deg, 10f, dt);
                    r.visual.model.localRotation = Quaternion.Euler(
                        pitchWob * Mathf.Rad2Deg - Mathf.Sin(Mathf.Clamp01(ct / 0.55f) * Mathf.PI) * 8f,
                        0f, r.crashRoll);
                    Vector3 mlp = r.visual.model.localPosition;
                    mlp.y = 0.04f + Mathf.Max(0f, Mathf.Sin(Mathf.Clamp01(ct / 0.34f) * Mathf.PI)) * 0.085f;
                    r.visual.model.localPosition = mlp;
                }
                float cspin = r.crashSpeed * dt / 0.34f * Mathf.Rad2Deg;
                if (r.visual.frontWheel != null) r.visual.frontWheel.Rotate(0f, cspin, 0f, Space.Self);
                if (r.visual.rearWheel != null) r.visual.rearWheel.Rotate(0f, cspin, 0f, Space.Self);
                if (r.crashRiderDetached && r.visual.riderRoot != null)
                {
                    r.crashRiderVel.y -= 13f * dt;
                    r.crashRiderPos += r.crashRiderVel * dt;
                    const float groundY = 0.17f;
                    if (r.crashRiderPos.y <= groundY && r.crashRiderVel.y < 0f)
                    {
                        float impact = -r.crashRiderVel.y;
                        r.crashRiderPos.y = groundY;
                        if (impact > 2.4f)
                        {
                            r.crashRiderVel.y = impact * 0.33f;
                            r.crashRiderVel.x *= 0.78f; r.crashRiderVel.z *= 0.78f;
                            r.crashRiderSpin *= 0.76f;
                            if (impact > 3.4f && fx != null)
                            {
                                Vector3 gp = r.visual.root.position + r.crashRiderPos;
                                gp.y = 0.08f;
                                fx.SmokePuff(gp, 0xcfd9e2, 3);
                            }
                        }
                        else
                        {
                            r.crashRiderVel.y = 0f;
                            float fr = Mathf.Exp(-5.2f * dt);
                            r.crashRiderVel.x *= fr; r.crashRiderVel.z *= fr;
                            r.crashRiderSpin.x *= fr; r.crashRiderSpin.y *= fr;
                            r.crashRiderSpin.z *= Mathf.Exp(-3.6f * dt);
                        }
                    }
                    float airFr = Mathf.Exp(-0.25f * dt);
                    r.crashRiderVel.x *= airFr; r.crashRiderVel.z *= airFr;
                    r.crashRiderRot += r.crashRiderSpin * dt;
                    r.visual.riderRoot.localPosition = r.crashRiderPos;
                    r.visual.riderRoot.localRotation = Quaternion.Euler(r.crashRiderRot);
                    float flail = Mathf.Sin(ct * 18f) * 30f * Mathf.Exp(-ct * 2.4f);
                    if (r.visual.armL != null) r.visual.armL.localRotation = Quaternion.Euler(58f + flail, 0f, -16f - flail * 0.5f);
                    if (r.visual.armR != null) r.visual.armR.localRotation = Quaternion.Euler(58f - flail, 0f, 16f + flail * 0.5f);
                    if (r.visual.legL != null) r.visual.legL.localRotation = Quaternion.Euler(-32f - flail * 0.6f, 0f, -16f);
                    if (r.visual.legR != null) r.visual.legR.localRotation = Quaternion.Euler(-32f + flail * 0.6f, 0f, 16f);
                }
                return;
            }
            if (r.visual.riderRoot != null && r.visual.model != null && r.visual.riderRoot.parent != r.visual.model)
            {
                r.visual.riderRoot.SetParent(r.visual.model, false);
                r.visual.riderRoot.localPosition = Vector3.zero;
                r.visual.riderRoot.localRotation = Quaternion.identity;
                r.crashRiderDetached = false;
                if (r.visual.armL != null) r.visual.armL.localRotation = Quaternion.Euler(58f, 0f, -16f);
                if (r.visual.armR != null) r.visual.armR.localRotation = Quaternion.Euler(58f, 0f, 16f);
                if (r.visual.legL != null) r.visual.legL.localRotation = Quaternion.Euler(-32f, 0f, -16f);
                if (r.visual.legR != null) r.visual.legR.localRotation = Quaternion.Euler(-32f, 0f, 16f);
            }
            r.visual.root.position = new Vector3(cx + r.x + jitterX, 0.02f + vib + r.airY, -r.distance);
            float trickSpin = r.airborne ? r.trickProgress * 360f : 0f;
            float slideN = Mathf.Clamp(r.lateralVel / Mathf.Max(3.2f, 3.45f + r.speed * 0.082f), -1.4f, 1.4f);
            r.visual.root.rotation = Quaternion.Euler(0f, yaw + 180f - r.steer * 7f - (r.drifting ? slideN * 2.9f : 0f) + trickSpin + r.hitYaw * 0.34f * Mathf.Rad2Deg + jitterRot, 0f);

            if (r.visual.model != null)
            {
                float targetLean = -(r.steer * 0.72f + slideN * 0.28f) * (0.30f + speedRatio * 0.38f) - (r.drifting ? slideN * 0.2f : 0f)
                    + Mathf.Sin(r.bob * 1.3f) * 0.012f * speedRatio;
                // inclinacion con inercia propia (resorte subamortiguado)
                int leanSteps = Mathf.Max(1, Mathf.CeilToInt(dt / 0.016f));
                float lh = dt / leanSteps;
                for (int li = 0; li < leanSteps; li++)
                {
                    r.leanVel += (-82f * (r.lean - targetLean) - 13.5f * r.leanVel) * lh;
                    r.lean = Mathf.Clamp(r.lean + r.leanVel * lh, -0.88f, 0.88f);
                }
                float wheelie = (r.boosting && r.speed > 18f) ? 0.17f : r.wheelie;
                float airPitch = r.airborne ? Mathf.Clamp(r.airVy * 0.03f, -0.14f, 0.22f) + Mathf.Clamp(r.airThrottle, -1f, 1f) * 0.055f : 0f;
                float suspPitch = Mathf.Clamp(r.susp * 0.35f, -0.085f, 0.055f);
                r.pitchVis = MotorMath.Damp(r.pitchVis, wheelie + r.pitch + airPitch + suspPitch, 8f, dt);
                Vector3 mlp = r.visual.model.localPosition;
                mlp.y = (wheelie > 0f ? 0.065f : 0f) + r.pitch * 0.2f + Mathf.Max(0f, r.riderLift) * 0.03f + r.susp * 0.42f + vib;
                r.visual.model.localPosition = mlp;
                r.visual.model.localRotation = Quaternion.Euler(r.pitchVis * Mathf.Rad2Deg, 0f, (r.lean + r.hitRoll * 0.75f) * Mathf.Rad2Deg);
            }
            float spin = r.speed * dt / 0.34f * Mathf.Rad2Deg;
            float spinRear = spin * (r.braking ? 0.18f : (r.drifting ? 0.55f : r.wheelspin));
            if (r.visual.frontWheel != null) r.visual.frontWheel.Rotate(0f, spin, 0f, Space.Self);
            if (r.visual.rearWheel != null) r.visual.rearWheel.Rotate(0f, spinRear, 0f, Space.Self);

            if (r.visual.riderRoot != null)
            {
                float swing = r.attackAnim > 0f ? Mathf.Sin((1f - r.attackAnim / 0.34f) * Mathf.PI) : 0f;
                float riderTarget = (-r.steer * 0.17f - slideN * 0.05f) * speedRatio;
                int riderSteps = Mathf.Max(1, Mathf.CeilToInt(dt / 0.016f));
                float rh = dt / riderSteps;
                for (int ri = 0; ri < riderSteps; ri++)
                {
                    r.riderLeanVel += (-85f * (r.riderLean - riderTarget) - 11.5f * r.riderLeanVel) * rh;
                    r.riderLean = Mathf.Clamp(r.riderLean + r.riderLeanVel * rh, -0.8f, 0.8f);
                }
                r.visual.riderRoot.localRotation = Quaternion.Euler(
                    Mathf.Sin(r.bob * 0.9f) * 2f * speedRatio + r.riderPitch * Mathf.Rad2Deg * 0.35f - Mathf.Clamp(r.longAccel * 0.0012f, -0.022f, 0.035f) * Mathf.Rad2Deg,
                    -r.attackSide * swing * 32f + r.riderTwist * Mathf.Rad2Deg * 0.35f,
                    (r.riderLean + r.riderRoll * 0.6f) * Mathf.Rad2Deg);
                Vector3 rlp = r.visual.riderRoot.localPosition;
                rlp.y = Mathf.Max(0f, r.riderLift) * 0.14f;
                r.visual.riderRoot.localPosition = rlp;
            }
            if (r.isCop && r.visual != null)
            {
                bool phaseA = ((int)(Time.time * 8f) & 1) == 0;
                if (r.visual.copLightA != null && r.visual.copLightA.gameObject.activeSelf != phaseA)
                    r.visual.copLightA.gameObject.SetActive(phaseA);
                if (r.visual.copLightB != null && r.visual.copLightB.gameObject.activeSelf == phaseA)
                    r.visual.copLightB.gameObject.SetActive(!phaseA);
            }
            if (r.hitFlash > 0f) r.hitFlash = Mathf.Max(0f, r.hitFlash - dt * 0.9f);
            r.worldPos.Set(cx + r.x, 1.15f, -r.distance);
        }

        // ---------------------------------------------------------
        //  Camaras
        // ---------------------------------------------------------
        private void SetupRaceCameras()
        {
            int needed = Mathf.Max(1, localPlayers.Count);
            while (extraRigs.Count < needed - 1)
            {
                GameObject go = new GameObject("MotorCamSplit" + (extraRigs.Count + 1));
                go.transform.SetParent(transform, false);
                Camera cam = go.AddComponent<Camera>();
                cam.depth = 0;
                cam.allowHDR = false;
                cam.allowMSAA = false;
                MotorCamera rig = new MotorCamera();
                rig.Init(cam);
                rig.shakeEnabled = !save.reducedMotion;
                world.SetCameraBackground(cam);
                extraRigs.Add(rig);
            }
            for (int i = 0; i < extraRigs.Count; i++)
            {
                bool on = i + 1 < needed;
                extraRigs[i].SetViewport(new Rect(0f, 0f, 1f, 1f), on);
                if (on) extraRigs[i].Reset();
            }
            Rect mainRect = ViewportFor(0, needed);
            mainRig.SetViewport(mainRect, true);
            mainRig.Reset();
            mainRig.SetViewport(mainRect, true);
            for (int i = 0; i < needed; i++)
            {
                MotorCamera rig = RigFor(i);
                rig.SetViewport(ViewportFor(i, needed), true);
                rig.Reset();
            }
            world.SetCameraBackground(mainCamera);
            for (int i = 0; i < extraRigs.Count; i++)
                if (extraRigs[i].cam != null) world.SetCameraBackground(extraRigs[i].cam);
        }

        private void ResetCamerasToMain()
        {
            mainRig.SetViewport(new Rect(0f, 0f, 1f, 1f), true);
            for (int i = 0; i < extraRigs.Count; i++)
                extraRigs[i].SetViewport(new Rect(0f, 0f, 1f, 1f), false);
        }

        private MotorCamera RigFor(int index)
        {
            if (index <= 0) return mainRig;
            int e = index - 1;
            return e < extraRigs.Count ? extraRigs[e] : mainRig;
        }

        private static Rect ViewportFor(int index, int count)
        {
            if (count <= 1) return new Rect(0f, 0f, 1f, 1f);
            if (count == 2)
            {
                return index == 0 ? new Rect(0f, 0f, 0.5f, 1f) : new Rect(0.5f, 0f, 0.5f, 1f);
            }
            if (count == 3)
            {
                if (index == 0) return new Rect(0f, 0f, 0.5f, 1f);
                if (index == 1) return new Rect(0.5f, 0f, 0.5f, 0.5f);
                return new Rect(0.5f, 0.5f, 0.5f, 0.5f);
            }
            // 4 jugadores: cuadrantes
            switch (index)
            {
                case 0: return new Rect(0f, 0f, 0.5f, 0.5f);
                case 1: return new Rect(0.5f, 0f, 0.5f, 0.5f);
                case 2: return new Rect(0f, 0.5f, 0.5f, 0.5f);
                default: return new Rect(0.5f, 0.5f, 0.5f, 0.5f);
            }
        }

        private void UpdateCameras(float dt)
        {
            if (player == null) return;
            int count = Mathf.Max(1, localPlayers.Count);
            if (count > 1 && (state == "race" || state == "countdown"))
            {
                for (int i = 0; i < count && i < localPlayers.Count; i++)
                {
                    MotorRacer lp = localPlayers[i];
                    MotorCamera rig = RigFor(i);
                    rig.UpdateRace(dt, Route, lp.x, lp.distance, lp.speed, lp.boosting, lp.airY, lp.crashed,
                        lp.steer, lp.hitRoll, lp.riderRoll);
                }
            }
            else
            {
                MotorRacer p = player;
                mainRig.UpdateRace(dt, Route, p.x, p.distance, p.speed, p.boosting, p.airY, p.crashed,
                    p.steer, p.hitRoll, p.riderRoll);
            }
        }

        public void AddCameraTrauma(float amount)
        {
            if (state == "menu") return;
            if (localPlayers.Count > 1 && (state == "race" || state == "countdown"))
            {
                int count = Mathf.Max(1, localPlayers.Count);
                for (int i = 0; i < count && i < localPlayers.Count; i++)
                    RigFor(i).AddTrauma(amount);
            }
            else
            {
                mainRig.AddTrauma(amount);
            }
        }

        // ---------------------------------------------------------
        //  Pausa y avisos
        // ---------------------------------------------------------
        public void TogglePause()
        {
            if (state == "paused")
            {
                state = string.IsNullOrEmpty(pausedFrom) ? "race" : pausedFrom;
                pausedFrom = "";
                audio.Play("ui");
            }
            else if (state == "race" || state == "countdown")
            {
                pausedFrom = state;
                state = "paused";
                audio.UpdateEngine(0f, false);
                audio.Play("ui");
            }
        }

        public void ShowToast(string text, string kind)
        {
            toastText = text ?? "";
            toastKind = kind ?? "info";
            toastTimer = 2.2f;
        }

        public void ShowBanner(string text, string sub, float duration)
        {
            bannerText = text ?? "";
            bannerSub = sub ?? "";
            bannerDuration = duration;
            bannerTimer = duration;
        }
    }
}
