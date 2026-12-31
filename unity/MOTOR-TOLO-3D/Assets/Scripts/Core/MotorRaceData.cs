using System.Collections.Generic;

namespace MotorTolo
{
    public class MotorRaceStats
    {
        public int hits;
        public int kos;
        public int pickups;
        public float topSpeed;
        public int crashes;
        public int nearMisses;
        public int comboMax;
        public int furyCount;
        public int coinPickups;
        public int rutaCoins;
        public int jumps;
        public float airTime;
        public float bestAir;
        public int nitroPads;
        public int rams;
        public int perfectStarts;
        public int splitBonus;
        public int tricks;
        public float driftTime;
        public int drifts;
        public int cops;
        public int tramos;
        public int challengeCoins;
        public int challengesDone;

        public void Reset()
        {
            hits = 0; kos = 0; pickups = 0; topSpeed = 0f; crashes = 0; nearMisses = 0;
            comboMax = 0; furyCount = 0; coinPickups = 0; rutaCoins = 0; jumps = 0;
            airTime = 0f; bestAir = 0f; nitroPads = 0; rams = 0; perfectStarts = 0;
            splitBonus = 0; tricks = 0; driftTime = 0f; drifts = 0; cops = 0; tramos = 0;
            challengeCoins = 0; challengesDone = 0;
        }
    }

    public class MotorChallenge
    {
        public string id;
        public string icon;
        public string label;
        public float target;
        public float progress;
        public int reward;
        public bool done;
        public bool failed;
        public bool awarded;
    }

    public class MotorBoardRow
    {
        public int place;
        public string name;
        public bool isPlayer;
        public bool dead;
        public bool finished;
        public float time;
    }

    public class MotorRaceResult
    {
        public bool valid;
        public int place;
        public int total;
        public float time;
        public float bestTime;
        public bool eliminated;
        public bool newRecord;
        public bool elimination;
        public bool fuga;
        public bool fugaArrested;
        public int elimCount;
        public int fugaLives;
        public int fugaBonus;
        public int coinsEarned;
        public int coinsTotal;
        public int xpGained;
        public int xpTotal;
        public string rankName;
        public string rider;
        public string route;
        public string difficulty;
        public int kos;
        public int hits;
        public int pickups;
        public int topSpeed;
        public int comboMax;
        public int rutaCoins;
        public int jumps;
        public float bestAir;
        public int nitroPads;
        public int rams;
        public int tramos;
        public int cops;
        public bool nemesisBeaten;
        public string nemesisName;
        public bool cupActive;
        public bool cupComplete;
        public bool cupChampion;
        public int cupStage;
        public int cupPoints;
        public string cupNextRoute;
        public int challengesDone;
        public int challengeCoins;
        public readonly List<MotorBoardRow> board = new List<MotorBoardRow>(8);
    }
}
