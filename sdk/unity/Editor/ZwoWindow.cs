using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;

namespace Zwo.Editor
{
    /// <summary>The Zwo window: the game on phones, what the server would say of it, and how the person who plays likes things.</summary>
    public sealed class ZwoWindow : EditorWindow
    {
        private static readonly Dictionary<string, (string en, string pt)> Words = new Dictionary<string, (string, string)>
        {
            ["studio"] = ("Run in Zwo Studio", "Abrir no Zwo Studio"),
            ["studio_about"] = ("Builds the game and opens it on phones, on your screen and on yours.", "Constrói o jogo e abre-o em telemóveis, no ecrã e no teu."),
            ["build"] = ("Build", "Construir"),
            ["check"] = ("Check", "Verificar"),
            ["stop"] = ("Close the Studio", "Fechar o Studio"),
            ["prepare"] = ("Get this project ready", "Preparar este projeto"),
            ["prepare_about"] = ("Sets the web build up, and makes the folder zwo/ with what the game is, its icon and its cover.", "Prepara a versão web, e faz a pasta zwo/ com o que o jogo é, o ícone e a capa."),
            ["ready"] = ("Ready. Change the icon and the cover in zwo/ when you like.", "Pronto. Muda o ícone e a capa em zwo/ quando quiseres."),
            ["built"] = ("Built, in the folder build/.", "Construído, na pasta build/."),
            ["opening"] = ("Opening the Studio…", "A abrir o Studio…"),
            ["sent"] = ("The phones have it.", "Os telemóveis já o têm."),
            ["checking"] = ("Looking…", "A ver…"),
            ["clean"] = ("Nothing to say. It can be sent: npx zwo submit", "Nada a dizer. Já o podes enviar: npx zwo submit"),
            ["web"] = ("This Unity cannot build for the web. Add the module in the Unity Hub: Installs, Add modules.", "Este Unity não constrói para a web. Junta o módulo no Unity Hub: Installs, Add modules."),
            ["failed"] = ("It could not be built. The Console says why.", "Não se conseguiu construir. A Consola diz porquê."),
            ["node"] = ("The Studio needs Node, from nodejs.org. Install it and try again.", "O Studio precisa do Node, de nodejs.org. Instala-o e tenta outra vez."),
            ["wrong"] = ("This did not work. The Console says why.", "Isto não correu bem. A Consola diz porquê."),
            ["person"] = ("Who plays, with Play", "Quem joga, com o Play"),
            ["dark"] = ("Dark theme", "Tema escuro"),
            ["letters"] = ("Large letters", "Letras grandes"),
            ["calm"] = ("Less movement", "Menos movimento"),
            ["phone"] = ("The clock and the strip of the app", "O relógio e a faixa da app"),
            ["error"] = ("Has to change", "Tem de mudar"),
            ["warning"] = ("A reviewer will look", "Quem revê vai olhar"),
            ["hint"] = ("Could be better", "Podia ser melhor"),
        };
        private static bool Pt => Application.systemLanguage == SystemLanguage.Portuguese;
        private static string Say(string what) => Words.TryGetValue(what, out var words) ? Pt ? words.pt : words.en : what;

        private string news = "";
        private readonly List<(MessageType type, string text)> findings = new List<(MessageType, string)>();
        private Cli studio, check;
        private bool isOpen;
        private Vector2 scroll;
        private Dictionary<string, object> person;
        private string[] colors = { "Zwo" };

        [MenuItem("Window/Zwo")]
        public static void Open() => GetWindow<ZwoWindow>("Zwo").minSize = new Vector2(260, 320);

        private void OnEnable()
        {
            person = Json.Object(Json.Read(EditorPrefs.GetString(Desk.Settings, "")));
            var looks = Path.GetFullPath("Packages/com.zwosocial.games/Editor/looks.json");
            if (File.Exists(looks) && Json.Object(Json.Object(Json.Read(File.ReadAllText(looks))).At("names")).At(Pt ? "pt" : "en") is List<object> names)
                colors = names.ConvertAll(it => it as string).ToArray();
            EditorApplication.update += Look;
            EditorApplication.quitting += Stop;
        }

        private void OnDisable()
        {
            EditorApplication.update -= Look;
            EditorApplication.quitting -= Stop;
            Stop();
            check?.Stop();
        }

        private void OnGUI()
        {
            scroll = EditorGUILayout.BeginScrollView(scroll);
            GUILayout.Space(8);
            var tall = GUILayout.Height(34);
            if (!ZwoProject.IsReady)
            {
                if (GUILayout.Button(Say("prepare"), tall))
                {
                    ZwoProject.Prepare();
                    news = "ready";
                }
                Soft("prepare_about");
            }
            else
            {
                var was = GUI.backgroundColor;
                GUI.backgroundColor = new Color(0.55f, 0.42f, 1f);
                // A build takes the editor for a while, and cannot begin in the middle of drawing a window.
                if (GUILayout.Button(Say("studio"), tall)) EditorApplication.delayCall += RunInStudio;
                GUI.backgroundColor = was;
                Soft("studio_about");
                GUILayout.BeginHorizontal();
                if (GUILayout.Button(Say("build"), GUILayout.Height(26))) EditorApplication.delayCall += () => Build(false);
                if (GUILayout.Button(Say("check"), GUILayout.Height(26))) EditorApplication.delayCall += Check;
                GUILayout.EndHorizontal();
                if (studio != null && GUILayout.Button(Say("stop"), GUILayout.Height(26))) Stop();
            }
            if (news != "") EditorGUILayout.HelpBox(Say(news), news == "web" || news == "failed" || news == "node" || news == "wrong" ? MessageType.Warning : MessageType.Info);
            foreach (var (type, text) in findings) EditorGUILayout.HelpBox(text, type);
            GUILayout.Space(12);
            Person();
            EditorGUILayout.EndScrollView();
        }

        private static void Soft(string what) => EditorGUILayout.LabelField(Say(what), EditorStyles.wordWrappedMiniLabel);

        /// <summary>How the person who plays likes things, for the stand-in.</summary>
        private void Person()
        {
            EditorGUILayout.LabelField(Say("person"), EditorStyles.boldLabel);
            EditorGUI.BeginChangeCheck();
            person["color"] = (double)EditorGUILayout.Popup((int)(person.At("color") as double? ?? 0), colors);
            person["lang"] = EditorGUILayout.Popup((person.At("lang") as string ?? (Pt ? "pt" : "en")) == "pt" ? 0 : 1, new[] { "Português", "English" }) == 0 ? "pt" : "en";
            person["dark"] = EditorGUILayout.ToggleLeft(Say("dark"), person.At("dark") is true);
            person["letters"] = EditorGUILayout.ToggleLeft(Say("letters"), (person.At("letters") as double? ?? 1) > 1) ? 1.6 : 1.0;
            person["calm"] = EditorGUILayout.ToggleLeft(Say("calm"), person.At("calm") is true);
            person["phone"] = EditorGUILayout.ToggleLeft(Say("phone"), !(person.At("phone") is false));
            if (EditorGUI.EndChangeCheck()) EditorPrefs.SetString(Desk.Settings, Json.Write(person));
        }

        private bool Build(bool development)
        {
            findings.Clear();
            var wrong = ZwoBuild.Build(development);
            news = wrong == null ? "built" : wrong == "web" ? "web" : "failed";
            Repaint();
            return wrong == null;
        }

        private void RunInStudio()
        {
            if (!Build(true)) return;
            // One that is open sees the new files by itself.
            news = studio != null ? "sent" : "opening";
            if (studio != null) return;
            isOpen = false;
            studio = new Cli("dev", Directory.GetCurrentDirectory(), "--json");
        }

        private void Check()
        {
            if (!Build(false)) return;
            news = "checking";
            check = new Cli("check", Directory.GetCurrentDirectory(), "--json");
        }

        private void Stop()
        {
            studio?.Stop();
            studio = null;
            news = "";
        }

        /// <summary>What the command line said meanwhile.</summary>
        private void Look()
        {
            if (studio != null && !isOpen && Answer(studio.Said).At("url") is string url)
            {
                isOpen = true;
                news = "sent";
                Application.OpenURL(url);
                Repaint();
            }
            if (studio != null && !studio.IsRunning)
            {
                Fail(studio);
                studio = null;
            }
            if (check == null || check.IsRunning) return;
            if (Answer(check.Said).At("findings") is List<object> all) Show(all);
            else Fail(check);
            check = null;
            Repaint();
        }

        /// <summary>What <c>zwo --json</c> answers, among whatever the shell of the person says as it opens.</summary>
        internal static Dictionary<string, object> Answer(string said)
        {
            var from = said.StartsWith("{") ? 0 : said.IndexOf("\n{", StringComparison.Ordinal) + 1;
            var to = said.LastIndexOf('}');
            return Json.Object(to > from ? Json.Read(said.Substring(from, to - from + 1)) : null);
        }

        private void Show(List<object> all)
        {
            news = "";
            foreach (var it in all.ConvertAll(Json.Object))
            {
                var level = it.At("level") as string;
                var path = it.At("path") as string ?? "";
                // What the engine itself is made of is not for whoever makes a game to change.
                if (level != "error" && path.StartsWith("Build/")) continue;
                string Of(string what) => Json.Object(it.At(what)).At(Pt ? "pt" : "en") as string ?? "";
                findings.Add((level == "error" ? MessageType.Error : level == "warning" ? MessageType.Warning : MessageType.Info,
                    $"{Say(level ?? "")}  {path}\n{Of("message")}\n{Of("fix")}".Trim()));
            }
            if (findings.Count == 0) news = "clean";
        }

        private void Fail(Cli it)
        {
            // 126 and 127 are how a shell says that there is no such program, and 9009 how Windows does.
            news = it.Code == 126 || it.Code == 127 || it.Code == 9009 ? "node" : "wrong";
            if (it.Said != "") Debug.LogWarning(it.Said);
        }
    }
}
