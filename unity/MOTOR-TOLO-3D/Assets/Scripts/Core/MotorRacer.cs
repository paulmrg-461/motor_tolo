using UnityEngine;

namespace MotorTolo
{
    // Estado en tiempo de ejecucion de un corredor (humano, IA o La Tomba).
    // Las estadisticas base salen de MotorData (src/const.js) y del garage.
    public class MotorRacer
    {
        public RiderInfo cfg;
        public int id;
        public int gridSlot;
        public int localIdx = -1;
        public bool isLocal;
        public bool isPlayer;
        public bool isCop;
        public bool active = true;
        public bool isNemesis;

        public MotorBikeVisual visual;
        public readonly MotorControl ctrl = new MotorControl();

        // Posicion sobre la ruta
        public float x;
        public float distance;
        public float speed;
        public float steer;
        public float lean;
        public float leanVel;
        public float pitch;
        public float pitchVel;
        public float pitchVis;
        public float lateralVel;
        public float longAccel;
        public float loadGrip = 1f;
        public bool braking;
        public float airThrottle;
        public float throttleState;
        public float wheelie;
        public float wallCd;
        public float wheelspin = 1f;
        public float susp;
        public float suspVel;
        public float bob;

        // Combate / salud
        public int maxHp;
        public int hp;
        public float shield;
        public float invuln = 0.8f;
        public string weapon = "fists";
        public int uses = -1;
        public float attackCd;
        public float attackAnim;
        public int attackSide = 1;
        public float hitFlash;
        public float hitStun;
        public float hitRoll;
        public float hitRollVel;
        public float hitYaw;
        public float hitYawVel;
        public float riderRoll;
        public float riderRollVel;
        public float riderLean;
        public float riderLeanVel;
        public float riderPitch;
        public float riderPitchVel;
        public float riderTwist;
        public float riderTwistVel;
        public float riderLift;
        public float riderLiftVel;
        public float knockX;

        // Estados
        public float slowTimer;
        public float stunTimer;
        public float stagger;
        public bool crashed;
        public float crashTimer;
        public int crashSide = 1;
        public float crashT;
        public float crashSpeed;
        public float crashRoll;
        public bool crashRiderDetached;
        public Vector3 crashRiderPos;
        public Vector3 crashRiderVel;
        public Vector3 crashRiderSpin;
        public Vector3 crashRiderRot;
        public bool dead;
        public bool eliminated;
        public float deadT;
        public float potholeCd;
        public float carCd;
        public float bumperCd;
        public bool drifting;
        public float driftTime;
        public float driftSndCd;

        // Aire
        public bool airborne;
        public float airY;
        public float airVy;
        public float airTime;
        public float airMax;
        public float trickProgress;
        public bool trickDone;
        public float jumpMul = 1f;

        // Nitro
        public float boost = 100f;
        public bool boosting;
        public float boostMul = 1.24f;
        public float boostRegenMul = 1f;
        public float boostDrainMul = 1f;
        public float padTurbo;

        // Estadisticas derivadas
        public float baseMaxSpeed;
        public float power = 1f;
        public float accel = 14.2f;
        public float stability = 1f;
        public float damageMul = 1f;
        public float steerMul = 1f;
        public float airSteerMul = 0.35f;
        public string styleId = "balanced";

        // Resultado
        public int rank = 1;
        public bool finished;
        public int finishPlace;
        public float finishTime;
        public int kos;
        public int hits;
        public int pickups;
        public float combo;
        public float comboTimer;
        public float furyTimer;
        public bool slipstream;
        public float slipTime;
        public float hondaTimer;
        public int finalPlace;

        // IA
        public float aiLaneTimer;
        public float aiThinkTimer;
        public float aiTargetX;
        public float aiDesiredX;
        public bool aiDanger;
        public float aiBoostTimer;
        public float aiAttackTimer;
        public float aiAggro = 0.7f;
        public float aiLane;
        public bool aiHasLane;

        // La Tomba
        public float ramCd;
        public float sideFlip;
        public int copSide = 1;

        // Multijugador LAN/WiFi (MotorNet)
        public bool netControlled;
        public int netSlot = -1;
        public bool netHasTarget;
        public float netTDist;
        public float netTX;
        public float netTSpeed;
        public float netTSteer;
        public float netTHp;
        public float netTMaxHp;
        public float netTBoost;
        public float netTShield;
        public float netTAirY;
        public string netTWeapon = "fists";
        public int netTUses = -1;
        public int netTFlags;
        public int netTPlace;

        // Metas de carrera
        public bool startEarly;
        public bool startLate;
        public bool perfectStart;
        public bool wantBoost;

        // Temporales reutilizados (sin allocations por frame)
        public readonly Vector3 worldPos = new Vector3();
        public readonly Vector3 tmpVec = new Vector3();

        public void ResetReaction()
        {
            hitFlash = 0f;
            hitStun = 0f;
            lateralVel = 0f;
            longAccel = 0f;
            loadGrip = 1f;
            braking = false;
            airThrottle = 0f;
            throttleState = 0f;
            wheelie = 0f;
            wallCd = 0f;
            wheelspin = 1f;
            lean = 0f;
            leanVel = 0f;
            susp = 0f;
            suspVel = 0f;
            pitchVis = 0f;
            pitchVel = 0f;
            hitRoll = 0f;
            hitRollVel = 0f;
            hitYaw = 0f;
            hitYawVel = 0f;
            riderRoll = 0f;
            riderRollVel = 0f;
            riderLean = 0f;
            riderLeanVel = 0f;
            riderPitch = 0f;
            riderPitchVel = 0f;
            riderTwist = 0f;
            riderTwistVel = 0f;
            riderLift = 0f;
            riderLiftVel = 0f;
            knockX = 0f;
            crashRoll = 0f;
            crashRiderDetached = false;
            crashRiderPos = Vector3.zero;
            crashRiderVel = Vector3.zero;
            crashRiderSpin = Vector3.zero;
            crashRiderRot = Vector3.zero;
        }
    }
}
