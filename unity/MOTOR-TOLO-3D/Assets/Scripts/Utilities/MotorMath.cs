using UnityEngine;

namespace MotorTolo
{
    public static class MotorMath
    {
        public static float Clamp(float v, float a, float b)
        {
            return v < a ? a : (v > b ? b : v);
        }

        public static float Clamp01(float v)
        {
            return v < 0f ? 0f : (v > 1f ? 1f : v);
        }

        public static float Damp(float current, float target, float rate, float dt)
        {
            return Mathf.Lerp(current, target, 1f - Mathf.Exp(-rate * dt));
        }

        public static float DampAngle(float current, float target, float rate, float dt)
        {
            float d = Mathf.Repeat(target - current + Mathf.PI, Mathf.PI * 2f) - Mathf.PI;
            return current + d * (1f - Mathf.Exp(-rate * dt));
        }


        public static float RoadCenter(RouteInfo route, float s)
        {
            return Mathf.Sin(s * route.curveF1) * route.curveA1 + Mathf.Sin(s * route.curveF2) * route.curveA2;
        }

        public static float RoadSlope(RouteInfo route, float s)
        {
            return Mathf.Cos(s * route.curveF1) * route.curveA1 * route.curveF1 +
                   Mathf.Cos(s * route.curveF2) * route.curveA2 * route.curveF2;
        }

        public static float RoadYaw(RouteInfo route, float s)
        {
            return Mathf.Atan2(-RoadSlope(route, s), 1f);
        }

        public static float RoadYawDeg(RouteInfo route, float s)
        {
            return RoadYaw(route, s) * Mathf.Rad2Deg;
        }

        public static float Rand(float a, float b)
        {
            return Random.Range(a, b);
        }

        public static int RandInt(int a, int bExclusive)
        {
            return Random.Range(a, bExclusive);
        }

        public static bool Chance(float p)
        {
            return Random.value < p;
        }

        public static float Hash(int n)
        {
            unchecked
            {
                uint x = (uint)(n * 374761393 + 668265263);
                x = (x ^ (x >> 13)) * 1274126177u;
                x ^= x >> 16;
                return (x & 0xFFFFFF) / 16777215f;
            }
        }

        public static string FormatTime(float seconds)
        {
            if (seconds < 0f) seconds = 0f;
            int t = Mathf.FloorToInt(seconds);
            int m = t / 60;
            int s = t % 60;
            int cents = Mathf.FloorToInt((seconds - t) * 100f);
            return m.ToString("00") + ":" + s.ToString("00") + "." + cents.ToString("00");
        }

        public static string FormatSecs(float seconds)
        {
            if (seconds < 0f) seconds = 0f;
            int t = Mathf.FloorToInt(seconds);
            int m = t / 60;
            int s = t % 60;
            return m.ToString("00") + ":" + s.ToString("00");
        }
    }
}
