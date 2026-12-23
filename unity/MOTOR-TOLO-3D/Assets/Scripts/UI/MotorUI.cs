using UnityEngine;

namespace MotorTolo
{
    // Interfaz completa con IMGUI (estilos y texturas cacheadas, sin allocations
    // de GUIStyle por frame): menu/garaje, HUD de carrera y pantalla dividida,
    // pausa, cuenta regresiva, banners/subtitulos y resultados.
    public class MotorUI : MonoBehaviour
    {
        private Texture2D texWhite;
        private Texture2D texBtn;
        private Texture2D texBtnHover;
        private Texture2D texBtnActive;
        private Texture2D texGold;
        private Texture2D texGoldHover;
        private Texture2D texGoldActive;
        private Texture2D texDanger;
        private Texture2D texDangerHover;
        private Texture2D texGreen;
        private Texture2D texGreenHover;

        private GUIStyle lTitle, lSub, lH1, lH2, lBody, lSmall, lSmallRight, lTiny;
        private GUIStyle lGold, lCyan, lRed, lGreen, lDim;
        private GUIStyle lCenterBig, lCenterMid, lCenterSmall, lWhiteCenter;
        private GUIStyle bBtn, bBtnGold, bBtnSelect, bBtnDanger, bBtnGreen, bBtnBig, bBtnSmall, bTouch, bRider, bRiderSel;
        private GUIStyle lHudBig, lHudMid, lHudSmall, lHudRightBig;
        private GUIStyle lResultTitle, lResultSub, lBoard;
        private bool stylesReady;
        private bool themeApplied;
        private bool themeHC;
        private bool netOpen;
        private bool settingsOpen;
        private bool riderOpen;
        private bool recordsOpen;
        private bool confirmReset;
        private int settingsPage;
        private float fpsAccum;
        private int fpsFrames;
        private int fpsShown = -1;
        private string fpsText = "";
        private string diagText = "";
        private static readonly int[] FpsLimits = { 30, 60, 120 };
        private static readonly string[] FpsLabels = { "30 FPS", "60 FPS", "120 FPS" };
        private static readonly string[] GraphicsQualityLabels = { "AUTO", "ALTO", "MEDIO", "BAJO" };
        private string netIp = "127.0.0.1";

        public bool HandleBack()
        {
            if (!settingsOpen && !riderOpen && !recordsOpen) return false;
            settingsOpen = false;
            riderOpen = false;
            recordsOpen = false;
            settingsPage = 0;
            confirmReset = false;
            MotorGame g = MotorGame.Instance;
            if (g != null && g.audio != null) g.audio.Play("ui");
            return true;
        }

        // Cache del HUD (se refresca a 20 Hz; evita concatenar strings y escribir
        // en IMGUI en cada evento/frame).
        private float hudAccum;
        private bool hudReady;
        private string lastState = "";
        private string cName = "", cRoute = "", cTime = "", cPos = "", cMode = "", cCoins = "";
        private string cHpText = "", cNitroText = "", cWeapon = "", cFooter = "", cProgLabel = "", cSplitFlash = "";
        private string cSpeed = "", cSpeedUnit = "", cFuryText = "", cComboText = "", cNemesis = "", cSlip = "";
        private int pauseSummaryKey = -1;
        private string pauseSummary = "";
        private readonly string[] cChal = new string[3];
        private int cChalCount;
        private float cHpRatio = 1f, cShieldRatio, cNitroRatio = 1f, cProg;
        private bool cModeDanger, cBoosting, cCrashed, cShowFury, cShowCombo;
        private readonly string[] sName = new string[4];
        private readonly string[] sPos = new string[4];
        private readonly string[] sWeapon = new string[4];
        private readonly string[] sFooter = new string[4];
        private readonly string[] sHpText = new string[4];
        private readonly float[] sHp = new float[4];
        private readonly float[] sShield = new float[4];
        private readonly float[] sNitro = new float[4];
        private readonly float[] sProg = new float[4];
        private static readonly Rect TrLeft = new Rect(40f, 790f, 150f, 140f);
        private static readonly Rect TrRight = new Rect(200f, 790f, 150f, 140f);
        private static readonly Rect TrPunchL = new Rect(40f, 636f, 150f, 124f);
        private static readonly Rect TrPunchR = new Rect(200f, 636f, 150f, 124f);
        private static readonly Rect TrHorn = new Rect(360f, 730f, 140f, 110f);
        private static readonly Rect TrNitro = new Rect(1718f, 716f, 160f, 120f);
        private static readonly Rect TrBrake = new Rect(1698f, 864f, 180f, 136f);

        private void Awake()
        {
            texWhite = MakeTex(Color.white);
            BuildTheme(false);
        }

        // Paleta accesible: alto contraste (daltonismo) con fondos negros,
        // texto blanco y acentos primarios bien separados en luminancia.
        private void BuildTheme(bool hc)
        {
            themeHC = hc;
            themeApplied = true;
            SetTex(ref texBtn, hc ? new Color(0f, 0f, 0f, 0.98f) : new Color(0.11f, 0.16f, 0.27f, 0.98f));
            SetTex(ref texBtnHover, hc ? new Color(0.18f, 0.18f, 0.26f, 1f) : new Color(0.18f, 0.26f, 0.42f, 1f));
            SetTex(ref texBtnActive, hc ? new Color(1f, 1f, 0f, 1f) : new Color(0.99f, 0.79f, 0.22f, 1f));
            SetTex(ref texGold, hc ? new Color(1f, 1f, 0f, 1f) : new Color(0.95f, 0.71f, 0.13f, 1f));
            SetTex(ref texGoldHover, hc ? new Color(1f, 1f, 0.55f, 1f) : new Color(1f, 0.82f, 0.3f, 1f));
            SetTex(ref texGoldActive, hc ? new Color(0.85f, 0.85f, 0f, 1f) : new Color(0.75f, 0.52f, 0.08f, 1f));
            SetTex(ref texDanger, hc ? new Color(0.5f, 0f, 0f, 1f) : new Color(0.55f, 0.16f, 0.18f, 0.98f));
            SetTex(ref texDangerHover, hc ? new Color(0.75f, 0.05f, 0.05f, 1f) : new Color(0.78f, 0.24f, 0.25f, 1f));
            SetTex(ref texGreen, hc ? new Color(0f, 0.32f, 0.08f, 1f) : new Color(0.12f, 0.42f, 0.28f, 0.98f));
            SetTex(ref texGreenHover, hc ? new Color(0f, 0.5f, 0.15f, 1f) : new Color(0.18f, 0.58f, 0.38f, 1f));
            stylesReady = false;
        }

        private void SetTex(ref Texture2D t, Color c)
        {
            if (t != null) Destroy(t);
            t = MakeTex(c);
        }

        private static Texture2D MakeTex(Color c)
        {
            Texture2D t = new Texture2D(1, 1, TextureFormat.RGBA32, false);
            t.SetPixel(0, 0, c);
            t.Apply();
            t.hideFlags = HideFlags.HideAndDontSave;
            return t;
        }

        private void EnsureStyles()
        {
            if (stylesReady) return;
            stylesReady = true;
            Color white = themeHC ? Color.white : new Color(0.95f, 0.97f, 1f, 1f);
            Color dim = themeHC ? new Color(0.9f, 0.94f, 1f, 1f) : new Color(0.66f, 0.73f, 0.84f, 1f);
            Color gold = themeHC ? new Color(1f, 1f, 0f, 1f) : new Color(1f, 0.82f, 0.25f, 1f);
            Color cyan = themeHC ? new Color(0f, 1f, 1f, 1f) : new Color(0.5f, 0.9f, 1f, 1f);
            Color red = themeHC ? new Color(1f, 0.42f, 0.2f, 1f) : new Color(1f, 0.42f, 0.36f, 1f);
            Color green = themeHC ? new Color(0f, 1f, 0.3f, 1f) : new Color(0.42f, 0.95f, 0.56f, 1f);

            lTitle = Label(58, FontStyle.Bold, white, TextAnchor.UpperLeft);
            lSub = Label(17, FontStyle.Bold, gold, TextAnchor.UpperLeft);
            lH1 = Label(30, FontStyle.Bold, white, TextAnchor.MiddleLeft);
            lH2 = Label(22, FontStyle.Bold, white, TextAnchor.MiddleLeft);
            lBody = Label(18, FontStyle.Normal, white, TextAnchor.UpperLeft, true);
            lSmall = Label(15, FontStyle.Normal, dim, TextAnchor.MiddleLeft);
            lSmallRight = Label(15, FontStyle.Normal, dim, TextAnchor.MiddleRight);
            lTiny = Label(13, FontStyle.Normal, dim, TextAnchor.MiddleLeft);
            lGold = Label(22, FontStyle.Bold, gold, TextAnchor.MiddleLeft);
            lCyan = Label(18, FontStyle.Bold, cyan, TextAnchor.MiddleLeft);
            lRed = Label(18, FontStyle.Bold, red, TextAnchor.MiddleLeft);
            lGreen = Label(18, FontStyle.Bold, green, TextAnchor.MiddleLeft);
            lDim = Label(16, FontStyle.Normal, dim, TextAnchor.MiddleLeft, true);
            lCenterBig = Label(34, FontStyle.Bold, white, TextAnchor.MiddleCenter, true);
            lCenterMid = Label(24, FontStyle.Bold, white, TextAnchor.MiddleCenter, true);
            lCenterSmall = Label(17, FontStyle.Bold, dim, TextAnchor.MiddleCenter, true);
            lWhiteCenter = Label(20, FontStyle.Bold, white, TextAnchor.MiddleCenter, true);

            bBtn = ButtonStyle(texBtn, texBtnHover, texBtnActive, white, 17);
            bBtnGold = ButtonStyle(texBtn, texBtnHover, texBtnActive, gold, 17);
            bBtnSelect = ButtonStyle(texBtnActive, texGoldHover, texGoldActive, new Color(0.09f, 0.07f, 0.03f, 1f), 17);
            bBtnDanger = ButtonStyle(texDanger, texDangerHover, texDangerHover, white, 17);
            bBtnGreen = ButtonStyle(texGreen, texGreenHover, texGreenHover, white, 17);
            bBtnBig = ButtonStyle(texGold, texGoldHover, texGoldActive, new Color(0.09f, 0.07f, 0.03f, 1f), 34);
            bBtnSmall = ButtonStyle(texBtn, texBtnHover, texBtnActive, white, 14);
            bTouch = ButtonStyle(texBtn, texBtnHover, texBtnActive, white, 28);
            bRider = ButtonStyle(texBtn, texBtnHover, texBtnActive, white, 13);
            bRiderSel = ButtonStyle(texBtnActive, texGoldHover, texGoldActive, new Color(0.09f, 0.07f, 0.03f, 1f), 13);

            lHudBig = Label(76, FontStyle.Bold, white, TextAnchor.MiddleRight);
            lHudMid = Label(26, FontStyle.Bold, white, TextAnchor.MiddleLeft);
            lHudSmall = Label(16, FontStyle.Bold, white, TextAnchor.MiddleLeft);
            lHudRightBig = Label(26, FontStyle.Bold, white, TextAnchor.MiddleRight);
            lResultTitle = Label(56, FontStyle.Bold, white, TextAnchor.MiddleCenter);
            lResultSub = Label(19, FontStyle.Normal, white, TextAnchor.MiddleCenter, true);
            lBoard = Label(18, FontStyle.Bold, white, TextAnchor.MiddleLeft);
        }

        private static GUIStyle Label(int size, FontStyle fs, Color color, TextAnchor anchor, bool wrap = false)
        {
            GUIStyle s = new GUIStyle();
            s.fontSize = size;
            s.fontStyle = fs;
            s.alignment = anchor;
            s.wordWrap = wrap;
            s.richText = false;
            s.normal.textColor = color;
            s.padding = new RectOffset(0, 0, 0, 0);
            s.clipping = TextClipping.Overflow;
            return s;
        }

        private static GUIStyle ButtonStyle(Texture2D normal, Texture2D hover, Texture2D active, Color text, int size)
        {
            GUIStyle s = new GUIStyle();
            s.fontSize = size;
            s.fontStyle = FontStyle.Bold;
            s.alignment = TextAnchor.MiddleCenter;
            s.normal.background = normal;
            s.hover.background = hover;
            s.active.background = active;
            s.focused.background = normal;
            s.normal.textColor = text;
            s.hover.textColor = text;
            s.active.textColor = text;
            s.focused.textColor = text;
            s.border = new RectOffset(1, 1, 1, 1);
            s.padding = new RectOffset(8, 8, 4, 4);
            return s;
        }

        private void Fill(Rect r, Color c)
        {
            Color old = GUI.color;
            GUI.color = c;
            GUI.DrawTexture(r, texWhite);
            GUI.color = old;
        }

        private void Box(Rect r, Color c)
        {
            Fill(r, c);
            Color old = GUI.color;
            GUI.color = new Color(1f, 1f, 1f, 0.08f);
            GUI.DrawTexture(new Rect(r.x, r.y, r.width, 2f), texWhite);
            GUI.DrawTexture(new Rect(r.x, r.yMax - 2f, r.width, 2f), texWhite);
            GUI.color = old;
        }

        private static void L(Rect r, string text, GUIStyle style)
        {
            GUI.Label(r, text, style);
        }

        private void DrawNetPanel(MotorGame g)
        {
            Box(new Rect(620f, 250f, 680f, 500f), new Color(0.03f, 0.05f, 0.1f, 0.97f));
            L(new Rect(650f, 268f, 620f, 34f), "📡 MULTIJUGADOR LAN / WIFI", lH2);
            L(new Rect(650f, 306f, 620f, 24f), "UDP puerto " + MotorNet.Port + " · mismo WiFi/LAN · hasta 4 jugadores", lSmall);
            if (g.net == null)
            {
                if (GUI.Button(new Rect(650f, 640f, 200f, 44f), "CERRAR", bBtn)) netOpen = false;
                return;
            }
            L(new Rect(650f, 344f, 620f, 26f), g.net.status, lCyan);
            if (g.net.mode == "host")
            {
                L(new Rect(650f, 386f, 620f, 26f), "Tu IP: " + g.net.localIp + ":" + MotorNet.Port, lGold);
                L(new Rect(650f, 420f, 620f, 26f), "Jugadores conectados: " + g.net.clients.Count, lSmall);
                for (int i = 0; i < g.net.clients.Count && i < 3; i++)
                    L(new Rect(650f, 450f + i * 26f, 620f, 24f), "P" + (i + 2) + " · " + g.net.clients[i].name, lBody);
                if (GUI.Button(new Rect(650f, 560f, 380f, 54f), "▶ INICIAR CARRERA ONLINE", bBtnGreen))
                {
                    netOpen = false;
                    g.StartRace();
                }
                if (GUI.Button(new Rect(1046f, 560f, 220f, 54f), "CERRAR SALA", bBtnDanger)) g.net.Leave();
            }
            else if (g.net.mode == "client")
            {
                if (GUI.Button(new Rect(650f, 560f, 300f, 54f), "SALIR DE LA SALA", bBtnDanger)) g.net.Leave();
            }
            else
            {
                L(new Rect(650f, 420f, 160f, 26f), "IP DEL ANFITRION:", lSmall);
                netIp = GUI.TextField(new Rect(820f, 412f, 300f, 42f), netIp, 26);
                if (GUI.Button(new Rect(650f, 486f, 280f, 58f), "CREAR SALA (HOST)", bBtnGreen)) g.net.StartHost();
                if (GUI.Button(new Rect(950f, 486f, 280f, 58f), "UNIRSE", bBtnGold)) g.net.Join(netIp);
            }
            if (GUI.Button(new Rect(650f, 660f, 200f, 44f), "CERRAR", bBtn)) netOpen = false;
        }

        private void Update()
        {
            MotorGame g = MotorGame.Instance;
            if (g == null) return;
            if (g.state != lastState)
            {
                lastState = g.state;
                hudReady = false;
                hudAccum = 0f;
            }
            fpsAccum += Time.unscaledDeltaTime;
            fpsFrames++;
            if (fpsAccum >= 0.5f)
            {
                int v = Mathf.RoundToInt(fpsFrames / Mathf.Max(0.001f, fpsAccum));
                fpsFrames = 0;
                fpsAccum = 0f;
                if (v != fpsShown) { fpsShown = v; fpsText = v.ToString() + " FPS"; }
                if (g.save != null)
                {
                    string gpu = SystemInfo.graphicsDeviceName;
                    if (string.IsNullOrEmpty(gpu)) gpu = SystemInfo.graphicsDeviceType.ToString();
                    if (gpu.Length > 34) gpu = gpu.Substring(0, 34);
                    int memMb = (int)(System.GC.GetTotalMemory(false) / (1024L * 1024L));
                    diagText = "GPU " + gpu + " · " + SystemInfo.systemMemorySize + " MB RAM · " + memMb + " MB MEM · " + fpsText +
                        " · CALIDAD " + GraphicsQualityLabels[Mathf.Clamp(g.save.graphicsQuality, 0, 3)] +
                        (g.save.batterySaver ? " · AHORRO" : "");
                }
            }
            UpdateTouchInput(g);
            if (g.state == "race" || g.state == "countdown" || g.state == "finished")
            {
                hudAccum += Time.unscaledDeltaTime;
                if (!hudReady || hudAccum >= 0.05f)
                {
                    hudAccum = 0f;
                    hudReady = true;
                    RefreshHudCache(g);
                }
            }
        }

        private static bool PointIn(Rect r, float vx, float vy)
        {
            return vx >= r.x && vx <= r.xMax && vy >= r.y && vy <= r.yMax;
        }

        private Rect TouchRect(MotorGame g, Rect baseRect, bool leftCluster)
        {
            float sc = g != null && g.save != null ? Mathf.Clamp(g.save.touchScale, 0.75f, 1.35f) : 1f;
            float w = baseRect.width * sc;
            float h = baseRect.height * sc;
            float x = leftCluster ? baseRect.x * sc : 1920f - (1920f - baseRect.x) * sc;
            float y = 1080f - (1080f - baseRect.y - baseRect.height) * sc - h;
            if (g != null && g.save != null && g.save.leftHanded) x = 1920f - x - w;
            return new Rect(x, y, w, h);
        }

        private void UpdateTouchInput(MotorGame g)
        {
            bool mobile = Application.isMobilePlatform;
            if (g.input == null) return;
            g.input.TouchModeEnabled = mobile;
            if (!mobile) return;
            bool active = g.state == "race" || g.state == "countdown";
            if (!active)
            {
                g.input.ClearTouch();
                return;
            }
            bool l = false, r = false, br = false, ni = false, pl = false, pr = false, ho = false;
            float sw = Mathf.Max(1, Screen.width);
            float sh = Mathf.Max(1, Screen.height);
            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch t = Input.GetTouch(i);
                if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled) continue;
                float vx = t.position.x * 1920f / sw;
                float vy = (sh - t.position.y) * 1080f / sh;
                if (PointIn(TouchRect(g, TrLeft, true), vx, vy)) l = true;
                if (PointIn(TouchRect(g, TrRight, true), vx, vy)) r = true;
                if (PointIn(TouchRect(g, TrPunchL, true), vx, vy)) pl = true;
                if (PointIn(TouchRect(g, TrPunchR, true), vx, vy)) pr = true;
                if (PointIn(TouchRect(g, TrHorn, true), vx, vy)) ho = true;
                if (PointIn(TouchRect(g, TrNitro, false), vx, vy)) ni = true;
                if (PointIn(TouchRect(g, TrBrake, false), vx, vy)) br = true;
            }
            g.input.TouchLeft = l;
            g.input.TouchRight = r;
            g.input.TouchBrake = br;
            g.input.TouchNitro = ni;
            g.input.TouchPunchL = pl;
            g.input.TouchPunchR = pr;
            g.input.TouchHorn = ho;
        }

        private void DrawTouchOverlay(MotorGame g)
        {
            if (!Application.isMobilePlatform || g.input == null) return;
            if (g.state != "race" && g.state != "countdown") return;
            TouchBtn(TouchRect(g, TrLeft, true), "◀", g.input.TouchLeft);
            TouchBtn(TouchRect(g, TrRight, true), "▶", g.input.TouchRight);
            TouchBtn(TouchRect(g, TrPunchL, true), "👊", g.input.TouchPunchL);
            TouchBtn(TouchRect(g, TrPunchR, true), "👊", g.input.TouchPunchR);
            TouchBtn(TouchRect(g, TrHorn, true), "📣", g.input.TouchHorn);
            TouchBtn(TouchRect(g, TrNitro, false), "🔥", g.input.TouchNitro);
            TouchBtn(TouchRect(g, TrBrake, false), "🛑", g.input.TouchBrake);
        }

        private void TouchBtn(Rect r, string label, bool active)
        {
            MotorGame mg = MotorGame.Instance;
            float op = mg != null && mg.save != null ? Mathf.Clamp(mg.save.touchOpacity, 0.35f, 1f) : 1f;
            Color bg = active ? new Color(1f, 0.82f, 0.25f, 0.7f) : new Color(0.05f, 0.08f, 0.15f, 0.55f);
            bg.a *= op;
            Fill(r, bg);
            GUIStyle s = active ? bBtnSelect : bTouch;
            L(r, label, s);
        }

        private void RefreshHudCache(MotorGame g)
        {
            MotorRacer p = g.player;
            if (p == null) return;
            cProg = g.f4Progress(p.distance);
            cProgLabel = g.Route.name + " · " + MotorMath.FormatTime(g.raceTime) + " · " + (cProg * 100f).ToString("0") + "% · TRAMO " + (Mathf.Min(4, g.tramo + 1)) + "/4";
            int count = Mathf.Min(4, g.localPlayers.Count);
            for (int i = 0; i < count; i++)
            {
                MotorRacer lp = g.localPlayers[i];
                sName[i] = "P" + (i + 1) + " · " + lp.cfg.name;
                sPos[i] = lp.rank + "° / " + g.racers.Count;
                sHp[i] = Mathf.Clamp01((float)lp.hp / Mathf.Max(1, lp.maxHp));
                sShield[i] = Mathf.Clamp01(lp.shield / 35f);
                sNitro[i] = Mathf.Clamp01(lp.boost / 100f);
                WeaponInfo wi = null;
                if (lp.weapon != "fists") WeaponInfoFor(lp.weapon, out wi);
                sWeapon[i] = wi != null ? wi.icon + " " + wi.name + (lp.uses >= 0 ? " x" + lp.uses : "") : "👊 PUÑOS";
                string slipTag = lp.hondaTimer > 0f ? " · 💨 HONDA" : lp.slipstream ? " · 🌬️ REBUFO" : "";
                sFooter[i] = "VEL " + Mathf.RoundToInt(lp.speed * 3.6f) + " KM/H · " + (lp.distance / 1000f).ToString("0.00") + " KM" + slipTag;
                sHpText[i] = "VIDA " + lp.hp + "/" + lp.maxHp;
                sProg[i] = g.f4Progress(lp.distance);
            }
            if (count > 1) return;

            cTime = MotorMath.FormatTime(g.raceTime);
            cPos = p.rank + "° / " + g.racers.Count;
            cName = p.cfg.full.ToUpper();
            cRoute = g.Route.name + " · " + g.Difficulty().label + (g.InFuga ? " · 🚔 FUGA" : g.InElimination ? " · 💀 ELIMINACIÓN" : g.InCup ? " · 🏆 COPA " + (g.save.cup.stage + 1) + "/" + MotorData.CupRouteIds.Length : "");
            if (g.InFuga) cMode = "🚔 FUGA · " + g.fugaLives + "/3 VIDAS";
            else if (g.InElimination) cMode = "💀 ELIMINA EN " + Mathf.Max(0f, g.elimTimer).ToString("0") + "s";
            else if (g.cop != null && g.cop.active) cMode = "🚨 ¡LA TOMBA TE PERSIGUE!";
            else cMode = "META: " + (g.Route.length / 1000f).ToString("0.0") + " KM";
            cModeDanger = g.InFuga || g.InElimination || (g.cop != null && g.cop.active);
            cNemesis = g.nemesis != null ? ("👑 NÉMESIS: " + g.nemesis.cfg.name + (g.nemesis.dead || g.nemesis.eliminated ? " · VENCIDO" : " · " + g.nemesis.rank + "°")) : "";
            cChalCount = Mathf.Min(3, g.challenges.Count);
            for (int i = 0; i < cChalCount; i++)
            {
                MotorChallenge ch = g.challenges[i];
                string prog = ch.done ? "✅" : ch.failed ? "✖" : (Mathf.FloorToInt(Mathf.Min(ch.progress, ch.target)) + "/" + Mathf.RoundToInt(ch.target));
                cChal[i] = ch.icon + " " + ch.label + " · " + prog;
            }
            cCoins = "🪙 " + g.stats.rutaCoins;
            cHpRatio = sHp[0];
            cShieldRatio = sShield[0];
            cNitroRatio = sNitro[0];
            cHpText = "VIDA " + p.hp + "/" + p.maxHp;
            cNitroText = "NITRO " + Mathf.RoundToInt(p.boost) + "%";
            cWeapon = "ARMA: " + sWeapon[0] + (p.weapon != "fists" && p.uses >= 0 ? " · " + p.uses + " USOS" : " · SIEMPRE");
            cFooter = "VEL MAX " + Mathf.RoundToInt(p.speed * 3.6f) + " KM/H · K.O. " + p.kos + " · RECORRIDO " + (p.distance / 1000f).ToString("0.00") + " KM";
            cSpeed = Mathf.RoundToInt(p.speed * 3.6f).ToString();
            cSpeedUnit = p.boosting ? "KM/H · ¡NITRO!" : "KM/H";
            cBoosting = p.boosting;
            cCrashed = p.crashed;
            cShowFury = g.furyTimer > 0f;
            cFuryText = "🔥 FURIA " + g.furyTimer.ToString("0.0") + "s";
            cShowCombo = !cShowFury && g.combo >= 2f;
            cComboText = "x" + ((int)g.combo) + " RACHA CALLEJERA";
            cSlip = p.hondaTimer > 0f ? "💨 ¡HONDA!" : p.slipstream ? "🌬️ REBUFO " + p.slipTime.ToString("0.0") + "s" : "";
            cSplitFlash = g.splitFlash > 0f ? "🏁 TRAMO " + g.tramo + "/4 · " + MotorMath.FormatTime(g.lastSplitTime) + " · +10 🪙" : "";
        }

        private void OnGUI()
        {
            MotorGame g = MotorGame.Instance;
            if (g == null) return;
            bool hc = g.save != null && g.save.highContrast;
            if (!themeApplied || themeHC != hc) BuildTheme(hc);
            EnsureStyles();
            float sx = Screen.width / 1920f;
            float sy = Screen.height / 1080f;
            Matrix4x4 old = GUI.matrix;
            GUI.matrix = Matrix4x4.Scale(new Vector3(sx, sy, 1f));

            Event ev = Event.current;
            bool repaint = ev == null || ev.type == EventType.Repaint;
            bool hudOnly = g.state == "race" || g.state == "countdown" ||
                           (g.state == "finished" && !(g.resultShown && g.results.valid));
            if (hudOnly && !repaint)
            {
                GUI.matrix = old;
                return;
            }
            if (g.state == "race" || g.state == "countdown" || g.state == "finished")
            {
                if (!hudReady) { hudReady = true; RefreshHudCache(g); }
            }

            if (g.state != "menu" && g.state != "paused") { settingsOpen = false; riderOpen = false; recordsOpen = false; }
            bool wasSettingsOpen = settingsOpen;
            bool wasRiderOpen = riderOpen;
            bool wasRecordsOpen = recordsOpen;
            if (g.state == "menu")
            {
                if (wasSettingsOpen) DrawSettings(g);
                else if (wasRiderOpen) DrawRiderPicker(g);
                else if (wasRecordsOpen) DrawRecords(g);
                else DrawMenu(g);
                if (g.MapOpen) DrawCityMap(g);
                if (netOpen) DrawNetPanel(g);
            }
            else
            {
                DrawHud(g);
                DrawTouchOverlay(g);
                if (g.state == "countdown") DrawCountdown(g);
                if (g.state == "paused")
                {
                    DrawPause(g);
                    if (wasSettingsOpen && settingsOpen) DrawSettings(g);
                }
                if (g.state == "finished")
                {
                    if (g.resultShown && g.results.valid) DrawResults(g);
                    else DrawFinishBanner(g);
                }
            }
            if (g.save.showFps && fpsText.Length > 0) DrawFps();
            GUI.matrix = old;
        }

        // ---------------------------------------------------------
        //  Menu / garaje
        // ---------------------------------------------------------
        private void DrawMenu(MotorGame g)
        {
            float byCup = 842f;
            Box(new Rect(16f, 16f, 1160f, 1048f), new Color(0.03f, 0.045f, 0.09f, 0.93f));
            L(new Rect(40f, 22f, 800f, 70f), "MOTOR TOLO 3D", lTitle);
            L(new Rect(42f, 88f, 780f, 24f), "CARRERA CALLEJERA DE MOTOS A GOLPES · HECHA EN COLOMBIA", lSub);
            if (GUI.Button(new Rect(1420f, 22f, 230f, 44f), "🗺️ BARRIO 3D", bBtnSmall)) g.OpenCityMap();
            if (GUI.Button(new Rect(1660f, 22f, 220f, 44f), "📡 EN RED", bBtnSmall)) netOpen = !netOpen;
            L(new Rect(620f, 24f, 790f, 30f), "🪙 " + g.save.coins + " MONEDAS · 🏆 " + g.save.wins + " VICTORIAS · 🏆 " + g.save.cups + " COPAS", lSmallRight);
            L(new Rect(560f, 54f, 590f, 24f), MotorSettings.RankName(g.save) + " · NV " + MotorSettings.Level(g.save) + " · ✅ " + g.save.challengesDone + " RETOS · 👑 " + g.save.nemesisWins + " NÉMESIS · " + g.save.kos + " K.O.", lSmallRight);

            // --- Piloto ---
            Box(new Rect(40f, 126f, 1110f, 172f), new Color(0.055f, 0.08f, 0.145f, 0.95f));
            RiderInfo r = MotorData.Riders[Mathf.Clamp(g.save.rider, 0, MotorData.Riders.Length - 1)];
            if (GUI.Button(new Rect(54f, 160f, 52f, 52f), "◀", bBtn)) g.CycleRider(-1);
            if (GUI.Button(new Rect(1084f, 160f, 52f, 52f), "▶", bBtn)) g.CycleRider(1);
            L(new Rect(122f, 140f, 780f, 40f), r.full.ToUpper() + "   (" + (g.save.rider + 1) + "/" + MotorData.Riders.Length + ")", lH1);
            if (GUI.Button(new Rect(918f, 140f, 156f, 42f), "👥 ELEGIR", bBtnSmall))
            {
                riderOpen = true;
                if (g.audio != null) g.audio.Play("ui");
            }
            L(new Rect(122f, 180f, 940f, 26f), "EQUIPO: " + r.team + " · " + SizeLabel(r.size) + " · " + BodyLabel(r.bodyType) + " · MOTO: " + r.bikeStyle.ToUpper(), lSmall);
            L(new Rect(122f, 208f, 610f, 70f), string.IsNullOrEmpty(r.bio) ? "Piloto callejero del barrio." : r.bio, lDim);
            RiderSizeInfo size = FindSize(r.size);
            BodyProfileInfo body = FindBody(r.bodyType);
            L(new Rect(760f, 208f, 360f, 24f), "AGUANTE " + Mathf.RoundToInt(size.hp + body.hp) + " · VEL " + (size.speed * body.speed).ToString("0.00") + " · FUERZA " + (size.power * body.power).ToString("0.00"), lTiny);
            L(new Rect(760f, 232f, 360f, 24f), "MOTO ELEGIDA: " + MotorData.Style(g.save.style).name + " · NEÓN " + MotorData.Neon(g.save.neon).label, lTiny);
            if (GUI.Button(new Rect(760f, 260f, 36f, 30f), "◀", bBtnSmall)) g.CyclePaint(-1);
            L(new Rect(800f, 260f, 240f, 30f), "🎨 PINTURA: " + g.PaintName(), lGold);
            if (GUI.Button(new Rect(1044f, 260f, 36f, 30f), "▶", bBtnSmall)) g.CyclePaint(1);

            // --- Ruta ---
            Box(new Rect(40f, 308f, 1110f, 166f), new Color(0.055f, 0.08f, 0.145f, 0.95f));
            RouteInfo route = g.Route;
            if (GUI.Button(new Rect(54f, 340f, 42f, 34f), "◀", bBtnSmall)) g.CycleRoute(-1);
            if (GUI.Button(new Rect(1094f, 340f, 42f, 34f), "▶", bBtnSmall)) g.CycleRoute(1);
            L(new Rect(104f, 334f, 860f, 40f), route.name + "   (" + (g.save.route + 1) + "/" + MotorData.Routes.Length + ")  ·  " + route.sub, lH1);
            L(new Rect(104f, 374f, 980f, 24f), (route.length / 1000f).ToString("0.0") + " KM · " + route.weather.ToUpper() + " · " + route.scenery.ToUpper() + " · TRAFICO " + route.traffic + (route.rain ? " · LLUVIA" : "") + (route.night ? " · NOCHE" : ""), lSmall);
            L(new Rect(104f, 398f, 1010f, 30f), route.desc, lDim);
            float bx = 54f;
            for (int i = 0; i < MotorData.Routes.Length; i++)
            {
                bool sel = i == g.save.route;
                if (GUI.Button(new Rect(bx + i * 136f, 438f, 130f, 28f), MotorData.Routes[i].name, sel ? bBtnSelect : bBtnSmall))
                {
                    if (!sel)
                    {
                        g.SaveRouteIndex(i);
                    }
                }
            }

            // --- Opciones ---
            Box(new Rect(40f, 484f, 1110f, 218f), new Color(0.055f, 0.08f, 0.145f, 0.95f));
            L(new Rect(54f, 488f, 300f, 22f), "DIFICULTAD", lTiny);
            for (int i = 0; i < MotorData.Difficulties.Length; i++)
            {
                bool sel = g.save.difficulty == i;
                if (GUI.Button(new Rect(54f + i * 160f, 512f, 150f, 32f), MotorData.Difficulties[i].label, sel ? bBtnSelect : bBtnSmall))
                    g.SetDifficulty(i);
            }
            L(new Rect(560f, 488f, 560f, 22f), "JUGADORES LOCALES · PANTALLA DIVIDIDA", lTiny);
            for (int i = 1; i <= 4; i++)
            {
                bool sel = g.save.humans == i;
                bool dis = g.InFuga || g.InElimination;
                GUI.enabled = !dis;
                if (GUI.Button(new Rect(560f + (i - 1) * 82f, 512f, 74f, 32f), i + (i == 1 ? " JUG" : " JUG"), sel ? bBtnSelect : bBtnSmall))
                    g.SetHumans(i);
                GUI.enabled = true;
            }

            L(new Rect(54f, 552f, 300f, 22f), "ESTILO DE PILOTO", lTiny);
            PlayerStyleInfo[] styles = MotorData.PlayerStyles;
            for (int i = 0; i < styles.Length; i++)
            {
                bool sel = g.save.style == styles[i].id;
                bool dis = g.InElimination || g.InFuga;
                GUI.enabled = !dis;
                if (GUI.Button(new Rect(54f + i * 172f, 576f, 164f, 32f), styles[i].shortName, sel ? bBtnSelect : bBtnSmall))
                    g.SetStyle(styles[i].id);
                GUI.enabled = true;
            }

            L(new Rect(760f, 552f, 200f, 22f), "NEÓN", lTiny);
            for (int i = 0; i < MotorData.NeonOptions.Length; i++)
            {
                bool sel = g.save.neon == MotorData.NeonOptions[i].id;
                if (GUI.Button(new Rect(760f + i * 55f, 576f, 52f, 32f), MotorData.NeonOptions[i].label, sel ? bBtnSelect : bBtnSmall))
                    g.SetNeon(MotorData.NeonOptions[i].id);
            }

            L(new Rect(54f, 616f, 300f, 22f), "MOTO DEL GARAJE", lTiny);
            string[] modelIds = { "auto", "sport_red", "sport_futuristic", "naked_blue", "cruiser_blue", "chopper_yellow" };
            string[] modelLabels = { "AUTO", "DEPORTIVA", "FUTURISTA", "SV650", "CRUCERO", "CHOPPER" };
            for (int i = 0; i < modelIds.Length; i++)
            {
                bool sel = g.save.bikeModel == modelIds[i];
                if (GUI.Button(new Rect(54f + i * 182f, 640f, 174f, 32f), modelLabels[i], sel ? bBtnSelect : bBtnSmall))
                    g.SetBikeModel(modelIds[i]);
            }

            // --- Modos ---
            Box(new Rect(40f, 710f, 1110f, 62f), new Color(0.055f, 0.08f, 0.145f, 0.95f));
            bool normal = !g.InElimination && !g.InFuga && !g.InCup;
            if (GUI.Button(new Rect(54f, 722f, 180f, 36f), "🎯 AMISTOSO", normal ? bBtnSelect : bBtnSmall)) g.SetModeNormal();
            if (GUI.Button(new Rect(240f, 722f, 204f, 36f), "💀 ELIMINACIÓN", g.InElimination ? bBtnSelect : bBtnSmall)) g.ToggleElimination();
            if (GUI.Button(new Rect(450f, 722f, 204f, 36f), "🚔 FUGA", g.InFuga ? bBtnSelect : bBtnSmall)) g.ToggleFuga();
            if (GUI.Button(new Rect(660f, 722f, 214f, 36f), "🏆 COPA DEL BARRIO", g.InCup ? bBtnSelect : bBtnSmall)) g.ToggleCup();
            L(new Rect(884f, 718f, 250f, 44f), g.InFuga ? "3 vidas de fuga · escapá de La Tomba" : g.InElimination ? "Cada 30 s vuela el último · 1 jugador" : g.InCup ? "4 fechas · puntos 10-7-5-3-2-1" : "Carrera rápida de 6 motos a meta", lTiny);

            // --- Mejoras ---
            Box(new Rect(40f, 780f, 1110f, 120f), new Color(0.055f, 0.08f, 0.145f, 0.95f));
            UpgradeInfo[] ups = MotorData.Upgrades;
            for (int i = 0; i < ups.Length; i++)
            {
                UpgradeInfo u = ups[i];
                int lv = MotorSettings.UpgradeLevel(g.save, u.id);
                int cost = MotorSettings.UpgradeCost(g.save, u.id);
                float x = 54f + i * 272f;
                L(new Rect(x, 786f, 250f, 24f), u.name + "  Nv " + lv + "/" + MotorData.MaxUpgradeLevel, lGold);
                L(new Rect(x, 810f, 254f, 22f), MotorSettings.UpgradeEffect(g.save, u.id), lTiny);
                L(new Rect(x, 832f, 254f, 22f), u.desc, lTiny);
                bool can = cost >= 0 && g.save.coins >= cost && !g.InElimination && !g.InFuga && !g.InCup;
                GUI.enabled = can;
                string label = cost < 0 ? "MAX" : ("🪙 " + cost);
                if (GUI.Button(new Rect(x, 858f, 150f, 32f), label, bBtnGold)) g.BuyUpgrade(u.id);
                GUI.enabled = true;
            }

            if (GUI.Button(new Rect(40f, 912f, 1110f, 74f), "¡A CORRER!  ▶    (Enter)", bBtnBig))
                g.StartRace();

            // --- Panel derecho: copa / controles / records / ajustes ---
            Box(new Rect(1196f, 804f, 708f, 260f), new Color(0.03f, 0.045f, 0.09f, 0.88f));
            if (g.InCup && g.save.cup != null && g.save.cup.standings != null)
            {
                L(new Rect(1214f, 810f, 672f, 28f), "🏆 COPA DEL BARRIO · FECHA " + (g.save.cup.stage + 1) + "/" + MotorData.CupRouteIds.Length, lGold);
                byCup = 842f;
                for (int i = 0; i < g.save.cup.standings.Length && i < 6; i++)
                {
                    MotorCupStanding st = g.save.cup.standings[i];
                    if (st == null) continue;
                    L(new Rect(1214f, byCup, 640f, 24f), (i + 1) + ". " + (st.isPlayer ? "▶ " : "") + st.name + " · " + st.points + " pts", st.isPlayer ? lCyan : lSmall);
                    byCup += 22f;
                }
                if (GUI.Button(new Rect(1214f, 984f, 196f, 38f), "🚪 COPA", bBtnDanger)) g.AbandonCup();
                if (GUI.Button(new Rect(1416f, 984f, 154f, 38f), "🏆 RÉCORDS", bBtnSmall)) { recordsOpen = true; if (g.audio != null) g.audio.Play("ui"); }
                if (GUI.Button(new Rect(1576f, 984f, 138f, 38f), "⚙ AJUSTES", bBtnSmall))
                {
                    settingsOpen = true;
                    settingsPage = 0;
                    confirmReset = false;
                }
                if (GUI.Button(new Rect(1720f, 984f, 166f, 38f), g.save.muted ? "🔇 OFF" : "🔊 ON", bBtnSmall)) g.ToggleMute();
            }
            else
            {
                L(new Rect(1214f, 812f, 500f, 28f), "CONTROLES", lGold);
                L(new Rect(1214f, 840f, 672f, 24f), "P1: W/S acelerar-frenar · A/D manejar · Q/E golpear", lTiny);
                L(new Rect(1214f, 862f, 672f, 24f), "ESPACIO/SHIFT nitro · F bocina-pedo · P/ESC pausa · M silencio", lTiny);
                L(new Rect(1214f, 884f, 672f, 24f), "P2: flechas + , . + SHIFT DER + /   ·   P3: I K J L + U O + Y + H", lTiny);
                L(new Rect(1214f, 906f, 672f, 24f), "P4: NUMPAD 8 5 4 6 + 7 9 + 0 + +   ·   Mandos Joy1..Joy4", lTiny);
                if (g.save.bestRoute >= 0 && g.save.bestTime > 0f)
                    L(new Rect(1214f, 934f, 672f, 24f), "MEJOR MARCA: " + MotorData.Routes[Mathf.Clamp(g.save.bestRoute, 0, MotorData.Routes.Length - 1)].name + " · " + MotorMath.FormatTime(g.save.bestTime), lCyan);
                else
                    L(new Rect(1214f, 934f, 672f, 24f), "SIN MEJOR MARCA TODAVÍA", lSmall);
                if (GUI.Button(new Rect(1214f, 968f, 150f, 38f), g.save.muted ? "🔇 OFF" : "🔊 ON", bBtnSmall))
                    g.ToggleMute();
                if (GUI.Button(new Rect(1370f, 968f, 156f, 38f), "🏆 RÉCORDS", bBtnSmall)) { recordsOpen = true; if (g.audio != null) g.audio.Play("ui"); }
                if (GUI.Button(new Rect(1532f, 968f, 146f, 38f), "⚙ AJUSTES", bBtnSmall))
                {
                    settingsOpen = true;
                    settingsPage = 0;
                    confirmReset = false;
                }
                if (GUI.Button(new Rect(1684f, 968f, 202f, 38f), "☠ BORRAR", bBtnDanger))
                    g.ResetProgress();
                L(new Rect(1214f, 1014f, 672f, 22f), "MOTOR TOLO 3D · Unity 6 / C# · 42 pilotos · 8 rutas · 21 objetos · mandos+tactil", lTiny);
            }
        }

        private static RiderSizeInfo FindSize(string id)
        {
            for (int i = 0; i < MotorData.RiderSizes.Length; i++)
                if (MotorData.RiderSizes[i].id == id) return MotorData.RiderSizes[i];
            return MotorData.RiderSizes[MotorData.RiderSizes.Length - 1];
        }

        private static BodyProfileInfo FindBody(string id)
        {
            for (int i = 0; i < MotorData.BodyProfiles.Length; i++)
                if (MotorData.BodyProfiles[i].id == id) return MotorData.BodyProfiles[i];
            return MotorData.BodyProfiles[MotorData.BodyProfiles.Length - 1];
        }

        private static string SizeLabel(string id)
        {
            for (int i = 0; i < MotorData.RiderSizes.Length; i++)
                if (MotorData.RiderSizes[i].id == id) return MotorData.RiderSizes[i].label;
            return id.ToUpper();
        }

        private static string BodyLabel(string id)
        {
            if (id == "fat") return "GORDITO";
            if (id == "thin") return "FLACUCHO";
            return "NORMAL";
        }

        // ---------------------------------------------------------
        //  HUD de carrera
        // ---------------------------------------------------------
        private void DrawHud(MotorGame g)
        {
            if (g.player == null) return;
            int count = Mathf.Max(1, g.localPlayers.Count);
            if (count <= 1) DrawSingleHud(g, g.player);
            else
            {
                for (int i = 0; i < count && i < g.localPlayers.Count; i++)
                    DrawSplitHud(g, g.localPlayers[i], i, count);
            }
            DrawProgressBar(g);
            DrawOverlays(g);
        }

        private void DrawSingleHud(MotorGame g, MotorRacer p)
        {
            // Panel superior izquierdo
            float topH = string.IsNullOrEmpty(cNemesis) ? 112f : 136f;
            Box(new Rect(18f, 18f, 540f, topH), new Color(0.03f, 0.045f, 0.09f, 0.76f));
            L(new Rect(34f, 24f, 510f, 26f), cRoute, lHudSmall);
            L(new Rect(34f, 50f, 250f, 40f), cTime, lHudMid);
            L(new Rect(300f, 50f, 244f, 40f), cPos, lHudRightBig);
            L(new Rect(34f, 92f, 510f, 26f), cMode, cModeDanger ? lRed : lSmall);
            if (!string.IsNullOrEmpty(cNemesis)) L(new Rect(34f, 114f, 510f, 22f), cNemesis, lTiny);

            // Monedas de ruta
            Box(new Rect(1698f, 18f, 204f, 54f), new Color(0.03f, 0.045f, 0.09f, 0.76f));
            L(new Rect(1708f, 26f, 184f, 36f), cCoins, lGold);

            // Retos del Barrio (3 por carrera)
            if (cChalCount > 0)
            {
                Box(new Rect(1448f, 84f, 454f, 30f + cChalCount * 24f), new Color(0.03f, 0.045f, 0.09f, 0.74f));
                L(new Rect(1462f, 88f, 426f, 24f), "🎯 RETOS DEL BARRIO", lTiny);
                for (int i = 0; i < cChalCount; i++)
                    L(new Rect(1462f, 112f + i * 24f, 426f, 22f), cChal[i], lTiny);
            }

            // Panel inferior izquierdo: vida, nitro, arma
            Box(new Rect(18f, 892f, 660f, 170f), new Color(0.03f, 0.045f, 0.09f, 0.82f));
            L(new Rect(34f, 898f, 400f, 30f), cName, lHudMid);
            if (cShowFury) L(new Rect(430f, 898f, 230f, 30f), cFuryText, lRed);
            else if (cShowCombo) L(new Rect(430f, 898f, 230f, 30f), cComboText, lCyan);
            // Vida
            Fill(new Rect(34f, 938f, 420f, 22f), new Color(0.12f, 0.14f, 0.2f, 1f));
            Fill(new Rect(34f, 938f, 420f * cHpRatio, 22f), cHpRatio > 0.55f ? new Color(0.29f, 0.89f, 0.48f, 1f) : cHpRatio > 0.28f ? new Color(1f, 0.82f, 0.25f, 1f) : new Color(1f, 0.33f, 0.27f, 1f));
            L(new Rect(42f, 938f, 240f, 22f), cHpText, lHudSmall);
            if (cShieldRatio > 0f)
            {
                Fill(new Rect(34f, 964f, 420f, 8f), new Color(0.12f, 0.14f, 0.2f, 1f));
                Fill(new Rect(34f, 964f, 420f * cShieldRatio, 8f), new Color(0.4f, 0.85f, 1f, 1f));
            }
            // Nitro
            Fill(new Rect(470f, 938f, 190f, 22f), new Color(0.12f, 0.14f, 0.2f, 1f));
            Fill(new Rect(470f, 938f, 190f * cNitroRatio, 22f), cBoosting ? new Color(0.45f, 0.95f, 1f, 1f) : new Color(0.25f, 0.6f, 0.95f, 1f));
            L(new Rect(476f, 938f, 180f, 22f), cNitroText, lTiny);

            // Arma
            L(new Rect(34f, 986f, 640f, 28f), cWeapon, lWhiteCenter);
            L(new Rect(34f, 1018f, 640f, 26f), cFooter, lTiny);

            // Velocimetro
            Box(new Rect(1566f, 862f, 336f, 200f), new Color(0.03f, 0.045f, 0.09f, 0.82f));
            lHudBig.normal.textColor = cBoosting ? new Color(0.45f, 0.92f, 1f, 1f) : cCrashed ? new Color(1f, 0.45f, 0.38f, 1f) : new Color(1f, 0.85f, 0.3f, 1f);
            L(new Rect(1580f, 874f, 306f, 100f), cSpeed, lHudBig);
            L(new Rect(1640f, 976f, 246f, 30f), cSpeedUnit, lHudRightBig);
            Fill(new Rect(1586f, 1018f, 296f, 14f), new Color(0.12f, 0.14f, 0.2f, 1f));
            Fill(new Rect(1586f, 1018f, 296f * cNitroRatio, 14f), cBoosting ? new Color(0.45f, 0.95f, 1f, 1f) : new Color(0.3f, 0.7f, 0.98f, 1f));
            if (!string.IsNullOrEmpty(cSlip)) L(new Rect(1566f, 836f, 336f, 24f), cSlip, lCyan);
        }

        private void DrawSplitHud(MotorGame g, MotorRacer p, int idx, int count)
        {
            if (idx < 0 || idx >= 4) return;
            Rect vp = ViewportRect(idx, count);
            // Panel compacto en la esquina inferior izquierda de cada viewport
            float x = vp.x + 12f;
            float y = vp.yMax - 148f;
            float w = Mathf.Min(480f, vp.width - 24f);
            Box(new Rect(x, y, w, 136f), new Color(0.03f, 0.045f, 0.09f, 0.78f));
            L(new Rect(x + 12f, y + 6f, w - 240f, 28f), sName[idx] ?? "", lHudMid);
            L(new Rect(x + w - 190f, y + 6f, 178f, 28f), sPos[idx] ?? "", lHudRightBig);
            float hpRatio = sHp[idx];
            Fill(new Rect(x + 12f, y + 40f, w - 24f, 18f), new Color(0.12f, 0.14f, 0.2f, 1f));
            Fill(new Rect(x + 12f, y + 40f, (w - 24f) * hpRatio, 18f), hpRatio > 0.55f ? new Color(0.29f, 0.89f, 0.48f, 1f) : hpRatio > 0.28f ? new Color(1f, 0.82f, 0.25f, 1f) : new Color(1f, 0.33f, 0.27f, 1f));
            L(new Rect(x + 18f, y + 40f, 200f, 18f), sHpText[idx] ?? "", lTiny);
            Fill(new Rect(x + 12f, y + 64f, w - 24f, 12f), new Color(0.12f, 0.14f, 0.2f, 1f));
            Fill(new Rect(x + 12f, y + 64f, (w - 24f) * sNitro[idx], 12f), p.boosting ? new Color(0.45f, 0.95f, 1f, 1f) : new Color(0.25f, 0.6f, 0.95f, 1f));
            L(new Rect(x + 12f, y + 82f, w - 24f, 24f), sWeapon[idx] ?? "", lSmall);
            L(new Rect(x + 12f, y + 106f, w - 24f, 24f), sFooter[idx] ?? "", lTiny);
        }

        private void DrawProgressBar(MotorGame g)
        {
            if (g.player == null) return;
            float x = 600f;
            float y = 22f;
            float w = 720f;
            if (g.localPlayers.Count > 1) { x = 500f; w = 920f; }
            Fill(new Rect(x, y, w, 16f), new Color(0.08f, 0.1f, 0.16f, 0.85f));
            Fill(new Rect(x, y, w * cProg, 16f), new Color(1f, 0.82f, 0.25f, 0.95f));
            int n = Mathf.Min(4, g.localPlayers.Count);
            for (int i = 0; i < n; i++)
                Fill(new Rect(x + w * sProg[i] - 3f, y - 4f, 6f, 24f), LocalColor(i));
            L(new Rect(x, y + 18f, w, 20f), cProgLabel, lCenterSmall);
            if (!string.IsNullOrEmpty(cSplitFlash)) L(new Rect(x, y + 40f, w, 26f), cSplitFlash, lCyan);
        }

        private static Color LocalColor(int idx)
        {
            switch (idx)
            {
                case 0: return new Color(0.3f, 0.55f, 1f, 1f);
                case 1: return new Color(1f, 0.82f, 0.25f, 1f);
                case 2: return new Color(1f, 0.36f, 0.55f, 1f);
                default: return new Color(0.6f, 1f, 0.35f, 1f);
            }
        }

        private static void WeaponInfoFor(string id, out WeaponInfo info)
        {
            for (int i = 0; i < MotorData.Weapons.Length; i++)
            {
                if (MotorData.Weapons[i].id == id)
                {
                    info = MotorData.Weapons[i];
                    return;
                }
            }
            info = null;
        }

        private void DrawOverlays(MotorGame g)
        {
            // Flash rojo al recibir daño
            if (g.hurtFlash > 0.01f)
                Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(1f, 0.1f, 0.08f, Mathf.Clamp01(g.hurtFlash * 0.36f)));

            // Subtitulo de voz
            if (g.save.subtitles && !string.IsNullOrEmpty(g.voice.subtitle) && g.voice.subtitleTimer > 0f)
            {
                float a = Mathf.Clamp01(g.voice.subtitleTimer * 2.5f);
                Box(new Rect(600f, 838f, 720f, 52f), new Color(0.02f, 0.03f, 0.06f, 0.78f * a));
                L(new Rect(616f, 848f, 688f, 32f), g.voice.subtitle, lCenterMid);
            }

            // Aviso corto (toast)
            if (g.toastTimer > 0f && !string.IsNullOrEmpty(g.toastText))
            {
                float a = Mathf.Clamp01(g.toastTimer * 2f);
                Color c = new Color(0.04f, 0.06f, 0.11f, 0.86f * a);
                Box(new Rect(620f, 780f, 680f, 46f), c);
                GUIStyle st = g.toastKind == "danger" ? lRed : (g.toastKind == "go" ? lGreen : (g.toastKind == "pickup" ? lCyan : lWhiteCenter));
                GUIStyle tmp = st;
                Color old = tmp.normal.textColor;
                tmp.normal.textColor = new Color(old.r, old.g, old.b, a);
                L(new Rect(632f, 790f, 656f, 28f), g.toastText, tmp);
                tmp.normal.textColor = old;
            }

            // Banner de evento
            if (g.bannerTimer > 0f && !string.IsNullOrEmpty(g.bannerText))
            {
                float a = Mathf.Clamp01(g.bannerTimer * 2.2f);
                Box(new Rect(440f, 106f, 1040f, 92f), new Color(0.03f, 0.045f, 0.09f, 0.82f * a));
                GUIStyle ts = lCenterBig;
                Color old = ts.normal.textColor;
                ts.normal.textColor = new Color(1f, 0.85f, 0.3f, a);
                L(new Rect(460f, 116f, 1000f, 46f), g.bannerText, ts);
                ts.normal.textColor = old;
                if (!string.IsNullOrEmpty(g.bannerSub))
                {
                    GUIStyle ss = lCenterMid;
                    Color old2 = ss.normal.textColor;
                    ss.normal.textColor = new Color(0.82f, 0.9f, 1f, a);
                    L(new Rect(470f, 158f, 980f, 32f), g.bannerSub, ss);
                    ss.normal.textColor = old2;
                }
            }
        }

        private void DrawCountdown(MotorGame g)
        {
            int n = Mathf.Max(1, Mathf.CeilToInt(g.countdown));
            if (g.countdown > 0.001f)
            {
                Box(new Rect(760f, 360f, 400f, 260f), new Color(0.03f, 0.045f, 0.09f, 0.78f));
                lResultTitle.fontSize = 150;
                L(new Rect(760f, 380f, 400f, 200f), n.ToString(), lResultTitle);
                lResultTitle.fontSize = 56;
                L(new Rect(660f, 630f, 600f, 40f), "¡PREPARATE PARA LARGAR!", lCenterMid);
            }
        }

        // ---------------------------------------------------------
        //  Ajustes (audio, subtitulos, auto-acelerar, borrar progreso)
        // ---------------------------------------------------------
        private float SliderRow(Rect row, string label, float value, Color fill)
        {
            L(new Rect(row.x, row.y, 230f, 44f), label, lH2);
            float delta = 0f;
            if (GUI.Button(new Rect(row.x + 236f, row.y, 44f, 44f), "-", bBtn)) delta -= 0.1f;
            float barW = row.width - 460f;
            Fill(new Rect(row.x + 292f, row.y + 15f, barW, 14f), new Color(0.12f, 0.14f, 0.2f, 1f));
            float frac = Mathf.Clamp01(value);
            if (frac > 0.001f) Fill(new Rect(row.x + 292f, row.y + 15f, barW * frac, 14f), fill);
            if (GUI.Button(new Rect(row.x + row.width - 156f, row.y, 44f, 44f), "+", bBtn)) delta += 0.1f;
            L(new Rect(row.x + row.width - 104f, row.y, 104f, 44f), Mathf.RoundToInt(value * 100f) + "%", lGold);
            return delta;
        }

        private float StepRow(Rect row, string label, float value, float min, float max, float step, Color fill)
        {
            L(new Rect(row.x, row.y, 230f, 44f), label, lH2);
            float delta = 0f;
            if (GUI.Button(new Rect(row.x + 236f, row.y, 44f, 44f), "-", bBtn)) delta -= step;
            float barW = row.width - 460f;
            Fill(new Rect(row.x + 292f, row.y + 15f, barW, 14f), new Color(0.12f, 0.14f, 0.2f, 1f));
            float frac = Mathf.Clamp01((value - min) / Mathf.Max(0.0001f, max - min));
            if (frac > 0.001f) Fill(new Rect(row.x + 292f, row.y + 15f, barW * frac, 14f), fill);
            if (GUI.Button(new Rect(row.x + row.width - 156f, row.y, 44f, 44f), "+", bBtn)) delta += step;
            L(new Rect(row.x + row.width - 104f, row.y, 104f, 44f), Mathf.RoundToInt(value * 100f) + "%", lGold);
            return delta;
        }

        private bool ToggleRow(Rect row, string label, bool on)
        {
            L(new Rect(row.x, row.y, row.width - 190f, 44f), label, lH2);
            return GUI.Button(new Rect(row.x + row.width - 180f, row.y, 180f, 44f), on ? "SÍ" : "NO", on ? bBtnGreen : bBtnSmall);
        }

        private void DrawFps()
        {
            Box(new Rect(18f, 1038f, 112f, 28f), new Color(0.03f, 0.045f, 0.09f, 0.82f));
            L(new Rect(18f, 1038f, 112f, 28f), fpsText, lGreen);
        }

        private void DrawRecords(MotorGame g)
        {
            Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(0.01f, 0.015f, 0.035f, 0.9f));
            Box(new Rect(300f, 70f, 1320f, 940f), new Color(0.035f, 0.055f, 0.11f, 0.98f));
            L(new Rect(340f, 88f, 1240f, 66f), "🏆 RÉCORDS DEL BARRIO", lTitle);
            L(new Rect(340f, 152f, 1240f, 26f), "CARRERAS " + g.save.races + " · VICTORIAS " + g.save.wins + " · COPAS " + g.save.cups + " · K.O. " + g.save.kos + " · RETOS " + g.save.challengesDone + " · NÉMESIS " + g.save.nemesisWins, lGold);
            L(new Rect(340f, 182f, 1240f, 24f), "🏆 PODIOS " + g.save.podiums + " · 🔥 RACHA ACTUAL " + g.save.winStreak + " · MEJOR RACHA " + g.save.bestWinStreak, lGold);
            string lastTxt = string.IsNullOrEmpty(g.save.lastRaceRoute)
                ? "SIN CARRERAS AUN"
                : g.save.lastRaceRoute + " · " + g.save.lastRacePlace + "° · " + MotorMath.FormatTime(g.save.lastRaceTime);
            L(new Rect(340f, 210f, 1240f, 24f), "MONEDAS " + g.save.coins + " 🪙 · XP " + g.save.xp + " · " + MotorSettings.RankName(g.save) + " NV " + MotorSettings.Level(g.save) + " · HUMANOS " + g.save.humans + " · ÚLTIMA: " + lastTxt, lSmall);

            float colW = 590f;
            Box(new Rect(340f, 252f, colW, 634f), new Color(0.05f, 0.075f, 0.14f, 0.95f));
            L(new Rect(360f, 264f, colW - 40f, 30f), "🛣 MEJORES MARCAS POR RUTA", lH2);
            for (int i = 0; i < MotorData.Routes.Length; i++)
            {
                RouteInfo route = MotorData.Routes[i];
                float t = g.save.routeBestTimes != null && i < g.save.routeBestTimes.Length ? g.save.routeBestTimes[i] : 0f;
                bool cur = i == g.save.route;
                string line = route.name + "  ·  " + (t > 0f ? MotorMath.FormatTime(t) : "SIN MARCA");
                L(new Rect(362f, 306f + i * 66f, colW - 44f, 28f), line, cur ? lGold : lH2);
                L(new Rect(362f, 336f + i * 66f, colW - 44f, 22f), (route.length / 1000f).ToString("0.0") + " km · " + route.weather.ToUpper() + " · TRÁFICO " + route.traffic, lTiny);
            }

            Box(new Rect(950f, 252f, 630f, 634f), new Color(0.05f, 0.075f, 0.14f, 0.95f));
            L(new Rect(970f, 264f, 590f, 30f), "👑 VICTORIAS POR PILOTO", lH2);
            int half = (MotorData.Riders.Length + 1) / 2;
            for (int i = 0; i < MotorData.Riders.Length; i++)
            {
                RiderInfo r = MotorData.Riders[i];
                int wins = g.save.riderWins != null && i < g.save.riderWins.Length ? g.save.riderWins[i] : 0;
                int col = i / half, row = i % half;
                bool cur = i == g.save.rider;
                string txt = (wins > 0 ? "★ " + wins + " · " : "· ") + r.full;
                L(new Rect(970f + col * 300f, 308f + row * 26f, 290f, 22f), txt, wins > 0 ? lGold : (cur ? lCyan : lSmall));
            }

            if (GUI.Button(new Rect(780f, 916f, 360f, 56f), "CERRAR (ESC)", bBtnGold))
            {
                recordsOpen = false;
                if (g.audio != null) g.audio.Play("ui");
            }
            L(new Rect(340f, 980f, 1240f, 22f), "Se actualizan al terminar cada carrera · las victorias cuentan primer puesto sin eliminación.", lTiny);
        }

        private void DrawRiderPicker(MotorGame g)
        {
            Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(0.01f, 0.015f, 0.035f, 0.9f));
            Box(new Rect(260f, 60f, 1400f, 960f), new Color(0.035f, 0.055f, 0.11f, 0.98f));
            L(new Rect(300f, 78f, 1320f, 64f), "👥 ELEGIR PILOTO", lTitle);
            L(new Rect(300f, 140f, 1320f, 26f), "42 pilotos del barrio · mismo garaje, stats y personalización · se guarda solo", lSub);
            RiderInfo[] riders = MotorData.Riders;
            for (int i = 0; i < riders.Length && i < 42; i++)
            {
                RiderInfo r = riders[i];
                int col = i % 6, row = i / 6;
                Rect cell = new Rect(300f + col * 220f, 176f + row * 102f, 212f, 94f);
                bool sel = i == g.save.rider;
                string label = r.full.ToUpper() + "\n" + SizeLabel(r.size) + " · " + r.bikeStyle.ToUpper();
                if (GUI.Button(cell, label, sel ? bRiderSel : bRider))
                {
                    g.SelectRider(i);
                    riderOpen = false;
                }
            }
            if (GUI.Button(new Rect(810f, 916f, 300f, 54f), "CERRAR (ESC)", bBtn))
            {
                riderOpen = false;
                if (g.audio != null) g.audio.Play("ui");
            }
            L(new Rect(300f, 978f, 1320f, 24f), "Tocá una tarjeta para pilotar esa moto en la próxima carrera.", lCenterSmall);
        }

        private void DrawSettings(MotorGame g)
        {
            Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(0.01f, 0.015f, 0.035f, 0.9f));
            Box(new Rect(430f, 80f, 1060f, 920f), new Color(0.035f, 0.055f, 0.11f, 0.98f));
            L(new Rect(470f, 104f, 980f, 66f), settingsPage == 0 ? "⚙ AJUSTES" : "⚙ AJUSTES · PANTALLA", lTitle);
            L(new Rect(470f, 176f, 980f, 26f), settingsPage == 0
                ? "AUDIO, SUBTITULOS, AUTO-ACELERAR Y DATOS · SE GUARDA SOLO"
                : "PARTICULAS, FPS Y CONTROLES TACTILES · SE GUARDA SOLO", lSub);
            float rowX = 470f, rowW = 980f;

            if (settingsPage == 0)
            {
                L(new Rect(rowX, 220f, 300f, 28f), "AUDIO", lCyan);
                if (GUI.Button(new Rect(rowX + 640f, 214f, 160f, 32f), "PROBAR SONIDO", bBtnSmall)) g.TestSound();
                if (GUI.Button(new Rect(rowX + 810f, 214f, 150f, 32f), "PROBAR VOZ", bBtnSmall)) g.TestVoice();
                float d = SliderRow(new Rect(rowX, 252f, rowW, 44f), "MÚSICA", g.save.musicVolume, new Color(0.3f, 0.75f, 1f, 1f));
                if (d != 0f) g.SetMusicVolume(Mathf.Clamp01(Mathf.Round((g.save.musicVolume + d) * 100f) / 100f));
                d = SliderRow(new Rect(rowX, 304f, rowW, 44f), "EFECTOS", g.save.sfxVolume, new Color(0.6f, 1f, 0.35f, 1f));
                if (d != 0f) g.SetSfxVolume(Mathf.Clamp01(Mathf.Round((g.save.sfxVolume + d) * 100f) / 100f));
                d = SliderRow(new Rect(rowX, 356f, rowW, 44f), "VOZ", g.save.voiceVolume, new Color(1f, 0.82f, 0.25f, 1f));
                if (d != 0f) g.SetVoiceVolume(Mathf.Clamp01(Mathf.Round((g.save.voiceVolume + d) * 100f) / 100f));

                L(new Rect(rowX, 424f, 300f, 28f), "JUEGO", lCyan);
                if (ToggleRow(new Rect(rowX, 456f, rowW, 44f), "SUBTITULOS EN PANTALLA", g.save.subtitles)) g.ToggleSubtitles();
                if (ToggleRow(new Rect(rowX, 504f, rowW, 44f), "AUTO-ACELERAR EN CARRERA", g.save.autoThrottle)) g.ToggleAutoThrottle();
                if (ToggleRow(new Rect(rowX, 552f, rowW, 44f), "SILENCIO TOTAL", g.save.muted)) g.ToggleMute();
                if (ToggleRow(new Rect(rowX, 600f, rowW, 44f), "ALTO CONTRASTE (DALTONISMO)", g.save.highContrast)) g.ToggleHighContrast();

                L(new Rect(rowX, 654f, 300f, 28f), "DATOS", lCyan);
                if (GUI.Button(new Rect(rowX, 684f, 420f, 48f), "RESTABLECER AJUSTES", bBtn)) g.ResetSettings();
                string resetLabel = confirmReset ? "¿SEGURO? TOCÁ DE NUEVO" : "☠ BORRAR PROGRESO";
                bool resetClicked = confirmReset
                    ? GUI.Button(new Rect(rowX + 480f, 684f, 440f, 48f), resetLabel, bBtnDanger)
                    : GUI.Button(new Rect(rowX + 480f, 684f, 440f, 48f), resetLabel, bBtnSmall);
                if (resetClicked)
                {
                    if (!confirmReset) confirmReset = true;
                    else { confirmReset = false; g.ResetProgress(); }
                }
                L(new Rect(rowX, 740f, rowW, 26f), confirmReset ? "Se borran monedas, mejoras, copas, retos y récords." : "El progreso y los ajustes se guardan en este dispositivo.", confirmReset ? lGold : lSmall);
                L(new Rect(rowX, 860f, rowW, 26f), "Volúmenes y subtítulos se aplican al instante. El auto-acelerar acelera solo si no frenás.", lSmall);
                L(new Rect(rowX, 888f, rowW, 26f), "El silencio total también se alterna con la tecla M durante la carrera.", lSmall);
            }
            else
            {
                L(new Rect(rowX, 220f, 500f, 28f), "PANTALLA Y RENDIMIENTO", lCyan);
                if (ToggleRow(new Rect(rowX, 250f, rowW, 44f), "PARTICULAS Y EFECTOS", g.save.particles)) g.ToggleParticles();
                if (ToggleRow(new Rect(rowX, 294f, rowW, 44f), "REDUCIR MOVIMIENTO", g.save.reducedMotion)) g.ToggleReducedMotion();
                if (ToggleRow(new Rect(rowX, 338f, rowW, 44f), "MOSTRAR FPS EN PANTALLA", g.save.showFps)) g.ToggleShowFps();
                if (ToggleRow(new Rect(rowX, 382f, 480f, 44f), "MODO RENDIMIENTO", g.save.performanceMode)) g.TogglePerformanceMode();
                if (ToggleRow(new Rect(rowX + 500f, 382f, 480f, 44f), "AHORRO DE BATERIA (30 FPS)", g.save.batterySaver)) g.ToggleBatterySaver();

                L(new Rect(rowX, 444f, 220f, 44f), "LIMITE DE FPS", lH2);
                for (int i = 0; i < FpsLimits.Length; i++)
                {
                    bool sel = g.save.fpsLimit == FpsLimits[i];
                    if (GUI.Button(new Rect(rowX + 250f + i * 232f, 444f, 214f, 44f), FpsLabels[i], sel ? bBtnGreen : bBtn))
                        g.SetFpsLimit(FpsLimits[i]);
                }
                L(new Rect(rowX, 496f, 300f, 44f), "CALIDAD GRAFICA", lH2);
                if (GUI.Button(new Rect(rowX + 330f, 496f, 360f, 44f), GraphicsQualityLabels[Mathf.Clamp(g.save.graphicsQuality, 0, 3)], bBtn))
                    g.CycleGraphicsQuality();

                L(new Rect(rowX, 552f, 500f, 28f), "CONTROLES TACTILES", lCyan);
                if (ToggleRow(new Rect(rowX, 582f, rowW, 44f), "MODO ZURDO (BOTONES A LA IZQUIERDA)", g.save.leftHanded)) g.ToggleLeftHanded();
                float sd = StepRow(new Rect(rowX, 628f, rowW, 44f), "TAMANO DE BOTONES", g.save.touchScale, 0.75f, 1.35f, 0.05f, new Color(0.3f, 0.75f, 1f, 1f));
                if (sd != 0f) g.SetTouchScale(Mathf.Round((g.save.touchScale + sd) * 100f) / 100f);
                float od = StepRow(new Rect(rowX, 674f, rowW, 44f), "OPACIDAD DE BOTONES TACTILES", g.save.touchOpacity, 0.35f, 1f, 0.05f, new Color(0.42f, 0.95f, 0.56f, 1f));
                if (od != 0f) g.SetTouchOpacity(Mathf.Round((g.save.touchOpacity + od) *100f) / 100f);

                L(new Rect(rowX, 724f, rowW, 26f), "Calidad AUTO/ALTO/MEDIO/BAJO ajusta sombras, AA y luces; ahorro fija 30 FPS.", lSmall);
                L(new Rect(rowX, 860f, rowW, 26f), "Reducir movimiento desactiva la sacudida de camara y el FOV agresivo.", lSmall);
                L(new Rect(rowX, 888f, rowW, 26f), "FPS, efectos, rendimiento y controles tactiles se aplican al instante.", lSmall);
            }

            if (!string.IsNullOrEmpty(diagText))
                L(new Rect(rowX, 916f, rowW, 26f), diagText, lCyan);
            if (GUI.Button(new Rect(rowX, 780f, 460f, 62f), "CERRAR AJUSTES", bBtnGold))
            {
                settingsOpen = false;
                settingsPage = 0;
                confirmReset = false;
                if (g.audio != null) g.audio.Play("ui");
            }
            if (GUI.Button(new Rect(rowX + 500f, 780f, 460f, 62f), settingsPage == 0 ? "MÁS AJUSTES  ›" : "‹  GENERAL", bBtn))
            {
                settingsPage = settingsPage == 0 ? 1 : 0;
                confirmReset = false;
                if (g.audio != null) g.audio.Play("ui");
            }
        }

        private void DrawPause(MotorGame g)
        {
            Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(0.01f, 0.015f, 0.035f, 0.72f));
            Box(new Rect(560f, 230f, 800f, 620f), new Color(0.035f, 0.055f, 0.11f, 0.97f));
            L(new Rect(560f, 260f, 800f, 70f), "PAUSA", lResultTitle);
            L(new Rect(620f, 340f, 680f, 30f), g.Route.name + " · " + g.Difficulty().label + " · " + MotorMath.FormatTime(g.raceTime), lCenterMid);
            int sumKey = (g.player != null ? g.player.rank * 100000 : 0) + (g.stats != null ? g.stats.rutaCoins * 1000 + g.stats.kos * 31 : 0) + g.comboMax * 7;
            if (sumKey != pauseSummaryKey)
            {
                pauseSummaryKey = sumKey;
                int chDone = 0;
                for (int ci = 0; ci < g.challenges.Count; ci++) if (g.challenges[ci].done) chDone++;
                pauseSummary = "PUESTO " + (g.player != null ? g.player.rank : 0) + "/" + g.racers.Count +
                    "  ·  🪙 " + (g.stats != null ? g.stats.rutaCoins : 0) +
                    "  ·  K.O. " + (g.stats != null ? g.stats.kos : 0) +
                    "  ·  🎯 " + chDone + "/" + g.challenges.Count +
                    "  ·  RACHA x" + g.comboMax + "  ·  TRAMO " + Mathf.Min(4, g.tramo + 1) + "/4";
            }
            L(new Rect(600f, 372f, 720f, 24f), pauseSummary, lCenterSmall);
            if (GUI.Button(new Rect(660f, 400f, 600f, 64f), "▶  REANUDAR  (P / ESC)", bBtnBig)) g.TogglePause();
            if (GUI.Button(new Rect(660f, 480f, 186f, 54f), "🔄 REINICIAR", bBtn)) g.RestartRace();
            if (GUI.Button(new Rect(856f, 480f, 198f, 54f), "🏠 MENÚ", bBtn)) g.ToMenu();
            if (GUI.Button(new Rect(1064f, 480f, 196f, 54f), "⚙ AJUSTES", bBtn))
            {
                settingsOpen = true;
                settingsPage = 0;
                confirmReset = false;
            }
            if (GUI.Button(new Rect(660f, 550f, 292f, 54f), g.save.muted ? "🔇 SONIDO OFF" : "🔊 SONIDO ON", bBtn)) g.ToggleMute();
            if (GUI.Button(new Rect(968f, 550f, 292f, 54f), "🎮 MANTENER: " + g.save.humans + " JUG", bBtn)) g.SetHumans(g.save.humans >= 4 ? 1 : g.save.humans + 1);
            L(new Rect(620f, 630f, 680f, 26f), "W/S acelerar-frenar · A/D manejar · Q/E golpear · ESPACIO nitro · F bocina", lCenterSmall);
            L(new Rect(620f, 660f, 680f, 26f), "M: silenciar · P/ESC: pausa · La partida queda congelada", lCenterSmall);
            L(new Rect(620f, 710f, 680f, 26f), "MOTOR TOLO 3D · Unity 6 / C#", lCenterSmall);
        }

        private void DrawFinishBanner(MotorGame g)
        {
            Box(new Rect(700f, 420f, 520f, 160f), new Color(0.03f, 0.045f, 0.09f, 0.85f));
            L(new Rect(700f, 452f, 520f, 80f), g.results.eliminated ? "¡K.O.!" : "¡META!", lResultTitle);
            L(new Rect(700f, 530f, 520f, 34f), "Calculando resultados...", lCenterMid);
        }

        private void DrawResults(MotorGame g)
        {
            MotorRaceResult r = g.results;
            Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(0.01f, 0.015f, 0.035f, 0.74f));
            Box(new Rect(260f, 50f, 1400f, 980f), new Color(0.035f, 0.055f, 0.11f, 0.98f));

            string title;
            Color titleColor;
            if (r.cupComplete)
            {
                title = r.cupChampion ? "🏆 ¡CAMPEÓN DE LA COPA!" : "🥈 SUBCAMPEÓN DE LA COPA";
                titleColor = r.cupChampion ? new Color(1f, 0.84f, 0.28f, 1f) : new Color(0.85f, 0.9f, 0.98f, 1f);
            }
            else if (r.cupActive) { title = "🏆 COPA · FECHA " + (r.cupStage + 1) + "/" + MotorData.CupRouteIds.Length; titleColor = new Color(1f, 0.84f, 0.28f, 1f); }
            else if (r.fuga && r.eliminated) { title = r.fugaArrested ? "🚔 LA TOMBA TE ATRAPÓ" : "¡QUEDASTE FUERA!"; titleColor = new Color(1f, 0.45f, 0.38f, 1f); }
            else if (r.fuga) { title = "🏁 ¡ESCAPASTE DE LA TOMBA!"; titleColor = new Color(0.45f, 0.95f, 0.58f, 1f); }
            else if (r.elimination && r.eliminated) { title = "💀 ELIMINADO"; titleColor = new Color(1f, 0.45f, 0.38f, 1f); }
            else if (r.place == 1) { title = "🥇 ¡PRIMER PUESTO!"; titleColor = new Color(1f, 0.84f, 0.28f, 1f); }
            else if (r.place == 2) { title = "🥈 ¡SEGUNDO PUESTO!"; titleColor = new Color(0.85f, 0.9f, 0.98f, 1f); }
            else if (r.place == 3) { title = "🥉 ¡TERCER PUESTO!"; titleColor = new Color(1f, 0.65f, 0.36f, 1f); }
            else { title = "PUESTO " + r.place + "°"; titleColor = new Color(0.88f, 0.93f, 1f, 1f); }
            Color oldTitle = lResultTitle.normal.textColor;
            lResultTitle.normal.textColor = titleColor;
            L(new Rect(300f, 78f, 1320f, 72f), title, lResultTitle);
            lResultTitle.normal.textColor = oldTitle;

            L(new Rect(340f, 154f, 1240f, 28f), r.rider + " · " + r.route + " · " + r.difficulty + (r.newRecord ? " · ¡NUEVO RÉCORD!" : ""), lResultSub);
            TextAnchor oldGoldAlign = lGold.alignment;
            lGold.alignment = TextAnchor.MiddleCenter;
            L(new Rect(340f, 184f, 1240f, 30f), "+" + r.coinsEarned + " 🪙 ganadas · total " + r.coinsTotal + " 🪙 · +" + r.xpGained + " XP · " + r.rankName, lGold);
            lGold.alignment = oldGoldAlign;

            // Resumen de estadisticas en dos columnas
            float sx = 340f;
            float sy = 232f;
            L(new Rect(sx, sy, 560f, 26f), "TIEMPO: " + MotorMath.FormatTime(r.time) + "   ·   MEJOR: " + MotorMath.FormatTime(r.bestTime), lSmall);
            L(new Rect(sx, sy + 28f, 560f, 26f), "PUESTO: " + (r.eliminated ? "ELIMINADO" : r.place + "° de " + r.total) + "   ·   K.O.: " + r.kos + "   ·   GOLPES: " + r.hits, lSmall);
            L(new Rect(sx, sy + 56f, 560f, 26f), "OBJETOS: " + r.pickups + "   ·   VELOCIDAD MAX: " + r.topSpeed + " KM/H   ·   RACHA MAX: x" + r.comboMax, lSmall);
            L(new Rect(sx, sy + 84f, 560f, 26f), "MONEDAS EN RUTA: " + r.rutaCoins + "   ·   SALTOS: " + r.jumps + "   ·   MEJOR AIRE: " + r.bestAir.ToString("0.0") + " m", lSmall);
            if (r.elimination) L(new Rect(sx, sy + 112f, 560f, 26f), "ELIMINACIÓN CALLEJERA · " + r.elimCount + " eliminados", lCyan);
            if (r.fuga) L(new Rect(sx, sy + 112f, 560f, 26f), r.eliminated ? "FUGA CALLEJERA · La Tomba te atrapó" : ("FUGA CALLEJERA · escapaste con " + r.fugaLives + " vida(s) · +" + r.fugaBonus + " 🪙"), lCyan);
            if (r.cupActive)
                L(new Rect(sx, sy + 112f, 560f, 26f), r.cupComplete ? (r.cupChampion ? "COPA DEL BARRIO · ¡CAMPEÓN!" : "COPA DEL BARRIO · SUBCAMPEÓN") : ("COPA DEL BARRIO · +" + r.cupPoints + " pts acumulados"), lCyan);
            if (!string.IsNullOrEmpty(r.nemesisName))
                L(new Rect(sx, sy + 140f, 560f, 26f), r.nemesisBeaten ? ("👑 NÉMESIS VENCIDO: " + r.nemesisName + " (+120 🪙)") : ("EL NÉMESIS " + r.nemesisName + " TE GANÓ"), r.nemesisBeaten ? lGreen : lRed);

            // Retos del Barrio
            if (g.challenges.Count > 0)
            {
                L(new Rect(sx, 414f, 560f, 24f), "🎯 RETOS DEL BARRIO · +" + r.challengeCoins + " 🪙", lGold);
                for (int i = 0; i < g.challenges.Count && i < 3; i++)
                {
                    MotorChallenge ch = g.challenges[i];
                    string prog = ch.done ? "✅" : ch.failed ? "✖" : (Mathf.FloorToInt(Mathf.Min(ch.progress, ch.target)) + "/" + Mathf.RoundToInt(ch.target));
                    L(new Rect(sx + 8f, 442f + i * 24f, 540f, 22f), ch.icon + " " + ch.label + " · " + prog + " · +" + ch.reward + " 🪙", ch.done ? lGreen : ch.failed ? lRed : lSmall);
                }
            }

            // Tabla de posiciones
            float tx = 980f;
            float ty = 226f;
            L(new Rect(tx, ty, 560f, 28f), "TABLA DE LA CARRERA", lGold);
            for (int i = 0; i < r.board.Count && i < 6; i++)
            {
                MotorBoardRow row = r.board[i];
                float y = ty + 34f + i * 34f;
                Fill(new Rect(tx, y, 600f, 30f), row.isPlayer ? new Color(0.2f, 0.16f, 0.05f, 0.9f) : new Color(0.07f, 0.1f, 0.17f, 0.85f));
                string ptag = row.dead ? "☠" : row.place + "°";
                string ttag = row.finished ? MotorMath.FormatTime(row.time) : (row.dead ? "K.O." : "...");
                L(new Rect(tx + 12f, y + 2f, 44f, 26f), ptag, lBoard);
                L(new Rect(tx + 62f, y + 2f, 360f, 26f), (row.isPlayer ? "▶ " : "") + row.name, lBoard);
                L(new Rect(tx + 430f, y + 2f, 156f, 26f), ttag, lHudSmall);
            }

            // Copa del Barrio: tabla general
            if ((r.cupActive || r.cupComplete) && g.save.cup != null && g.save.cup.standings != null)
            {
                L(new Rect(tx, 452f, 560f, 24f), "🏆 COPA DEL BARRIO · TABLA GENERAL", lGold);
                MotorCupStanding[] sts = new MotorCupStanding[g.save.cup.standings.Length];
                for (int i = 0; i < sts.Length; i++) sts[i] = g.save.cup.standings[i];
                for (int i = 0; i < sts.Length; i++)
                {
                    for (int j = i + 1; j < sts.Length; j++)
                    {
                        if (sts[j] == null || sts[i] == null) continue;
                        bool swap = sts[j].points > sts[i].points ||
                                    (sts[j].points == sts[i].points && sts[j].isPlayer && !sts[i].isPlayer);
                        if (swap) { MotorCupStanding tmp = sts[i]; sts[i] = sts[j]; sts[j] = tmp; }
                    }
                }
                for (int i = 0; i < sts.Length && i < 6; i++)
                {
                    MotorCupStanding st = sts[i];
                    if (st == null) continue;
                    float y = 480f + i * 24f;
                    Fill(new Rect(tx, y, 600f, 22f), st.isPlayer ? new Color(0.2f, 0.16f, 0.05f, 0.85f) : new Color(0.07f, 0.1f, 0.17f, 0.7f));
                    L(new Rect(tx + 10f, y, 440f, 22f), (i + 1) + ". " + (st.isPlayer ? "▶ " : "") + st.name, st.isPlayer ? lHudSmall : lSmall);
                    L(new Rect(tx + 470f, y, 120f, 22f), st.points + " pts", st.isPlayer ? lCyan : lSmall);
                }
            }
            else if (r.cupActive && r.cupComplete == false && g.save.cup != null)
            {
                // Fecha intermedia: mostrar proxima ruta
                L(new Rect(tx, 452f, 560f, 24f), "PRÓXIMA FECHA: " + (string.IsNullOrEmpty(r.cupNextRoute) ? "—" : r.cupNextRoute), lCyan);
            }

            // Retos / resumen inferior
            L(new Rect(340f, 668f, 1240f, 26f), "Placas nitro: " + r.nitroPads + " · Embestidas: " + r.rams + " · La Tomba derribada: " + r.cops + " · Copiloto: " + (g.save.humans > 1 ? g.save.humans + " jugadores locales" : "1 jugador"), lSmall);
            L(new Rect(340f, 696f, 1240f, 26f), "Retos completados: " + r.challengesDone + " (+" + r.challengeCoins + " 🪙) · Próximo objetivo: subí de rango en el garaje.", lSmall);

            bool cupNext = r.cupActive && !r.cupComplete && g.save.cup != null && g.save.cup.active;
            string leftBtn = cupNext ? "▶ SIGUIENTE FECHA  (Enter)" : (r.cupComplete ? "🏆 NUEVA COPA  (Enter)" : "🔄 REVANCHA  (Enter)");
            if (GUI.Button(new Rect(420f, 880f, 520f, 74f), leftBtn, bBtnBig))
            {
                if (cupNext) g.NextCupStage();
                else if (r.cupComplete) g.NewCup();
                else g.RestartRace();
            }
            if (GUI.Button(new Rect(980f, 880f, 520f, 74f), "🏠 MENÚ PRINCIPAL", bBtn)) g.ToMenu();
            L(new Rect(420f, 968f, 1080f, 26f), cupNext ? "Enter: siguiente fecha · Esc: menú" : (r.cupComplete ? "Enter: nueva copa · Esc: menú" : "Enter: revancha · Esc: menú"), lCenterSmall);
        }

        private void DrawCityMap(MotorGame g)
        {
            Fill(new Rect(0f, 0f, 1920f, 1080f), new Color(0.01f, 0.015f, 0.035f, 0.82f));
            Box(new Rect(210f, 60f, 1500f, 960f), new Color(0.035f, 0.055f, 0.11f, 0.98f));
            L(new Rect(240f, 72f, 700f, 52f), "🗺️ BARRIO 3D · 8 BARRIOS", lH1);
            if (g.MapWalking) L(new Rect(900f, 80f, 780f, 30f), "MODO CAMINATA · W/S avanzar · A/D lateral · Q/E o ←/→ girar · SHIFT correr · F vista aérea", lSmallRight);
            else L(new Rect(900f, 80f, 780f, 30f), "VISTA AÉREA · A/D o ←/→ girar · W/S o rueda zoom · F caminar", lSmallRight);
            RenderTexture tex = g.MapTexture;
            if (tex != null) GUI.DrawTexture(new Rect(240f, 132f, 1080f, 608f), tex, ScaleMode.ScaleToFit, false);
            else Box(new Rect(240f, 132f, 1080f, 608f), new Color(0.02f, 0.03f, 0.06f, 1f));

            // Lista de barrios a la derecha
            for (int i = 0; i < MotorData.Routes.Length; i++)
            {
                RouteInfo rt = MotorData.Routes[i];
                bool sel = i == g.save.route;
                int col = i % 2;
                int row = i / 2;
                if (GUI.Button(new Rect(1350f + col * 172f, 140f + row * 58f, 164f, 48f), rt.name, sel ? bBtnSelect : bBtnSmall))
                    g.CityMapSelectRoute(i);
            }
            RouteInfo cur = g.Route;
            Box(new Rect(1350f, 390f, 336f, 214f), new Color(0.055f, 0.08f, 0.145f, 0.95f));
            L(new Rect(1364f, 398f, 310f, 30f), cur.name, lGold);
            L(new Rect(1364f, 430f, 310f, 24f), cur.sub, lSmall);
            L(new Rect(1364f, 456f, 310f, 22f), (cur.length / 1000f).ToString("0.0") + " KM · " + cur.weather.ToUpper() + " · " + cur.scenery.ToUpper(), lTiny);
            L(new Rect(1364f, 480f, 310f, 60f), cur.desc, lTiny);
            L(new Rect(1364f, 548f, 310f, 44f), (cur.rain ? "LLUVIA · " : "") + (cur.night ? "NOCHE · " : "") + (cur.snowCaps ? "NIEVE · " : "") + "TRAFICO " + cur.traffic, lTiny);
            if (GUI.Button(new Rect(1350f, 628f, 164f, 42f), g.MapWalking ? "🛰️ VISTA AÉREA" : "🚶 CAMINAR", bBtnSmall)) g.ToggleCityWalk();
            if (GUI.Button(new Rect(1522f, 628f, 164f, 42f), "🏁 CORRER ACÁ", bBtnGreen)) g.CityMapStartRace();
            if (GUI.Button(new Rect(1350f, 684f, 336f, 44f), "CERRAR MAPA (ESC)", bBtn)) g.CloseCityMap();

            L(new Rect(240f, 760f, 1080f, 26f), "Elegí un barrio con los botones o hacé clic en CORRER ACÁ. El mapa usa una cámara y texturas procedurales sin assets externos.", lSmall);
            L(new Rect(240f, 794f, 1080f, 24f), "Cada barrio muestra sus torres, árboles, río, neón, montañas o lluvia según la ruta. La selección queda guardada.", lTiny);
            L(new Rect(240f, 840f, 1080f, 24f), "Rutas: " + MotorData.Routes[0].name + " · " + MotorData.Routes[1].name + " · " + MotorData.Routes[2].name + " · " + MotorData.Routes[3].name + " · " + MotorData.Routes[4].name + " · " + MotorData.Routes[5].name + " · " + MotorData.Routes[6].name + " · " + MotorData.Routes[7].name, lTiny);
        }

        private static Rect ViewportRect(int index, int count)
        {
            if (count <= 1) return new Rect(0f, 0f, 1920f, 1080f);
            if (count == 2) return index == 0 ? new Rect(0f, 0f, 960f, 1080f) : new Rect(960f, 0f, 960f, 1080f);
            if (count == 3)
            {
                if (index == 0) return new Rect(0f, 0f, 960f, 1080f);
                if (index == 1) return new Rect(960f, 540f, 960f, 540f);
                return new Rect(960f, 0f, 960f, 540f);
            }
            switch (index)
            {
                case 0: return new Rect(0f, 540f, 960f, 540f);
                case 1: return new Rect(960f, 540f, 960f, 540f);
                case 2: return new Rect(0f, 0f, 960f, 540f);
                default: return new Rect(960f, 0f, 960f, 540f);
            }
        }
    }
}
