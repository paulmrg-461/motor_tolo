using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace MotorTolo
{
    // Efectos 3D livianos con pool de primitivas compartidas (sin ParticleSystem
    // ni allocations por frame): chispas, polvo/humo, confeti, nitro y golpes.
    public class MotorFx
    {
        private class Part
        {
            public GameObject go;
            public Transform tr;
            public Renderer rend;
            public Vector3 pos;
            public Vector3 vel;
            public Vector3 rotAxis;
            public float rotSpeed;
            public float life;
            public float maxLife;
            public float size;
            public float gravity;
            public bool smoke;
            public bool active;
        }

        private readonly List<Part> sparks = new List<Part>(64);
        private readonly List<Part> smokes = new List<Part>(32);
        public bool enabled = true;
        private Transform root;
        private int sparkCursor;
        private int smokeCursor;
        private static readonly int[] ConfettiColors = { 0xffd23f, 0x38e8ff, 0xff5b8d, 0x9bff5a, 0xffffff, 0xff8a3d };

        public void Init(Transform parent)
        {
            root = new GameObject("MotorFX").transform;
            if (parent != null) root.SetParent(parent, false);
            for (int i = 0; i < 56; i++) sparks.Add(CreatePart(PrimitiveType.Cube, "Chispa", 0.09f, false));
            for (int i = 0; i < 26; i++) smokes.Add(CreatePart(PrimitiveType.Sphere, "Humo", 0.42f, true));
        }

        private Part CreatePart(PrimitiveType type, string name, float size, bool smoke)
        {
            GameObject go = MotorVisuals.Prim(root, type, name, Vector3.zero, Vector3.one * size, Color.white, 0f, 0.35f);
            MeshRenderer mr = go.GetComponent<MeshRenderer>();
            if (mr != null)
            {
                mr.shadowCastingMode = ShadowCastingMode.Off;
                mr.receiveShadows = false;
            }
            go.SetActive(false);
            Part p = new Part();
            p.go = go;
            p.tr = go.transform;
            p.rend = go.GetComponent<Renderer>();
            p.size = size;
            p.smoke = smoke;
            p.active = false;
            return p;
        }

        private Part Next(List<Part> list, ref int cursor)
        {
            if (list.Count == 0) return null;
            for (int i = 0; i < list.Count; i++)
            {
                int idx = (cursor + i) % list.Count;
                if (!list[idx].active)
                {
                    cursor = (idx + 1) % list.Count;
                    return list[idx];
                }
            }
            Part p = list[cursor % list.Count];
            cursor = (cursor + 1) % list.Count;
            return p;
        }

        private void Emit(List<Part> list, ref int cursor, Vector3 pos, Vector3 vel, float life, float gravity,
            int color, float size, float rotSpeed)
        {
            Part p = Next(list, ref cursor);
            if (p == null) return;
            p.active = true;
            p.pos = pos;
            p.vel = vel;
            p.life = life;
            p.maxLife = life;
            p.gravity = gravity;
            p.size = size;
            p.rotSpeed = rotSpeed;
            p.rotAxis = new Vector3(vel.z + 0.4f, 0.7f, -vel.x + 0.3f);
            if (p.rend != null) p.rend.sharedMaterial = MotorVisuals.Mat(MotorVisuals.C(color), 0f, 0.4f);
            p.go.SetActive(true);
            p.tr.position = pos;
            p.tr.localScale = Vector3.one * size;
        }

        public void SetEnabled(bool on)
        {
            enabled = on;
            if (on) return;
            DeactivateList(sparks);
            DeactivateList(smokes);
        }

        private static void DeactivateList(List<Part> list)
        {
            for (int i = 0; i < list.Count; i++)
            {
                Part p = list[i];
                if (!p.active) continue;
                p.active = false;
                if (p.go != null && p.go.activeSelf) p.go.SetActive(false);
            }
        }

        public void Sparks(Vector3 pos, int color, int count, float power)
        {
            if (!enabled) return;
            count = Mathf.Clamp(count, 1, 20);
            for (int i = 0; i < count; i++)
            {
                float a = Random.value * Mathf.PI * 2f;
                float sp = power * (0.35f + Random.value * 0.8f);
                Vector3 vel = new Vector3(Mathf.Cos(a) * sp, 1.8f + Random.value * power * 0.7f, Mathf.Sin(a) * sp);
                int col = Random.value < 0.3f ? 0xffffff : color;
                Emit(sparks, ref sparkCursor, pos + new Vector3(Random.Range(-0.18f, 0.18f), Random.Range(0f, 0.35f), Random.Range(-0.25f, 0.25f)),
                    vel, Random.Range(0.25f, 0.5f), -11f, col, Random.Range(0.07f, 0.15f), Random.Range(6f, 14f));
            }
        }

        public void SmokePuff(Vector3 pos, int color, int count)
        {
            if (!enabled) return;
            count = Mathf.Clamp(count, 1, 8);
            for (int i = 0; i < count; i++)
            {
                Vector3 vel = new Vector3(Random.Range(-1.2f, 1.2f), Random.Range(0.6f, 1.8f), Random.Range(-0.8f, 1.2f));
                Emit(smokes, ref smokeCursor, pos + new Vector3(Random.Range(-0.3f, 0.3f), Random.Range(0f, 0.25f), Random.Range(-0.3f, 0.3f)),
                    vel, Random.Range(0.45f, 0.8f), 0.25f, color, Random.Range(0.35f, 0.62f), Random.Range(1f, 3f));
            }
        }

        public void Hit(Vector3 pos, int color, bool heavy)
        {
            Sparks(pos, color, heavy ? 14 : 8, heavy ? 7.5f : 5.5f);
            SmokePuff(pos, 0xcfd9e2, heavy ? 4 : 2);
        }

        public void Crash(Vector3 pos)
        {
            Sparks(pos + new Vector3(0f, 0.4f, 0f), 0xff8a2a, 18, 9f);
            Sparks(pos + new Vector3(0f, 0.5f, 0f), 0xffe27a, 10, 6.5f);
            SmokePuff(pos, 0xcfd9e2, 5);
        }

        public void Confetti(Vector3 pos, int count)
        {
            if (!enabled) return;
            count = Mathf.Clamp(count, 4, 28);
            for (int i = 0; i < count; i++)
            {
                float a = Random.value * Mathf.PI * 2f;
                Vector3 vel = new Vector3(Mathf.Cos(a) * Random.Range(1.5f, 4.5f), Random.Range(3.5f, 6.5f), Mathf.Sin(a) * Random.Range(1.5f, 4.5f));
                Emit(sparks, ref sparkCursor, pos + new Vector3(Random.Range(-1f, 1f), Random.Range(0.8f, 2f), Random.Range(-0.8f, 0.8f)),
                    vel, Random.Range(1.0f, 1.7f), -4.5f, ConfettiColors[Random.Range(0, ConfettiColors.Length)], Random.Range(0.1f, 0.18f), Random.Range(8f, 16f));
            }
        }

        public void Update(float dt)
        {
            UpdateList(sparks, dt);
            UpdateList(smokes, dt);
        }

        private void UpdateList(List<Part> list, float dt)
        {
            for (int i = 0; i < list.Count; i++)
            {
                Part p = list[i];
                if (!p.active) continue;
                p.life -= dt;
                if (p.life <= 0f)
                {
                    p.active = false;
                    if (p.go.activeSelf) p.go.SetActive(false);
                    continue;
                }
                p.vel.y += p.gravity * dt;
                p.pos.x += p.vel.x * dt;
                p.pos.y += p.vel.y * dt;
                p.pos.z += p.vel.z * dt;
                if (p.pos.y < 0.04f)
                {
                    p.pos.y = 0.04f;
                    p.vel.y *= -0.32f;
                    p.vel.x *= 0.7f;
                    p.vel.z *= 0.7f;
                }
                p.tr.position = p.pos;
                float t = p.life / p.maxLife;
                if (p.smoke)
                {
                    float sc = p.size * (1.6f - t * 0.8f);
                    p.tr.localScale = new Vector3(sc, sc, sc);
                }
                else
                {
                    float sc = p.size * (0.35f + t * 0.75f);
                    p.tr.localScale = new Vector3(sc, sc * 0.75f, sc);
                }
                if (p.rotSpeed > 0.01f)
                {
                    p.rotAxis.y += 0.15f;
                    p.tr.Rotate(p.rotAxis, p.rotSpeed * dt, Space.Self);
                }
            }
        }
    }
}
