using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Zwo.Editor
{
    /// <summary>Builds the game for the web, and puts beside it what Zwo needs to know of it.</summary>
    public sealed class ZwoBuild : IPostprocessBuildWithReport
    {
        public int callbackOrder => 1000;

        /// <summary>After every build with the page of Zwo, whoever asked for it.</summary>
        public void OnPostprocessBuild(BuildReport report)
        {
            if (report.summary.platform != BuildTarget.WebGL || PlayerSettings.WebGL.template != "PROJECT:Zwo") return;
            if (!Directory.Exists(ZwoProject.Folder)) ZwoProject.Prepare();
            foreach (var file in Directory.GetFiles(ZwoProject.Folder))
                if (!Path.GetFileName(file).StartsWith(".")) File.Copy(file, Path.Combine(report.summary.outputPath, Path.GetFileName(file)), true);
        }

        /// <summary>Into the folder "build" of the project. Answers with what went wrong, or null.</summary>
        public static string Build(bool development = false)
        {
            if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.WebGL, BuildTarget.WebGL)) return "web";
            if (!ZwoProject.IsReady) ZwoProject.Prepare();
            ZwoProject.Settings();
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = ZwoProject.Scenes(),
                locationPathName = ZwoProject.Out,
                target = BuildTarget.WebGL,
                targetGroup = BuildTargetGroup.WebGL,
                options = development ? BuildOptions.Development : BuildOptions.None,
            });
            return report.summary.result == BuildResult.Succeeded ? null : "build";
        }

        /// <summary><c>unity -batchmode -quit -projectPath . -executeMethod Zwo.Editor.ZwoBuild.FromTerminal</c></summary>
        public static void FromTerminal()
        {
            var wrong = Build();
            if (wrong == null) return;
            Debug.LogError(wrong == "web" ? "Zwo: this Unity cannot build for the web. Add the module in the Unity Hub." : "Zwo: the build failed.");
            EditorApplication.Exit(1);
        }
    }
}
