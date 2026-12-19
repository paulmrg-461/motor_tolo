using UnityEngine;

namespace MotorTolo
{
    public class MotorControl
    {
        public float throttle;
        public float brake;
        public float steer;
        public bool hitL;
        public bool hitR;
        public bool nitroHeld;
        public bool horn;
        public bool usePedo;

        public void Clear()
        {
            throttle = 0f;
            brake = 0f;
            steer = 0f;
            hitL = false;
            hitR = false;
            nitroHeld = false;
            horn = false;
            usePedo = false;
        }
    }

    // Teclado compartido P1-P4, mandos (ejes Joy1X..Joy4Y de InputManager.asset)
    // y controles tactiles para Android. Mismo mapeo que la version web.
    public class MotorInput
    {
        private readonly MotorControl[] ctrls = new MotorControl[4];

        private static readonly string[] JoyXNames = { "Joy1X", "Joy2X", "Joy3X", "Joy4X" };
        private static readonly string[] JoyYNames = { "Joy1Y", "Joy2Y", "Joy3Y", "Joy4Y" };
        private static readonly KeyCode[] JoyA = { KeyCode.Joystick1Button0, KeyCode.Joystick2Button0, KeyCode.Joystick3Button0, KeyCode.Joystick4Button0 };
        private static readonly KeyCode[] JoyB = { KeyCode.Joystick1Button1, KeyCode.Joystick2Button1, KeyCode.Joystick3Button1, KeyCode.Joystick4Button1 };
        private static readonly KeyCode[] JoyX = { KeyCode.Joystick1Button2, KeyCode.Joystick2Button2, KeyCode.Joystick3Button2, KeyCode.Joystick4Button2 };
        private static readonly KeyCode[] JoyY = { KeyCode.Joystick1Button3, KeyCode.Joystick2Button3, KeyCode.Joystick3Button3, KeyCode.Joystick4Button3 };
        private static readonly KeyCode[] JoyLB = { KeyCode.Joystick1Button4, KeyCode.Joystick2Button4, KeyCode.Joystick3Button4, KeyCode.Joystick4Button4 };
        private static readonly KeyCode[] JoyRB = { KeyCode.Joystick1Button5, KeyCode.Joystick2Button5, KeyCode.Joystick3Button5, KeyCode.Joystick4Button5 };
        private static readonly KeyCode[] JoyStart = { KeyCode.Joystick1Button7, KeyCode.Joystick2Button7, KeyCode.Joystick3Button7, KeyCode.Joystick4Button7 };
        private static bool joyAxesChecked;
        private static bool joyAxesOk = true;

        // Tactil Android (lo escribe MotorUI con los botones en pantalla).
        public bool TouchModeEnabled;
        public bool TouchLeft;
        public bool TouchRight;
        public bool TouchBrake;
        public bool TouchNitro;
        public bool TouchPunchL;
        public bool TouchPunchR;
        public bool TouchHorn;
        private bool prevTouchL;
        private bool prevTouchR;
        private bool prevTouchHorn;

        public MotorInput()
        {
            for (int i = 0; i < 4; i++) ctrls[i] = new MotorControl();
        }

        private static float JoyAxis(string[] names, int slot)
        {
            if (!joyAxesChecked)
            {
                joyAxesChecked = true;
                try { Input.GetAxisRaw(JoyXNames[0]); }
                catch (System.Exception) { joyAxesOk = false; }
            }
            if (!joyAxesOk) return 0f;
            try { return Input.GetAxisRaw(names[Mathf.Clamp(slot, 0, 3)]); }
            catch (System.Exception) { return 0f; }
        }

        public static bool GamepadStartPressed()
        {
            for (int i = 0; i < JoyStart.Length; i++)
                if (Input.GetKeyDown(JoyStart[i])) return true;
            return false;
        }

        public void ClearTouch()
        {
            TouchLeft = false; TouchRight = false; TouchBrake = false; TouchNitro = false;
            TouchPunchL = false; TouchPunchR = false; TouchHorn = false;
        }

        public MotorControl Read(int slot, int humans)
        {
            MotorControl c = ctrls[Mathf.Clamp(slot, 0, 3)];
            c.Clear();
            KeyCode up, down, left, right, hitL, hitR, nitro, horn;
            switch (slot)
            {
                case 0:
                    up = KeyCode.W; down = KeyCode.S; left = KeyCode.A; right = KeyCode.D;
                    hitL = KeyCode.Q; hitR = KeyCode.E; nitro = KeyCode.Space; horn = KeyCode.F;
                    break;
                case 1:
                    up = KeyCode.UpArrow; down = KeyCode.DownArrow; left = KeyCode.LeftArrow; right = KeyCode.RightArrow;
                    hitL = KeyCode.Comma; hitR = KeyCode.Period; nitro = KeyCode.RightShift; horn = KeyCode.Slash;
                    break;
                case 2:
                    up = KeyCode.I; down = KeyCode.K; left = KeyCode.J; right = KeyCode.L;
                    hitL = KeyCode.U; hitR = KeyCode.O; nitro = KeyCode.Y; horn = KeyCode.H;
                    break;
                default:
                    up = KeyCode.Keypad8; down = KeyCode.Keypad5; left = KeyCode.Keypad4; right = KeyCode.Keypad6;
                    hitL = KeyCode.Keypad7; hitR = KeyCode.Keypad9; nitro = KeyCode.Keypad0; horn = KeyCode.KeypadPlus;
                    break;
            }
            bool t = Input.GetKey(up);
            bool b = Input.GetKey(down);
            if (slot == 0 && humans <= 1)
            {
                t = t || Input.GetKey(KeyCode.UpArrow);
                b = b || Input.GetKey(KeyCode.DownArrow);
                bool l2 = Input.GetKey(KeyCode.LeftArrow);
                bool r2 = Input.GetKey(KeyCode.RightArrow);
                if (Input.GetKey(KeyCode.A) || l2) c.steer -= 1f;
                if (Input.GetKey(KeyCode.D) || r2) c.steer += 1f;
            }
            else
            {
                if (Input.GetKey(left)) c.steer -= 1f;
                if (Input.GetKey(right)) c.steer += 1f;
            }
            if (t) c.throttle = 1f;
            if (b) c.brake = 1f;
            c.hitL = Input.GetKeyDown(hitL);
            c.hitR = Input.GetKeyDown(hitR);
            c.nitroHeld = Input.GetKey(nitro) || (slot == 0 && Input.GetKey(KeyCode.LeftShift));
            c.horn = Input.GetKeyDown(horn);
            c.usePedo = Input.GetKeyDown(KeyCode.G) && slot == 0;
            if (slot == 0 && humans <= 1)
            {
                if (Input.GetKeyDown(KeyCode.J)) c.hitL = true;
                if (Input.GetKeyDown(KeyCode.K)) c.hitR = true;
                if (Input.GetKeyDown(KeyCode.H)) c.horn = true;
            }
            int js = Mathf.Clamp(slot, 0, 3);
            float jx = JoyAxis(JoyXNames, js);
            if (Mathf.Abs(jx) > 0.19f) c.steer = Mathf.Clamp(c.steer + jx, -1f, 1f);
            if (Input.GetKey(JoyA[js])) c.throttle = 1f;
            if (Input.GetKey(JoyB[js])) { c.brake = 1f; c.throttle = 0f; }
            if (Input.GetKeyDown(JoyX[js])) c.hitL = true;
            if (Input.GetKeyDown(JoyY[js])) c.hitR = true;
            if (Input.GetKey(JoyRB[js])) c.nitroHeld = true;
            if (Input.GetKeyDown(JoyLB[js])) c.horn = true;
            if (TouchModeEnabled && slot == 0 && humans <= 1)
            {
                if (TouchLeft) c.steer -= 1f;
                if (TouchRight) c.steer += 1f;
                c.steer = Mathf.Clamp(c.steer, -1f, 1f);
                if (TouchBrake) { c.brake = 1f; c.throttle = 0f; }
                else if (c.throttle <= 0.1f) c.throttle = 1f;
                if (TouchNitro) c.nitroHeld = true;
                if (TouchPunchL && !prevTouchL) c.hitL = true;
                if (TouchPunchR && !prevTouchR) c.hitR = true;
                if (TouchHorn && !prevTouchHorn) c.horn = true;
                prevTouchL = TouchPunchL;
                prevTouchR = TouchPunchR;
                prevTouchHorn = TouchHorn;
            }
            return c;
        }
    }
}
