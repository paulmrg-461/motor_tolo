using UnityEngine;

namespace MotorTolo
{
    // Arranque automatico: al cargar cualquier escena crea el juego completo
    // (mundo, camaras, audio y UI) sin depender de prefabs ni escenas armadas.
    public class MotorBootstrap : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void Boot()
        {
            if (MotorGame.Instance != null) return;
            GameObject go = new GameObject("MotorTolo3D");
            go.AddComponent<MotorGame>();
        }
    }
}
