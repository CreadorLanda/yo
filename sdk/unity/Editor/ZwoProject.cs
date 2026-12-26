using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Zwo.Editor
{
    /// <summary>What a project needs to be a game of Zwo. Nothing that is there already is touched, but the settings of the web.</summary>
    internal static class ZwoProject
    {
        public const string Folder = "zwo", Out = "build", Config = "zwo.config.json";
        private const string Page = "Assets/WebGLTemplates/Zwo";
        private static string Package => Path.GetFullPath("Packages/com.zwosocial.games");

        public static bool IsReady => File.Exists($"{Folder}/zwo-game.json") && File.Exists(Config) && File.Exists($"{Page}/index.html");

        public static void Prepare()
        {
            Directory.CreateDirectory(Folder);
            // Unity only finds the page of a web build inside Assets.
            Directory.CreateDirectory(Page);
            foreach (var file in Directory.GetFiles($"{Package}/WebGLTemplates~/Zwo")) File.Copy(file, $"{Page}/{Path.GetFileName(file)}", true);
            Write(Config, "{\n  \"run\": \"unity -batchmode -quit -projectPath . -executeMethod Zwo.Editor.ZwoBuild.FromTerminal\",\n"
                + $"  \"out\": \"{Out}\",\n  \"public\": \"{Folder}\"\n}}\n");
            Write($"{Folder}/zwo-game.json", ManifestOf(PlayerSettings.productName));
            Pictures();
            Settings();
            AssetDatabase.Refresh();
        }

        /// <summary>Each of these is a way in which the build of somebody who does not know would open to a black page.</summary>
        public static void Settings()
        {
            PlayerSettings.WebGL.template = "PROJECT:Zwo";
            // The server keeps a compressed copy, and says so to the phone. Compressed twice, a build takes longer to open.
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = false;
            // The page of a game has no origin, so it keeps nothing by itself and has no threads.
            PlayerSettings.WebGL.dataCaching = false;
            PlayerSettings.WebGL.threadsSupport = false;
            PlayerSettings.WebGL.nameFilesAsHashes = false;
            // The game is inside the app, and is never what the browser thinks that has the focus.
            PlayerSettings.runInBackground = true;
        }

        /// <summary>The scenes of the build. A project that has none yet gets an empty one.</summary>
        public static string[] Scenes()
        {
            var all = EditorBuildSettings.scenes.Where(it => it.enabled && File.Exists(it.path)).Select(it => it.path).ToArray();
            if (all.Length > 0) return all;
            var found = AssetDatabase.FindAssets("t:Scene", new[] { "Assets" }).Select(AssetDatabase.GUIDToAssetPath).ToArray();
            if (found.Length == 0)
            {
                var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
                EditorSceneManager.SaveScene(scene, "Assets/Main.unity");
                found = new[] { "Assets/Main.unity" };
            }
            EditorBuildSettings.scenes = found.Select(path => new EditorBuildSettingsScene(path, true)).ToArray();
            return found;
        }

        private static void Write(string path, string text)
        {
            if (!File.Exists(path)) File.WriteAllText(path, text);
        }

        private static string Slug(string text)
        {
            var plain = new StringBuilder();
            foreach (var c in text.Normalize(NormalizationForm.FormD).ToLowerInvariant())
                if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) plain.Append(c);
                else if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark && plain.Length > 0 && plain[plain.Length - 1] != '-') plain.Append('-');
            var slug = plain.ToString().Trim('-');
            return slug.Length > 24 ? slug.Substring(0, 24).Trim('-') : slug;
        }

        internal static string ManifestOf(string product)
        {
            string Or(string text, string other) => text == "" ? other : text;
            var name = Or(product.Trim(), "Jogo");
            if (name.Length > 40) name = name.Substring(0, 40);
            string country;
            try
            {
                country = RegionInfo.CurrentRegion.TwoLetterISORegionName.ToLowerInvariant();
            }
            catch (ArgumentException)
            {
                country = "";
            }
            var id = $"{(country.Length == 2 && country != "iv" ? country : "app")}.{Or(Slug(Environment.UserName), "eu")}.{Or(Slug(name), "jogo")}";
            var quoted = name.Replace("\\", "\\\\").Replace("\"", "\\\"");
            return $@"{{
  ""format"": ""zwo.game"",
  ""version"": 1,
  ""id"": ""{id}"",
  ""release"": ""1.0.0"",
  ""name"": ""{quoted}"",
  ""about"": {{ ""pt"": ""Um jogo feito com o Unity."", ""en"": ""A game made with Unity."" }},
  ""category"": ""other"",
  ""icon"": ""icon.png"",
  ""entry"": ""index.html"",
  ""engine"": ""unity"",
  ""orientation"": ""any"",
  ""cover"": ""cover.png"",
  ""players"": {{ ""min"": 1, ""max"": 1 }},
  ""permissions"": [""storage""],
  ""network"": [],
  ""age_rating"": ""4+"",
  ""locales"": [""pt"", ""en""]
}}
";
        }

        /// <summary>To begin with, one colour and the diamond of Zwo. The icon and the cover are for whoever makes the game to draw.</summary>
        private static void Pictures()
        {
            Picture($"{Folder}/icon.png", 512, 512, 120);
            Picture($"{Folder}/cover.png", 720, 1560, 150);
        }

        private static void Picture(string path, int wide, int high, float size)
        {
            if (File.Exists(path)) return;
            var picture = new Texture2D(wide, high, TextureFormat.RGB24, false);
            var (ground, pop) = (new Color32(0x5b, 0x3d, 0xf5, 255), new Color32(0xff, 0xb9, 0x0f, 255));
            var pixels = new Color32[wide * high];
            for (var i = 0; i < pixels.Length; i++)
                pixels[i] = Mathf.Abs(i % wide - wide / 2f) / 0.76f + Mathf.Abs(i / wide - high / 2f) < size ? pop : ground;
            picture.SetPixels32(pixels);
            File.WriteAllBytes(path, picture.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(picture);
        }
    }
}
