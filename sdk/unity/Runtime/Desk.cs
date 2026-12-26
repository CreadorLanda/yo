using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Zwo
{
    /// <summary>
    /// What answers in the place of the app, so that a game runs with Play, with no browser and no phone. How the person likes
    /// things is chosen in the Zwo window.
    /// </summary>
    internal sealed class Desk : ILine
    {
        internal const string Settings = "zwo.person";
        /// <summary>From the folder of the project, which is where the editor runs.</summary>
        internal const string Manifest = "zwo/zwo-game.json";
        private const string KeptAt = "zwo.kept", BestsAt = "zwo.bests";
        /// <summary>What the server allows.</summary>
        private const int MostKept = 65536, Names = 64;
        /// <summary>The violet of Zwo, for when there is no editor to ask.</summary>
        private const string Violet =
            "{\"dark\":false,\"main\":\"#5b3df5\",\"onMain\":\"#fbfbff\",\"pop\":\"#FFB90F\",\"ground\":\"#f6f7fd\",\"card\":\"#e5e7f7\",\"ink\":\"#161729\",\"dim\":\"#595c71\"}";

        private readonly Dictionary<string, object> store = Json.Object(Json.Read(PlayerPrefs.GetString(KeptAt, "")));
        private readonly Dictionary<string, object> bests = Json.Object(Json.Read(PlayerPrefs.GetString(BestsAt, "")));
        private readonly Queue<string> heard = new Queue<string>();
        private readonly Dictionary<string, object> manifest = new Dictionary<string, object>();
        private readonly Dictionary<string, object> person = new Dictionary<string, object>();

        public Desk()
        {
#if UNITY_EDITOR
            person = Json.Object(Json.Read(UnityEditor.EditorPrefs.GetString(Settings, "")));
            if (File.Exists(Manifest)) manifest = Json.Object(Json.Read(File.ReadAllText(Manifest)));
#endif
        }

        public string Heard() => heard.Count > 0 ? heard.Dequeue() : null;

        public string Look()
        {
            // The colours are worked out by the same code as in the app, for a few themes (sdk/games/tools/looks.mjs).
            var theme = Json.Read(Violet);
#if UNITY_EDITOR
            var file = Path.GetFullPath("Packages/com.zwosocial.games/Editor/looks.json");
            if (File.Exists(file) && Json.Object(Json.Read(File.ReadAllText(file))).At(person.At("dark") is true ? "dark" : "light") is List<object> all)
                theme = all[(int)Math.Min(all.Count - 1, person.At("color") as double? ?? 0)];
#endif
            var phone = !(person.At("phone") is false) && Application.isEditor;
            return Json.Write(new Dictionary<string, object>
            {
                ["inApp"] = false,
                ["theme"] = theme,
                ["insets"] = new Dictionary<string, object> { ["top"] = phone ? 48.0 : 0, ["right"] = 0.0, ["bottom"] = phone ? 20.0 : 0, ["left"] = 0.0 },
                ["lang"] = person.At("lang") ?? (Application.systemLanguage == SystemLanguage.Portuguese ? "pt" : "en"),
                ["calm"] = person.At("calm") ?? false,
                ["letters"] = person.At("letters") ?? 1.0,
                ["paused"] = false,
            });
        }

        public string Kept() => Json.Write(store);
        public bool Can(string what) => true;

        public void Ask(int id, string what, string given)
        {
            var asked = Json.Object(Json.Read(given));
            object value = null;
            switch (what)
            {
                case "player": value = new Dictionary<string, object> { ["id"] = "alone", ["name"] = "Player" }; break;
                case "join":
                    Missing("ZwoGames.JoinRoom", "rooms");
                    Debug.Log("Zwo: you are alone in this room. In the Studio there are up to eight phones.");
                    heard.Enqueue("{\"room\":[[\"here\",{\"me\":\"alone\",\"people\":[{\"id\":\"alone\",\"name\":\"Player\",\"seat\":0}],\"host\":\"alone\",\"state\":{},\"mine\":{},\"seed\":"
                        + UnityEngine.Random.Range(0, int.MaxValue) + ",\"clock\":0}]]}");
                    value = true;
                    break;
                case "submit":
                    Missing("ZwoGames.SubmitScore", "leaderboard");
                    value = Submit(asked.At("board") as string ?? "", asked.At("score") as double? ?? 0);
                    break;
                case "top":
                    var best = bests.At(asked.At("board") as string ?? "");
                    value = new List<object>();
                    if (best != null) ((List<object>)value).Add(new Dictionary<string, object> { ["rank"] = 1.0, ["name"] = "Player", ["score"] = best, ["me"] = true });
                    break;
                case "invite":
                    Debug.Log("Zwo: in the app, the person is asked who to invite.");
                    value = true;
                    break;
                case "share":
                    Missing("ZwoGames.Share", "share");
                    Debug.Log($"Zwo: in the app, the person is asked whether to send this card to the chat: {given}");
                    value = true;
                    break;
            }
            heard.Enqueue(Json.Write(new Dictionary<string, object> { ["id"] = (double)id, ["value"] = value }));
        }

        /// <summary>Says what the app would: that one word is missing in the manifest.</summary>
        private void Missing(string what, string permission)
        {
            if (manifest.At("permissions") is List<object> all && !all.Contains(permission))
                Debug.LogWarning($"Zwo: you called {what}, but {Manifest} does not list the permission \"{permission}\".");
        }

        private object Submit(string board, double score)
        {
            var less = false;
            foreach (var it in manifest.At("leaderboards") as List<object> ?? new List<object>())
            {
                if (board != "" && Json.Object(it).At("id") as string != board) continue;
                less = Json.Object(it).At("order") as string == "asc";
                break;
            }
            var was = bests.At(board) as double? ?? score;
            bests[board] = less ? Math.Min(was, score) : Math.Max(was, score);
            PlayerPrefs.SetString(BestsAt, Json.Write(bests));
            return new Dictionary<string, object> { ["best"] = bests[board], ["rank"] = 1.0 };
        }

        public bool Keep(string key, string value)
        {
            store.TryGetValue(key, out var was);
            store[key] = Json.Read(value);
            if (store.Count <= Names && Json.Write(store).Length <= MostKept)
            {
                PlayerPrefs.SetString(KeptAt, Json.Write(store));
                return true;
            }
            if (was == null) store.Remove(key);
            else store[key] = was;
            Debug.LogWarning("Zwo: Storage.Set did nothing: at most 64 names, and 64 KB.");
            return false;
        }

        public void Drop(string key)
        {
            store.Remove(key);
            PlayerPrefs.SetString(KeptAt, Json.Write(store));
        }

        public void Room(string ops) { }
        public void Leave() { }
        public void Haptic(string kind) { }
        public void Progress(float done) { }
        public void Painted() { }

        public void Exit()
        {
#if UNITY_EDITOR
            UnityEditor.EditorApplication.isPlaying = false;
#else
            Application.Quit();
#endif
        }

        /// <summary>As on a phone that is about 400 points wide, whatever the size of the Game view.</summary>
        public float Pixels => Mathf.Max(1, Mathf.Min(Screen.width, Screen.height) / 400f);
    }
}
