// Genera Assets/Scripts/Core/MotorData.cs para la version Unity de MOTOR TOLO 3D
// a partir de src/const.js (fuente de verdad de pilotos, rutas, armas y estilos).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../src/const.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'unity', 'MOTOR-TOLO-3D', 'Assets', 'Scripts', 'Core', 'MotorData.cs');
const q = (s) => '"' + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
const f = (n) => Number(n || 0).toFixed(3) + 'f';
const b = (v) => (v ? 'true' : 'false');

let out = `using UnityEngine;

// ============================================================
//  MOTOR TOLO 3D - datos migrados a Unity/C#
//  GENERADO por tools/export_motor_unity_data.mjs desde src/const.js.
//  42 pilotos, 8 rutas, 22 armas, estilos, neon, mejoras y frases.
// ============================================================
namespace MotorTolo
{
    [System.Serializable]
    public class RiderInfo
    {
        public string id, name, full, team, gender, size, bodyType, hairStyle, bikeStyle, bikeModel, bio;
        public int skin, hair, shirt, shorts, accent, bikeColor, bikeAccent;
        public float build;
        public bool beard, mustache, bigTeeth, camisilla;
    }

    [System.Serializable]
    public class RouteInfo
    {
        public string id, name, full, sub, desc, weather, scenery;
        public float length;
        public int lanes, traffic;
        public float roadHalf;
        public float curveA1, curveF1, curveA2, curveF2;
        public int skyTop, skyBottom, fog, ground, shoulder, road, leafColor, mountainColor;
        public float fogNear, fogFar;
        public bool rain, night, festival, snowCaps;
        public int[] cityPalette;
    }

    [System.Serializable]
    public class WeaponInfo
    {
        public string id, name, icon, hitSound;
        public float damage, reach, cooldown, knock, slow, stun, heal, shield;
        public int uses; // -1 = infinita (puno)
        public bool area, pickupOnly, hitLines;
    }

    [System.Serializable]
    public class DifficultyInfo
    {
        public string id, label;
        public float aiSpeed, aiAggro, aiHp, traffic;
    }

    [System.Serializable]
    public class UpgradeInfo
    {
        public string id, name, icon, desc;
    }

    [System.Serializable]
    public class NeonOption
    {
        public string id, label;
        public int color;
        public bool off;
    }

    [System.Serializable]
    public class PlayerStyleInfo
    {
        public string id, name, shortName, icon, color, desc, bonus;
    }

    [System.Serializable]
    public class PickupEntry
    {
        public string id;
        public int weight;
    }

    [System.Serializable]
    public class RiderSizeInfo
    {
        public string id, label;
        public float hp, speed, power, scale, stability, damageTaken;
    }

    [System.Serializable]
    public class BodyProfileInfo
    {
        public string id;
        public float hp, speed, power, stability, damageTaken;
    }

    public static class MotorData
    {
        public const string GameTitle = "MOTOR TOLO 3D";
        public const int MaxRacers = 6;
        public const float ChargeTime = ${f(C.CHARGE_TIME)};
        public const float ChargeHeavy = ${f(C.CHARGE_HEAVY)};
        public const int MaxUpgradeLevel = ${C.MAX_UPGRADE_LEVEL};
        public const int CupRoutes = 4;
        public static readonly int[] UpgradeCosts = { ${C.UPGRADE_COSTS.join(', ')} };
        public static readonly int[] CupPoints = { ${C.CUP_POINTS.join(', ')} };
        public static readonly string[] CupRouteIds = { ${C.CUP_ROUTES.map(x => q(x)).join(', ')} };
        public static readonly int[] SlotColors = { 0x4b8cff, 0xffd23f, 0xff5b8d, 0x9bff5a };

        public static readonly RiderInfo[] Riders = new RiderInfo[]
        {
`;
for (const r of C.RIDERS) {
  out += `            new RiderInfo { id=${q(r.id)}, name=${q(r.name)}, full=${q(r.full)}, team=${q(r.team)}, gender=${q(r.gender)}, size=${q(r.size)}, bodyType=${q(r.bodyType)}, hairStyle=${q(r.hairStyle || 'short')}, bikeStyle=${q(r.bikeStyle)}, bikeModel=${q(r.bikeModel || 'auto')}, bio=${q(r.bio || '')}, skin=${r.skin >>> 0}, hair=${r.hair >>> 0}, shirt=${(r.shirt || 0) >>> 0}, shorts=${(r.shorts || 0) >>> 0}, accent=${(r.accent || 0) >>> 0}, bikeColor=${(r.bikeColor || r.shirt || 0) >>> 0}, bikeAccent=${(r.bikeAccent || r.accent || 0) >>> 0}, build=${f(r.build || 1)}, beard=${b(r.beard)}, mustache=${b(r.mustache)}, bigTeeth=${b(r.bigTeeth)}, camisilla=${b(r.camisilla)} },\n`;
}
out += `        };

        public static readonly RouteInfo[] Routes = new RouteInfo[]
        {
`;
for (const r of C.ROUTES) {
  out += `            new RouteInfo { id=${q(r.id)}, name=${q(r.name)}, full=${q(r.full)}, sub=${q(r.sub || '')}, desc=${q(r.desc || '')}, weather=${q(r.weather)}, scenery=${q(r.scenery)}, length=${f(r.length)}, lanes=${r.lanes}, traffic=${r.traffic}, roadHalf=${f(r.roadHalf)}, curveA1=${f(r.curve?.a1)}, curveF1=${f(r.curve?.f1)}, curveA2=${f(r.curve?.a2)}, curveF2=${f(r.curve?.f2)}, skyTop=${r.sky.top >>> 0}, skyBottom=${r.sky.bottom >>> 0}, fog=${r.sky.fog >>> 0}, fogNear=${f(r.sky.fogNear)}, fogFar=${f(r.sky.fogFar)}, ground=${r.ground >>> 0}, shoulder=${r.shoulder >>> 0}, road=${r.road >>> 0}, leafColor=${(r.leafColor || 0x2f8f4e) >>> 0}, mountainColor=${(r.mountainColor || 0x476867) >>> 0}, rain=${b(r.rain)}, night=${b(r.night)}, festival=${b(r.festival)}, snowCaps=${b(r.snowCaps)}, cityPalette=${r.cityPalette ? 'new int[] { ' + r.cityPalette.map(x => (x >>> 0)).join(', ') + ' }' : 'null'} },\n`;
}
out += `        };

        public static readonly WeaponInfo[] Weapons = new WeaponInfo[]
        {
`;
for (const w of Object.values(C.WEAPONS)) {
  out += `            new WeaponInfo { id=${q(w.id)}, name=${q(w.name)}, icon=${q(w.icon || '')}, damage=${f(w.damage)}, reach=${f(w.reach)}, cooldown=${f(w.cooldown)}, knock=${f(w.knock)}, slow=${f(w.slow)}, stun=${f(w.stun)}, heal=${f(w.heal)}, shield=${f(w.shield)}, uses=${w.uses === Infinity ? -1 : (w.uses || 0)}, area=${b(w.area)}, pickupOnly=${b(w.pickupOnly)}, hitLines=${b(w.hitLines)}, hitSound=${q(w.hitSound || 'default')} },\n`;
}
out += `        };

        public static readonly PickupEntry[] PickupPool = new PickupEntry[]
        {
`;
for (const [id, weight] of C.PICKUP_POOL) out += `            new PickupEntry { id=${q(id)}, weight=${weight} },\n`;
out += `        };

        public static readonly DifficultyInfo[] Difficulties = new DifficultyInfo[]
        {
`;
for (const d of Object.values(C.DIFFICULTIES)) out += `            new DifficultyInfo { id=${q(d.id || d.label)}, label=${q(d.label)}, aiSpeed=${f(d.aiSpeed)}, aiAggro=${f(d.aiAggro)}, aiHp=${f(d.aiHp)}, traffic=${f(d.traffic)} },\n`;
out += `        };

        public static readonly UpgradeInfo[] Upgrades = new UpgradeInfo[]
        {
`;
for (const u of Object.values(C.UPGRADES)) out += `            new UpgradeInfo { id=${q(u.id)}, name=${q(u.name)}, icon=${q(u.icon || '')}, desc=${q(u.desc || '')} },\n`;
out += `        };

        public static readonly NeonOption[] NeonOptions = new NeonOption[]
        {
`;
for (const n of C.NEON_OPTIONS) out += `            new NeonOption { id=${q(n.id)}, label=${q(n.label)}, color=${n.color == null ? 0 : (n.color >>> 0)}, off=${b(n.color == null)} },\n`;
out += `        };

        public static readonly PlayerStyleInfo[] PlayerStyles = new PlayerStyleInfo[]
        {
`;
for (const s of Object.values(C.PLAYER_STYLES)) out += `            new PlayerStyleInfo { id=${q(s.id)}, name=${q(s.name)}, shortName=${q(s.short || s.shortName || s.name)}, icon=${q(s.icon || '')}, color=${q(s.color || '#ffd23f')}, desc=${q(s.desc || '')}, bonus=${q(s.bonus || '')} },\n`;
out += `        };

        public static readonly RiderSizeInfo[] RiderSizes = new RiderSizeInfo[]
        {
`;
for (const [id, s] of Object.entries(C.RIDER_SIZES)) out += `            new RiderSizeInfo { id=${q(id)}, label=${q(s.label)}, hp=${f(s.hp)}, speed=${f(s.speed)}, power=${f(s.power)}, scale=${f(s.scale)}, stability=${f(s.stability)}, damageTaken=${f(s.damageTaken)} },\n`;
out += `        };

        public static readonly BodyProfileInfo[] BodyProfiles = new BodyProfileInfo[]
        {
`;
for (const [id, s] of Object.entries(C.BODY_PROFILES)) out += `            new BodyProfileInfo { id=${q(id)}, hp=${f(s.hp)}, speed=${f(s.speed)}, power=${f(s.power)}, stability=${f(s.stability)}, damageTaken=${f(s.damageTaken)} },\n`;
out += `        };

        public static readonly string[] Sponsors = new string[]
        {
            ${C.SPONSORS.map(s => q(s.line)).join(',\n            ')}
        };

        public static readonly string[] SponsorNames = new string[]
        {
            ${C.SPONSORS.map(s => q(s.name)).join(',\n            ')}
        };

        public static readonly string[] CrucetaPickupLines = new string[]
        {
            ${(C.CRUCETA_PICKUP_LINES || []).map(s => q(s)).join(',\n            ')}
        };

        public static readonly string[] FartPhrases = new string[]
        {
            ${C.FART_PHRASES.map(s => q(s)).join(',\n            ')}
        };

        public static readonly string[] HitPhrases = new string[]
        {
            ${C.HIT_PHRASES ? '""' : '""'}
        };

        public static RiderInfo Rider(string id)
        {
            for (int i = 0; i < Riders.Length; i++) if (Riders[i].id == id) return Riders[i];
            return Riders[0];
        }

        public static RouteInfo Route(string id)
        {
            for (int i = 0; i < Routes.Length; i++) if (Routes[i].id == id) return Routes[i];
            return Routes[0];
        }

        public static WeaponInfo Weapon(string id)
        {
            for (int i = 0; i < Weapons.Length; i++) if (Weapons[i].id == id) return Weapons[i];
            return Weapons[0];
        }

        public static DifficultyInfo Difficulty(int index)
        {
            return Difficulties[Mathf.Clamp(index, 0, Difficulties.Length - 1)];
        }

        public static NeonOption Neon(string id)
        {
            for (int i = 0; i < NeonOptions.Length; i++) if (NeonOptions[i].id == id) return NeonOptions[i];
            return NeonOptions[0];
        }

        public static PlayerStyleInfo Style(string id)
        {
            for (int i = 0; i < PlayerStyles.Length; i++) if (PlayerStyles[i].id == id) return PlayerStyles[i];
            return PlayerStyles[0];
        }

        public static UpgradeInfo Upgrade(string id)
        {
            for (int i = 0; i < Upgrades.Length; i++) if (Upgrades[i].id == id) return Upgrades[i];
            return Upgrades[0];
        }
    }
}
`;
// small fix: remove bogus HitPhrases block if const doesn't export
if (!C.HIT_PHRASES) {
  out = out.replace(/\n        public static readonly string\[\] HitPhrases = new string\[\]\n        \{\n            ""\n        \};\n/, '\n');
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out, 'utf8');
console.log('Generado', OUT, (out.length / 1024).toFixed(1) + ' KB', 'riders', C.RIDERS.length, 'routes', C.ROUTES.length);
