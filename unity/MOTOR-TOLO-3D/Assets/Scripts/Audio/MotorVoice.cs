using UnityEngine;

namespace MotorTolo
{
    // Comentarios por subtitulo/banner (la voz grabada/TTS nativa queda como
    // etapa posterior; el juego funciona igual con avisos en pantalla).
    public class MotorVoice
    {
        public string subtitle = "";
        public float subtitleTimer;
        public string banner = "";
        public string bannerSub = "";
        public float bannerTimer;
        public float bannerDuration = 2.2f;

        public void Clear()
        {
            subtitle = "";
            subtitleTimer = 0f;
            banner = "";
            bannerSub = "";
            bannerTimer = 0f;
        }

        public void Say(string text, string sub = "", float duration = 2.6f, bool asBanner = false)
        {
            if (string.IsNullOrEmpty(text)) return;
            subtitle = text;
            subtitleTimer = Mathf.Max(subtitleTimer, duration);
            if (asBanner) Banner(text, sub, Mathf.Min(duration, 2.2f));
            Debug.Log("[MOTOR VOZ] " + text);
        }

        public void Banner(string text, string sub, float duration = 2.1f)
        {
            if (string.IsNullOrEmpty(text)) return;
            banner = text;
            bannerSub = sub ?? "";
            bannerTimer = duration;
            bannerDuration = duration;
        }

        public void Update(float dt)
        {
            if (subtitleTimer > 0f)
            {
                subtitleTimer -= dt;
                if (subtitleTimer <= 0f) { subtitleTimer = 0f; subtitle = ""; }
            }
            if (bannerTimer > 0f)
            {
                bannerTimer -= dt;
                if (bannerTimer <= 0f) { bannerTimer = 0f; banner = ""; bannerSub = ""; }
            }
        }
    }
}
