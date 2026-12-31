using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace MotorTolo
{
    // Barrio 3D interactivo del menu: ciudad procedural con los 8 barrios/rutas,
    // camara orbital o caminata en primera persona y seleccion de ruta.
    public class MotorCityMap
    {
        private RouteInfo[] routes;
        private GameObject rootGo;
        private Transform root;
        private Transform[] districts;
        private Transform[] labels;
        private Transform marker;
        private Camera cam;
        private RenderTexture rt;
        private bool open;
        private bool walking;
        private float orbitAngle = 0.65f;
        private float orbitDist = 185f;
        private float orbitHeight = 92f;
        private Vector3 walkPos = new Vector3(-40f, 2.4f, -40f);
        private float walkYaw = 0.75f;
        private int selected;
        private bool oldFog;
        private Color oldFogColor;
        private float oldFogStart, oldFogEnd;

        public const float WorldOffsetX = 5200f;
        public const float WorldOffsetZ = 5200f;

        public bool IsOpen { get { return open; } }
        public bool Walking { get { return walking; } }
        public int Selected { get { return selected; } }
        public RenderTexture Texture { get { return rt; } }

        public void Init(RouteInfo[] routeList)
        {
            routes = routeList;
            rootGo = new GameObject("Barrio3D");
            rootGo.transform.position = new Vector3(WorldOffsetX, 0f, WorldOffsetZ);
            root = rootGo.transform;

            cam = new GameObject("BarrioCamara").AddComponent<Camera>();
            cam.enabled = false;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.02f, 0.03f, 0.07f, 1f);
            cam.fieldOfView = 55f;
            cam.nearClipPlane = 0.3f;
            cam.farClipPlane = 720f;
            cam.allowHDR = false;
            cam.allowMSAA = false;
            rt = new RenderTexture(960, 540, 24, RenderTextureFormat.ARGB32);
            rt.name = "Barrio3DRT";
            rt.Create();
            cam.targetTexture = rt;

            BuildCity();
            rootGo.SetActive(false);
        }

        private void BuildCity()
        {
            int n = routes.Length;
            districts = new Transform[n];
            labels = new Transform[n];

            Material groundMat = MotorVisuals.Mat(MotorVisuals.C(0x10261c), 0f, 0.06f);
            GameObject ground = MotorVisuals.Prim(root, PrimitiveType.Cube, "Suelo", new Vector3(0f, -1.6f, 0f),
                new Vector3(440f, 2.2f, 440f), Color.white, 0f, 0.05f);
            ground.GetComponent<Renderer>().sharedMaterial = groundMat;
            MotorVisuals.Prim(root, PrimitiveType.Cube, "Rio", new Vector3(-150f, 0.05f, 0f),
                new Vector3(38f, 0.18f, 430f), MotorVisuals.C(0x1d5c7a), 0.2f, 0.72f);
            MotorVisuals.Prim(root, PrimitiveType.Cube, "AvenidaPrincipal", new Vector3(0f, 0.03f, 0f),
                new Vector3(18f, 0.12f, 340f), MotorVisuals.C(0x2b3038), 0f, 0.25f);
            MotorVisuals.Prim(root, PrimitiveType.Cube, "AvenidaCruzada", new Vector3(0f, 0.04f, 0f),
                new Vector3(300f, 0.12f, 14f), MotorVisuals.C(0x2b3038), 0f, 0.25f);
            MotorVisuals.Prim(root, PrimitiveType.Cylinder, "Plaza", new Vector3(0f, 0.12f, 0f),
                new Vector3(34f, 0.16f, 34f), MotorVisuals.C(0x3c4a52), 0f, 0.3f);
            MotorVisuals.Prim(root, PrimitiveType.Cube, "Monumento", new Vector3(0f, 6.5f, 0f),
                new Vector3(3.4f, 13f, 3.4f), MotorVisuals.C(0xffd23f), 0.35f, 0.6f);

            for (int i = 0; i < n; i++)
            {
                RouteInfo r = routes[i];
                float ang = (i / (float)n) * Mathf.PI * 2f + 0.35f;
                float radius = (i % 2 == 0) ? 92f : 126f;
                Vector3 c = new Vector3(Mathf.Cos(ang) * radius, 0f, Mathf.Sin(ang) * radius);
                GameObject d = new GameObject("Barrio_" + r.id);
                d.transform.SetParent(root, false);
                d.transform.localPosition = c;
                districts[i] = d.transform;

                int baseCol = r.cityPalette != null && r.cityPalette.Length > 0 ? r.cityPalette[0] : r.road;
                int accent = r.weather == "rain" ? 0x38bdf8 : (r.night ? 0x9a5cff : (r.weather == "sunset" ? 0xff8a4c : 0xffd23f));
                MotorVisuals.Prim(d.transform, PrimitiveType.Cylinder, "Base", new Vector3(0f, 0.25f, 0f),
                    new Vector3(34f, 0.35f, 34f), MotorVisuals.C(baseCol), 0.05f, 0.25f);
                MotorVisuals.Prim(d.transform, PrimitiveType.Cylinder, "AroNeon", new Vector3(0f, 0.52f, 0f),
                    new Vector3(36f, 0.08f, 36f), MotorVisuals.C(accent), 0.1f, 0.65f);
                float hFactor = Mathf.Clamp01(r.length / 55000f);
                int buildings = 5 + (i % 3);
                for (int b = 0; b < buildings; b++)
                {
                    float a = (b / (float)buildings) * Mathf.PI * 2f + i * 0.7f;
                    float rr = 6f + MotorMath.Hash(i * 37 + b * 11) * 9f;
                    float h = 7f + (8f + hFactor * 34f) * (0.45f + MotorMath.Hash(i * 53 + b * 17) * 0.8f);
                    float w = 4.5f + MotorMath.Hash(i * 19 + b * 7) * 5f;
                    int towerCol = r.cityPalette != null && r.cityPalette.Length > 1
                        ? r.cityPalette[1 + (b % (r.cityPalette.Length - 1))]
                        : ((baseCol ^ (b * 0x1b8735)) | 0x202020);
                    Vector3 bp = new Vector3(Mathf.Cos(a) * rr, 0.5f + h * 0.5f, Mathf.Sin(a) * rr);
                    MotorVisuals.Prim(d.transform, PrimitiveType.Cube, "Torre", bp, new Vector3(w, h, w), MotorVisuals.C(towerCol), 0.05f, 0.28f);
                    if (r.night || r.weather == "rain")
                        MotorVisuals.Prim(d.transform, PrimitiveType.Cube, "Ventana", bp + new Vector3(0f, h * 0.18f, w * 0.51f),
                            new Vector3(w * 0.6f, 0.8f, 0.08f), MotorVisuals.C(0xffe28a), 0f, 0.7f);
                }
                if (r.scenery == "country" || r.scenery == "river")
                {
                    for (int t = 0; t < 3; t++)
                    {
                        float a = t * 2.1f + i;
                        Vector3 tp = new Vector3(Mathf.Cos(a) * 17f, 0.5f, Mathf.Sin(a) * 17f);
                        MotorVisuals.Prim(d.transform, PrimitiveType.Cube, "Tronco", tp + new Vector3(0f, 1.6f, 0f),
                            new Vector3(0.6f, 3.2f, 0.6f), MotorVisuals.C(0x6b4a2f), 0f, 0.15f);
                        MotorVisuals.Prim(d.transform, PrimitiveType.Sphere, "Copa", tp + new Vector3(0f, 4.1f, 0f),
                            new Vector3(5f, 4.4f, 5f), MotorVisuals.C(r.leafColor), 0f, 0.15f);
                    }
                }
                if (r.scenery == "mountain")
                {
                    MotorVisuals.Prim(d.transform, PrimitiveType.Sphere, "Cerro", new Vector3(0f, 1.5f, -24f),
                        new Vector3(28f, 20f + hFactor * 14f, 28f), MotorVisuals.C(r.mountainColor), 0f, 0.1f);
                }
                if (r.rain)
                {
                    Material puddle = MotorVisuals.Mat(MotorVisuals.C(0x7fb5d8), 0.15f, 0.85f);
                    GameObject pd = MotorVisuals.Prim(d.transform, PrimitiveType.Cylinder, "Charco", new Vector3(-8f, 0.5f, 8f),
                        new Vector3(9f, 0.05f, 6f), Color.white, 0f, 0.8f);
                    pd.GetComponent<Renderer>().sharedMaterial = puddle;
                }

                // Etiqueta 3D con el nombre del barrio
                GameObject label = new GameObject("Label");
                label.transform.SetParent(root, false);
                label.transform.localPosition = c + new Vector3(0f, 36f, 0f);
                TextMesh tm = label.AddComponent<TextMesh>();
                tm.text = r.name;
                tm.fontSize = 56;
                tm.characterSize = 1.05f;
                tm.anchor = TextAnchor.MiddleCenter;
                tm.alignment = TextAlignment.Center;
                tm.color = Color.white;
                try { tm.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf"); } catch (System.Exception) { }
                labels[i] = label.transform;

                // Camino desde la plaza al barrio
                Vector3 mid = c * 0.5f;
                float len = c.magnitude - 24f;
                float pathAng = Mathf.Atan2(c.x, c.z) * Mathf.Rad2Deg;
                MotorVisuals.Prim(root, PrimitiveType.Cube, "Via_" + r.id, new Vector3(mid.x, 0.06f, mid.z),
                    new Vector3(7f, 0.1f, Mathf.Max(8f, len)), MotorVisuals.C(0x30363f), 0f, 0.22f).transform.localRotation =
                    Quaternion.Euler(0f, pathAng, 0f);
            }

            GameObject mk = MotorVisuals.Prim(root, PrimitiveType.Cylinder, "Seleccion", new Vector3(0f, 2f, 0f),
                new Vector3(40f, 0.25f, 40f), MotorVisuals.C(0xffd23f), 0.2f, 0.7f);
            marker = mk.transform;
            marker.gameObject.SetActive(false);
        }

        public void Open(int routeIndex)
        {
            if (rootGo == null) return;
            open = true;
            walking = false;
            oldFog = RenderSettings.fog;
            oldFogColor = RenderSettings.fogColor;
            oldFogStart = RenderSettings.fogStartDistance;
            oldFogEnd = RenderSettings.fogEndDistance;
            RenderSettings.fog = false;
            rootGo.SetActive(true);
            cam.enabled = true;
            SetSelected(routeIndex);
            UpdateCamera();
        }

        public void Close()
        {
            if (!open) return;
            open = false;
            if (rootGo != null) rootGo.SetActive(false);
            if (cam != null) cam.enabled = false;
            RenderSettings.fog = oldFog;
            RenderSettings.fogColor = oldFogColor;
            RenderSettings.fogStartDistance = oldFogStart;
            RenderSettings.fogEndDistance = oldFogEnd;
        }

        public void ToggleWalk()
        {
            walking = !walking;
            if (walking)
            {
                walkPos = new Vector3(-36f, 2.4f, -36f);
                walkYaw = 0.78f;
            }
            UpdateCamera();
        }

        public void SetSelected(int index)
        {
            if (districts == null || districts.Length == 0) return;
            selected = Mathf.Clamp(index, 0, districts.Length - 1);
            if (marker != null && districts[selected] != null)
            {
                marker.gameObject.SetActive(true);
                marker.localPosition = districts[selected].localPosition + new Vector3(0f, 1.6f, 0f);
            }
        }

        public void Update(float dt)
        {
            if (!open || cam == null) return;
            float d = Mathf.Min(dt, 0.05f);
            if (walking)
            {
                float turn = 0f, fwd = 0f, strafe = 0f;
                if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) strafe -= 1f;
                if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) strafe += 1f;
                if (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow)) fwd += 1f;
                if (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow)) fwd -= 1f;
                if (Input.GetKey(KeyCode.Q)) turn -= 1f;
                if (Input.GetKey(KeyCode.E)) turn += 1f;
                float speed = (Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift)) ? 62f : 30f;
                walkYaw += turn * 1.9f * d;
                Vector3 f = new Vector3(Mathf.Sin(walkYaw), 0f, Mathf.Cos(walkYaw));
                Vector3 right = new Vector3(Mathf.Cos(walkYaw), 0f, -Mathf.Sin(walkYaw));
                walkPos += (f * fwd + right * strafe) * speed * d;
                walkPos.x = Mathf.Clamp(walkPos.x, -185f, 185f);
                walkPos.z = Mathf.Clamp(walkPos.z, -185f, 185f);
                walkPos.y = 2.4f;
            }
            else
            {
                if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) orbitAngle -= 1.1f * d;
                if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) orbitAngle += 1.1f * d;
                if (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow)) orbitDist = Mathf.Max(70f, orbitDist - 55f * d);
                if (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow)) orbitDist = Mathf.Min(250f, orbitDist + 55f * d);
                try
                {
                    float scroll = Input.GetAxis("Mouse ScrollWheel");
                    if (Mathf.Abs(scroll) > 0.001f) orbitDist = Mathf.Clamp(orbitDist - scroll * 70f, 70f, 250f);
                }
                catch (System.Exception) { }
                orbitAngle += d * 0.06f;
                orbitHeight = 34f + orbitDist * 0.31f;
            }
            UpdateCamera();
        }

        private void UpdateCamera()
        {
            if (cam == null || root == null) return;
            if (walking)
            {
                Vector3 wp = root.position + walkPos;
                cam.transform.position = wp;
                cam.transform.rotation = Quaternion.LookRotation(new Vector3(Mathf.Sin(walkYaw), 0f, Mathf.Cos(walkYaw)));
                cam.fieldOfView = 62f;
            }
            else
            {
                Vector3 off = new Vector3(Mathf.Sin(orbitAngle) * orbitDist, orbitHeight, Mathf.Cos(orbitAngle) * orbitDist);
                cam.transform.position = root.position + off;
                cam.transform.LookAt(root.position + new Vector3(0f, 8f, 0f));
                cam.fieldOfView = 55f;
            }
            if (labels != null)
            {
                for (int i = 0; i < labels.Length; i++)
                {
                    if (labels[i] == null) continue;
                    Vector3 dir = labels[i].position - cam.transform.position;
                    if (dir.sqrMagnitude > 0.01f)
                        labels[i].rotation = Quaternion.LookRotation(dir);
                }
            }
        }

        public void Dispose()
        {
            Close();
            if (rt != null) { rt.Release(); Object.Destroy(rt); rt = null; }
            if (rootGo != null) { Object.Destroy(rootGo); rootGo = null; }
            if (cam != null) { Object.Destroy(cam.gameObject); cam = null; }
        }
    }
}
