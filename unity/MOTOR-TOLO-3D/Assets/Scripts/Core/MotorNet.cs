using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;
using UnityEngine;

namespace MotorTolo
{
    public class MotorNetPeer
    {
        public int id;
        public string name = "PILOTO";
        public int riderIdx;
        public EndPoint endPoint;
        public float lastSeen;
        public int racerIndex = -1;
    }

    // Multijugador LAN/WiFi por UDP (funciona en Windows, Linux y Android).
    // El anfitrion simula la carrera y manda snapshots a 20 Hz; los clientes
    // mandan su entrada y dibujan el estado recibido. Puerto 45873.
    public class MotorNet
    {
        public const int Port = 45873;

        private readonly MotorGame game;
        private Socket sock;
        private EndPoint hostEnd;
        private readonly byte[] rxBuf = new byte[4096];
        private readonly StringBuilder sb = new StringBuilder(1024);
        private float snapAccum;
        private float menuAccum;
        private readonly MotorControl clientCtrl = new MotorControl();

        public string mode = "";
        public string status = "Sin conexion";
        public string localIp = "127.0.0.1";
        public bool connected;
        public int myClientId;
        public readonly List<MotorNetPeer> clients = new List<MotorNetPeer>();

        // Roster recibido por el cliente en el mensaje G.
        public int pendingRoute;
        public int pendingDiff;
        public int pendingLocalIdx = -1;
        public int pendingRacerCount;
        public readonly int[] pendingRiderIdx = new int[6];
        public readonly int[] pendingGrid = new int[6];
        public readonly bool[] pendingIsPlayer = new bool[6];
        public readonly bool[] pendingIsRemote = new bool[6];
        public readonly bool[] pendingIsHost = new bool[6];

        public MotorNet(MotorGame g)
        {
            game = g;
        }

        public void Dispose()
        {
            CloseSocket();
        }

        private void CloseSocket()
        {
            if (sock != null)
            {
                try { sock.Close(); } catch (Exception) { }
                sock = null;
            }
            hostEnd = null;
        }

        public void Leave()
        {
            if (sock != null && mode == "client" && myClientId > 0) SendRaw("Q|" + myClientId);
            if (sock != null && mode == "host")
            {
                for (int i = 0; i < clients.Count; i++) SendToPeer(clients[i], "X|Anfitrion cerro la sala");
            }
            CloseSocket();
            mode = "";
            connected = false;
            status = "Sin conexion";
            myClientId = 0;
            clients.Clear();
        }

        private void OpenSocket(int port)
        {
            CloseSocket();
            sock = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
            sock.Blocking = false;
            sock.EnableBroadcast = true;
            sock.Bind(new IPEndPoint(IPAddress.Any, port));
        }

        public void StartHost()
        {
            Leave();
            try
            {
                OpenSocket(Port);
                mode = "host";
                connected = true;
                localIp = LocalIp();
                status = "Sala creada en " + localIp + ":" + Port;
            }
            catch (Exception e)
            {
                status = "No se pudo crear la sala: " + e.Message;
                CloseSocket();
                mode = "";
            }
        }

        public void Join(string ip)
        {
            Leave();
            try
            {
                OpenSocket(0);
                IPAddress addr;
                if (string.IsNullOrEmpty(ip) || !IPAddress.TryParse(ip.Trim(), out addr)) addr = IPAddress.Loopback;
                hostEnd = new IPEndPoint(addr, Port);
                mode = "client";
                connected = true;
                myClientId = 0;
                status = "Conectando a " + addr + "...";
                SendRaw("J|" + Mathf.Clamp(game.save.rider, 0, MotorData.Riders.Length - 1));
            }
            catch (Exception e)
            {
                status = "No se pudo conectar: " + e.Message;
                CloseSocket();
                mode = "";
                connected = false;
            }
        }

        public static string LocalIp()
        {
            try
            {
                IPAddress[] addrs = Dns.GetHostAddresses(Dns.GetHostName());
                for (int i = 0; i < addrs.Length; i++)
                    if (addrs[i].AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(addrs[i]))
                        return addrs[i].ToString();
            }
            catch (Exception) { }
            return "127.0.0.1";
        }

        private void SendRaw(string msg)
        {
            if (sock == null || hostEnd == null) return;
            try
            {
                byte[] bytes = Encoding.UTF8.GetBytes(msg);
                sock.SendTo(bytes, hostEnd);
            }
            catch (Exception) { }
        }

        private void SendToPeer(MotorNetPeer peer, string msg)
        {
            if (sock == null || peer == null || peer.endPoint == null) return;
            try
            {
                byte[] bytes = Encoding.UTF8.GetBytes(msg);
                sock.SendTo(bytes, peer.endPoint);
            }
            catch (Exception) { }
        }

        private static string F(float v)
        {
            return v.ToString("0.###", CultureInfo.InvariantCulture);
        }

        private static float Pf(string s)
        {
            float v;
            return float.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) ? v : 0f;
        }

        private static int Pi(string s)
        {
            int v;
            return int.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out v) ? v : 0;
        }

        public void Tick(float dt)
        {
            if (sock == null || string.IsNullOrEmpty(mode)) return;
            ReceiveAll();
            if (mode == "host")
            {
                float now = Time.unscaledTime;
                for (int i = clients.Count - 1; i >= 0; i--)
                {
                    MotorNetPeer c = clients[i];
                    if (now - c.lastSeen > 4f)
                    {
                        game.ReleaseNetRacer(c.id);
                        clients.RemoveAt(i);
                    }
                }
                status = "Sala " + localIp + ":" + Port + " · " + clients.Count + " conectado" + (clients.Count == 1 ? "" : "s");
                snapAccum += dt;
                if (snapAccum >= 0.05f)
                {
                    snapAccum = 0f;
                    if (game.state == "countdown" || game.state == "race" || game.state == "finished")
                        SendSnapshot();
                }
                menuAccum += dt;
                if (menuAccum >= 0.35f)
                {
                    menuAccum = 0f;
                    if (game.state == "menu" && clients.Count > 0)
                    {
                        for (int i = 0; i < clients.Count; i++) SendToPeer(clients[i], "M");
                    }
                }
            }
            else if (mode == "client")
            {
                if (connected && myClientId > 0 && game.state != "menu" && game.state != "finished")
                {
                    MotorControl c = game.input.Read(0, 1);
                    if (game.save.autoThrottle && c.brake <= 0.1f) c.throttle = 1f;
                    clientCtrl.steer = c.steer;
                    clientCtrl.throttle = c.throttle;
                    clientCtrl.brake = c.brake;
                    clientCtrl.nitroHeld = c.nitroHeld;
                    if (c.hitL) clientCtrl.hitL = true;
                    if (c.hitR) clientCtrl.hitR = true;
                    if (c.horn) clientCtrl.horn = true;
                }
                snapAccum += dt;
                if (snapAccum >= 0.05f)
                {
                    snapAccum = 0f;
                    SendClientInput();
                }
            }
        }

        public void SendMenu()
        {
            if (mode != "host") return;
            for (int i = 0; i < clients.Count; i++) SendToPeer(clients[i], "M");
        }

        private void SendClientInput()
        {
            if (!connected || myClientId <= 0 || game.state == "menu" || game.state == "finished") return;
            MotorControl c = clientCtrl;
            sb.Length = 0;
            sb.Append("I;").Append(myClientId).Append(';')
                .Append(F(c.steer)).Append(';')
                .Append(F(c.throttle)).Append(';')
                .Append(F(c.brake)).Append(';')
                .Append(c.hitL ? '1' : '0').Append(';')
                .Append(c.hitR ? '1' : '0').Append(';')
                .Append(c.nitroHeld ? '1' : '0').Append(';')
                .Append(c.horn ? '1' : '0');
            SendRaw(sb.ToString());
            c.hitL = false;
            c.hitR = false;
            c.horn = false;
        }

        private void SendSnapshot()
        {
            if (clients.Count == 0) return;
            sb.Length = 0;
            sb.Append("S;").Append(game.state).Append(';')
                .Append(F(game.raceTime)).Append(';')
                .Append(F(game.countdown)).Append(';')
                .Append(game.racers.Count);
            for (int i = 0; i < game.racers.Count; i++)
            {
                MotorRacer r = game.racers[i];
                int flags = (r.crashed ? 1 : 0) | (r.dead ? 2 : 0) | (r.finished ? 4 : 0) |
                            (r.boosting ? 8 : 0) | (r.eliminated ? 16 : 0) | (r.drifting ? 32 : 0);
                sb.Append(';')
                    .Append(F(r.distance)).Append(',')
                    .Append(F(r.x)).Append(',')
                    .Append(F(r.speed)).Append(',')
                    .Append(F(r.steer)).Append(',')
                    .Append(F(r.hp)).Append(',')
                    .Append(F(r.maxHp)).Append(',')
                    .Append(F(r.boost)).Append(',')
                    .Append(F(r.shield)).Append(',')
                    .Append(string.IsNullOrEmpty(r.weapon) ? "fists" : r.weapon).Append(',')
                    .Append(r.uses).Append(',')
                    .Append(flags).Append(',')
                    .Append(F(r.airY)).Append(',')
                    .Append(r.finishPlace);
            }
            string msg = sb.ToString();
            for (int i = 0; i < clients.Count; i++) SendToPeer(clients[i], msg);
        }

        public void SendStartRoster()
        {
            if (mode != "host" || clients.Count == 0) return;
            for (int ci = 0; ci < clients.Count; ci++)
            {
                MotorNetPeer peer = clients[ci];
                if (peer.racerIndex < 0) continue;
                sb.Length = 0;
                sb.Append("G;").Append(Mathf.Clamp(game.save.route, 0, MotorData.Routes.Length - 1))
                    .Append(';').Append(Mathf.Clamp(game.save.difficulty, 0, 2))
                    .Append(';').Append(peer.racerIndex)
                    .Append(';').Append(game.racers.Count);
                for (int i = 0; i < game.racers.Count; i++)
                {
                    MotorRacer r = game.racers[i];
                    int cfgIdx = game.RiderIndex(r.cfg);
                    int flag = r.isPlayer ? 1 : (r.netControlled ? 2 : 0);
                    sb.Append(';').Append(cfgIdx).Append(',').Append(r.gridSlot).Append(',').Append(flag);
                }
                SendToPeer(peer, sb.ToString());
            }
        }

        private void ReceiveAll()
        {
            for (int k = 0; k < 20; k++)
            {
                try
                {
                    EndPoint remote = new IPEndPoint(IPAddress.Any, 0);
                    int n = sock.ReceiveFrom(rxBuf, ref remote);
                    if (n <= 0) break;
                    string msg = Encoding.UTF8.GetString(rxBuf, 0, n);
                    if (string.IsNullOrEmpty(msg)) continue;
                    if (mode == "host") HandleHost(msg, remote);
                    else HandleClient(msg);
                }
                catch (SocketException)
                {
                    break;
                }
                catch (Exception)
                {
                    break;
                }
            }
        }

        private MotorNetPeer FindPeerById(int id)
        {
            for (int i = 0; i < clients.Count; i++) if (clients[i].id == id) return clients[i];
            return null;
        }

        private MotorNetPeer FindPeerByEndPoint(EndPoint ep)
        {
            for (int i = 0; i < clients.Count; i++)
            {
                if (clients[i].endPoint != null && clients[i].endPoint.Equals(ep)) return clients[i];
                if (clients[i].endPoint != null && clients[i].endPoint.ToString() == ep.ToString()) return clients[i];
            }
            return null;
        }

        private void HandleHost(string msg, EndPoint remote)
        {
            string[] p = msg.Split(';');
            if (p.Length == 0) return;
            if (p[0] == "J")
            {
                if (p.Length < 2) return;
                int riderIdx = Mathf.Clamp(Pi(p[1]), 0, MotorData.Riders.Length - 1);
                MotorNetPeer existing = FindPeerByEndPoint(remote);
                if (existing != null)
                {
                    existing.lastSeen = Time.unscaledTime;
                    SendToPeer(existing, "W;" + existing.id);
                    return;
                }
                if (game.state != "menu" && game.state != "finished")
                {
                    MotorNetPeer temp = new MotorNetPeer();
                    temp.endPoint = remote;
                    SendToPeer(temp, "X;Carrera en curso, espera al menu");
                    return;
                }
                if (clients.Count >= 3)
                {
                    MotorNetPeer temp = new MotorNetPeer();
                    temp.endPoint = remote;
                    SendToPeer(temp, "X;Sala llena (max 4 jugadores)");
                    return;
                }
                int id = 1;
                while (FindPeerById(id) != null) id++;
                MotorNetPeer peer = new MotorNetPeer();
                peer.id = id;
                peer.riderIdx = riderIdx;
                peer.name = MotorData.Riders[riderIdx].full;
                peer.endPoint = remote;
                peer.lastSeen = Time.unscaledTime;
                clients.Add(peer);
                SendToPeer(peer, "W;" + peer.id);
            }
            else if (p[0] == "I")
            {
                if (p.Length < 9) return;
                int id = Pi(p[1]);
                MotorNetPeer peer = FindPeerById(id);
                if (peer == null || !peer.endPoint.Equals(remote)) return;
                peer.lastSeen = Time.unscaledTime;
                MotorRacer racer = null;
                for (int i = 0; i < game.racers.Count; i++)
                    if (game.racers[i].netSlot == id) { racer = game.racers[i]; break; }
                if (racer == null) return;
                MotorControl c = racer.ctrl;
                c.steer = Mathf.Clamp(Pf(p[2]), -1f, 1f);
                c.throttle = Mathf.Clamp01(Pf(p[3]));
                c.brake = Mathf.Clamp01(Pf(p[4]));
                if (p[5] == "1") c.hitL = true;
                if (p[6] == "1") c.hitR = true;
                c.nitroHeld = p[7] == "1";
                if (p[8] == "1") c.horn = true;
            }
            else if (p[0] == "Q")
            {
                if (p.Length < 2) return;
                int id = Pi(p[1]);
                MotorNetPeer peer = FindPeerById(id);
                if (peer == null) return;
                clients.Remove(peer);
                game.ReleaseNetRacer(id);
            }
        }

        private void HandleClient(string msg)
        {
            string[] p = msg.Split(';');
            if (p.Length == 0) return;
            if (p[0] == "W")
            {
                if (p.Length < 2) return;
                myClientId = Pi(p[1]);
                status = "Conectado · esperando que el anfitrion inicie";
            }
            else if (p[0] == "X")
            {
                status = p.Length > 1 ? p[1] : "Conexion rechazada";
            }
            else if (p[0] == "M")
            {
                if (game.state != "menu") game.EnterMenuFromNet();
            }
            else if (p[0] == "G")
            {
                if (p.Length < 6) return;
                pendingRoute = Pi(p[1]);
                pendingDiff = Pi(p[2]);
                pendingLocalIdx = Pi(p[3]);
                pendingRacerCount = Mathf.Clamp(Pi(p[4]), 1, 6);
                for (int i = 0; i < 6; i++)
                {
                    pendingRiderIdx[i] = 0; pendingGrid[i] = i; pendingIsPlayer[i] = false;
                    pendingIsRemote[i] = false; pendingIsHost[i] = false;
                }
                for (int i = 0; i < pendingRacerCount && 5 + i < p.Length; i++)
                {
                    string[] f = p[5 + i].Split(',');
                    if (f.Length < 3) continue;
                    pendingRiderIdx[i] = Mathf.Clamp(Pi(f[0]), 0, MotorData.Riders.Length - 1);
                    pendingGrid[i] = Mathf.Clamp(Pi(f[1]), 0, 5);
                    int flag = Pi(f[2]);
                    pendingIsHost[i] = flag == 1;
                    pendingIsRemote[i] = flag == 2;
                    pendingIsPlayer[i] = i == pendingLocalIdx;
                }
                game.StartNetClientRace();
            }
            else if (p[0] == "S")
            {
                if (p.Length < 6) return;
                ApplySnapshot(p);
            }
        }

        private void ApplySnapshot(string[] p)
        {
            string st = p[1];
            float raceTime = Pf(p[2]);
            float countdown = Pf(p[3]);
            int n = Mathf.Min(6, Pi(p[4]));
            if (st == "menu")
            {
                if (game.state != "menu") game.EnterMenuFromNet();
                return;
            }
            if (game.state == "menu")
            {
                // Llego un snapshot antes del roster: se ignora hasta recibir G.
                return;
            }
            game.raceTime = raceTime;
            if (st == "countdown") game.countdown = countdown;
            for (int i = 0; i < n && i < game.racers.Count && 5 + i < p.Length; i++)
            {
                string[] f = p[5 + i].Split(',');
                if (f.Length < 13) continue;
                MotorRacer r = game.racers[i];
                r.netHasTarget = true;
                r.netTDist = Pf(f[0]);
                r.netTX = Pf(f[1]);
                r.netTSpeed = Pf(f[2]);
                r.netTSteer = Pf(f[3]);
                r.netTHp = Pf(f[4]);
                r.netTMaxHp = Pf(f[5]);
                r.netTBoost = Pf(f[6]);
                r.netTShield = Pf(f[7]);
                r.netTWeapon = string.IsNullOrEmpty(f[8]) ? "fists" : f[8];
                r.netTUses = Pi(f[9]);
                r.netTFlags = Pi(f[10]);
                r.netTAirY = Pf(f[11]);
                r.netTPlace = Pi(f[12]);
            }
            if (st == "race" && game.state == "countdown")
            {
                game.state = "race";
            }
            else if (st == "finished" && game.state != "finished")
            {
                for (int i = 0; i < n && i < game.racers.Count; i++)
                {
                    MotorRacer r = game.racers[i];
                    if (!r.netHasTarget) continue;
                    r.finished = (r.netTFlags & 4) != 0;
                    r.dead = (r.netTFlags & 2) != 0;
                    r.crashed = (r.netTFlags & 1) != 0;
                    r.finishPlace = r.netTPlace;
                }
                game.FinishNetClient();
            }
        }

        public void ClientFrame(float dt)
        {
            if (game.player == null) return;
            float k = 1f - Mathf.Exp(-18f * dt);
            for (int i = 0; i < game.racers.Count; i++)
            {
                MotorRacer r = game.racers[i];
                if (!r.netHasTarget) continue;
                r.distance = Mathf.Lerp(r.distance, r.netTDist, k);
                r.x = Mathf.Lerp(r.x, r.netTX, k);
                r.speed = Mathf.Lerp(r.speed, r.netTSpeed, 1f - Mathf.Exp(-12f * dt));
                r.steer = Mathf.Lerp(r.steer, r.netTSteer, 1f - Mathf.Exp(-14f * dt));
                r.hp = Mathf.RoundToInt(r.netTHp);
                r.maxHp = Mathf.RoundToInt(r.netTMaxHp);
                r.boost = r.netTBoost;
                r.shield = r.netTShield;
                r.airY = r.netTAirY;
                r.airborne = r.airY > 0.05f;
                r.crashed = (r.netTFlags & 1) != 0;
                r.dead = (r.netTFlags & 2) != 0;
                r.finished = (r.netTFlags & 4) != 0;
                r.boosting = (r.netTFlags & 8) != 0;
                r.eliminated = (r.netTFlags & 16) != 0;
                r.drifting = (r.netTFlags & 32) != 0;
                r.uses = r.netTUses;
                if (r.finishPlace != r.netTPlace) r.finishPlace = r.netTPlace;
                if (r.weapon != r.netTWeapon)
                {
                    r.weapon = r.netTWeapon;
                    if (r.visual != null) MotorVisuals.SetHeldWeapon(r.visual, r.weapon);
                }
            }
            game.NetClientVisuals(dt);
        }
    }
}
