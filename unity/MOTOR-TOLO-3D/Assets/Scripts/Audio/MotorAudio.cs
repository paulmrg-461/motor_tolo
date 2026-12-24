using System;
using System.Collections.Generic;
using UnityEngine;

namespace MotorTolo
{
    // Audio 100% procedural en runtime (sin archivos externos): motor, golpes,
    // choques, nitro, bocina, monedas, cuenta regresiva y ambiente.
    public class MotorAudio
    {
        private readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        private AudioSource sfx;
        private AudioSource engine;
        private AudioSource ambient;
        private const int Rate = 22050;
        public bool muted;
        public float volume = 0.85f;
        public float musicVolume = 0.7f;
        private string routeId = "mercayork";
        private float routeTimer = 1.2f;

        public void Init(GameObject host)
        {
            sfx = host.AddComponent<AudioSource>();
            sfx.playOnAwake = false;
            sfx.spatialBlend = 0f;
            engine = host.AddComponent<AudioSource>();
            engine.playOnAwake = false;
            engine.loop = true;
            engine.spatialBlend = 0f;
            engine.volume = 0f;
            ambient = host.AddComponent<AudioSource>();
            ambient.playOnAwake = false;
            ambient.loop = true;
            ambient.spatialBlend = 0f;

            clips["hit"] = MakeTone("hit", 170f, 70f, 0.11f, 0.55f, false, 0.16f);
            clips["crash"] = MakeNoise("crash", 0.38f, 0.6f, 650f);
            clips["pickup"] = MakeTone("pickup", 620f, 1240f, 0.12f, 0.35f, false, 0f);
            clips["coin"] = MakeTone("coin", 950f, 1450f, 0.07f, 0.3f, false, 0f);
            clips["horn"] = MakeChord("horn", 0.32f, 196f, 247f, 294f, 0.28f);
            clips["nitro"] = MakeNoise("nitro", 0.45f, 0.4f, 1600f);
            clips["tick"] = MakeTone("tick", 900f, 900f, 0.06f, 0.26f, false, 0f);
            clips["go"] = MakeChord("go", 0.6f, 392f, 523f, 659f, 0.3f);
            clips["win"] = MakeChord("win", 1.2f, 392f, 494f, 587f, 0.28f);
            clips["lose"] = MakeChord("lose", 1.0f, 196f, 165f, 147f, 0.28f);
            clips["hornfar"] = MakeChord("hornfar", 0.4f, 131f, 165f, 196f, 0.18f);
            clips["siren"] = MakeTone("siren", 620f, 880f, 0.55f, 0.34f, false, 0.02f, 0.22f);
            clips["fart"] = MakeTone("fart", 150f, 62f, 0.3f, 0.45f, true, 0.22f);
            clips["heal"] = MakeChord("heal", 0.4f, 523f, 659f, 784f, 0.22f);
            clips["thunder"] = MakeNoise("thunder", 0.9f, 0.5f, 160f);
            clips["ui"] = MakeTone("ui", 760f, 880f, 0.05f, 0.22f, false, 0f);
            // Golpes propios de cada objeto (hitSound de WeaponInfo)
            clips["stick"] = MakeTone("stick", 240f, 110f, 0.14f, 0.5f, false, 0.2f);
            clips["chain"] = MakeNoise("chain", 0.24f, 0.52f, 1600f);
            clips["hammer"] = MakeTone("hammer", 170f, 55f, 0.22f, 0.62f, false, 0.25f);
            clips["helmet"] = MakeTone("helmet", 520f, 260f, 0.22f, 0.5f, true, 0.15f);
            clips["slap"] = MakeNoise("slap", 0.1f, 0.55f, 2400f);
            clips["pepino"] = MakeNoise("pepino", 0.16f, 0.48f, 700f);
            clips["spray"] = MakeNoise("spray", 0.55f, 0.35f, 2200f);
            clips["chair"] = MakeNoise("chair", 0.32f, 0.55f, 520f);
            clips["zap"] = MakeNoise("zap", 0.3f, 0.42f, 3200f);
            clips["brick"] = MakeTone("brick", 72f, 38f, 0.35f, 0.6f, true, 0.2f);
            clips["fish"] = MakeNoise("fish", 0.18f, 0.45f, 900f);
            clips["pan"] = MakeChord("pan", 0.35f, 880f, 1320f, 1760f, 0.34f);
            clips["hose"] = MakeNoise("hose", 0.4f, 0.35f, 1800f);
            clips["rake"] = MakeNoise("rake", 0.3f, 0.42f, 2400f);
            clips["baton"] = MakeTone("baton", 180f, 88f, 0.18f, 0.52f, false, 0.2f);
            clips["splash"] = MakeNoise("splash", 0.38f, 0.5f, 1200f);
            clips["smoke"] = MakeNoise("smoke", 0.52f, 0.42f, 380f);
            clips["wrench"] = MakeTone("wrench", 1320f, 540f, 0.24f, 0.52f, true, 0.12f);
            clips["default"] = clips["hit"];

            engine.clip = MakeEngine();
            ambient.clip = MakeAmbient();
        }

        public void StartAmbient()
        {
            if (ambient != null && ambient.clip != null && !ambient.isPlaying)
            {
                ambient.volume = muted ? 0f : 0.12f * musicVolume;
                ambient.Play();
            }
        }

        public void StopAmbient()
        {
            if (ambient != null && ambient.isPlaying) ambient.Stop();
        }

        public void SetRouteAmbience(string id)
        {
            routeId = string.IsNullOrEmpty(id) ? "mercayork" : id;
            routeTimer = 0.8f;
        }

        public void UpdateRouteAmbience(float dt, bool active)
        {
            if (!active || muted || sfx == null) return;
            routeTimer -= dt;
            if (routeTimer > 0f) return;
            routeTimer = UnityEngine.Random.Range(2.2f, 5f);
            string key = "route_" + routeId;
            AudioClip clip;
            if (!clips.TryGetValue(key, out clip) || clip == null)
            {
                clip = MakeRouteClip(routeId);
                clips[key] = clip;
            }
            sfx.PlayOneShot(clip, Mathf.Clamp01(0.28f * volume));
        }

        private static AudioClip MakeRouteClip(string id)
        {
            float dur = 1.9f;
            return Build("route_" + id, dur, delegate(float t, int i)
            {
                float fade = Mathf.Min(1f, t / 0.04f) * Mathf.Clamp01((dur - t) / 0.12f);
                float s = 0f;
                const float TAU = Mathf.PI * 2f;
                switch (id)
                {
                    case "popayork":
                        s = Mathf.Sin(t * 660f * TAU) * Mathf.Exp(-t * 1.4f) * 0.5f +
                            Mathf.Sin(t * 1320f * TAU) * Mathf.Exp(-t * 2.1f) * 0.18f;
                        break;
                    case "caucanistan":
                    case "pichinguillo": {
                        float wind = Mathf.Sin(t * 470f * TAU + Mathf.Sin(t * 2.1f) * 2.2f) * 0.16f;
                        float chirp = (Mathf.Sin(t * 1800f * TAU) * 0.22f + Mathf.Sin(t * 2300f * TAU) * 0.12f) *
                                      Mathf.Max(0f, Mathf.Sin((t - 0.35f) * 26f)) * Mathf.Exp(-t * 1.1f);
                        s = wind + chirp;
                        break;
                    }
                    case "guatarilla": {
                        float pulse = Mathf.Pow(Mathf.Max(0f, Mathf.Sin(t * TAU * 3.3f)), 8f);
                        s = Mathf.Sin(t * 330f * TAU) * 0.22f + Mathf.Sin(t * 495f * TAU) * 0.15f + pulse * Mathf.Sin(t * 175f * TAU) * 0.2f;
                        break;
                    }
                    case "tuquerres":
                        s = Mathf.Sin(t * 720f * TAU + Mathf.Sin(t * 1.3f) * 3f) * 0.14f;
                        break;
                    case "elchochal": {
                        float cock = (Mathf.Sin(t * 700f * TAU) * 0.2f + Mathf.Sin(t * 920f * TAU) * 0.15f) *
                                     Mathf.Max(0f, Mathf.Sin((t - 0.2f) * 18f)) * Mathf.Exp(-t * 0.9f);
                        s = Mathf.Sin(t * 120f * TAU) * 0.2f * Mathf.Exp(-t * 1.2f) + cock;
                        break;
                    }
                    case "palogrande":
                        s = Mathf.Sin(t * 520f * TAU + Mathf.Sin(t * 1.7f) * 2f) * 0.11f + Mathf.Sin(t * 780f * TAU) * 0.05f;
                        break;
                    default: // mercayork: tráfico y bocinas lejanas
                        s = Mathf.Sin(t * 392f * TAU) * 0.16f * Mathf.Exp(-t * 2.2f) +
                            Mathf.Sin(t * 523f * TAU) * 0.12f * Mathf.Max(0f, Mathf.Sin((t - 0.12f) * 12f)) +
                            Mathf.Sin(t * 170f * TAU) * 0.1f;
                        break;
                }
                return s * fade * 0.5f;
            });
        }

        public void SetMuted(bool m)
        {
            muted = m;
            if (ambient != null) ambient.volume = muted ? 0f : 0.12f * musicVolume;
            if (engine != null) engine.volume = muted ? 0f : engine.volume;
        }

        public void SetVolumes(float music, float sfx)
        {
            musicVolume = Mathf.Clamp01(music);
            volume = Mathf.Clamp01(sfx);
            if (ambient != null) ambient.volume = muted ? 0f : 0.12f * musicVolume;
        }

        public void Play(string name, float vol = 1f)
        {
            if (muted || sfx == null) return;
            AudioClip clip;
            if (!clips.TryGetValue(name, out clip) || clip == null) return;
            sfx.PlayOneShot(clip, Mathf.Clamp01(vol * volume));
        }

        public void UpdateEngine(float ratio, bool active)
        {
            if (engine == null || engine.clip == null) return;
            if (!active || muted)
            {
                engine.volume = Mathf.MoveTowards(engine.volume, 0f, Time.unscaledDeltaTime * 2f);
                if (engine.volume <= 0.001f && engine.isPlaying) engine.Stop();
                return;
            }
            if (!engine.isPlaying) engine.Play();
            engine.pitch = 0.55f + Mathf.Clamp01(ratio) * 1.25f;
            engine.volume = Mathf.MoveTowards(engine.volume, 0.065f * volume + Mathf.Clamp01(ratio) * 0.06f * volume, Time.unscaledDeltaTime * 0.6f);
        }

        private static AudioClip Build(string name, float seconds, Func<float, int, float> sample)
        {
            int n = Mathf.Max(1, Mathf.RoundToInt(seconds * Rate));
            float[] data = new float[n];
            float peak = 0f;
            for (int i = 0; i < n; i++)
            {
                float v = sample((float)i / Rate, i);
                data[i] = v;
                if (Mathf.Abs(v) > peak) peak = Mathf.Abs(v);
            }
            if (peak > 0.98f)
            {
                float k = 0.98f / peak;
                for (int i = 0; i < n; i++) data[i] *= k;
            }
            AudioClip clip = AudioClip.Create(name, n, 1, Rate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip MakeTone(string name, float f0, float f1, float dur, float vol, bool square, float noise, float vibrato = 0f)
        {
            float phase = 0f;
            System.Random rnd = new System.Random(name.GetHashCode() + 7);
            return Build(name, dur, delegate(float t, int i)
            {
                float k = t / Mathf.Max(0.001f, dur);
                float f = Mathf.Lerp(f0, f1, k);
                if (vibrato > 0f) f *= 1f + Mathf.Sin(t * 52f) * vibrato;
                phase += f / Rate * Mathf.PI * 2f;
                float w = Mathf.Sin(phase);
                if (square) w = w > 0f ? 0.7f : -0.7f;
                float env = Mathf.Min(1f, t / 0.006f) * Mathf.Pow(1f - k, 1.4f);
                float nz = noise > 0f ? ((float)rnd.NextDouble() * 2f - 1f) * noise : 0f;
                return (w * (1f - noise * 0.5f) + nz) * vol * env;
            });
        }

        private static AudioClip MakeNoise(string name, float dur, float vol, float cutoff)
        {
            System.Random rnd = new System.Random(name.GetHashCode() + 23);
            float lp = 0f;
            float a = Mathf.Clamp01(cutoff / (Rate * 0.5f));
            return Build(name, dur, delegate(float t, int idx)
            {
                float k = t / Mathf.Max(0.001f, dur);
                float nz = (float)rnd.NextDouble() * 2f - 1f;
                lp += (nz - lp) * a;
                float env = Mathf.Min(1f, t / 0.008f) * Mathf.Pow(1f - k, 1.2f);
                return lp * vol * env;
            });
        }

        private static AudioClip MakeChord(string name, float dur, float f1, float f2, float f3, float vol)
        {
            return Build(name, dur, delegate(float t, int i)
            {
                float k = t / dur;
                float env = Mathf.Min(1f, t / 0.012f) * Mathf.Pow(1f - k, 0.8f);
                float s = Mathf.Sin(t * f1 * 2f * Mathf.PI) * 0.45f +
                          Mathf.Sin(t * f2 * 2f * Mathf.PI) * 0.32f +
                          Mathf.Sin(t * f3 * 2f * Mathf.PI) * 0.23f;
                return s * vol * env;
            });
        }

        private static AudioClip MakeEngine()
        {
            float phase = 0f;
            return Build("engine", 0.5f, delegate(float t, int i)
            {
                phase += 62f / Rate * Mathf.PI * 2f;
                float thump = Mathf.Sin(phase) * 0.5f + Mathf.Sin(phase * 2f) * 0.22f + Mathf.Sin(phase * 3f) * 0.12f;
                float pulse = 0.72f + 0.28f * Mathf.Sin(t * 2f * Mathf.PI * 4f);
                return thump * pulse * 0.55f;
            });
        }

        private static AudioClip MakeAmbient()
        {
            System.Random rnd = new System.Random(4242);
            float lp = 0f;
            return Build("ambient", 2f, delegate(float t, int i)
            {
                float nz = (float)rnd.NextDouble() * 2f - 1f;
                lp += (nz - lp) * 0.025f;
                return lp * 0.5f + Mathf.Sin(t * 110f * Mathf.PI * 2f) * 0.03f;
            });
        }
    }
}
