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
        public bool subtitles = true;
        public float musicVolume = 0.7f;
        public float sfxVolume = 0.85f;
        public float voiceVolume = 0.95f;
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
                        s.upgrades.engine = Mathf.Clamp(s.upgrades.engine, 0, MotorData.MaxUpgradeLevel);
                        s.upgrades.armor = Mathf.Clamp(s.upgrades.armor, 0, MotorData.MaxUpgradeLevel);
                        s.upgrades.weapon = Mathf.Clamp(s.upgrades.weapon, 0, MotorData.MaxUpgradeLevel);
                        s.upgrades.nitro = Mathf.Clamp(s.upgrades.nitro, 0, MotorData.MaxUpgradeLevel);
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
