using System.Collections.Generic;
using UnityEngine;

namespace MotorTolo
{
    // Mundo procedural reciclado: carretera, lineas, terreno y decoracion por
    // paisaje (ciudad, campo, montana, rio, noche, fiesta). Se construye una
    // sola vez por ruta y se reciclan los tramos alrededor de los jugadores,
    // igual que la optimizacion de la version web (sin assets externos).
    public class MotorWorld
    {
        private class Tile
        {
            public GameObject go;
            public Transform decor;
            public float s;
            public int idx;
        }

        private readonly List<Tile> tiles = new List<Tile>();
        private GameObject root;
        private RouteInfo route;
        private const float TileLen = 110f;
        private const int TileCount = 44;
        private const float Span = TileLen * TileCount;
        private float maxS;
        private Material roadMat, lineMat, edgeMat, shoulderMat, groundMat;
        private Transform finishRoot;
        private bool finishBuilt;
        private LineRenderer rainLines;
        private const int RainCount = 96;
        private readonly Vector3[] rainPoints = new Vector3[RainCount * 2];
        private readonly float[] rainRelX = new float[RainCount];
        private readonly float[] rainS = new float[RainCount];
        private readonly float[] rainY = new float[RainCount];
        private readonly float[] rainSpeed = new float[RainCount];
        private readonly float[] rainLen = new float[RainCount];

        public float RoadHalf
        {
            get { return route != null ? route.roadHalf : 8f; }
        }

        public void Build(RouteInfo r, Transform parent)
        {
            Cleanup();
            route = r;
            root = new GameObject("MotorWorld");
            if (parent != null) root.transform.SetParent(parent, false);
            root.transform.position = Vector3.zero;

            roadMat = MotorVisuals.Mat(MotorVisuals.C(r.road), 0f, r.rain ? 0.62f : 0.28f);
            lineMat = MotorVisuals.Mat(MotorVisuals.C(0xffd23f), 0f, 0.3f);
            edgeMat = MotorVisuals.Mat(MotorVisuals.C(0xf2f4f8), 0f, 0.25f);
            shoulderMat = MotorVisuals.Mat(MotorVisuals.C(r.shoulder), 0f, 0.15f);
            groundMat = MotorVisuals.Mat(MotorVisuals.C(r.ground), 0f, 0.12f);

            maxS = -TileLen * 2f + TileLen * (TileCount - 1);
            for (int i = 0; i < TileCount; i++)
            {
                Tile t = new Tile();
                t.idx = i;
                t.s = -TileLen * 2f + i * TileLen;
                t.go = new GameObject("Tramo_" + i);
                t.go.transform.SetParent(root.transform, false);
                BuildTile(t);
                tiles.Add(t);
                PlaceTile(t);
            }
            BuildFinishGate();
            BuildRain();
            ApplyRouteAtmosphere();
        }

        public void Cleanup()
        {
            if (root != null)
            {
                Object.Destroy(root);
                root = null;
            }
            tiles.Clear();
            finishRoot = null;
            finishBuilt = false;
            rainLines = null;
            route = null;
        }

        private void BuildRain()
        {
            rainLines = null;
            if (route == null || !route.rain) return;
            GameObject go = new GameObject("Lluvia");
            go.transform.SetParent(root.transform, false);
            rainLines = go.AddComponent<LineRenderer>();
            rainLines.positionCount = RainCount * 2;
            rainLines.useWorldSpace = true;
            rainLines.startWidth = 0.035f;
            rainLines.endWidth = 0.025f;
            rainLines.startColor = new Color(0.72f, 0.86f, 1f, 0.42f);
            rainLines.endColor = new Color(0.72f, 0.86f, 1f, 0.12f);
            rainLines.sharedMaterial = MotorVisuals.Mat(MotorVisuals.C(0xaecbff), 0f, 0.1f);
            rainLines.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            rainLines.receiveShadows = false;
            rainLines.numCapVertices = 0;
            rainLines.numCornerVertices = 0;
            for (int i = 0; i < RainCount; i++)
            {
                rainRelX[i] = Random.Range(-30f, 30f);
                rainS[i] = Random.Range(-10f, 105f);
                rainY[i] = Random.Range(2f, 20f);
                rainSpeed[i] = Random.Range(24f, 36f);
                rainLen[i] = Random.Range(0.7f, 1.4f);
            }
        }

        public void UpdateWeather(float dt, float focusDistance)
        {
            if (rainLines == null || route == null || !route.rain) return;
            float d = Mathf.Min(dt, 0.05f);
            for (int i = 0; i < RainCount; i++)
            {
                rainY[i] -= rainSpeed[i] * d;
                rainRelX[i] -= 3.2f * d;
                if (rainY[i] < 0f || rainS[i] < focusDistance - 18f || rainS[i] > focusDistance + 125f)
                {
                    rainY[i] = Random.Range(12f, 21f);
                    rainS[i] = focusDistance + Random.Range(15f, 110f);
                    rainRelX[i] = Random.Range(-30f, 30f);
                }
                float s = rainS[i];
                float x = MotorMath.RoadCenter(route, s) + rainRelX[i];
                int a = i * 2;
                rainPoints[a].Set(x, rainY[i], -s);
                rainPoints[a + 1].Set(x + 0.14f, rainY[i] - rainLen[i], -s + 0.18f);
            }
            rainLines.SetPositions(rainPoints);
        }

        private void BuildTile(Tile t)
        {
            Transform tr = t.go.transform;
            float w = route.roadHalf * 2f;
            // Asfalto
            MotorVisuals.Prim(tr, PrimitiveType.Cube, "Asfalto", new Vector3(0f, -0.04f, 0f),
                new Vector3(w, 0.08f, TileLen + 0.4f), Color.white).GetComponent<Renderer>().sharedMaterial = roadMat;
            // Linea central amarilla y bordes blancos
            GameObject l1 = MotorVisuals.Prim(tr, PrimitiveType.Cube, "LineaA", new Vector3(0f, 0.012f, 0f),
                new Vector3(0.16f, 0.012f, TileLen), Color.white);
            l1.GetComponent<Renderer>().sharedMaterial = lineMat;
            for (int side = -1; side <= 1; side += 2)
            {
                GameObject edge = MotorVisuals.Prim(tr, PrimitiveType.Cube, "Borde", new Vector3(side * (route.roadHalf - 0.45f), 0.012f, 0f),
                    new Vector3(0.12f, 0.012f, TileLen), Color.white);
                edge.GetComponent<Renderer>().sharedMaterial = edgeMat;
                GameObject sh = MotorVisuals.Prim(tr, PrimitiveType.Cube, "Hombro", new Vector3(side * (route.roadHalf + 2.2f), -0.05f, 0f),
                    new Vector3(4.4f, 0.1f, TileLen + 0.2f), Color.white);
                sh.GetComponent<Renderer>().sharedMaterial = shoulderMat;
            }
            // Terreno ancho a cada lado (una sola pieza por tramo)
            GameObject g = MotorVisuals.Prim(tr, PrimitiveType.Cube, "Terreno", new Vector3(0f, -0.3f, 0f),
                new Vector3(220f, 0.5f, TileLen + 1f), Color.white, 0f, 0.08f);
            g.GetComponent<Renderer>().sharedMaterial = groundMat;
            if (route.rain)
            {
                Material charcoMat = MotorVisuals.Mat(MotorVisuals.C(0x7fb5d8), 0.15f, 0.88f);
                for (int s = -1; s <= 1; s += 2)
                {
                    GameObject ch = MotorVisuals.Prim(tr, PrimitiveType.Cylinder, "Charco",
                        new Vector3(s * (route.roadHalf * 0.45f), 0.008f, s * (12f + t.idx % 3 * 18f)),
                        new Vector3(3.6f, 0.012f, 2.3f), Color.white, 0f, 0.8f);
                    ch.GetComponent<Renderer>().sharedMaterial = charcoMat;
                }
            }

            // Decoracion lateral: se reutiliza y varía por posicion
            GameObject decor = new GameObject("Decor");
            decor.transform.SetParent(tr, false);
            t.decor = decor.transform;
            BuildDecor(t);
        }

        private void BuildDecor(Tile t)
        {
            Transform d = t.decor;
            string sc = route.scenery;
            int palette = route.cityPalette != null && route.cityPalette.Length > 0 ? route.cityPalette.Length : 0;
            for (int side = -1; side <= 1; side += 2)
            {
                float h = 0.31f + 0.17f * side;
                float bx = side * (route.roadHalf + 11f + 5f * Mathf.Abs(Mathf.Sin(t.idx * 1.7f + h * 9f)));
                float bz = (MotorMath.Hash(t.idx * 31 + (side > 0 ? 7 : 3)) - 0.5f) * 50f;
                int colHex;
                if (palette > 0)
                    colHex = route.cityPalette[(t.idx + (side > 0 ? 1 : 0)) % palette];
                else
                    colHex = ((int)(route.leafColor) ^ (t.idx * 2654435)) | 0x203020;

                if (sc == "city" || sc == "night" || (sc == "festival" && (t.idx & 1) == 0))
                {
                    float bh = 7f + MotorMath.Hash(t.idx * 13 + (side > 0 ? 5 : 2)) * 18f;
                    float bw = 5f + MotorMath.Hash(t.idx * 17 + 1) * 5f;
                    GameObject b = MotorVisuals.Prim(d, PrimitiveType.Cube, "Edificio", new Vector3(bx + side * 5f, bh * 0.5f, bz),
                        new Vector3(bw, bh, bw * 1.3f), MotorVisuals.C(colHex), 0f, 0.28f);
                    // Ventanas encendidas (bloques emisivos simples)
                    int rows = Mathf.Min(4, Mathf.FloorToInt(bh / 4.5f));
                    for (int k = 0; k < rows; k++)
                    {
                        float wy = 2.2f + k * 4.0f;
                        MotorVisuals.Prim(d, PrimitiveType.Cube, "Ventana", new Vector3(bx + side * 5f - side * (bw * 0.5f + 0.03f), wy, bz),
                            new Vector3(0.08f, 1.0f, bw * 0.72f), MotorVisuals.C(route.night ? 0xffd77a : 0x9fd8ff), 0f, 0.65f);
                    }
                    if (route.night)
                    {
                        uint neon = (uint)(0xff4b42 ^ (t.idx * 104729));
                        MotorVisuals.Prim(d, PrimitiveType.Cube, "Letrero", new Vector3(bx + side * 16f, bh + 1.5f, bz),
                            new Vector3(0.3f, 1.4f, bw * 1.1f), MotorVisuals.C((int)(neon & 0xffffff)), 0f, 0.7f);
                    }
                }
                else if (sc == "mountain")
                {
                    if ((t.idx + (side > 0 ? 1 : 0)) % 2 == 0)
                    {
                        float mh = 18f + MotorMath.Hash(t.idx * 7 + 3) * 16f;
                        MotorVisuals.Prim(d, PrimitiveType.Sphere, "Montana", new Vector3(bx + side * 34f, mh * 0.15f, bz * 1.5f),
                            new Vector3(48f, mh, 52f), MotorVisuals.C(route.mountainColor), 0f, 0.1f);
                        if (route.snowCaps)
                            MotorVisuals.Prim(d, PrimitiveType.Sphere, "Nieve", new Vector3(bx + side * 34f, mh * 0.62f, bz * 1.5f),
                                new Vector3(20f, mh * 0.35f, 22f), MotorVisuals.C(0xf4f8ff), 0f, 0.35f);
                    }
                    else
                    {
                        BuildTree(d, new Vector3(bx + side * 6f, 0f, bz), 1.1f + MotorMath.Hash(t.idx * 11) * 0.5f);
                    }
                }
                else if (sc == "river")
                {
                    MotorVisuals.Prim(d, PrimitiveType.Cube, "Rio", new Vector3(side * (route.roadHalf + 26f), -0.08f, bz),
                        new Vector3(20f, 0.12f, 34f), MotorVisuals.C(route.weather == "rain" ? 0x3c6d8e : 0x3fa9d8), 0.15f, 0.72f);
                    BuildTree(d, new Vector3(bx + side * 5f, 0f, bz), 1.2f + MotorMath.Hash(t.idx * 5) * 0.6f);
                }
                else if (sc == "country")
                {
                    BuildTree(d, new Vector3(bx + side * 7f, 0f, bz), 1.2f + MotorMath.Hash(t.idx * 3) * 0.7f);
                    if ((t.idx & 3) == 0)
                        MotorVisuals.Prim(d, PrimitiveType.Cube, "Cerca", new Vector3(side * (route.roadHalf + 4.2f), 0.6f, bz * 0.4f),
                            new Vector3(0.12f, 1.1f, 8f), MotorVisuals.C(0x8a6a44), 0f, 0.15f);
                }
                else // festival / guatarilla
                {
                    BuildTree(d, new Vector3(bx + side * 7f, 0f, bz), 1.0f + MotorMath.Hash(t.idx * 9) * 0.4f);
                    Color flag = MotorVisuals.C(route.cityPalette != null && route.cityPalette.Length > 0
                        ? route.cityPalette[t.idx % route.cityPalette.Length]
                        : (0xff4b42 ^ (t.idx * 31)));
                    MotorVisuals.Prim(d, PrimitiveType.Cube, "Banderin", new Vector3(bx + side * 2f, 4.2f, bz),
                        new Vector3(0.1f, 1.2f, 1.8f), flag, 0f, 0.4f);
                }

                // Poste reflector cada dos tramos
                if ((t.idx & 1) == 0)
                {
                    MotorVisuals.Prim(d, PrimitiveType.Cube, "Poste", new Vector3(side * (route.roadHalf + 1.3f), 1.4f, 0f),
                        new Vector3(0.12f, 2.8f, 0.12f), MotorVisuals.C(0x2b3038), 0.4f, 0.45f);
                    MotorVisuals.Prim(d, PrimitiveType.Cube, "Reflector", new Vector3(side * (route.roadHalf + 1.3f), 2.68f, 0f),
                        new Vector3(0.2f, 0.2f, 0.2f), MotorVisuals.C(0xffd23f), 0f, 0.65f);
                }
            }
        }

        private void BuildTree(Transform parent, Vector3 pos, float scale)
        {
            MotorVisuals.Prim(parent, PrimitiveType.Cube, "Tronco", pos + new Vector3(0f, 1.2f * scale, 0f),
                new Vector3(0.34f * scale, 2.4f * scale, 0.34f * scale), MotorVisuals.C(0x6b4a2f), 0f, 0.15f);
            MotorVisuals.Prim(parent, PrimitiveType.Sphere, "Copa", pos + new Vector3(0f, 3.1f * scale, 0f),
                new Vector3(2.6f * scale, 2.4f * scale, 2.6f * scale), MotorVisuals.C(route.leafColor), 0f, 0.15f);
        }

        private void BuildFinishGate()
        {
            finishRoot = new GameObject("Meta").transform;
            finishRoot.SetParent(root.transform, false);
            float s = route.length + 4f;
            float c = MotorMath.RoadCenter(route, s);
            finishRoot.position = new Vector3(c, 0f, -s);
            finishRoot.rotation = Quaternion.Euler(0f, MotorMath.RoadYawDeg(route, s), 0f);
            float w = route.roadHalf;
            for (int side = -1; side <= 1; side += 2)
            {
                MotorVisuals.Prim(finishRoot, PrimitiveType.Cube, "PosteMeta", new Vector3(side * (w + 0.5f), 3.2f, 0f),
                    new Vector3(0.5f, 6.4f, 0.5f), MotorVisuals.C(0xffd23f), 0.35f, 0.55f);
            }
            MotorVisuals.Prim(finishRoot, PrimitiveType.Cube, "DintelMeta", new Vector3(0f, 6.3f, 0f),
                new Vector3((w + 1f) * 2f, 0.9f, 0.6f), MotorVisuals.C(0x1b2233), 0.25f, 0.5f);
            MotorVisuals.Prim(finishRoot, PrimitiveType.Cube, "Checkers", new Vector3(0f, 5.62f, 0f),
                new Vector3((w + 0.4f) * 2f, 0.46f, 0.66f), MotorVisuals.C(0xf5f7fb), 0f, 0.35f);
            finishBuilt = true;
        }

        private void ApplyRouteAtmosphere()
        {
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = MotorVisuals.C(route.fog);
            RenderSettings.fogStartDistance = route.fogNear;
            RenderSettings.fogEndDistance = route.fogFar;
            RenderSettings.ambientLight = route.night
                ? MotorVisuals.C(0x55607a) * 0.85f
                : MotorVisuals.C(route.night ? 0x506078 : 0xb8c4d6) * 0.82f;
        }

        public void SetCameraBackground(Camera cam)
        {
            if (cam == null || route == null) return;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = MotorVisuals.C(route.skyBottom);
        }

        private void PlaceTile(Tile t)
        {
            float s = t.s + TileLen * 0.5f;
            float c = MotorMath.RoadCenter(route, s);
            float yaw = MotorMath.RoadYawDeg(route, s);
            t.go.transform.position = new Vector3(c, 0f, -s);
            t.go.transform.rotation = Quaternion.Euler(0f, yaw, 0f);
            // Variacion barata de decoracion al reciclar (mueve un poco y varia escala)
            if (t.decor != null)
            {
                float h = MotorMath.Hash(t.idx * 97 + Mathf.RoundToInt(t.s * 0.01f));
                t.decor.localPosition = new Vector3((h - 0.5f) * 2.4f, 0f, (MotorMath.Hash(t.idx * 53 + 7) - 0.5f) * 14f);
                float sc = 0.85f + MotorMath.Hash(t.idx * 29 + 3) * 0.45f;
                t.decor.localScale = new Vector3(sc, 0.9f + h * 0.35f, sc);
            }
        }

        // Activa solo los tramos que pueden verse con la niebla/camara
        // (menos GameObjects activos, menos culling y menos updates de escena).
        private void ApplyVisibility(float focusDistance, float minDistance)
        {
            float viewBack = Mathf.Min(focusDistance, minDistance) - 360f;
            float viewFront = focusDistance + 900f;
            for (int i = 0; i < tiles.Count; i++)
            {
                Tile t = tiles[i];
                bool visible = t.s + TileLen >= viewBack && t.s <= viewFront;
                if (t.go != null && t.go.activeSelf != visible) t.go.SetActive(visible);
            }
        }

        // Devuelve los tramos al inicio de la ruta (menu / revancha).
        public void ResetToStart()
        {
            if (route == null) return;
            maxS = -TileLen * 2f + TileLen * (TileCount - 1);
            for (int i = 0; i < tiles.Count; i++)
            {
                Tile t = tiles[i];
                t.s = -TileLen * 2f + i * TileLen;
                t.idx = i;
                PlaceTile(t);
            }
            if (finishRoot != null) finishRoot.gameObject.SetActive(false);
            ApplyVisibility(0f, 0f);
        }

        // Recicla los tramos que quedan atras del jugador mas retrasado.
        public void Update(float focusDistance, float minDistance)
        {
            if (route == null) return;
            float behind = Mathf.Min(focusDistance, minDistance) - 260f;
            for (int i = 0; i < tiles.Count; i++)
            {
                Tile t = tiles[i];
                if (t.s + TileLen < behind)
                {
                    t.s += Span;
                    maxS = Mathf.Max(maxS, t.s);
                    t.idx++;
                    PlaceTile(t);
                }
            }
            ApplyVisibility(focusDistance, minDistance);
            if (finishRoot != null)
            {
                // La meta solo se muestra cuando la carrera esta cerca del final.
                bool near = focusDistance > route.length - 1800f;
                if (finishRoot.gameObject.activeSelf != near) finishRoot.gameObject.SetActive(near);
            }
        }

        public void SetFinishVisible(bool visible)
        {
            if (finishRoot != null && finishRoot.gameObject.activeSelf != visible)
                finishRoot.gameObject.SetActive(visible);
        }
    }
}
