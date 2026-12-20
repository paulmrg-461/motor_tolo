using UnityEngine;

namespace MotorTolo
{
    // Camara de persecucion con orbitas para menu/meta, sacudida por trauma,
    // punch de FOV y soporte de viewport para pantalla dividida (1-4 locales).
    public class MotorCamera
    {
        public Camera cam;
        public bool shakeEnabled = true;
        private Vector3 pos;
        private Vector3 target;
        private float trauma;
        private float fovKick;
        private float fov = 61f;
        private float orbit;
        private bool initialized;
        private readonly Vector3 wantPos = new Vector3();
        private readonly Vector3 wantLook = new Vector3();

        public void Init(Camera camera)
        {
            cam = camera;
            if (cam == null) return;
            cam.fieldOfView = 61f;
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 420f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.05f, 0.08f, 0.16f, 1f);
            cam.allowHDR = false;
            cam.allowMSAA = false;
            initialized = false;
            orbit = 0f;
            trauma = 0f;
            fovKick = 0f;
        }

        public void Reset()
        {
            initialized = false;
        }

        public void SetViewport(Rect rect, bool visible)
        {
            if (cam == null) return;
            cam.rect = rect;
            cam.enabled = visible;
        }

        public void AddTrauma(float amount)
        {
            if (!shakeEnabled) return;
            trauma = Mathf.Clamp01(trauma + amount);
        }

        public void PunchFov(float amount)
        {
            if (!shakeEnabled) return;
            fovKick = Mathf.Clamp(fovKick + amount, -6f, 9f);
        }

        public void ResetTrauma()
        {
            trauma = 0f;
            fovKick = 0f;
        }

        // Camara orbital del menu / pantalla de resultados.
        public void UpdateOrbit(float dt, RouteInfo route, float distance, float shiftX, bool menu)
        {
            if (cam == null) return;
            orbit += dt;
            trauma = Mathf.Max(0f, trauma - dt * 1.4f);
            fovKick = MotorMath.Damp(fovKick, 0f, 5f, dt);
            float cx = MotorMath.RoadCenter(route, distance);
            float cz = -distance;
            float angle = orbit * 0.24f;
            float r = 5.8f;
            wantPos.Set(cx + Mathf.Sin(angle) * r, 2.3f + Mathf.Sin(angle * 0.7f) * 0.2f, cz + Mathf.Cos(angle) * r);
            wantLook.Set(cx + shiftX, 0.95f, cz);
            fov = MotorMath.Damp(fov, menu ? 58f : 55f, 4f, dt);
            Apply(dt, 4.5f, 5f);
        }

        // Camara de carrera siguiendo la carretera (con curvas) y al piloto.
        public void UpdateRace(float dt, RouteInfo route, float px, float distance, float speed, float boosting,
            float airY, bool crashed, float steer, float hitRoll, float riderRoll)
        {
            if (cam == null) return;
            trauma = Mathf.Max(0f, trauma - dt * 1.4f);
            fovKick = MotorMath.Damp(fovKick, 0f, 5f, dt);
            float cx = MotorMath.RoadCenter(route, distance) + px;
            float cz = -distance;
            float slope = MotorMath.RoadSlope(route, distance);
            float len = Mathf.Sqrt(1f + slope * slope);
            if (len < 0.001f) len = 1f;
            float tx = slope / len;
            float tz = -1f / len;
            float speedN = Mathf.Clamp(speed / 52f, 0f, 1.3f);
            float air = Mathf.Max(0f, airY);
            float dist = 6.0f + speedN * 1.8f + (boosting ? 0.9f : 0f);
            float height = 2.65f + speedN * 0.28f - (crashed ? 0.35f : 0f) + air * 0.72f;
            wantPos.Set(cx - tx * dist, height, cz - tz * dist);
            wantLook.Set(cx + tx * 10f, 1.12f + air * 0.48f, cz + tz * 10f);
            float targetFov = 61f + Mathf.Clamp(speed / 55f, 0f, 1.35f) * 13f + (boosting ? 6f : 0f);
            fov = MotorMath.Damp(fov, targetFov, 4.5f, dt);
            Apply(dt, 7.5f, 8.5f);
            if (!crashed)
            {
                float roll = MotorMath.Clamp(hitRoll * 0.42f + riderRoll * 0.28f, -0.24f, 0.24f) * Mathf.Rad2Deg;
                float steerRoll = -steer * 0.04f * Mathf.Clamp(speed / 45f, 0f, 1f) * Mathf.Rad2Deg;
                cam.transform.Rotate(0f, 0f, roll + steerRoll, Space.Self);
            }
        }

        private void Apply(float dt, float posRate, float lookRate)
        {
            if (!initialized)
            {
                pos = wantPos;
                target = wantLook;
                initialized = true;
            }
            else
            {
                float kp = 1f - Mathf.Exp(-posRate * dt);
                pos = Vector3.Lerp(pos, wantPos, kp);
                target = Vector3.Lerp(target, wantLook, 1f - Mathf.Exp(-lookRate * dt));
            }
            Vector3 p = pos;
            Vector3 look = target;
            if (trauma > 0.001f)
            {
                float s = trauma * trauma;
                float t = Time.time * 37f;
                p.x += (Mathf.PerlinNoise(t, 1.3f) * 2f - 1f) * s * 0.55f;
                p.y += (Mathf.PerlinNoise(2.1f, t) * 2f - 1f) * s * 0.42f;
                p.z += (Mathf.PerlinNoise(t, 4.2f) * 2f - 1f) * s * 0.4f;
                look.x += (Mathf.PerlinNoise(t, 5.1f) * 2f - 1f) * s * 0.3f;
                look.y += (Mathf.PerlinNoise(6.1f, t) * 2f - 1f) * s * 0.24f;
            }
            cam.transform.position = p;
            cam.transform.LookAt(look);
            cam.fieldOfView = Mathf.Clamp(fov + fovKick, 36f, 98f);
        }
    }
}
