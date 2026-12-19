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

    // Teclado compartido P1-P4 con el mismo mapeo que la version web.
    public class MotorInput
    {
        private readonly MotorControl[] ctrls = new MotorControl[4];

        public MotorInput()
        {
            for (int i = 0; i < 4; i++) ctrls[i] = new MotorControl();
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
            return c;
        }
    }
}
