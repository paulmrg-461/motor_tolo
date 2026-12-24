using UnityEngine;

// ============================================================
//  MOTOR TOLO 3D - datos migrados a Unity/C#
//  GENERADO por tools/export_motor_unity_data.mjs desde src/const.js.
//  42 pilotos, 8 rutas, 22 armas, estilos, neon, mejoras y frases.
// ============================================================
namespace MotorTolo
{
    [System.Serializable]
    public class RiderInfo
    {
        public string id, name, full, team, gender, size, bodyType, hairStyle, bikeStyle, bikeModel, bio;
        public int skin, hair, shirt, shorts, accent, bikeColor, bikeAccent;
        public float build;
        public bool beard, mustache, bigTeeth, camisilla;
    }

    [System.Serializable]
    public class RouteInfo
    {
        public string id, name, full, sub, desc, weather, scenery;
        public float length;
        public int lanes, traffic;
        public float roadHalf;
        public float curveA1, curveF1, curveA2, curveF2;
        public int skyTop, skyBottom, fog, ground, shoulder, road, leafColor, mountainColor;
        public float fogNear, fogFar;
        public bool rain, night, festival, snowCaps;
        public int[] cityPalette;
    }

    [System.Serializable]
    public class WeaponInfo
    {
        public string id, name, icon, hitSound;
        public float damage, reach, cooldown, knock, slow, stun, heal, shield;
        public int uses; // -1 = infinita (puno)
        public bool area, pickupOnly, hitLines;
    }

    [System.Serializable]
    public class DifficultyInfo
    {
        public string id, label;
        public float aiSpeed, aiAggro, aiHp, traffic;
    }

    [System.Serializable]
    public class UpgradeInfo
    {
        public string id, name, icon, desc;
    }

    [System.Serializable]
    public class NeonOption
    {
        public string id, label;
        public int color;
        public bool off;
    }

    [System.Serializable]
    public class PlayerStyleInfo
    {
        public string id, name, shortName, icon, color, desc, bonus;
    }

    [System.Serializable]
    public class PickupEntry
    {
        public string id;
        public int weight;
    }

    [System.Serializable]
    public class RiderSizeInfo
    {
        public string id, label;
        public float hp, speed, power, scale, stability, damageTaken;
    }

    [System.Serializable]
    public class BodyProfileInfo
    {
        public string id;
        public float hp, speed, power, stability, damageTaken;
    }

    public static class MotorData
    {
        public const string GameTitle = "MOTOR TOLO 3D";
        public const int MaxRacers = 6;
        public const float ChargeTime = 0.800f;
        public const float ChargeHeavy = 0.550f;
        public const int MaxUpgradeLevel = 5;
        public const int CupRoutes = 4;
        public static readonly int[] UpgradeCosts = { 60, 110, 170, 240, 320 };
        public static readonly int[] CupPoints = { 10, 7, 5, 3, 2, 1 };
        public static readonly string[] CupRouteIds = { "mercayork", "palogrande", "pichinguillo", "elchochal" };
        public static readonly int[] SlotColors = { 0x4b8cff, 0xffd23f, 0xff5b8d, 0x9bff5a };

        public static readonly RiderInfo[] Riders = new RiderInfo[]
        {
            new RiderInfo { id="vitor", name="VITOR TOLO", full="Vitor Tolo", team="ROJOS ABERICANOS", gender="male", size="big", bodyType="normal", hairStyle="short", bikeStyle="sport", bikeModel="sport_red", bio="El patrón del barrio. Aguanta y pega duro.", skin=14725256, hair=2365199, shirt=15217967, shorts=1778742, accent=16765503, bikeColor=15217967, bikeAccent=16765503, build=1.070f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="jorge", name="JORGE NITALES", full="Jorge Nitales", team="ROJOS ABERICANOS", gender="male", size="small", bodyType="thin", hairStyle="receding", bikeStyle="sport", bikeModel="auto", bio="Ratón de autopista: rápido y escurridizo.", skin=4926749, hair=1511692, shirt=3819353, shorts=2042436, accent=3729663, bikeColor=3718648, bikeAccent=928327, build=0.980f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="juanca", name="JUANCA CORRALES", full="Juanca Corrales", team="ROJOS ABERICANOS", gender="male", size="normal", bodyType="normal", hairStyle="bald", bikeStyle="cruiser", bikeModel="auto", bio="Corredor parejo, de los que no aflojan.", skin=15911335, hair=4863268, shirt=3050327, shorts=2042436, accent=16765503, bikeColor=3050327, bikeAccent=16765503, build=0.980f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="andres", name="ANDRES BRAVOLAS", full="Andres Bravolas", team="ROJOS ABERICANOS", gender="male", size="big", bodyType="fat", hairStyle="short", bikeStyle="touring", bikeModel="auto", bio="Gordo y más pesado que una tractomula: empuja y reparte.", skin=8014387, hair=1511692, shirt=15217967, shorts=1778742, accent=16765503, bikeColor=16739125, bikeAccent=2823688, build=1.120f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="lola", name="LOLA MERA", full="Lola Mera", team="ROJOS ABERICANOS", gender="female", size="small", bodyType="normal", hairStyle="afro", bikeStyle="sport", bikeModel="auto", bio="Ágil como gato callejero en moto prestada.", skin=4138521, hair=1315344, shirt=7024544, shorts=2363453, accent=3729663, bikeColor=10181878, bikeAccent=3729663, build=1.000f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="edgar", name="EDGAR GAJO", full="Edgar Gajo", team="ROJOS ABERICANOS", gender="male", size="big", bodyType="fat", hairStyle="afro", bikeStyle="cruiser", bikeModel="auto", bio="El tanque del combo: no corre, arrolla.", skin=7028520, hair=1183244, shirt=3881805, shorts=2829112, accent=10133672, bikeColor=4937059, bikeAccent=10133672, build=1.020f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="cilia", name="CILIA PRETEL GALLO", full="Cilia Pretel Gallo", team="AZULES SML", gender="female", size="small", bodyType="thin", hairStyle="long", bikeStyle="sport", bikeModel="auto", bio="Pilota fina y veloz, especialista en curvas.", skin=16769224, hair=9056061, shirt=16742344, shorts=2829112, accent=16777215, bikeColor=16742344, bikeAccent=16777215, build=0.940f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="davincho", name="DAVINCHO CHITO", full="Davincho Chito", team="AZULES SML", gender="male", size="normal", bodyType="normal", hairStyle="afro", bikeStyle="sport", bikeModel="auto", bio="Combinado del barrio: corre, golpea y no perdona.", skin=3744535, hair=986122, shirt=3108342, shorts=1514795, accent=3729663, bikeColor=3108342, bikeAccent=16765503, build=1.010f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="elsa", name="ELSA POLINDO", full="Elsa Polindo", team="AZULES SML", gender="female", size="small", bodyType="thin", hairStyle="long", bikeStyle="touring", bikeModel="auto", bio="Fría para manejar y más rápida que queja de suegra.", skin=16770768, hair=14212322, shirt=15857151, shorts=2829112, accent=3729663, bikeColor=14870768, bikeAccent=3729663, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="aquiles", name="AQUILES CASTRO", full="Aquiles Castro", team="AZULES SML", gender="male", size="big", bodyType="fat", hairStyle="bald", bikeStyle="cruiser", bikeModel="auto", bio="Mole de moto: donde pega, deja marca.", skin=5123872, hair=1315860, shirt=3108342, shorts=1054243, accent=3729663, bikeColor=1920728, bikeAccent=3729663, build=1.050f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="rosa", name="ROSA MESA", full="Rosa Mesa", team="AZULES SML", gender="female", size="big", bodyType="fat", hairStyle="afro", bikeStyle="touring", bikeModel="auto", bio="Pesada al golpear y con aguante de sobra.", skin=8014387, hair=1708558, shirt=3123279, shorts=1778752, accent=16765503, bikeColor=3123279, bikeAccent=16765503, build=1.000f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="hetor", name="HETOR TOLEADO RICO", full="Hetor Toleado Rico", team="VERDES PANADERAS", gender="male", size="big", bodyType="fat", hairStyle="receding", bikeStyle="cruiser", bikeModel="auto", bio="Leyenda del rebusque sobre dos ruedas.", skin=13673340, hair=2759186, shirt=3123279, shorts=1522210, accent=16765503, bikeColor=1409085, bikeAccent=16765503, build=1.040f, beard=false, mustache=true, bigTeeth=false, camisilla=false },
            new RiderInfo { id="juanerexion", name="JUAN EREXION", full="Juan Erexion", team="VERDES PANADERAS", gender="male", size="small", bodyType="thin", hairStyle="afro", bikeStyle="sport", bikeModel="auto", bio="Extremo verdugo de las panaderías: pura velocidad y regate en moto.", skin=4138265, hair=1051658, shirt=3123279, shorts=1334314, accent=16765503, bikeColor=3123279, bikeAccent=16765503, build=0.980f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="larrycapija", name="LARRY CAPIJA", full="Larry Capija", team="VERDES PANADERAS", gender="male", size="normal", bodyType="normal", hairStyle="bald", bikeStyle="touring", bikeModel="auto", bio="El capo de las panaderas: cabeza fría y mano pesada.", skin=16241589, hair=4861724, shirt=3123279, shorts=1334314, accent=16765503, bikeColor=3123279, bikeAccent=16765503, build=1.000f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="larrycanonga", name="LARRY CANONGA", full="Larry Canonga", team="VERDES PANADERAS", gender="male", size="big", bodyType="fat", hairStyle="straight", bikeStyle="cruiser", bikeModel="auto", bio="Canonga de verdad: donde pone la moto, nadie pasa.", skin=6043170, hair=1183244, shirt=3123279, shorts=1334314, accent=16765503, bikeColor=3123279, bikeAccent=16765503, build=1.060f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="mariconazo", name="MARI CONAZO", full="Mari Conazo", team="VERDES PANADERAS", gender="female", size="small", bodyType="normal", hairStyle="long", bikeStyle="sport", bikeModel="auto", bio="La reina de las panaderas: se mete por cualquier hueco.", skin=16769996, hair=2759186, shirt=3123279, shorts=1334314, accent=16765503, bikeColor=3123279, bikeAccent=16765503, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="elvergadura", name="ELVER GADURA", full="Elver Gadura", team="AMARILLOS BUCARACHESTER", gender="male", size="big", bodyType="fat", hairStyle="afro", bikeStyle="cruiser", bikeModel="auto", bio="Elver Gadura, el músculo amarillo que empuja sin pedir permiso.", skin=3810072, hair=854794, shirt=16765503, shorts=9071104, accent=3108342, bikeColor=16765503, bikeAccent=3108342, build=1.040f, beard=false, mustache=true, bigTeeth=false, camisilla=false },
            new RiderInfo { id="stevenoso", name="STEVEN OSO", full="Steven Oso", team="AMARILLOS BUCARACHESTER", gender="male", size="big", bodyType="fat", hairStyle="straight", bikeStyle="cruiser", bikeModel="auto", bio="Oso de Bucarachester: abraza la curva y no suelta el acelerador.", skin=16769220, hair=7031342, shirt=16765503, shorts=9071104, accent=3108342, bikeColor=16765503, bikeAccent=3108342, build=1.020f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="luchinbolanos", name="LUCHIN BOLANOS", full="Luchin Bolanos", team="AMARILLOS BUCARACHESTER", gender="male", size="small", bodyType="thin", hairStyle="bald", bikeStyle="sport", bikeModel="auto", bio="Luchín es puro nervio: pasa pegado al tráfico como si nada.", skin=3087380, hair=723465, shirt=16765503, shorts=9071104, accent=3108342, bikeColor=16765503, bikeAccent=3108342, build=1.020f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="gabrielcholillo", name="GABRIEL CHOLILLO", full="Gabriel Cholillo", team="AMARILLOS BUCARACHESTER", gender="male", size="normal", bodyType="normal", hairStyle="receding", bikeStyle="touring", bikeModel="auto", bio="El Cholillo corre fino y golpea con la precisión de un reloj.", skin=11893330, hair=2365199, shirt=16765503, shorts=9071104, accent=3108342, bikeColor=16765503, bikeAccent=3108342, build=1.000f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="yolarayo", name="YOLA RAYO", full="Yola Rayo", team="AMARILLOS BUCARACHESTER", gender="female", size="small", bodyType="thin", hairStyle="bun", bikeStyle="sport", bikeModel="auto", bio="Yola Rayo: literalmente un rayo amarillo sobre ruedas.", skin=9066296, hair=1708558, shirt=16765503, shorts=9071104, accent=3108342, bikeColor=16765503, bikeAccent=3108342, build=0.960f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="benitocamelo", name="BENITO CAMELO", full="Benito Camelo", team="ROSADAS PAISA FE", gender="male", size="small", bodyType="thin", hairStyle="straight", bikeStyle="sport", bikeModel="auto", bio="Benito Camelo llega con hambre de podio y una sonrisa tramposa.", skin=16771796, hair=3810326, shirt=16735117, shorts=9379143, accent=3729663, bikeColor=16735117, bikeAccent=3729663, build=0.960f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="robertgalarga", name="ROBERT GALARGA", full="Robert Galarga", team="ROSADAS PAISA FE", gender="male", size="big", bodyType="fat", hairStyle="afro", bikeStyle="cruiser", bikeModel="auto", bio="Galarga es pesado como bolsa de arena y empuja con todo.", skin=3941144, hair=1051658, shirt=16735117, shorts=9379143, accent=3729663, bikeColor=16735117, bikeAccent=3729663, build=1.040f, beard=false, mustache=true, bigTeeth=false, camisilla=false },
            new RiderInfo { id="elsacapunta", name="ELSA CAPUNTA", full="Elsa Capunta", team="ROSADAS PAISA FE", gender="female", size="big", bodyType="fat", hairStyle="long", bikeStyle="cruiser", bikeModel="auto", bio="La jefa de las Paisa Fe: frena tarde y acelera temprano.", skin=14262391, hair=1708558, shirt=16735117, shorts=9379143, accent=3729663, bikeColor=16735117, bikeAccent=3729663, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="yositokotukuka", name="YOSITOKO TUKUKA", full="Yositoko Tukuka", team="ROSADAS PAISA FE", gender="female", size="normal", bodyType="normal", hairStyle="bun", bikeStyle="touring", bikeModel="auto", bio="Yositoko sabe esperar el momento y aparecer en la última curva.", skin=3810328, hair=854794, shirt=16735117, shorts=9379143, accent=3729663, bikeColor=16735117, bikeAccent=3729663, build=1.000f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="ailentejas", name="AILEN TEJAS", full="Ailen Tejas", team="ROSADAS PAISA FE", gender="female", size="small", bodyType="thin", hairStyle="straight", bikeStyle="sport", bikeModel="auto", bio="Ailen Tejas es liviana, rápida y difícil de alcanzar.", skin=16770255, hair=1577228, shirt=16735117, shorts=9379143, accent=3729663, bikeColor=16735117, bikeAccent=3729663, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="elbaginon", name="ELBA GINON", full="Elba Ginon", team="MORADOS DEL BARRIO", gender="female", size="small", bodyType="thin", hairStyle="long", bikeStyle="sport", bikeModel="auto", bio="Elba Ginon maneja con clase y no le regala nada a nadie.", skin=7028520, hair=1314828, shirt=9133302, shorts=3874170, accent=3729663, bikeColor=9133302, bikeAccent=3729663, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="elviolao", name="ELVIO LAO", full="Elvio Lao", team="MORADOS DEL BARRIO", gender="male", size="normal", bodyType="normal", hairStyle="receding", bikeStyle="touring", bikeModel="auto", bio="Elvio Lao es el cerebro del pelotón morado: calcula y ejecuta.", skin=13208931, hair=1708558, shirt=9133302, shorts=3874170, accent=3729663, bikeColor=9133302, bikeAccent=3729663, build=1.000f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="kerrycopito", name="KERRY COPITO", full="Kerry Copito", team="MORADOS DEL BARRIO", gender="female", size="small", bodyType="thin", hairStyle="straight", bikeStyle="sport", bikeModel="auto", bio="Kerry Copito es pura agilidad: se cuela donde nadie cabe.", skin=16241330, hair=2365199, shirt=9133302, shorts=3874170, accent=3729663, bikeColor=9133302, bikeAccent=3729663, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="zoilacerda", name="ZOILA CERDA", full="Zoila Cerda", team="MORADOS DEL BARRIO", gender="female", size="big", bodyType="fat", hairStyle="afro", bikeStyle="cruiser", bikeModel="auto", bio="Zoila Cerda aguanta lo que le tiren y responde con intereses.", skin=3810072, hair=854794, shirt=9133302, shorts=3874170, accent=3729663, bikeColor=9133302, bikeAccent=3729663, build=1.020f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="monicagalindo", name="MONICA GALINDO", full="Monica Galindo", team="MORADOS DEL BARRIO", gender="female", size="big", bodyType="fat", hairStyle="bun", bikeStyle="cruiser", bikeModel="auto", bio="Mónica Galindo es el ancla del equipo morado: firme y sin miedo.", skin=6175268, hair=2759186, shirt=9133302, shorts=3874170, accent=3729663, bikeColor=9133302, bikeAccent=3729663, build=1.020f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="pacogerte", name="PACO GERTE", full="Paco Gerte", team="DORADOS DEL CHOCO", gender="male", size="big", bodyType="fat", hairStyle="afro", bikeStyle="cruiser", bikeModel="auto", bio="Paco Gerte, el dorado bravo del Chocó: pega fuerte y corre más.", skin=4926749, hair=920586, shirt=16758531, shorts=9067008, accent=1778752, bikeColor=16758531, bikeAccent=1778752, build=1.040f, beard=false, mustache=true, bigTeeth=false, camisilla=false },
            new RiderInfo { id="rosamelpito", name="ROSA MELPITO", full="Rosa Melpito", team="DORADOS DEL CHOCO", gender="female", size="small", bodyType="thin", hairStyle="long", bikeStyle="sport", bikeModel="auto", bio="Rosa Melpito es esbelta, rápida y no perdona una recta.", skin=14262391, hair=1183244, shirt=16758531, shorts=9067008, accent=1778752, bikeColor=16758531, bikeAccent=1778752, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="susanaoria", name="SUSANA ORIA", full="Susana Oria", team="DORADOS DEL CHOCO", gender="female", size="normal", bodyType="normal", hairStyle="straight", bikeStyle="touring", bikeModel="auto", bio="Susana Oria mantiene el ritmo y aparece cuando hay que aparecer.", skin=9066296, hair=2759186, shirt=16758531, shorts=9067008, accent=1778752, bikeColor=16758531, bikeAccent=1778752, build=1.000f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="teodoroelano", name="TEODORO ELANO", full="Teodoro Elano", team="DORADOS DEL CHOCO", gender="male", size="small", bodyType="thin", hairStyle="bald", bikeStyle="sport", bikeModel="auto", bio="Teodoro Elano corre como alma que lleva el diablo.", skin=3810328, hair=854794, shirt=16758531, shorts=9067008, accent=1778752, bikeColor=16758531, bikeAccent=1778752, build=0.960f, beard=true, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="rosamelcacho", name="ROSA MELCACHO", full="Rosa Melcacho", team="DORADOS DEL CHOCO", gender="female", size="big", bodyType="fat", hairStyle="bun", bikeStyle="cruiser", bikeModel="auto", bio="Rosa Melcacho es el tanque dorado: empuja y deja huella.", skin=13208931, hair=1577228, shirt=16758531, shorts=9067008, accent=1778752, bikeColor=16758531, bikeAccent=1778752, build=1.020f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="almamarcelagozo", name="ALMA MARCELA GOZO", full="Alma Marcela Gozo", team="NARANJAS CALLEJERAS", gender="female", size="normal", bodyType="normal", hairStyle="bun", bikeStyle="touring", bikeModel="auto", bio="Alma Marcela Gozo le pone sazón a cada curva.", skin=5911841, hair=920586, shirt=16747050, shorts=9059584, accent=16777215, bikeColor=16747050, bikeAccent=16777215, build=1.000f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="emamariarico", name="EMA MARIA RICO", full="Ema Maria Rico", team="NARANJAS CALLEJERAS", gender="female", size="small", bodyType="thin", hairStyle="long", bikeStyle="sport", bikeModel="auto", bio="Ema María Rico es chiquita pero deja a todos atrás.", skin=3416087, hair=789001, shirt=16747050, shorts=9059584, accent=16777215, bikeColor=16747050, bikeAccent=16777215, build=0.950f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="analisamelano", name="ANA LISA MELANO", full="Ana Lisa Melano", team="NARANJAS CALLEJERAS", gender="female", size="normal", bodyType="normal", hairStyle="straight", bikeStyle="touring", bikeModel="auto", bio="Ana Lisa Melano analiza la pista y ataca en el momento justo.", skin=16241330, hair=2759186, shirt=16747050, shorts=9059584, accent=16777215, bikeColor=16747050, bikeAccent=16777215, build=1.000f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="cesarnoso", name="CESAR NOSO", full="Cesar Noso", team="NARANJAS CALLEJERAS", gender="male", size="big", bodyType="fat", hairStyle="afro", bikeStyle="cruiser", bikeModel="auto", bio="César Noso es el peso pesado naranja: aguanta y responde.", skin=5911841, hair=1708558, shirt=16747050, shorts=9059584, accent=16777215, bikeColor=16747050, bikeAccent=16777215, build=1.040f, beard=false, mustache=true, bigTeeth=false, camisilla=false },
            new RiderInfo { id="deboramelo", name="DEBORA MELO", full="Debora Melo", team="NARANJAS CALLEJERAS", gender="female", size="big", bodyType="fat", hairStyle="bun", bikeStyle="cruiser", bikeModel="auto", bio="Débora Melo cierra el paso y defiende su carril con uñas y dientes.", skin=6175268, hair=1183244, shirt=16747050, shorts=9059584, accent=16777215, bikeColor=16747050, bikeAccent=16777215, build=1.020f, beard=false, mustache=false, bigTeeth=false, camisilla=false },
            new RiderInfo { id="espantavirgen", name="NEGRO ESPANTA LA VIRGEN", full="Negro Espanta La Virgen", team="ROJOS ABERICANOS", gender="male", size="tall", bodyType="thin", hairStyle="afro", bikeStyle="sport", bikeModel="naked_blue", bio="Alto, flaco, afro y con un muelón gigante: sale en camisilla y espanta a todos al pasar.", skin=2890514, hair=723208, shirt=15921124, shorts=2106414, accent=3729663, bikeColor=1976635, bikeAccent=3729663, build=0.950f, beard=false, mustache=false, bigTeeth=true, camisilla=true },
        };

        public static readonly RouteInfo[] Routes = new RouteInfo[]
        {
            new RouteInfo { id="mercayork", name="MERCAYORK", full="MERCAYORK", sub="Autopista capitalina", desc="Tráfico pesado, avisos luminosos y olor a frito. Ideal para abrir camino.", weather="sunset", scenery="city", length=44100.000f, lanes=4, traffic=13, roadHalf=8.800f, curveA1=10.000f, curveF1=0.004f, curveA2=4.000f, curveF2=0.011f, skyTop=1581903, skyBottom=16747084, fog=15768170, fogNear=80.000f, fogFar=420.000f, ground=4931640, shoulder=7035462, road=2829619, leafColor=3116878, mountainColor=4679783, rain=false, night=false, festival=false, snowCaps=false, cityPalette=null },
            new RouteInfo { id="palogrande", name="PALO GRANDE", full="PALO GRANDE", sub="La carretera del palo", desc="Curvas entre árboles gigantes y polvo del camino viejo.", weather="day", scenery="country", length=50400.000f, lanes=4, traffic=9, roadHalf=8.600f, curveA1=16.000f, curveF1=0.005f, curveA2=6.000f, curveF2=0.013f, skyTop=1603538, skyBottom=12577023, fog=14151415, fogNear=90.000f, fogFar=460.000f, ground=5143098, shoulder=10124114, road=3158842, leafColor=3116878, mountainColor=4679783, rain=false, night=false, festival=false, snowCaps=false, cityPalette=null },
            new RouteInfo { id="elchochal", name="EL CHOCHAL", full="EL CHOCHAL", sub="Noche entre montañas", desc="Oscuridad, neblina y curva traicionera. Las luces son tu única amiga.", weather="night", scenery="mountain", length=52500.000f, lanes=4, traffic=8, roadHalf=8.200f, curveA1=20.000f, curveF1=0.006f, curveA2=8.000f, curveF2=0.015f, skyTop=197646, skyBottom=1713480, fog=725544, fogNear=45.000f, fogFar=260.000f, ground=1846053, shoulder=3885630, road=2303532, leafColor=3116878, mountainColor=4679783, rain=false, night=true, festival=false, snowCaps=false, cityPalette=null },
            new RouteInfo { id="pichinguillo", name="PICHINGUILLO", full="PICHINGUILLO", sub="Lluvia junto al río", desc="Asfalto mojado, palmas y pescao frito. Cuidado con derrapar.", weather="rain", scenery="river", length=40950.000f, lanes=4, traffic=10, roadHalf=8.400f, curveA1=14.000f, curveF1=0.005f, curveA2=5.000f, curveF2=0.012f, skyTop=2572380, skyBottom=10138820, fog=9085101, fogNear=55.000f, fogFar=330.000f, ground=3496010, shoulder=7173219, road=2435374, leafColor=3116878, mountainColor=4679783, rain=true, night=false, festival=false, snowCaps=false, cityPalette=null },
            new RouteInfo { id="popayork", name="POPAYORK", full="POPAYORK", sub="La ciudad blanca y pan de bono", desc="Centro histórico de fachadas blancas, calles amplias y olor a pan recién hecho.", weather="day", scenery="city", length=48300.000f, lanes=4, traffic=12, roadHalf=8.700f, curveA1=12.000f, curveF1=0.005f, curveA2=5.000f, curveF2=0.013f, skyTop=1733320, skyBottom=15398911, fog=14873339, fogNear=90.000f, fogFar=470.000f, ground=7629663, shoulder=10721410, road=3027514, leafColor=3116878, mountainColor=4679783, rain=false, night=false, festival=false, snowCaps=false, cityPalette=new int[] { 16052712, 15196885, 16316661, 14673644, 15787992, 14147302 } },
            new RouteInfo { id="caucanistan", name="CAUCANISTAN", full="CAUCANISTAN", sub="Corazón de montaña", desc="Carretera de montaña entre bosques verdes y curvas cerradas de pura cordillera.", weather="day", scenery="mountain", length=53550.000f, lanes=4, traffic=8, roadHalf=8.100f, curveA1=18.000f, curveF1=0.006f, curveA2=7.000f, curveF2=0.014f, skyTop=1534896, skyBottom=13955071, fog=13625587, fogNear=80.000f, fogFar=420.000f, ground=3693117, shoulder=8024151, road=2961720, leafColor=2051372, mountainColor=4679783, rain=false, night=false, festival=false, snowCaps=false, cityPalette=null },
            new RouteInfo { id="guatarilla", name="GUATARILLA", full="GUATARILLA", sub="Fiestas de mi pueblo", desc="Calles de pueblo engalanadas con banderines de fiesta, calor y mucho color.", weather="sunset", scenery="country", length=43050.000f, lanes=4, traffic=9, roadHalf=8.500f, curveA1=13.000f, curveF1=0.005f, curveA2=5.000f, curveF2=0.013f, skyTop=2505330, skyBottom=16756075, fog=16033398, fogNear=75.000f, fogFar=410.000f, ground=6126139, shoulder=10124114, road=3092536, leafColor=3120981, mountainColor=4679783, rain=false, night=false, festival=true, snowCaps=false, cityPalette=null },
            new RouteInfo { id="tuquerres", name="TUQUERRES", full="TUQUERRES", sub="Tierra de volcanes y nevado", desc="Aire frío, montañas con nieve en la cima y curvas largas rumbo al páramo.", weather="day", scenery="mountain", length=55020.000f, lanes=4, traffic=7, roadHalf=8.000f, curveA1=21.000f, curveF1=0.006f, curveA2=8.000f, curveF2=0.014f, skyTop=2321064, skyBottom=15332863, fog=14216440, fogNear=70.000f, fogFar=420.000f, ground=4612679, shoulder=8157808, road=2764342, leafColor=1849896, mountainColor=5993608, rain=false, night=false, festival=false, snowCaps=true, cityPalette=null },
        };

        public static readonly WeaponInfo[] Weapons = new WeaponInfo[]
        {
            new WeaponInfo { id="fists", name="Puños", icon="👊", damage=10.000f, reach=1.900f, cooldown=0.360f, knock=0.650f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=-1, area=false, pickupOnly=false, hitLines=true, hitSound="default" },
            new WeaponInfo { id="palo", name="Palo Grueso", icon="🪵", damage=24.000f, reach=2.700f, cooldown=0.560f, knock=1.100f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=6, area=false, pickupOnly=false, hitLines=false, hitSound="stick" },
            new WeaponInfo { id="cadena", name="Cadena", icon="⛓️", damage=18.000f, reach=3.100f, cooldown=0.460f, knock=0.900f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=6, area=false, pickupOnly=false, hitLines=false, hitSound="chain" },
            new WeaponInfo { id="martillo", name="Martillo", icon="🔨", damage=33.000f, reach=2.200f, cooldown=0.760f, knock=1.700f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=false, pickupOnly=false, hitLines=false, hitSound="hammer" },
            new WeaponInfo { id="casco", name="Casco", icon="🪖", damage=15.000f, reach=1.900f, cooldown=0.480f, knock=0.950f, slow=0.000f, stun=0.000f, heal=0.000f, shield=25.000f, uses=4, area=false, pickupOnly=false, hitLines=false, hitSound="helmet" },
            new WeaponInfo { id="chancla", name="Chancla", icon="🩴", damage=14.000f, reach=2.000f, cooldown=0.300f, knock=0.550f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=8, area=false, pickupOnly=false, hitLines=false, hitSound="slap" },
            new WeaponInfo { id="pepino", name="Pepino Cohombro", icon="🥒", damage=19.000f, reach=2.350f, cooldown=0.440f, knock=0.850f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=5, area=false, pickupOnly=false, hitLines=false, hitSound="pepino" },
            new WeaponInfo { id="bocina", name="Bocina", icon="📣", damage=12.000f, reach=4.400f, cooldown=0.920f, knock=1.400f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=true, pickupOnly=false, hitLines=false, hitSound="horn" },
            new WeaponInfo { id="pavo", name="Presa de Pavo", icon="🍗", damage=0.000f, reach=0.000f, cooldown=0.000f, knock=0.000f, slow=0.000f, stun=0.000f, heal=38.000f, shield=0.000f, uses=1, area=false, pickupOnly=true, hitLines=false, hitSound="default" },
            new WeaponInfo { id="extintor", name="Extintor", icon="🧯", damage=8.000f, reach=4.200f, cooldown=1.050f, knock=0.600f, slow=2.200f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=true, pickupOnly=false, hitLines=false, hitSound="spray" },
            new WeaponInfo { id="silla", name="Silla", icon="🪑", damage=30.000f, reach=2.350f, cooldown=0.680f, knock=1.550f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=2, area=false, pickupOnly=false, hitLines=false, hitSound="chair" },
            new WeaponInfo { id="taser", name="Taser", icon="⚡", damage=12.000f, reach=2.600f, cooldown=0.850f, knock=0.500f, slow=0.000f, stun=1.350f, heal=0.000f, shield=0.000f, uses=2, area=false, pickupOnly=false, hitLines=false, hitSound="zap" },
            new WeaponInfo { id="mortadela", name="Mortadela Voladora", icon="🥓", damage=16.000f, reach=3.100f, cooldown=0.500f, knock=0.800f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=false, pickupOnly=false, hitLines=false, hitSound="slap" },
            new WeaponInfo { id="ladrillo", name="Ladrillo", icon="🧱", damage=38.000f, reach=2.000f, cooldown=0.900f, knock=1.900f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=1, area=false, pickupOnly=false, hitLines=false, hitSound="brick" },
            new WeaponInfo { id="pescado", name="Pescado", icon="🐟", damage=15.000f, reach=2.350f, cooldown=0.420f, knock=0.700f, slow=1.800f, stun=0.000f, heal=0.000f, shield=0.000f, uses=5, area=false, pickupOnly=false, hitLines=false, hitSound="fish" },
            new WeaponInfo { id="sarten", name="Sartén", icon="🍳", damage=26.000f, reach=2.200f, cooldown=0.550f, knock=1.250f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=4, area=false, pickupOnly=false, hitLines=false, hitSound="pan" },
            new WeaponInfo { id="manguera", name="Manguera", icon="🚿", damage=5.000f, reach=4.000f, cooldown=1.000f, knock=0.500f, slow=2.400f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=true, pickupOnly=false, hitLines=false, hitSound="hose" },
            new WeaponInfo { id="rastrillo", name="Rastrillo", icon="🧹", damage=14.000f, reach=2.500f, cooldown=0.550f, knock=0.800f, slow=1.600f, stun=0.000f, heal=0.000f, shield=0.000f, uses=4, area=false, pickupOnly=false, hitLines=false, hitSound="rake" },
            new WeaponInfo { id="bolillo", name="Bolillo de Tombo", icon="🥖", damage=14.000f, reach=2.500f, cooldown=0.360f, knock=0.750f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=6, area=false, pickupOnly=false, hitLines=false, hitSound="baton" },
            new WeaponInfo { id="globo", name="Globo de Agua", icon="🎈", damage=6.000f, reach=4.200f, cooldown=0.950f, knock=0.900f, slow=2.600f, stun=0.000f, heal=0.000f, shield=0.000f, uses=2, area=true, pickupOnly=false, hitLines=false, hitSound="splash" },
            new WeaponInfo { id="bomba", name="Bomba de Humo", icon="💣", damage=5.000f, reach=4.500f, cooldown=1.150f, knock=0.600f, slow=0.000f, stun=1.200f, heal=0.000f, shield=0.000f, uses=2, area=true, pickupOnly=false, hitLines=false, hitSound="smoke" },
            new WeaponInfo { id="platano", name="Cáscara de Plátano", icon="🍌", damage=10.000f, reach=2.100f, cooldown=0.450f, knock=0.600f, slow=2.200f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=false, pickupOnly=false, hitLines=false, hitSound="slap" },
            new WeaponInfo { id="cruceta", name="Cruceta", icon="🛠️", damage=30.000f, reach=2.550f, cooldown=0.680f, knock=1.450f, slow=0.000f, stun=0.000f, heal=0.000f, shield=0.000f, uses=3, area=false, pickupOnly=false, hitLines=false, hitSound="wrench" },
        };

        public static readonly PickupEntry[] PickupPool = new PickupEntry[]
        {
            new PickupEntry { id="palo", weight=11 },
            new PickupEntry { id="cadena", weight=8 },
            new PickupEntry { id="martillo", weight=6 },
            new PickupEntry { id="chancla", weight=9 },
            new PickupEntry { id="pepino", weight=8 },
            new PickupEntry { id="casco", weight=8 },
            new PickupEntry { id="bocina", weight=5 },
            new PickupEntry { id="pavo", weight=8 },
            new PickupEntry { id="extintor", weight=7 },
            new PickupEntry { id="silla", weight=6 },
            new PickupEntry { id="taser", weight=4 },
            new PickupEntry { id="mortadela", weight=7 },
            new PickupEntry { id="ladrillo", weight=4 },
            new PickupEntry { id="pescado", weight=7 },
            new PickupEntry { id="sarten", weight=5 },
            new PickupEntry { id="manguera", weight=6 },
            new PickupEntry { id="rastrillo", weight=6 },
            new PickupEntry { id="bolillo", weight=8 },
            new PickupEntry { id="globo", weight=5 },
            new PickupEntry { id="bomba", weight=4 },
            new PickupEntry { id="platano", weight=7 },
            new PickupEntry { id="cruceta", weight=6 },
        };

        public static readonly DifficultyInfo[] Difficulties = new DifficultyInfo[]
        {
            new DifficultyInfo { id="FÁCIL", label="FÁCIL", aiSpeed=0.900f, aiAggro=0.450f, aiHp=0.880f, traffic=0.750f },
            new DifficultyInfo { id="NORMAL", label="NORMAL", aiSpeed=0.975f, aiAggro=0.750f, aiHp=1.000f, traffic=1.000f },
            new DifficultyInfo { id="DURO", label="DURO", aiSpeed=1.025f, aiAggro=1.000f, aiHp=1.120f, traffic=1.220f },
        };

        public static readonly UpgradeInfo[] Upgrades = new UpgradeInfo[]
        {
            new UpgradeInfo { id="engine", name="MOTOR", icon="⚙️", desc="Aumenta la velocidad máxima de tu moto." },
            new UpgradeInfo { id="armor", name="CARROCERÍA", icon="🛡️", desc="Más aguante para ti y para la moto." },
            new UpgradeInfo { id="weapon", name="MANO DURA", icon="💪", desc="Tus puños y armas pegan más duro." },
            new UpgradeInfo { id="nitro", name="NITRO", icon="🔥", desc="El nitro rinde más: gasta menos y recarga más rápido." },
        };

        public static readonly NeonOption[] NeonOptions = new NeonOption[]
        {
            new NeonOption { id="off", label="OFF", color=0, off=true },
            new NeonOption { id="cyan", label="CIAN", color=3729663, off=false },
            new NeonOption { id="red", label="ROJO", color=16730946, off=false },
            new NeonOption { id="green", label="VERDE", color=4842362, off=false },
            new NeonOption { id="purple", label="VIOLETA", color=11561983, off=false },
            new NeonOption { id="gold", label="ORO", color=16765503, off=false },
            new NeonOption { id="pink", label="ROSA", color=16735184, off=false },
        };

        public static readonly PlayerStyleInfo[] PlayerStyles = new PlayerStyleInfo[]
        {
            new PlayerStyleInfo { id="balanced", name="EQUILIBRADO", shortName="EQUIL", icon="⚖️", color="#ffd23f", desc="Sin bonus ni penalización: el estilo clásico del barrio.", bonus="BASE" },
            new PlayerStyleInfo { id="speed", name="VELOCISTA", shortName="VELOZ", icon="💨", color="#38e8ff", desc="+15% de recarga de nitro y +5% de velocidad punta cuando usás nitro.", bonus="NITRO +15% · PUNTA +5%" },
            new PlayerStyleInfo { id="brawler", name="MATÓN", shortName="MATÓN", icon="👊", color="#ff6b5a", desc="+12% de daño con puños y armas, +8% de aguante y -8% de daño recibido.", bonus="DAÑO +12% · AGUANTE +8%" },
            new PlayerStyleInfo { id="acrobat", name="ACRÓBATA", shortName="ACRO", icon="🛫", color="#8df2aa", desc="+15% de altura en rampas, +25% de nitro al aterrizar y más control en el aire.", bonus="SALTOS +15% · AIRE +CONTROL" },
        };

        public static readonly RiderSizeInfo[] RiderSizes = new RiderSizeInfo[]
        {
            new RiderSizeInfo { id="big", label="GRANDE", hp=130.000f, speed=0.935f, power=1.200f, scale=1.080f, stability=1.320f, damageTaken=0.840f },
            new RiderSizeInfo { id="normal", label="NORMAL", hp=110.000f, speed=1.000f, power=1.000f, scale=1.000f, stability=1.000f, damageTaken=1.000f },
            new RiderSizeInfo { id="small", label="HÁBIL", hp=95.000f, speed=1.070f, power=0.880f, scale=0.920f, stability=0.780f, damageTaken=1.100f },
            new RiderSizeInfo { id="tall", label="ALTO", hp=102.000f, speed=1.045f, power=0.930f, scale=1.140f, stability=0.880f, damageTaken=1.040f },
        };

        public static readonly BodyProfileInfo[] BodyProfiles = new BodyProfileInfo[]
        {
            new BodyProfileInfo { id="fat", hp=12.000f, speed=0.955f, power=1.140f, stability=1.180f, damageTaken=0.880f },
            new BodyProfileInfo { id="thin", hp=-4.000f, speed=1.030f, power=0.940f, stability=0.860f, damageTaken=1.090f },
            new BodyProfileInfo { id="normal", hp=0.000f, speed=1.000f, power=1.000f, stability=1.000f, damageTaken=1.000f },
        };

        public static readonly string[] Sponsors = new string[]
        {
            "Con el patrocinio de Mechas el Otro.",
            "Lácteos Barmelas: prueba el mejor queso Barmelas.",
            "Masmelos Jalo.",
            "Arepa Nochas.",
            "Panadería la Ocho: los mejores pan ochos de la ciudad."
        };

        public static readonly string[] SponsorNames = new string[]
        {
            "MECHAS EL OTRO",
            "LÁCTEOS BARMELAS",
            "MASMELOS JALO",
            "AREPA NOCHAS",
            "PANADERÍA LA OCHO"
        };

        public static readonly string[] CrucetaPickupLines = new string[]
        {
            "¿Quién sería el hijueputa para meterle esta cruceta por el culo?",
            "¡Cuidado, le meten esa cruceta en el Ortencio!",
            "¡Cuidado, le dañan el sin esquinas con esa cruceta!",
            "¡{p} te va a meter la cruceta por el Anastasio!"
        };

        public static readonly string[] FartPhrases = new string[]
        {
            "¡Salve el alma, porque el cuerpo ya está podrido!",
            "¡Cochino hijueputa!",
            "¡Me hizo llorar ese pedo!",
            "¡Sin cagarse, eso no es leal!",
            "¡Se cagaron y no fue de la risa!",
            "¡Hacete coger puntos!",
            "¡Se derrando, mano!",
            "¡Anda limpiate!",
            "¡El joyeye está llorando!",
            "¡Si el gato ronrronea es porque quiere leche!"
        };


        public static RiderInfo Rider(string id)
        {
            for (int i = 0; i < Riders.Length; i++) if (Riders[i].id == id) return Riders[i];
            return Riders[0];
        }

        public static RouteInfo Route(string id)
        {
            for (int i = 0; i < Routes.Length; i++) if (Routes[i].id == id) return Routes[i];
            return Routes[0];
        }

        public static WeaponInfo Weapon(string id)
        {
            for (int i = 0; i < Weapons.Length; i++) if (Weapons[i].id == id) return Weapons[i];
            return Weapons[0];
        }

        public static DifficultyInfo Difficulty(int index)
        {
            return Difficulties[Mathf.Clamp(index, 0, Difficulties.Length - 1)];
        }

        public static NeonOption Neon(string id)
        {
            for (int i = 0; i < NeonOptions.Length; i++) if (NeonOptions[i].id == id) return NeonOptions[i];
            return NeonOptions[0];
        }

        public static PlayerStyleInfo Style(string id)
        {
            for (int i = 0; i < PlayerStyles.Length; i++) if (PlayerStyles[i].id == id) return PlayerStyles[i];
            return PlayerStyles[0];
        }

        public static UpgradeInfo Upgrade(string id)
        {
            for (int i = 0; i < Upgrades.Length; i++) if (Upgrades[i].id == id) return Upgrades[i];
            return Upgrades[0];
        }
    }
}
