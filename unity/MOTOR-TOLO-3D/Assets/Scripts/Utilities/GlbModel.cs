using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

namespace MotorTolo
{
    // Cargador GLB 2.0 liviano y autocontenido (sin glTFast ni paquetes externos).
    // Soporta mallas estaticas, mallas con skin (huesos + pesos), materiales con
    // textura embebida y clips de animacion por keyframes (translation/rotation/scale).
    // Los modelos se guardan como TextAsset .bytes dentro de Resources/Models.
    public class GlbChannel
    {
        public string node;
        public string path;
        public string interp;
        public float[] times;
        public float[] values;
        public int stride;
    }

    public class GlbClip
    {
        public string name;
        public float duration;
        public readonly List<GlbChannel> channels = new List<GlbChannel>();
    }

    public class GlbModel
    {
        public GameObject root;
        public Transform content;
        public readonly List<GlbClip> clips = new List<GlbClip>();
        public float boundHeight;
        public Vector3 boundSize;
        public Vector3 boundCenter;

        private readonly Dictionary<string, Transform> nodesByName = new Dictionary<string, Transform>();
        private readonly List<Transform> animNodes = new List<Transform>();
        private readonly List<Vector3> basePos = new List<Vector3>();
        private readonly List<Quaternion> baseRot = new List<Quaternion>();
        private readonly List<Vector3> baseScale = new List<Vector3>();

        public void RegisterNode(Transform t)
        {
            animNodes.Add(t);
            basePos.Add(t.localPosition);
            baseRot.Add(t.localRotation);
            baseScale.Add(t.localScale);
            if (!string.IsNullOrEmpty(t.name) && !nodesByName.ContainsKey(t.name)) nodesByName[t.name] = t;
        }

        public Transform FindNode(string name)
        {
            Transform t;
            return !string.IsNullOrEmpty(name) && nodesByName.TryGetValue(name, out t) ? t : null;
        }

        public void ResetPose()
        {
            for (int i = 0; i < animNodes.Count; i++)
            {
                Transform t = animNodes[i];
                if (t == null) continue;
                t.localPosition = basePos[i];
                t.localRotation = baseRot[i];
                t.localScale = baseScale[i];
            }
        }

        public GlbClip FindClip(string name)
        {
            if (string.IsNullOrEmpty(name)) return null;
            for (int i = 0; i < clips.Count; i++)
                if (clips[i].name == name) return clips[i];
            return null;
        }

        public bool HasClip(string name)
        {
            return FindClip(name) != null;
        }

        public bool ApplyClip(string name, float time, bool loop)
        {
            GlbClip clip = FindClip(name);
            if (clip == null) return false;
            ApplyClipObject(clip, time, loop);
            return true;
        }

        public bool ApplyClipContains(string part, float time, bool loop)
        {
            if (string.IsNullOrEmpty(part)) return false;
            for (int i = 0; i < clips.Count; i++)
            {
                if (clips[i].name != null && clips[i].name.IndexOf(part, StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    ApplyClipObject(clips[i], time, loop);
                    return true;
                }
            }
            return false;
        }

        private void ApplyClipObject(GlbClip clip, float time, bool loop)
        {
            if (clip.duration > 0.0001f)
            {
                if (loop) time = time % clip.duration;
                else time = Mathf.Clamp(time, 0f, clip.duration);
            }
            ResetPose();
            for (int c = 0; c < clip.channels.Count; c++)
            {
                GlbChannel ch = clip.channels[c];
                Transform tr = FindNode(ch.node);
                if (tr == null || ch.times == null || ch.values == null || ch.times.Length == 0) continue;
                int count = ch.times.Length;
                int idx = 0;
                float f = 0f;
                if (count > 1)
                {
                    if (time <= ch.times[0]) { idx = 0; f = 0f; }
                    else if (time >= ch.times[count - 1]) { idx = count - 2; f = 1f; }
                    else
                    {
                        int lo = 0, hi = count - 1;
                        while (hi - lo > 1)
                        {
                            int mid = (lo + hi) >> 1;
                            if (ch.times[mid] <= time) lo = mid; else hi = mid;
                        }
                        idx = lo;
                        float dt = ch.times[hi] - ch.times[lo];
                        f = dt > 0.000001f ? Mathf.Clamp01((time - ch.times[lo]) / dt) : 0f;
                    }
                    if (ch.interp == "STEP") f = 0f;
                }
                int o0 = idx * ch.stride;
                int o1 = count > 1 ? Mathf.Min(count - 1, idx + 1) * ch.stride : o0;
                if (ch.path == "rotation" && ch.stride >= 4)
                {
                    Quaternion a = new Quaternion(ch.values[o0], ch.values[o0 + 1], ch.values[o0 + 2], ch.values[o0 + 3]);
                    Quaternion q = a;
                    if (f > 0.0001f)
                    {
                        Quaternion b = new Quaternion(ch.values[o1], ch.values[o1 + 1], ch.values[o1 + 2], ch.values[o1 + 3]);
                        q = Quaternion.Slerp(a, b, f);
                    }
                    if (q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w > 0.000001f) tr.localRotation = q.normalized;
                }
                else if (ch.path == "translation" && ch.stride >= 3)
                {
                    Vector3 a = new Vector3(ch.values[o0], ch.values[o0 + 1], ch.values[o0 + 2]);
                    tr.localPosition = f > 0.0001f
                        ? Vector3.Lerp(a, new Vector3(ch.values[o1], ch.values[o1 + 1], ch.values[o1 + 2]), f)
                        : a;
                }
                else if (ch.path == "scale" && ch.stride >= 3)
                {
                    Vector3 a = new Vector3(ch.values[o0], ch.values[o0 + 1], ch.values[o0 + 2]);
                    tr.localScale = f > 0.0001f
                        ? Vector3.Lerp(a, new Vector3(ch.values[o1], ch.values[o1 + 1], ch.values[o1 + 2]), f)
                        : a;
                }
            }
        }

        private Bounds GetBoundsInParent()
        {
            Renderer[] renderers = content.GetComponentsInChildren<Renderer>(true);
            Matrix4x4 toParent = content.parent != null ? content.parent.worldToLocalMatrix : Matrix4x4.identity;
            bool any = false;
            Bounds total = new Bounds();
            for (int i = 0; i < renderers.Length; i++)
            {
                Renderer r = renderers[i];
                if (r == null || !r.enabled) continue;
                Mesh mesh = null;
                SkinnedMeshRenderer smr = r as SkinnedMeshRenderer;
                if (smr != null) mesh = smr.sharedMesh;
                else
                {
                    MeshFilter mf = r.GetComponent<MeshFilter>();
                    if (mf != null) mesh = mf.sharedMesh;
                }
                if (mesh == null) continue;
                Matrix4x4 mat = toParent * r.transform.localToWorldMatrix;
                if (smr != null && smr.bones != null && smr.bones.Length > 0 && mesh.bindposes != null &&
                    mesh.boneWeights != null && mesh.boneWeights.Length == mesh.vertexCount)
                {
                    // Bounds reales en pose de bind: aplica huesos + bindposes a cada vertice.
                    Vector3[] sv = mesh.vertices;
                    BoneWeight[] bw = mesh.boneWeights;
                    Matrix4x4[] binds = mesh.bindposes;
                    Matrix4x4[] boneM = new Matrix4x4[smr.bones.Length];
                    for (int j = 0; j < smr.bones.Length; j++)
                    {
                        Transform bt = smr.bones[j];
                        boneM[j] = (bt != null && j < binds.Length) ? toParent * bt.localToWorldMatrix * binds[j] : Matrix4x4.identity;
                    }
                    for (int vi = 0; vi < sv.Length; vi++)
                    {
                        BoneWeight w = bw[vi];
                        Vector3 p = Vector3.zero;
                        if (w.weight0 > 0f && w.boneIndex0 >= 0 && w.boneIndex0 < boneM.Length) p += boneM[w.boneIndex0].MultiplyPoint3x4(sv[vi]) * w.weight0;
                        if (w.weight1 > 0f && w.boneIndex1 >= 0 && w.boneIndex1 < boneM.Length) p += boneM[w.boneIndex1].MultiplyPoint3x4(sv[vi]) * w.weight1;
                        if (w.weight2 > 0f && w.boneIndex2 >= 0 && w.boneIndex2 < boneM.Length) p += boneM[w.boneIndex2].MultiplyPoint3x4(sv[vi]) * w.weight2;
                        if (w.weight3 > 0f && w.boneIndex3 >= 0 && w.boneIndex3 < boneM.Length) p += boneM[w.boneIndex3].MultiplyPoint3x4(sv[vi]) * w.weight3;
                        if (!any) { total = new Bounds(p, Vector3.zero); any = true; }
                        else total.Encapsulate(p);
                    }
                    continue;
                }
                Bounds mb = mesh.bounds;
                Vector3 c = mb.center;
                Vector3 e = mb.extents;
                for (int k = 0; k < 8; k++)
                {
                    Vector3 corner = c + new Vector3((k & 1) == 0 ? -e.x : e.x, (k & 2) == 0 ? -e.y : e.y, (k & 4) == 0 ? -e.z : e.z);
                    Vector3 p = mat.MultiplyPoint3x4(corner);
                    if (!any) { total = new Bounds(p, Vector3.zero); any = true; }
                    else total.Encapsulate(p);
                }
            }
            if (!any) total = new Bounds(Vector3.zero, Vector3.zero);
            return total;
        }

        public void RefreshBounds()
        {
            Bounds b = GetBoundsInParent();
            boundCenter = b.center;
            boundSize = b.size;
            boundHeight = b.size.y;
        }

        // Escala y centra el modelo para que su largo horizontal sea targetLength,
        // apoyado en y=0 y con el eje largo alineado a Z (las motos miran a +Z).
        public void FitAlongZ(float targetLength)
        {
            Bounds b = GetBoundsInParent();
            if (b.size.x > b.size.z)
            {
                content.localRotation = content.localRotation * Quaternion.Euler(0f, 90f, 0f);
                b = GetBoundsInParent();
            }
            float horizontal = Mathf.Max(0.0001f, Mathf.Max(b.size.x, b.size.z));
            float scale = targetLength / horizontal;
            content.localScale = content.localScale * scale;
            b = GetBoundsInParent();
            Vector3 lp = content.localPosition;
            lp.x -= b.center.x;
            lp.y -= b.min.y;
            lp.z -= b.center.z;
            content.localPosition = lp;
            RefreshBounds();
        }

        // Escala uniforme por dimension maxima (util para aves/props sueltos).
        public void FitUniform(float maxDimension, bool footOnGround)
        {
            Bounds b = GetBoundsInParent();
            float dim = Mathf.Max(b.size.x, Mathf.Max(b.size.y, b.size.z));
            if (dim < 0.00001f) return;
            float scale = maxDimension / dim;
            content.localScale = content.localScale * scale;
            b = GetBoundsInParent();
            Vector3 lp = content.localPosition;
            lp.x -= b.center.x;
            lp.z -= b.center.z;
            lp.y -= footOnGround ? b.min.y : b.center.y;
            content.localPosition = lp;
            RefreshBounds();
        }

        // Para animales: alinea el eje largo a Z, lo apoya en el piso y, si el
        // hueso de la cabeza quedo mirando a -Z, gira 180 grados para mirar a +Z.
        public void FitAnimal(float targetLength)
        {
            FitAlongZ(targetLength);
            Transform head = FindNode("Head");
            if (head != null)
            {
                Vector3 local = content.InverseTransformPoint(head.position);
                if (local.z < 0f)
                {
                    content.localRotation = content.localRotation * Quaternion.Euler(0f, 180f, 0f);
                    Bounds b = GetBoundsInParent();
                    Vector3 lp = content.localPosition;
                    lp.x -= b.center.x;
                    lp.z -= b.center.z;
                    lp.y -= b.min.y;
                    content.localPosition = lp;
                    RefreshBounds();
                }
            }
        }

        public void Dispose()
        {
            if (root != null) UnityEngine.Object.Destroy(root);
            root = null;
            content = null;
        }
    }

    public static class GlbLoader
    {
        private static readonly Dictionary<string, GlbModel> templateCache = new Dictionary<string, GlbModel>();
        private static readonly Dictionary<string, bool> failedCache = new Dictionary<string, bool>();

        public static bool Has(string resourcePath)
        {
            if (string.IsNullOrEmpty(resourcePath)) return false;
            if (failedCache.ContainsKey(resourcePath)) return false;
            if (templateCache.ContainsKey(resourcePath)) return true;
            return Resources.Load<TextAsset>(resourcePath) != null;
        }

        // Devuelve una copia independiente del modelo cacheado (plantilla inactiva).
        public static GlbModel Spawn(string resourcePath, string shaderName = "Motor/Lit")
        {
            if (string.IsNullOrEmpty(resourcePath)) return null;
            GlbModel tpl;
            if (templateCache.TryGetValue(resourcePath, out tpl) && tpl != null && tpl.root != null)
            {
                GameObject go = UnityEngine.Object.Instantiate(tpl.root);
                go.name = tpl.root.name;
                GlbModel copy = CloneBindings(tpl, go);
                return copy;
            }
            if (failedCache.ContainsKey(resourcePath)) return null;
            GlbModel loaded = LoadResource(resourcePath, shaderName);
            if (loaded == null)
            {
                failedCache[resourcePath] = true;
                return null;
            }
            GameObject template = loaded.root;
            template.name = "GLB_" + resourcePath.Replace('/', '_');
            template.SetActive(false);
            templateCache[resourcePath] = loaded;
            GlbModel inst = CloneBindings(loaded, UnityEngine.Object.Instantiate(template));
            inst.root.name = template.name;
            inst.root.SetActive(true);
            return inst;
        }

        private static GlbModel CloneBindings(GlbModel tpl, GameObject cloneRoot)
        {
            GlbModel m = new GlbModel();
            m.root = cloneRoot;
            m.content = cloneRoot.transform.Find("Content");
            if (m.content == null) m.content = cloneRoot.transform;
            // Copia nombres de nodos del template: se reindexan por nombre en el clon.
            Transform[] all = cloneRoot.GetComponentsInChildren<Transform>(true);
            for (int i = 0; i < all.Length; i++)
            {
                Transform t = all[i];
                if (t == cloneRoot || t == m.content) continue;
                m.RegisterNode(t);
            }
            // Remapear huesos del SkinnedMeshRenderer a los transforms del clon.
            SkinnedMeshRenderer[] skinRenderers = cloneRoot.GetComponentsInChildren<SkinnedMeshRenderer>(true);
            for (int i = 0; i < skinRenderers.Length; i++)
            {
                SkinnedMeshRenderer smr = skinRenderers[i];
                if (smr.bones == null) continue;
                for (int b = 0; b < smr.bones.Length; b++)
                {
                    Transform old = smr.bones[b];
                    if (old == null) continue;
                    if (old.IsChildOf(cloneRoot.transform)) continue;
                    Transform mapped = m.FindNode(old.name);
                    if (mapped != null) smr.bones[b] = mapped;
                }
                if (smr.rootBone != null && !smr.rootBone.IsChildOf(cloneRoot.transform))
                {
                    Transform mappedRoot = m.FindNode(smr.rootBone.name);
                    if (mappedRoot != null) smr.rootBone = mappedRoot;
                }
            }
            m.clips.AddRange(tpl.clips);
            m.boundHeight = tpl.boundHeight;
            m.boundSize = tpl.boundSize;
            m.boundCenter = tpl.boundCenter;
            return m;
        }

        public static GlbModel LoadResource(string resourcePath, string shaderName = "Motor/Lit")
        {
            try
            {
                TextAsset ta = Resources.Load<TextAsset>(resourcePath);
                if (ta == null) return null;
                GlbModel m = Build(ta.bytes, shaderName);
                if (m != null) m.root.name = "GLB_" + resourcePath.Replace('/', '_');
                return m;
            }
            catch (Exception e)
            {
                Debug.LogWarning("[GlbLoader] " + resourcePath + ": " + e.Message);
                return null;
            }
        }

        // Agrega clips de animacion de otro GLB (p.ej. player_anims) a un modelo
        // existente; los canales se enlazan por nombre de hueso al aplicar el clip.
        public static bool AppendClips(string resourcePath, GlbModel target, string shaderName = "Motor/Lit")
        {
            if (target == null || string.IsNullOrEmpty(resourcePath)) return false;
            GlbModel src = LoadResource(resourcePath, shaderName);
            if (src == null) return false;
            for (int i = 0; i < src.clips.Count; i++) target.clips.Add(src.clips[i]);
            if (src.root != null) UnityEngine.Object.Destroy(src.root);
            return src.clips.Count > 0;
        }

        private static GlbModel Build(byte[] data, string shaderName)
        {
            if (data == null || data.Length < 20) return null;
            if (BitConverter.ToInt32(data, 0) != 0x46546C67) return null;
            int offset = 12;
            string json = null;
            int binOffset = 0;
            int binLength = 0;
            while (offset + 8 <= data.Length)
            {
                int chunkLen = BitConverter.ToInt32(data, offset);
                int chunkType = BitConverter.ToInt32(data, offset + 4);
                offset += 8;
                if (chunkLen < 0 || offset + chunkLen > data.Length) break;
                if (chunkType == 0x4E4F534A) json = Encoding.UTF8.GetString(data, offset, chunkLen);
                else if (chunkType == 0x004E4942) { binOffset = offset; binLength = chunkLen; }
                offset += chunkLen;
            }
            if (string.IsNullOrEmpty(json) || binLength <= 0) return null;
            Dictionary<string, object> root = MiniJson.Parse(json) as Dictionary<string, object>;
            if (root == null) return null;

            Shader shader = Shader.Find(shaderName);
            if (shader == null) shader = Shader.Find("Standard");
            if (shader == null) shader = Shader.Find("Sprites/Default");

            GlbModel model = new GlbModel();
            model.root = new GameObject("GlbModel");
            GameObject contentGo = new GameObject("Content");
            contentGo.transform.SetParent(model.root.transform, false);
            model.content = contentGo.transform;

            List<object> nodes = GetArr(root, "nodes");
            int nodeCount = nodes != null ? nodes.Count : 0;
            Transform[] nodeT = new Transform[nodeCount];
            for (int i = 0; i < nodeCount; i++)
            {
                Dictionary<string, object> nd = nodes[i] as Dictionary<string, object>;
                string nm = GetStr(nd, "name", "Node" + i);
                GameObject go = new GameObject(nm);
                go.transform.SetParent(model.content, false);
                nodeT[i] = go.transform;
                ApplyNodeTransform(nd, go.transform);
                model.RegisterNode(go.transform);
            }
            for (int i = 0; i < nodeCount; i++)
            {
                Dictionary<string, object> nd = nodes[i] as Dictionary<string, object>;
                List<object> children = GetArr(nd, "children");
                if (children == null) continue;
                for (int k = 0; k < children.Count; k++)
                {
                    int ci = ObjToInt(children[k], -1);
                    if (ci >= 0 && ci < nodeCount && nodeT[ci] != null)
                        nodeT[ci].SetParent(nodeT[i], false);
                }
            }

            Dictionary<int, Material> matCache = new Dictionary<int, Material>();
            Dictionary<int, Texture2D> texCache = new Dictionary<int, Texture2D>();
            List<object> meshes = GetArr(root, "meshes");
            List<object> skins = GetArr(root, "skins");
            List<object> materials = GetArr(root, "materials");

            for (int ni = 0; ni < nodeCount; ni++)
            {
                Dictionary<string, object> nd = nodes[ni] as Dictionary<string, object>;
                int meshIdx = GetInt(nd, "mesh", -1);
                if (meshIdx < 0 || meshes == null || meshIdx >= meshes.Count) continue;
                int skinIdx = GetInt(nd, "skin", -1);
                Dictionary<string, object> skin = skinIdx >= 0 && skins != null && skinIdx < skins.Count
                    ? skins[skinIdx] as Dictionary<string, object> : null;
                BuildNodeMeshes(model, nodeT[ni], nd, meshIdx, meshes, skin, nodeT, data, binOffset, root,
                    shader, materials, matCache, texCache);
            }

            List<object> animations = GetArr(root, "animations");
            if (animations != null)
            {
                for (int ai = 0; ai < animations.Count; ai++)
                {
                    Dictionary<string, object> an = animations[ai] as Dictionary<string, object>;
                    if (an == null) continue;
                    GlbClip clip = new GlbClip();
                    clip.name = GetStr(an, "name", "Clip" + ai);
                    List<object> channels = GetArr(an, "channels");
                    List<object> samplers = GetArr(an, "samplers");
                    if (channels != null && samplers != null)
                    {
                        for (int ci = 0; ci < channels.Count; ci++)
                        {
                            Dictionary<string, object> ch = channels[ci] as Dictionary<string, object>;
                            if (ch == null) continue;
                            int sIdx = GetInt(ch, "sampler", -1);
                            if (sIdx < 0 || sIdx >= samplers.Count) continue;
                            Dictionary<string, object> target = GetObj(ch, "target");
                            if (target == null) continue;
                            int tn = GetInt(target, "node", -1);
                            string path = GetStr(target, "path", "");
                            if (tn < 0 || tn >= nodeCount || string.IsNullOrEmpty(path)) continue;
                            Dictionary<string, object> smp = samplers[sIdx] as Dictionary<string, object>;
                            if (smp == null) continue;
                            int inAcc = GetInt(smp, "input", -1);
                            int outAcc = GetInt(smp, "output", -1);
                            int compIn, compOut;
                            float[] times = ReadFloatAccessor(root, data, binOffset, inAcc, out compIn);
                            float[] vals = ReadFloatAccessor(root, data, binOffset, outAcc, out compOut);
                            if (times == null || vals == null || times.Length == 0) continue;
                            GlbChannel gc = new GlbChannel();
                            gc.node = GetStr(ndNode(nodes, tn), "name", "");
                            gc.path = path;
                            gc.interp = GetStr(smp, "interpolation", "LINEAR");
                            gc.times = times;
                            gc.stride = compOut;
                            // Conversion de coordenadas (espejo en X) igual que nodos/mallas.
                            if (path == "translation")
                            {
                                for (int k = 0; k + 2 < vals.Length; k += 3) vals[k] = -vals[k];
                            }
                            else if (path == "rotation")
                            {
                                for (int k = 0; k + 3 < vals.Length; k += 4)
                                {
                                    vals[k + 1] = -vals[k + 1];
                                    vals[k + 2] = -vals[k + 2];
                                }
                            }
                            gc.values = vals;
                            float d = times[times.Length - 1];
                            if (d > clip.duration) clip.duration = d;
                            clip.channels.Add(gc);
                        }
                    }
                    model.clips.Add(clip);
                }
            }
            model.RefreshBounds();
            return model;
        }

        private static Dictionary<string, object> ndNode(List<object> nodes, int idx)
        {
            if (nodes == null || idx < 0 || idx >= nodes.Count) return null;
            return nodes[idx] as Dictionary<string, object>;
        }

        private static void ApplyNodeTransform(Dictionary<string, object> nd, Transform tr)
        {
            if (nd == null) return;
            float[] matrix = GetFloatArray(nd, "matrix");
            if (matrix != null && matrix.Length == 16)
            {
                Matrix4x4 m = new Matrix4x4();
                for (int c = 0; c < 4; c++)
                {
                    for (int r = 0; r < 4; r++)
                    {
                        float v = matrix[c * 4 + r];
                        float sr = r == 0 ? -1f : 1f;
                        float sc = c == 0 ? -1f : 1f;
                        m[r, c] = v * sr * sc;
                    }
                }
                tr.localPosition = new Vector3(m.m03, m.m13, m.m23);
                tr.localRotation = m.rotation;
                tr.localScale = m.lossyScale;
                return;
            }
            float[] t = GetFloatArray(nd, "translation");
            tr.localPosition = t != null && t.Length >= 3 ? new Vector3(-t[0], t[1], t[2]) : Vector3.zero;
            float[] rq = GetFloatArray(nd, "rotation");
            if (rq != null && rq.Length >= 4)
            {
                Quaternion q = new Quaternion(rq[0], -rq[1], -rq[2], rq[3]);
                tr.localRotation = q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w > 0.000001f ? q.normalized : Quaternion.identity;
            }
            else tr.localRotation = Quaternion.identity;
            float[] s = GetFloatArray(nd, "scale");
            tr.localScale = s != null && s.Length >= 3 ? new Vector3(s[0], s[1], s[2]) : Vector3.one;
        }

        private static void BuildNodeMeshes(GlbModel model, Transform nodeTr, Dictionary<string, object> node,
            int meshIdx, List<object> meshes, Dictionary<string, object> skin, Transform[] nodeT,
            byte[] data, int binOffset, Dictionary<string, object> root, Shader shader,
            List<object> materials, Dictionary<int, Material> matCache, Dictionary<int, Texture2D> texCache)
        {
            Dictionary<string, object> mesh = meshes[meshIdx] as Dictionary<string, object>;
            if (mesh == null) return;
            List<object> prims = GetArr(mesh, "primitives");
            if (prims == null) return;

            Matrix4x4[] bindposes = null;
            Transform[] bones = null;
            if (skin != null)
            {
                List<object> joints = GetArr(skin, "joints");
                if (joints != null && joints.Count > 0)
                {
                    bones = new Transform[joints.Count];
                    for (int i = 0; i < joints.Count; i++)
                    {
                        int ji = ObjToInt(joints[i], -1);
                        bones[i] = ji >= 0 && ji < nodeT.Length ? nodeT[ji] : null;
                    }
                    int invAcc = GetInt(skin, "inverseBindMatrices", -1);
                    int comps;
                    float[] inv = ReadFloatAccessor(root, data, binOffset, invAcc, out comps);
                    bindposes = new Matrix4x4[joints.Count];
                    for (int i = 0; i < bindposes.Length; i++)
                    {
                        Matrix4x4 m = new Matrix4x4();
                        if (inv != null && (i + 1) * 16 <= inv.Length)
                        {
                            int baseIdx = i * 16;
                            for (int c = 0; c < 4; c++)
                            {
                                for (int r = 0; r < 4; r++)
                                {
                                    float v = inv[baseIdx + c * 4 + r];
                                    float sr = r == 0 ? -1f : 1f;
                                    float sc = c == 0 ? -1f : 1f;
                                    m[r, c] = v * sr * sc;
                                }
                            }
                        }
                        else m = Matrix4x4.identity;
                        bindposes[i] = m;
                    }
                }
            }

            for (int pi = 0; pi < prims.Count; pi++)
            {
                Dictionary<string, object> prim = prims[pi] as Dictionary<string, object>;
                if (prim == null) continue;
                Dictionary<string, object> attrs = GetObj(prim, "attributes");
                if (attrs == null) continue;
                int posAcc = GetInt(attrs, "POSITION", -1);
                if (posAcc < 0) continue;
                int pComps;
                float[] posRaw = ReadFloatAccessor(root, data, binOffset, posAcc, out pComps);
                if (posRaw == null || pComps < 3) continue;
                int vcount = posRaw.Length / 3;
                if (vcount <= 0) continue;

                Vector3[] verts = new Vector3[vcount];
                for (int i = 0; i < vcount; i++)
                    verts[i] = new Vector3(-posRaw[i * 3], posRaw[i * 3 + 1], posRaw[i * 3 + 2]);

                Vector3[] normals = null;
                int normAcc = GetInt(attrs, "NORMAL", -1);
                if (normAcc >= 0)
                {
                    int nComps;
                    float[] nr = ReadFloatAccessor(root, data, binOffset, normAcc, out nComps);
                    if (nr != null && nComps >= 3 && nr.Length >= vcount * 3)
                    {
                        normals = new Vector3[vcount];
                        for (int i = 0; i < vcount; i++)
                        {
                            Vector3 n = new Vector3(-nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]);
                            normals[i] = n.sqrMagnitude > 0.000001f ? n.normalized : Vector3.up;
                        }
                    }
                }

                Vector2[] uvs = null;
                int uvAcc = GetInt(attrs, "TEXCOORD_0", -1);
                if (uvAcc >= 0)
                {
                    int uComps;
                    float[] ur = ReadFloatAccessor(root, data, binOffset, uvAcc, out uComps);
                    if (ur != null && uComps >= 2 && ur.Length >= vcount * 2)
                    {
                        uvs = new Vector2[vcount];
                        for (int i = 0; i < vcount; i++)
                            uvs[i] = new Vector2(ur[i * 2], 1f - ur[i * 2 + 1]);
                    }
                }

                int[] indices;
                int idxAcc = GetInt(prim, "indices", -1);
                if (idxAcc >= 0)
                {
                    int iComps;
                    float[] idxF = ReadFloatAccessor(root, data, binOffset, idxAcc, out iComps);
                    int[] idxI = idxF != null ? null : ReadIntAccessor(root, data, binOffset, idxAcc, out iComps);
                    if (idxF != null)
                    {
                        indices = new int[idxF.Length];
                        for (int i = 0; i < idxF.Length; i++) indices[i] = Mathf.RoundToInt(idxF[i]);
                    }
                    else if (idxI != null)
                    {
                        indices = new int[idxI.Length];
                        for (int i = 0; i < idxI.Length; i++) indices[i] = idxI[i];
                    }
                    else
                    {
                        indices = new int[vcount];
                        for (int i = 0; i < vcount; i++) indices[i] = i;
                    }
                }
                else
                {
                    indices = new int[vcount];
                    for (int i = 0; i < vcount; i++) indices[i] = i;
                }
                for (int i = 0; i < indices.Length; i++)
                {
                    if (indices[i] < 0 || indices[i] >= vcount) indices[i] = 0;
                }

                Mesh m = new Mesh();
                m.name = "GlbMesh_" + meshIdx + "_" + pi;
                if (vcount > 65000) m.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
                m.vertices = verts;
                if (normals != null) m.normals = normals;
                if (uvs != null) m.uv = uvs;
                m.triangles = indices;
                if (normals == null) m.RecalculateNormals();
                m.RecalculateBounds();

                Material mat = GetMaterial(prim, root, materials, matCache, texCache, data, binOffset, shader);

                if (bones != null && bindposes != null && bones.Length > 0)
                {
                    int jAcc = GetInt(attrs, "JOINTS_0", -1);
                    int wAcc = GetInt(attrs, "WEIGHTS_0", -1);
                    if (jAcc >= 0 && wAcc >= 0)
                    {
                        int jc, wc;
                        int[] jr = ReadIntAccessor(root, data, binOffset, jAcc, out jc);
                        float[] wr = ReadFloatAccessor(root, data, binOffset, wAcc, out wc);
                        if (jr != null && wr != null && jc >= 4 && wc >= 4)
                        {
                            BoneWeight[] bw = new BoneWeight[vcount];
                            for (int i = 0; i < vcount; i++)
                            {
                                int jb = i * 4;
                                BoneWeight b = new BoneWeight();
                                b.boneIndex0 = Mathf.Clamp(jr[jb], 0, bones.Length - 1);
                                b.boneIndex1 = Mathf.Clamp(jr[jb + 1], 0, bones.Length - 1);
                                b.boneIndex2 = Mathf.Clamp(jr[jb + 2], 0, bones.Length - 1);
                                b.boneIndex3 = Mathf.Clamp(jr[jb + 3], 0, bones.Length - 1);
                                b.weight0 = Mathf.Max(0f, wr[jb]);
                                b.weight1 = Mathf.Max(0f, wr[jb + 1]);
                                b.weight2 = Mathf.Max(0f, wr[jb + 2]);
                                b.weight3 = Mathf.Max(0f, wr[jb + 3]);
                                float sum = b.weight0 + b.weight1 + b.weight2 + b.weight3;
                                if (sum < 0.0001f) { b.boneIndex0 = 0; b.weight0 = 1f; }
                                else
                                {
                                    b.weight0 /= sum; b.weight1 /= sum; b.weight2 /= sum; b.weight3 /= sum;
                                }
                                bw[i] = b;
                            }
                            m.bindposes = bindposes;
                            m.boneWeights = bw;
                            GameObject sgo = new GameObject(m.name);
                            sgo.transform.SetParent(model.content, false);
                            SkinnedMeshRenderer smr = sgo.AddComponent<SkinnedMeshRenderer>();
                            smr.sharedMesh = m;
                            smr.bones = bones;
                            smr.rootBone = bones[0];
                            smr.sharedMaterial = mat;
                            smr.updateWhenOffscreen = true;
                            smr.shadowCastingMode = ShadowCastingMode.Off;
                            smr.receiveShadows = true;
                            continue;
                        }
                    }
                }

                GameObject mgo = new GameObject(m.name);
                mgo.transform.SetParent(nodeTr, false);
                MeshFilter mf = mgo.AddComponent<MeshFilter>();
                mf.sharedMesh = m;
                MeshRenderer mr = mgo.AddComponent<MeshRenderer>();
                mr.sharedMaterial = mat;
                mr.shadowCastingMode = ShadowCastingMode.Off;
                mr.receiveShadows = true;
            }
        }

        private static Material GetMaterial(Dictionary<string, object> prim, Dictionary<string, object> root,
            List<object> materials, Dictionary<int, Material> matCache, Dictionary<int, Texture2D> texCache,
            byte[] data, int binOffset, Shader shader)
        {
            int matIdx = GetInt(prim, "material", -1);
            if (matIdx >= 0 && matCache.TryGetValue(matIdx, out Material cached) && cached != null) return cached;
            Material mat = new Material(shader != null ? shader : Shader.Find("Standard"));
            Color col = Color.white;
            float metallic = 0f;
            float smooth = 0.32f;
            bool doubleSided = false;
            int texIdx = -1;
            if (matIdx >= 0 && materials != null && matIdx < materials.Count)
            {
                Dictionary<string, object> md = materials[matIdx] as Dictionary<string, object>;
                if (md != null)
                {
                    string nm = GetStr(md, "name", "");
                    if (!string.IsNullOrEmpty(nm)) mat.name = nm;
                    doubleSided = GetBool(md, "doubleSided", false);
                    Dictionary<string, object> pbr = GetObj(md, "pbrMetallicRoughness");
                    if (pbr != null)
                    {
                        float[] bcf = GetFloatArray(pbr, "baseColorFactor");
                        if (bcf != null && bcf.Length >= 4) col = new Color(bcf[0], bcf[1], bcf[2], bcf[3]);
                        metallic = Mathf.Clamp01(GetFloat(pbr, "metallicFactor", 0f));
                        float rough = Mathf.Clamp01(GetFloat(pbr, "roughnessFactor", 1f));
                        smooth = 1f - rough;
                        Dictionary<string, object> bct = GetObj(pbr, "baseColorTexture");
                        if (bct != null) texIdx = GetInt(bct, "index", -1);
                    }
                }
            }
            if (mat.HasProperty("_Color")) mat.SetColor("_Color", col);
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", col);
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metallic);
            if (mat.HasProperty("_Glossiness")) mat.SetFloat("_Glossiness", smooth);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smooth);
            if (mat.HasProperty("_Cull")) mat.SetFloat("_Cull", 0f);
            else if (doubleSided) mat.SetInt("_Cull", 0);
            Texture2D tex = GetTexture(texIdx, root, texCache, data, binOffset);
            if (tex != null)
            {
                if (mat.HasProperty("_MainTex")) mat.SetTexture("_MainTex", tex);
                if (mat.HasProperty("_BaseMap")) mat.SetTexture("_BaseMap", tex);
            }
            mat.enableInstancing = true;
            if (matIdx >= 0) matCache[matIdx] = mat;
            return mat;
        }

        private static Texture2D GetTexture(int texIdx, Dictionary<string, object> root, Dictionary<int, Texture2D> cache,
            byte[] data, int binOffset)
        {
            if (texIdx < 0) return null;
            Texture2D tex;
            if (cache.TryGetValue(texIdx, out tex)) return tex;
            List<object> textures = GetArr(root, "textures");
            List<object> images = GetArr(root, "images");
            List<object> views = GetArr(root, "bufferViews");
            if (textures == null || images == null || views == null || texIdx >= textures.Count) return null;
            Dictionary<string, object> td = textures[texIdx] as Dictionary<string, object>;
            int imgIdx = GetInt(td, "source", -1);
            if (imgIdx < 0 || imgIdx >= images.Count) return null;
            Dictionary<string, object> img = images[imgIdx] as Dictionary<string, object>;
            int bvIdx = GetInt(img, "bufferView", -1);
            if (bvIdx < 0 || bvIdx >= views.Count) return null;
            Dictionary<string, object> bv = views[bvIdx] as Dictionary<string, object>;
            int off = binOffset + GetInt(bv, "byteOffset", 0);
            int len = GetInt(bv, "byteLength", 0);
            if (len <= 0 || off < 0 || off + len > data.Length) return null;
            byte[] bytes = new byte[len];
            Array.Copy(data, off, bytes, 0, len);
            tex = new Texture2D(2, 2, TextureFormat.RGBA32, false);
            tex.name = GetStr(img, "name", "GlbTex" + texIdx);
            tex.wrapMode = TextureWrapMode.Repeat;
            tex.filterMode = FilterMode.Bilinear;
            if (!tex.LoadImage(bytes))
            {
                UnityEngine.Object.Destroy(tex);
                return null;
            }
            cache[texIdx] = tex;
            return tex;
        }

        // ---------------- Accesores binarios ----------------

        private static int CompCount(string type)
        {
            if (type == "SCALAR") return 1;
            if (type == "VEC2") return 2;
            if (type == "VEC3") return 3;
            if (type == "VEC4") return 4;
            if (type == "MAT2") return 4;
            if (type == "MAT3") return 9;
            if (type == "MAT4") return 16;
            return 0;
        }

        private static int CompSize(int componentType)
        {
            switch (componentType)
            {
                case 5120: return 1;
                case 5121: return 1;
                case 5122: return 2;
                case 5123: return 2;
                case 5125: return 4;
                case 5126: return 4;
            }
            return 0;
        }

        private static float ReadFloatComp(byte[] data, int pos, int componentType, bool normalized)
        {
            switch (componentType)
            {
                case 5126: return BitConverter.ToSingle(data, pos);
                case 5121: return normalized ? data[pos] / 255f : (float)data[pos];
                case 5120: return normalized ? Mathf.Max(-1f, (sbyte)data[pos] / 127f) : (float)(sbyte)data[pos];
                case 5123: { ushort v = BitConverter.ToUInt16(data, pos); return normalized ? v / 65535f : (float)v; }
                case 5122: { short v = BitConverter.ToInt16(data, pos); return normalized ? Mathf.Max(-1f, v / 32767f) : (float)v; }
                case 5125: { uint v = BitConverter.ToUInt32(data, pos); return normalized ? v / 4294967295f : (float)v; }
            }
            return 0f;
        }

        private static int ReadIntComp(byte[] data, int pos, int componentType)
        {
            switch (componentType)
            {
                case 5120: return (sbyte)data[pos];
                case 5121: return data[pos];
                case 5122: return BitConverter.ToInt16(data, pos);
                case 5123: return BitConverter.ToUInt16(data, pos);
                case 5125: return (int)BitConverter.ToUInt32(data, pos);
                case 5126: return Mathf.RoundToInt(BitConverter.ToSingle(data, pos));
            }
            return 0;
        }

        private static bool ReadAccessorLayout(Dictionary<string, object> root, byte[] data, int binOffset, int accIdx,
            out Dictionary<string, object> acc, out int count, out int comps, out int compType, out bool normalized,
            out int baseOffset, out int stride, out int csize)
        {
            acc = null; count = 0; comps = 0; compType = 5126; normalized = false; baseOffset = 0; stride = 0; csize = 0;
            List<object> accessors = GetArr(root, "accessors");
            if (accessors == null || accIdx < 0 || accIdx >= accessors.Count) return false;
            acc = accessors[accIdx] as Dictionary<string, object>;
            if (acc == null) return false;
            count = GetInt(acc, "count", 0);
            comps = CompCount(GetStr(acc, "type", "SCALAR"));
            compType = GetInt(acc, "componentType", 5126);
            normalized = GetBool(acc, "normalized", false);
            int bvIdx = GetInt(acc, "bufferView", -1);
            if (bvIdx < 0 || count <= 0 || comps <= 0) return false;
            List<object> views = GetArr(root, "bufferViews");
            if (views == null || bvIdx >= views.Count) return false;
            Dictionary<string, object> bv = views[bvIdx] as Dictionary<string, object>;
            if (bv == null) return false;
            int accOff = GetInt(acc, "byteOffset", 0);
            int bvOff = GetInt(bv, "byteOffset", 0);
            int bvLen = GetInt(bv, "byteLength", 0);
            csize = CompSize(compType);
            stride = GetInt(bv, "byteStride", 0);
            if (stride <= 0) stride = comps * csize;
            baseOffset = binOffset + bvOff + accOff;
            if (csize <= 0 || baseOffset < 0 || baseOffset + (count - 1) * stride + comps * csize > data.Length) return false;
            if (bvLen > 0 && baseOffset + (count - 1) * stride + comps * csize > binOffset + bvOff + bvLen)
            {
                // Algunos exportadores redondean el byteLength; confiamos en el buffer real.
            }
            return true;
        }

        private static float[] ReadFloatAccessor(Dictionary<string, object> root, byte[] data, int binOffset, int accIdx, out int compsOut)
        {
            compsOut = 0;
            Dictionary<string, object> acc;
            int count, comps, compType, baseOffset, stride, csize;
            bool normalized;
            if (!ReadAccessorLayout(root, data, binOffset, accIdx, out acc, out count, out comps, out compType,
                out normalized, out baseOffset, out stride, out csize)) return null;
            compsOut = comps;
            float[] result = new float[count * comps];
            for (int i = 0; i < count; i++)
            {
                int row = baseOffset + i * stride;
                for (int c = 0; c < comps; c++)
                    result[i * comps + c] = ReadFloatComp(data, row + c * csize, compType, normalized);
            }
            return result;
        }

        private static int[] ReadIntAccessor(Dictionary<string, object> root, byte[] data, int binOffset, int accIdx, out int compsOut)
        {
            compsOut = 0;
            Dictionary<string, object> acc;
            int count, comps, compType, baseOffset, stride, csize;
            bool normalized;
            if (!ReadAccessorLayout(root, data, binOffset, accIdx, out acc, out count, out comps, out compType,
                out normalized, out baseOffset, out stride, out csize)) return null;
            compsOut = comps;
            int[] result = new int[count * comps];
            for (int i = 0; i < count; i++)
            {
                int row = baseOffset + i * stride;
                for (int c = 0; c < comps; c++)
                    result[i * comps + c] = ReadIntComp(data, row + c * csize, compType);
            }
            return result;
        }

        // ---------------- JSON minimo ----------------

        private static Dictionary<string, object> GetObj(Dictionary<string, object> d, string k)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o)) return null;
            return o as Dictionary<string, object>;
        }

        private static List<object> GetArr(Dictionary<string, object> d, string k)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o)) return null;
            return o as List<object>;
        }

        private static string GetStr(Dictionary<string, object> d, string k, string def)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o) || o == null) return def;
            return o as string ?? def;
        }

        private static int GetInt(Dictionary<string, object> d, string k, int def)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o) || o == null) return def;
            if (o is double) return (int)Math.Round((double)o);
            if (o is bool) return ((bool)o) ? 1 : 0;
            string s = o as string;
            int v;
            return s != null && int.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out v) ? v : def;
        }

        private static float GetFloat(Dictionary<string, object> d, string k, float def)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o) || o == null) return def;
            if (o is double) return (float)(double)o;
            string s = o as string;
            float v;
            return s != null && float.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) ? v : def;
        }

        private static bool GetBool(Dictionary<string, object> d, string k, bool def)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o) || o == null) return def;
            if (o is bool) return (bool)o;
            return def;
        }

        private static int ObjToInt(object o, int def)
        {
            if (o is double) return (int)Math.Round((double)o);
            return def;
        }

        private static float[] GetFloatArray(Dictionary<string, object> d, string k)
        {
            List<object> arr = GetArr(d, k);
            if (arr == null) return null;
            float[] outF = new float[arr.Count];
            for (int i = 0; i < arr.Count; i++)
            {
                object o = arr[i];
                outF[i] = o is double ? (float)(double)o : 0f;
            }
            return outF;
        }

        private static class MiniJson
        {
            public static object Parse(string s)
            {
                int i = 0;
                return ParseValue(s, ref i);
            }

            private static void Ws(string s, ref int i)
            {
                while (i < s.Length && char.IsWhiteSpace(s[i])) i++;
            }

            private static object ParseValue(string s, ref int i)
            {
                Ws(s, ref i);
                if (i >= s.Length) return null;
                char c = s[i];
                if (c == '{')
                {
                    i++;
                    Dictionary<string, object> d = new Dictionary<string, object>();
                    Ws(s, ref i);
                    if (i < s.Length && s[i] == '}') { i++; return d; }
                    while (i < s.Length)
                    {
                        Ws(s, ref i);
                        if (i >= s.Length || s[i] != '"') break;
                        string key = ParseString(s, ref i);
                        Ws(s, ref i);
                        if (i < s.Length && s[i] == ':') i++;
                        object val = ParseValue(s, ref i);
                        d[key] = val;
                        Ws(s, ref i);
                        if (i < s.Length && s[i] == ',') { i++; continue; }
                        if (i < s.Length && s[i] == '}') { i++; break; }
                        break;
                    }
                    return d;
                }
                if (c == '[')
                {
                    i++;
                    List<object> list = new List<object>();
                    Ws(s, ref i);
                    if (i < s.Length && s[i] == ']') { i++; return list; }
                    while (i < s.Length)
                    {
                        list.Add(ParseValue(s, ref i));
                        Ws(s, ref i);
                        if (i < s.Length && s[i] == ',') { i++; continue; }
                        if (i < s.Length && s[i] == ']') { i++; break; }
                        break;
                    }
                    return list;
                }
                if (c == '"') return ParseString(s, ref i);
                if (c == 't') { i += 4; return true; }
                if (c == 'f') { i += 5; return false; }
                if (c == 'n') { i += 4; return null; }
                int start = i;
                while (i < s.Length && (char.IsDigit(s[i]) || s[i] == '-' || s[i] == '+' || s[i] == '.' || s[i] == 'e' || s[i] == 'E')) i++;
                if (i <= start) { i++; return 0d; }
                double num;
                return double.TryParse(s.Substring(start, i - start), NumberStyles.Float, CultureInfo.InvariantCulture, out num) ? (object)num : 0d;
            }

            private static string ParseString(string s, ref int i)
            {
                i++;
                StringBuilder sb = new StringBuilder();
                while (i < s.Length)
                {
                    char c = s[i++];
                    if (c == '"') break;
                    if (c == '\\' && i < s.Length)
                    {
                        char e = s[i++];
                        switch (e)
                        {
                            case 'n': sb.Append('\n'); break;
                            case 't': sb.Append('\t'); break;
                            case 'r': sb.Append('\r'); break;
                            case 'b': sb.Append('\b'); break;
                            case 'f': sb.Append('\f'); break;
                            case 'u':
                                if (i + 4 <= s.Length)
                                {
                                    int code;
                                    if (int.TryParse(s.Substring(i, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out code))
                                        sb.Append((char)code);
                                    i += 4;
                                }
                                break;
                            default: sb.Append(e); break;
                        }
                    }
                    else sb.Append(c);
                }
                return sb.ToString();
            }
        }
    }
}
