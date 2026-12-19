using UnityEngine;

namespace MotorTolo
{
    public class PickupEntity
    {
        public string type;
        public float x;
        public float distance;
        public float phase;
        public bool active = true;
        public float respawn;
        public GameObject go;
        public Renderer rend;
    }

    public class TrafficEntity
    {
        public float x;
        public float distance;
        public float speed;
        public int dir = 1;
        public int style;
        public float halfW = 0.95f;
        public float halfL = 2.25f;
        public bool active = true;
        public GameObject go;
    }

    public class PotholeEntity
    {
        public float x;
        public float distance;
        public float radius = 0.8f;
        public bool deep;
        public bool active = true;
        public bool hitByPlayer;
        public GameObject go;
    }

    public class RampEntity
    {
        public float x;
        public float distance;
        public bool active = true;
        public float pulse;
        public GameObject go;
    }

    public class NitroPadEntity
    {
        public float x;
        public float distance;
        public bool active = true;
        public float respawn;
        public GameObject go;
    }
}
