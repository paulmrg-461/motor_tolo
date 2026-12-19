using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace MotorTolo
{
    // Compilacion del juego desde el menu de Unity o por linea de comandos.
    //   Unity -batchmode -quit -projectPath . -executeMethod MotorTolo.MotorBuild.BuildWindowsFromCommandLine
    //   Unity -batchmode -quit -projectPath . -executeMethod MotorTolo.MotorBuild.BuildLinuxFromCommandLine
    public static class MotorBuild
    {
        private const string MainScene = "Assets/Scenes/Main.unity";

        [MenuItem("MOTOR TOLO/Compilar Windows x64")]
        public static void BuildWindows()
        {
            Build(BuildTarget.StandaloneWindows64, "Builds/Windows/MotorTolo3D.exe");
        }

        [MenuItem("MOTOR TOLO/Compilar Linux x64")]
        public static void BuildLinux()
        {
            Build(BuildTarget.StandaloneLinux64, "Builds/Linux/MotorTolo3D.x86_64");
        }

        public static void BuildWindowsFromCommandLine()
        {
            Build(BuildTarget.StandaloneWindows64, "Builds/Windows/MotorTolo3D.exe");
        }

        public static void BuildLinuxFromCommandLine()
        {
            Build(BuildTarget.StandaloneLinux64, "Builds/Linux/MotorTolo3D.x86_64");
        }

        private static void Build(BuildTarget target, string locationPathName)
        {
            PlayerSettings.productName = "MOTOR TOLO 3D";
            PlayerSettings.companyName = "DevPaul";
            Directory.CreateDirectory(Path.GetDirectoryName(locationPathName));

            BuildPlayerOptions options = new BuildPlayerOptions();
            options.scenes = new[] { MainScene };
            options.locationPathName = locationPathName;
            options.target = target;
            options.options = BuildOptions.None;

            BuildReport report = BuildPipeline.BuildPlayer(options);
            if (report == null)
            {
                Debug.LogError("[MOTOR] BuildPipeline no devolvio reporte.");
                throw new System.Exception("BuildPipeline.BuildPlayer devolvio null");
            }
            Debug.Log("[MOTOR] Resultado: " + report.summary.result + " · tamano: " + report.summary.totalSize + " bytes · salida: " + locationPathName);
            if (report.summary.result != BuildResult.Succeeded)
            {
                throw new System.Exception("[MOTOR] La compilacion fallo: " + report.summary.result);
            }
        }
    }
}
