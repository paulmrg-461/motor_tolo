using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace MotorTolo
{
    public class MotorBikeVisual
    {
        public Transform root;
        public Transform model;
        public Transform frontWheel;
        public Transform rearWheel;
        public Transform handlebars;
        public Transform riderRoot;
        public Transform torso;
        public Transform head;
        public Transform armL;
        public Transform armR;
        public Transform legL;
        public Transform legR;
        public Transform heldWeapon;
        public Transform neonDisc;
        public Transform shadow;
        public Transform copLightA;
        public Transform copLightB;
        public Renderer heldRenderer;
        public Color bikeColor;
        public Color accentColor;
    }

    // Primitivas procedurales compartidas (mallas y materiales cacheados, sin
    // colliders, sin shadow maps y con GPU instancing). Mismo enfoque que la
    // version Unity de TOLO CALLEJERO 3D.
    public static class MotorVisuals
    {
        private struct MatKey : System.IEquatable<MatKey>
        {
            public Color32 color;
            public int metallic;
            public int smoothness;
            public bool Equals(MatKey o)
            {
                return color.r == o.color.r && color.g == o.color.g && color.b == o.color.b && color.a == o.color.a &&
                       metallic == o.metallic && smoothness == o.smoothness;
            }
            public override bool Equals(object obj) { return obj is MatKey && Equals((MatKey)obj); }
            public override int GetHashCode()
            {
                unchecked
                {
                    int h = color.r;
                    h = h * 31 + color.g;
                    h = h * 31 + color.b;
                    h = h * 31 + color.a;
                    h = h * 31 + metallic;
                    h = h * 31 + smoothness;
                    return h;
                }
            }
        }

        private static readonly Dictionary<MatKey, Material> matCache = new Dictionary<MatKey, Material>();
        private static readonly Dictionary<PrimitiveType, Mesh> meshCache = new Dictionary<PrimitiveType, Mesh>();
        private static Shader shader;

        public static Color C(int hex)
        {
            return new Color(((hex >> 16) & 255) / 255f, ((hex >> 8) & 255) / 255f, (hex & 255) / 255f, 1f);
        }

        public static Material Mat(Color color, float metallic = 0f, float smoothness = 0.32f)
        {
            MatKey key = new MatKey();
            key.color = color;
            key.metallic = Mathf.RoundToInt(metallic * 100f);
            key.smoothness = Mathf.RoundToInt(smoothness * 100f);
            Material m;
            if (matCache.TryGetValue(key, out m) && m != null) return m;
            if (shader == null)
            {
                shader = Shader.Find("Motor/Lit");
                if (shader == null) shader = Shader.Find("Standard");
                if (shader == null) shader = Shader.Find("Legacy Shaders/Diffuse");
                if (shader == null) shader = Shader.Find("Sprites/Default");
            }
            if (shader == null) shader = Shader.Find("Sprites/Default");
            m = new Material(shader);
            m.name = "Motor_" + key.metallic + "_" + key.smoothness;
            m.enableInstancing = true;
            Color32 q = key.color;
            Color c = q;
            if (m.HasProperty("_Color")) m.SetColor("_Color", c);
            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", c);
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", key.metallic * 0.01f);
            if (m.HasProperty("_Glossiness")) m.SetFloat("_Glossiness", key.smoothness * 0.01f);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", key.smoothness * 0.01f);
            matCache[key] = m;
            return m;
        }

        private static Mesh MeshOf(PrimitiveType type)
        {
            Mesh m;
            if (meshCache.TryGetValue(type, out m) && m != null) return m;
            GameObject tmp = GameObject.CreatePrimitive(type);
            MeshFilter mf = tmp.GetComponent<MeshFilter>();
            m = mf != null ? mf.sharedMesh : null;
            tmp.SetActive(false);
            Object.Destroy(tmp);
            meshCache[type] = m;
            return m;
        }

        public static GameObject Prim(Transform parent, PrimitiveType type, string name, Vector3 pos, Vector3 scale, Color color, float metallic = 0f, float smoothness = 0.32f)
        {
            GameObject go = new GameObject(name);
            if (parent != null) go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            MeshFilter mf = go.AddComponent<MeshFilter>();
            mf.sharedMesh = MeshOf(type);
            MeshRenderer mr = go.AddComponent<MeshRenderer>();
            mr.sharedMaterial = Mat(color, metallic, smoothness);
            mr.shadowCastingMode = ShadowCastingMode.Off;
            mr.receiveShadows = true;
            return go;
        }

        public static long WeaponColor(string id)
        {
            switch (id)
            {
                case "palo": return 0xc98b4b;
                case "cadena": return 0xb9c3d1;
                case "martillo": return 0xffb347;
                case "casco": return 0x9be564;
                case "chancla": return 0x38e8ff;
                case "pepino": return 0x4caf50;
                case "bocina": return 0xffd23f;
                case "pavo": return 0xd4924a;
                case "extintor": return 0xff5b4a;
                case "silla": return 0xff8a3d;
                case "taser": return 0xffe14a;
                case "mortadela": return 0xff8fa3;
                case "ladrillo": return 0xc0543a;
                case "pescado": return 0x8fb8d8;
                case "sarten": return 0xc9d1dc;
                case "manguera": return 0x38d18a;
                case "rastrillo": return 0xb07a4a;
                case "bolillo": return 0xd0a25a;
                case "globo": return 0x38bdf8;
                case "bomba": return 0x9ca3af;
                case "platano": return 0xffe14a;
                case "cruceta": return 0xb8c2d0;
            }
            return 0xffd23f;
        }

        public static MotorBikeVisual BuildBike(Transform parent, RiderInfo rider, int slot, string styleId, NeonOption neon, string bikeModel, bool cop = false)
        {
            MotorBikeVisual v = new MotorBikeVisual();
            Color bikeColor = C((int)(cop ? 0x1b2a4a : rider.bikeColor));
            Color accent = C((int)(cop ? 0x9fe7ff : rider.bikeAccent));
            Color shirt = C((int)rider.shirt);
            Color shorts = C((int)rider.shorts);
            Color skin = C((int)rider.skin);
            Color hair = C((int)rider.hair);
            v.bikeColor = bikeColor;
            v.accentColor = accent;

            float sizeScale = 1f;
            for (int i = 0; i < MotorData.RiderSizes.Length; i++)
                if (MotorData.RiderSizes[i].id == rider.size) sizeScale = MotorData.RiderSizes[i].scale;
            float bodyScale = sizeScale * MotorMath.Clamp(rider.build, 0.85f, 1.2f);
            float fat = rider.bodyType == "fat" ? 1.16f : (rider.bodyType == "thin" ? 0.88f : 1f);

            GameObject rootGo = new GameObject("Bike_" + (cop ? "COP" : rider.id));
            if (parent != null) rootGo.transform.SetParent(parent, false);
            v.root = rootGo.transform;
            GameObject modelGo = new GameObject("Model");
            modelGo.transform.SetParent(rootGo.transform, false);
            modelGo.transform.localScale = Vector3.one * bodyScale;
            v.model = modelGo.transform;
            Transform m = v.model;

            // Sombra blob (sin shadow maps reales)
            GameObject shadowGo = Prim(m, PrimitiveType.Cylinder, "Shadow", new Vector3(0f, 0.025f, 0f), new Vector3(1.5f, 0.012f, 2.5f), new Color(0f, 0f, 0f, 1f), 0f, 0.05f);
            v.shadow = shadowGo.transform;

            // Aro de neon bajo la moto
            if (neon != null && !neon.off)
            {
                GameObject ng = Prim(m, PrimitiveType.Cylinder, "Neon", new Vector3(0f, 0.035f, 0f), new Vector3(1.4f, 0.014f, 2.3f), C(neon.color), 0f, 0.4f);
                v.neonDisc = ng.transform;
            }

            // Modelo GLB original si esta disponible (cae al procedural si falta).
            string modelId = bikeModel;
            if (string.IsNullOrEmpty(modelId) || modelId == "auto") modelId = rider.bikeModel;
            if (string.IsNullOrEmpty(modelId) || modelId == "auto")
                modelId = (styleId == "cruiser" || styleId == "touring") ? "cruiser_blue" : "sport_red";
            bool glbUsed = false;
            if (!cop)
            {
                string res = "Models/bike_" + modelId;
                if (GlbLoader.Has(res))
                {
                    GlbModel glb = GlbLoader.Spawn(res, "Motor/Lit");
                    if (glb != null)
                    {
                        glb.root.transform.SetParent(m, false);
                        glb.FitAlongZ(1.9f);
                        glb.root.transform.localPosition = new Vector3(0f, 0f, 0.02f);
                        glbUsed = true;
                    }
                }
            }

            if (!glbUsed)
            {
            // Ruedas (llanta + rin + rayos simples)
            v.rearWheel = Prim(m, PrimitiveType.Cylinder, "RuedaTrasera", new Vector3(0f, 0.34f, -0.72f), new Vector3(0.68f, 0.09f, 0.68f), C(0x14161b), 0.05f, 0.25f).transform;
            v.rearWheel.localRotation = Quaternion.Euler(0f, 0f, 90f);
            Prim(v.rearWheel, PrimitiveType.Cylinder, "RinTrasero", new Vector3(0f, 1f, 0f), new Vector3(0.5f, 0.2f, 0.5f), accent, 0.5f, 0.6f);
            v.frontWheel = Prim(m, PrimitiveType.Cylinder, "RuedaDelantera", new Vector3(0f, 0.34f, 0.78f), new Vector3(0.68f, 0.09f, 0.68f), C(0x14161b), 0.05f, 0.25f).transform;
            v.frontWheel.localRotation = Quaternion.Euler(0f, 0f, 90f);
            Prim(v.frontWheel, PrimitiveType.Cylinder, "RinDelantero", new Vector3(0f, 1f, 0f), new Vector3(0.5f, 0.2f, 0.5f), accent, 0.5f, 0.6f);

            // Motoneta / tanque / asiento / cola
            string bstyle = cop ? "touring" : rider.bikeStyle;
            Color frameDark = C(0x1a1d24);
            Prim(m, PrimitiveType.Cube, "Chasis", new Vector3(0f, 0.52f, 0f), new Vector3(0.34f, 0.28f, 1.15f), frameDark, 0.3f, 0.45f);
            if (bstyle == "cruiser" || bstyle == "touring")
            {
                Prim(m, PrimitiveType.Sphere, "Tanque", new Vector3(0f, 0.76f, 0.26f), new Vector3(0.6f, 0.44f, 0.9f), bikeColor, 0.35f, 0.65f);
                Prim(m, PrimitiveType.Cube, "Asiento", new Vector3(0f, 0.82f, -0.38f), new Vector3(0.38f, 0.14f, 0.72f), C(0x221f1c), 0f, 0.25f);
                Prim(m, PrimitiveType.Cube, "Baul", new Vector3(0f, 0.86f, -0.82f), new Vector3(0.5f, 0.32f, 0.34f), accent, 0.25f, 0.5f);
            }
            else
            {
                Prim(m, PrimitiveType.Sphere, "Tanque", new Vector3(0f, 0.78f, 0.18f), new Vector3(0.54f, 0.4f, 0.96f), bikeColor, 0.45f, 0.72f);
                Prim(m, PrimitiveType.Cube, "Asiento", new Vector3(0f, 0.88f, -0.34f), new Vector3(0.32f, 0.12f, 0.62f), C(0x1b1b1f), 0f, 0.25f);
                Prim(m, PrimitiveType.Cube, "Cola", new Vector3(0f, 0.82f, -0.74f), new Vector3(0.34f, 0.24f, 0.5f), accent, 0.3f, 0.55f);
            }
            Prim(m, PrimitiveType.Cube, "Franja", new Vector3(0f, 0.88f, 0.3f), new Vector3(0.16f, 0.04f, 0.6f), accent, 0.2f, 0.5f);

            // Horquilla, manubrio, farol y escape
            Prim(m, PrimitiveType.Cube, "HorquillaL", new Vector3(-0.12f, 0.62f, 0.68f), new Vector3(0.06f, 0.62f, 0.06f), C(0x9aa0a8), 0.6f, 0.6f).transform.localRotation = Quaternion.Euler(24f, 0f, 0f);
            Prim(m, PrimitiveType.Cube, "HorquillaR", new Vector3(0.12f, 0.62f, 0.68f), new Vector3(0.06f, 0.62f, 0.06f), C(0x9aa0a8), 0.6f, 0.6f).transform.localRotation = Quaternion.Euler(24f, 0f, 0f);
            v.handlebars = Prim(m, PrimitiveType.Cylinder, "Manubrio", new Vector3(0f, 1.02f, 0.52f), new Vector3(0.07f, 0.36f, 0.07f), C(0x22252b), 0.4f, 0.5f).transform;
            v.handlebars.localRotation = Quaternion.Euler(0f, 0f, 90f);
            Prim(m, PrimitiveType.Sphere, "Farol", new Vector3(0f, 0.96f, 0.74f), new Vector3(0.28f, 0.24f, 0.2f), C(0xfff2c9), 0.1f, 0.6f);
            Prim(m, PrimitiveType.Cube, "LuzTrasera", new Vector3(0f, 0.8f, -1.0f), new Vector3(0.22f, 0.09f, 0.05f), C(0xff3b3b), 0f, 0.3f);
            Prim(m, PrimitiveType.Cylinder, "Escape", new Vector3(0.28f, 0.48f, -0.55f), new Vector3(0.12f, 0.5f, 0.12f), C(0x949ba6), 0.7f, 0.7f).transform.localRotation = Quaternion.Euler(80f, 0f, 0f);
            }

            if (cop)
            {
                v.copLightA = Prim(m, PrimitiveType.Cube, "CopLuzRoja", new Vector3(-0.26f, 1.14f, 0.42f),
                    new Vector3(0.2f, 0.14f, 0.2f), C(0xff3b3b), 0.1f, 0.7f).transform;
                v.copLightB = Prim(m, PrimitiveType.Cube, "CopLuzAzul", new Vector3(0.26f, 1.14f, 0.42f),
                    new Vector3(0.2f, 0.14f, 0.2f), C(0x38bdf8), 0.1f, 0.7f).transform;
            }

            // Piloto
            GameObject rgo = new GameObject("Rider");
            rgo.transform.SetParent(m, false);
            v.riderRoot = rgo.transform;
            v.torso = Prim(v.riderRoot, PrimitiveType.Capsule, "Torso", new Vector3(0f, 1.38f, -0.08f), new Vector3(0.46f * fat, 0.4f, 0.34f * fat), C(0xf2efe4), 0f, 0.3f).transform;
            if (!rider.camisilla) Prim(v.torso, PrimitiveType.Cube, "Camiseta", Vector3.zero, new Vector3(1f, 0.98f, 1.02f), shirt, 0f, 0.25f);
            v.head = Prim(v.riderRoot, PrimitiveType.Sphere, "Cabeza", new Vector3(0f, 1.86f, 0.02f), new Vector3(0.36f, 0.38f, 0.36f), skin, 0f, 0.4f).transform;
            Prim(v.head, PrimitiveType.Sphere, "Casco", new Vector3(0f, 0.22f, -0.02f), new Vector3(1.04f, 0.72f, 1.04f), bikeColor, 0.35f, 0.65f);
            if (rider.hairStyle == "afro" || rider.hairStyle == "long") Prim(v.head, PrimitiveType.Sphere, "Pelo", new Vector3(0f, 0.02f, -0.22f), new Vector3(0.9f, 0.82f, 0.72f), hair);
            if (rider.beard || rider.mustache) Prim(v.head, PrimitiveType.Cube, "Bigote", new Vector3(0f, -0.22f, 0.36f), new Vector3(0.42f, 0.15f, 0.16f), hair);
            if (rider.bigTeeth) Prim(v.head, PrimitiveType.Cube, "Dientes", new Vector3(0f, -0.26f, 0.46f), new Vector3(0.42f, 0.2f, 0.1f), Color.white);
            if (rider.hairStyle == "bald" && !rider.camisilla) { /* calvo */ }

            v.armL = Prim(v.riderRoot, PrimitiveType.Capsule, "BrazoL", new Vector3(-0.32f * fat, 1.5f, 0.22f), new Vector3(0.14f, 0.36f, 0.14f), skin, 0f, 0.3f).transform;
            v.armL.localRotation = Quaternion.Euler(58f, 0f, -16f);
            v.armR = Prim(v.riderRoot, PrimitiveType.Capsule, "BrazoR", new Vector3(0.32f * fat, 1.5f, 0.22f), new Vector3(0.14f, 0.36f, 0.14f), skin, 0f, 0.3f).transform;
            v.armR.localRotation = Quaternion.Euler(58f, 0f, 16f);
            v.legL = Prim(v.riderRoot, PrimitiveType.Capsule, "PiernaL", new Vector3(-0.26f * fat, 0.86f, -0.04f), new Vector3(0.16f, 0.4f, 0.16f), rider.camisilla ? shorts : C(0x232733), 0f, 0.25f).transform;
            v.legL.localRotation = Quaternion.Euler(-32f, 0f, -16f);
            v.legR = Prim(v.riderRoot, PrimitiveType.Capsule, "PiernaR", new Vector3(0.26f * fat, 0.86f, -0.04f), new Vector3(0.16f, 0.4f, 0.16f), rider.camisilla ? shorts : C(0x232733), 0f, 0.25f).transform;
            v.legR.localRotation = Quaternion.Euler(-32f, 0f, 16f);

            // Arma en la mano (oculta con punos)
            GameObject wp = Prim(v.riderRoot, PrimitiveType.Cube, "Arma", new Vector3(0.55f * fat, 1.34f, 0.34f), new Vector3(0.14f, 0.68f, 0.14f), C(0xffd23f), 0.2f, 0.45f);
            v.heldWeapon = wp.transform;
            v.heldWeapon.localRotation = Quaternion.Euler(24f, 0f, -28f);
            v.heldRenderer = wp.GetComponent<Renderer>();
            wp.SetActive(false);
            return v;
        }

        public static void SetHeldWeapon(MotorBikeVisual v, string weaponId)
        {
            if (v == null || v.heldWeapon == null) return;
            bool show = !string.IsNullOrEmpty(weaponId) && weaponId != "fists";
            v.heldWeapon.gameObject.SetActive(show);
            if (!show) return;
            if (v.heldRenderer != null) v.heldRenderer.sharedMaterial = Mat(C((int)WeaponColor(weaponId)), 0.2f, 0.45f);
            Vector3 sc = new Vector3(0.14f, 0.68f, 0.14f);
            if (weaponId == "palo" || weaponId == "bolillo" || weaponId == "martillo") sc = new Vector3(0.12f, 0.95f, 0.12f);
            else if (weaponId == "silla" || weaponId == "sarten" || weaponId == "ladrillo" || weaponId == "bocina") sc = new Vector3(0.34f, 0.34f, 0.34f);
            else if (weaponId == "cadena") sc = new Vector3(0.1f, 0.8f, 0.1f);
            else if (weaponId == "cruceta") sc = new Vector3(0.5f, 0.42f, 0.42f);
            v.heldWeapon.localScale = sc;
        }

        public static void DestroyVisual(MotorBikeVisual v)
        {
            if (v != null && v.root != null) Object.Destroy(v.root.gameObject);
        }
    }
}
