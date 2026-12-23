using System;
using UnityEngine;

namespace MotorTolo
{
    [Serializable]
    public class MotorUpgrades
    {
        public int engine;
        public int armor;
        public int weapon;
        public int nitro;
    }

    [Serializable]
    public class MotorCupStanding
    {
        public string id;
        public string name;
        public bool isPlayer;
        public int points;
    }

    [Serializable]
    public class MotorCupState
    {
        public bool active;
        public int stage;
        public MotorCupStanding[] standings;
        public string[] history;
    }

    [Serializable]
    public class MotorSave
    {
        public int rider;
        public int route;
        public int difficulty = 1;
        public int humans = 1;
        public string style = "balanced";
        public string neon = "cyan";
        public string bikeModel = "auto";
        public int paint = -1;
        public int coins = 120;
        public int xp = 0;
        public int races = 0;
        public int wins = 0;
        public int kos = 0;
        public int bestPlace = 0;
        public int bestRoute = -1;
        public float bestTime = 0f;
        public int bestRouteTime = -1;
        public float bestRouteBest = 0f;
        public int challengesDone = 0;
        public MotorUpgrades upgrades = new MotorUpgrades();
        public bool muted = false;
        public bool autoThrottle = false;
        public bool eliminationMode = false;
        public bool fugaMode = false;
        public bool cupMode = false;
        public MotorCupState cup;
        public int cups = 0;
        public int challengeCoins = 0;
        public int nemesisWins = 0;
        public bool subtitles = true;
        public float musicVolume = 0.7f;
        public float sfxVolume = 0.85f;
        public float voiceVolume = 0.95f;
        public bool particles = true;
        public bool reducedMotion = false;
        public bool highContrast = false;
        public bool performanceMode = false;
        public int graphicsQuality = 0; // 0 auto, 1 alto, 2 medio, 3 bajo
        public bool batterySaver = false;
        public bool showFps = false;
        public int fpsLimit = 120;
        public float touchScale = 1f;
        public float touchOpacity = 1f;
        public bool leftHanded = false;
        public string lastRaceRoute = "";
        public int lastRacePlace = 0;
        public float lastRaceTime = 0f;
        public int[] riderWins = new int[0];
        public float[] routeBestTimes = new float[0];
        public int podiums = 0;
        public int winStreak = 0;
        public int bestWinStreak = 0;
        public int version = 9;
    }

    public static class MotorSettings
    {
        private const string Key = "MotorToloUnity_v1";

        public static MotorSave Load()
        {
            try
            {
                string json = PlayerPrefs.GetString(Key, "");
                if (!string.IsNullOrEmpty(json))
                {
                    MotorSave s = JsonUtility.FromJson<MotorSave>(json);
                    if (s != null)
                    {
                        if (s.upgrades == null) s.upgrades = new MotorUpgrades();
                        s.rider = Mathf.Clamp(s.rider, 0, MotorData.Riders.Length - 1);
                        s.route = Mathf.Clamp(s.route, 0, MotorData.Routes.Length - 1);
                        s.difficulty = Mathf.Clamp(s.difficulty, 0, 2);
                        s.humans = Mathf.Clamp(s.humans, 1, 4);
                        if (string.IsNullOrEmpty(s.style)) s.style = "balanced";
                        if (string.IsNullOrEmpty(s.neon)) s.neon = "cyan";
                        if (string.IsNullOrEmpty(s.bikeModel)) s.bikeModel = "auto";
                        s.paint = Mathf.Clamp(s.paint, -1, 8);
                        s.upgrades.engine = Mathf.Clamp(s.upgrades.engine, 0, MotorData.MaxUpgradeLevel);
                        s.upgrades.armor = Mathf.Clamp(s.upgrades.armor, 0, MotorData.MaxUpgradeLevel);
                        s.upgrades.weapon = Mathf.Clamp(s.upgrades.weapon, 0, MotorData.MaxUpgradeLevel);
                        s.upgrades.nitro = Mathf.Clamp(s.upgrades.nitro, 0, MotorData.MaxUpgradeLevel);
                        if (s.cupMode && !s.eliminationMode && !s.fugaMode)
                        {
                            if (s.cup == null) s.cup = new MotorCupState();
                            if (s.cup.standings == null || s.cup.standings.Length != 6)
                            {
                                s.cupMode = false;
                                s.cup.active = false;
                                s.cup = null;
                            }
                            else
                            {
                                s.cup.stage = Mathf.Clamp(s.cup.stage, 0, Mathf.Max(0, MotorData.CupRouteIds.Length - 1));
                                if (s.cup.history == null) s.cup.history = new string[0];
                            }
                        }
                        else
                        {
                            s.cupMode = false;
                            if (s.cup != null) s.cup.active = false;
                        }
                        if (s.eliminationMode && s.fugaMode) s.fugaMode = false;
                        if ((s.eliminationMode || s.fugaMode) && s.cup != null) s.cup.active = false;
                        if (s.version < 2)
                        {
                            s.particles = true;
                            s.reducedMotion = false;
                            s.showFps = false;
                            s.fpsLimit = 120;
                            s.touchScale = 1f;
                            s.leftHanded = false;
                        }
                        s.version = 2;
                        if (s.touchScale <= 0.01f) s.touchScale = 1f;
                        s.touchScale = Mathf.Clamp(s.touchScale, 0.75f, 1.35f);
                        if (s.fpsLimit != 30 && s.fpsLimit != 60 && s.fpsLimit != 120) s.fpsLimit = 120;
                        if (s.riderWins == null || s.riderWins.Length != MotorData.Riders.Length)
                        {
                            int[] rw = new int[MotorData.Riders.Length];
                            if (s.riderWins != null)
                                for (int i = 0; i < rw.Length && i < s.riderWins.Length; i++) rw[i] = Mathf.Max(0, s.riderWins[i]);
                            s.riderWins = rw;
                        }
                        if (s.routeBestTimes == null || s.routeBestTimes.Length != MotorData.Routes.Length)
                        {
                            float[] rt = new float[MotorData.Routes.Length];
                            if (s.routeBestTimes != null)
                                for (int i = 0; i < rt.Length && i < s.routeBestTimes.Length; i++) rt[i] = Mathf.Max(0f, s.routeBestTimes[i]);
                            s.routeBestTimes = rt;
                        }
                        for (int i = 0; i < s.routeBestTimes.Length; i++) if (s.routeBestTimes[i] < 0f) s.routeBestTimes[i] = 0f;
                        if (s.version < 4)
                        {
                            s.podiums = 0;
                            s.winStreak = 0;
                            s.bestWinStreak = 0;
                        }
                        if (s.podiums < 0) s.podiums = 0;
                        if (s.winStreak < 0) s.winStreak = 0;
                        if (s.bestWinStreak < s.winStreak) s.bestWinStreak = s.winStreak;
                        if (s.version < 5) s.highContrast = false;
                        if (s.version < 6) s.touchOpacity = 1f;
                        if (s.version < 7) s.performanceMode = false;
                        if (s.version < 8) { s.graphicsQuality = 0; s.batterySaver = false; }
                        if (s.version < 9) { s.lastRaceRoute = ""; s.lastRacePlace = 0; s.lastRaceTime = 0f; }
                        s.graphicsQuality = Mathf.Clamp(s.graphicsQuality, 0, 3);
                        if (s.touchOpacity <= 0.01f) s.touchOpacity = 1f;
                        s.touchOpacity = Mathf.Clamp(s.touchOpacity, 0.35f, 1f);
                        s.version = 9;
                        return s;
                    }
                }
            }
            catch (Exception)
            {
                // Guardado corrupto: se regenera con valores seguros.
            }
            return new MotorSave();
        }

        public static void Save(MotorSave save)
        {
            try
            {
                PlayerPrefs.SetString(Key, JsonUtility.ToJson(save));
                PlayerPrefs.Save();
            }
            catch (Exception)
            {
            }
        }

        public static int UpgradeLevel(MotorSave s, string id)
        {
            if (s == null || s.upgrades == null) return 0;
            switch (id)
            {
                case "engine": return s.upgrades.engine;
                case "armor": return s.upgrades.armor;
                case "weapon": return s.upgrades.weapon;
                case "nitro": return s.upgrades.nitro;
            }
            return 0;
        }

        public static int UpgradeCost(MotorSave s, string id)
        {
            int level = UpgradeLevel(s, id);
            if (level >= MotorData.MaxUpgradeLevel) return -1;
            return MotorData.UpgradeCosts[Mathf.Clamp(level, 0, MotorData.UpgradeCosts.Length - 1)];
        }

        public static bool BuyUpgrade(MotorSave s, string id)
        {
            int cost = UpgradeCost(s, id);
            if (cost < 0 || s.coins < cost) return false;
            s.coins -= cost;
            if (id == "engine") s.upgrades.engine++;
            else if (id == "armor") s.upgrades.armor++;
            else if (id == "weapon") s.upgrades.weapon++;
            else if (id == "nitro") s.upgrades.nitro++;
            Save(s);
            return true;
        }

        public static int Level(MotorSave s)
        {
            return 1 + Mathf.FloorToInt(s.xp / 300f);
        }

        public static string RankName(MotorSave s)
        {
            int xp = s.xp;
            if (xp >= 3500) return "REY DEL ASFALTO";
            if (xp >= 2200) return "LEYENDA CALLEJERA";
            if (xp >= 1200) return "PISTOLERO";
            if (xp >= 600) return "MATÓN";
            if (xp >= 200) return "CALLEJERO";
            return "NOVATO DEL BARRIO";
        }

        public static string UpgradeEffect(MotorSave s, string id)
        {
            int lv = UpgradeLevel(s, id);
            if (id == "engine") return "+" + (lv * 2.5f).ToString("0.0") + "% VELOCIDAD";
            if (id == "armor") return "+" + (lv * 8) + " VIDA MAX";
            if (id == "weapon") return "+" + (lv * 7) + "% DAÑO";
            if (id == "nitro") return "+" + (lv * 12) + "% RECARGA";
            return "";
        }
    }
}
