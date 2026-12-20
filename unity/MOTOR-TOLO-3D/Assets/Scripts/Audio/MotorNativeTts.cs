using System;
using System.IO;
using System.Text;
using UnityEngine;
#if UNITY_STANDALONE_WIN || UNITY_EDITOR_WIN
using System.Diagnostics;
#endif

namespace MotorTolo
{
    // Sintesis de voz nativa sin paquetes externos:
    // - Windows: proceso PowerShell persistente con System.Speech (SAPI).
    // - Android: android.speech.tts.TextToSpeech via JNI.
    // - Otras plataformas: no-op silencioso (quedan los subtitulos).
    public class NativeTts
    {
        public bool Enabled = true;
        public float Volume = 1f;
        public bool Available { get; private set; }

#if UNITY_ANDROID && !UNITY_EDITOR
        private class AndroidInitListener : AndroidJavaProxy
        {
            private readonly NativeTts owner;
            public AndroidInitListener(NativeTts o) : base("android.speech.tts.TextToSpeech$OnInitListener") { owner = o; }
            public void onInit(int status)
            {
                owner.androidReady = status == 0;
                if (owner.androidReady) owner.ConfigureAndroidLanguage();
            }
        }

        private AndroidJavaObject androidTts;
        private bool androidReady;
        private bool androidLangTried;
        private int androidUtterance;

        private void EnsureAndroid()
        {
            if (androidTts != null) return;
            try
            {
                AndroidJavaClass unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer");
                AndroidJavaObject activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity");
                androidTts = new AndroidJavaObject("android.speech.tts.TextToSpeech", activity, new AndroidInitListener(this));
                Available = true;
            }
            catch (Exception)
            {
                androidTts = null;
                Available = false;
            }
        }

        private void ConfigureAndroidLanguage()
        {
            if (androidTts == null || androidLangTried) return;
            androidLangTried = true;
            try
            {
                AndroidJavaObject locale = new AndroidJavaObject("java.util.Locale", "es", "CO");
                androidTts.Call<int>("setLanguage", locale);
                androidTts.Call<int>("setSpeechRate", 1.04f);
            }
            catch (Exception)
            {
            }
        }

        private void SpeakAndroid(string text)
        {
            EnsureAndroid();
            if (androidTts == null) return;
            try
            {
                if (!androidReady) return;
                if (!androidLangTried) ConfigureAndroidLanguage();
                AndroidJavaObject bundle = new AndroidJavaObject("android.os.Bundle");
                bundle.Call<AndroidJavaObject>("putFloat", "volume", Mathf.Clamp01(Volume));
                androidUtterance++;
                androidTts.Call<int>("speak", text, 0, bundle, "tolo_" + androidUtterance);
            }
            catch (Exception)
            {
            }
        }
#endif

#if UNITY_STANDALONE_WIN || UNITY_EDITOR_WIN
        private Process winProc;
        private StreamWriter winIn;

        private const string PsScript = @"
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 1
$synth.Volume = 100
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $t = $line.Trim()
  if ($t.StartsWith('@@VOL:')) {
    try {
      $v = [int]$t.Substring(6)
      if ($v -lt 0) { $v = 0 }
      if ($v -gt 100) { $v = 100 }
      $synth.Volume = $v
    } catch {}
    continue
  }
  if ($t.Length -gt 0) {
    try {
      $synth.SpeakAsyncCancelAll()
      $synth.SpeakAsync($t) | Out-Null
    } catch {}
  }
}
";

        private bool EnsureWindows()
        {
            if (winProc != null && !winProc.HasExited && winIn != null) return true;
            Shutdown();
            try
            {
                string scriptPath = Path.Combine(Application.persistentDataPath, "motor_native_tts_v2.ps1");
                try
                {
                    File.WriteAllText(scriptPath, PsScript, new UTF8Encoding(false));
                }
                catch (Exception)
                {
                }
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = "powershell.exe";
                psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + scriptPath + "\"";
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardInput = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                winProc = Process.Start(psi);
                if (winProc == null) return false;
                winIn = winProc.StandardInput;
                winIn.AutoFlush = true;
                winIn.WriteLine("@@VOL:" + Mathf.RoundToInt(Mathf.Clamp01(Volume) * 100f));
                winIn.Flush();
                Available = true;
                return true;
            }
            catch (Exception)
            {
                winProc = null;
                winIn = null;
                Available = false;
                return false;
            }
        }

        private void SpeakWindows(string text)
        {
            if (!EnsureWindows()) return;
            try
            {
                winIn.WriteLine(text);
                winIn.Flush();
            }
            catch (Exception)
            {
                Shutdown();
            }
        }
#endif

        public void SetVolume(float value)
        {
            Volume = Mathf.Clamp01(value);
#if UNITY_STANDALONE_WIN || UNITY_EDITOR_WIN
            if (winIn != null)
            {
                try
                {
                    winIn.WriteLine("@@VOL:" + Mathf.RoundToInt(Volume * 100f));
                    winIn.Flush();
                }
                catch (Exception)
                {
                    Shutdown();
                }
            }
#endif
        }

        public void Speak(string text)
        {
            if (!Enabled || Volume <= 0.01f || string.IsNullOrEmpty(text)) return;
            text = text.Replace("\r", " ").Replace("\n", " ").Trim();
            if (text.Length == 0) return;
            if (text.Length > 320) text = text.Substring(0, 320);
#if UNITY_ANDROID && !UNITY_EDITOR
            SpeakAndroid(text);
#elif UNITY_STANDALONE_WIN || UNITY_EDITOR_WIN
            SpeakWindows(text);
#endif
        }

        public void Shutdown()
        {
#if UNITY_STANDALONE_WIN || UNITY_EDITOR_WIN
            try
            {
                if (winIn != null) winIn.Close();
            }
            catch (Exception) { }
            winIn = null;
            try
            {
                if (winProc != null && !winProc.HasExited) winProc.Kill();
            }
            catch (Exception) { }
            winProc = null;
#endif
#if UNITY_ANDROID && !UNITY_EDITOR
            try
            {
                if (androidTts != null)
                {
                    androidTts.Call<int>("stop");
                    androidTts.Call("shutdown");
                }
            }
            catch (Exception) { }
            androidTts = null;
            androidReady = false;
#endif
        }
    }
}
