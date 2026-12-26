using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using UnityEngine;

namespace Zwo
{
    /// <summary>
    /// Everything a game can ask of Zwo. It is ready before your first scene is.
    /// <para>In the editor there is no app, and something stands in for it: a person called "Player", a room with only you, and
    /// what is kept stays on this computer. In the app nothing in your game has to change.</para>
    /// <para>What takes a moment can be asked with a function that hears the answer, <c>ZwoGames.Player(me => …)</c>, or waited
    /// for, <c>var me = await ZwoGames.PlayerAsync()</c>.</para>
    /// </summary>
    public static class ZwoGames
    {
        /// <summary>The person changed theme, or the size of their letters.</summary>
        public static event Action OnThemeChanged;
        /// <summary>What is free of the screen changed: the phone turned, or the app showed something.</summary>
        public static event Action OnSafeAreaChanged;
        /// <summary>Nobody is looking any more, or somebody is looking again. See <see cref="PausesTheGame"/>.</summary>
        public static event Action<bool> OnPaused;
        /// <summary>The person made their character anew, and you draw people with it: ask <see cref="Player"/> again.</summary>
        public static event Action OnLookChanged;
        /// <summary>The same as <see cref="ZwoRoom.OnMessage"/>, and there before the room is.</summary>
        public static event Action<ZwoPlayer, ZwoData> OnRoomMessage;
        /// <summary>The same as <see cref="ZwoRoom.OnPlayerJoined"/>, and there before the room is.</summary>
        public static event Action<ZwoPlayer> OnPlayerJoined;
        /// <summary>The same as <see cref="ZwoRoom.OnPlayerLeft"/>, and there before the room is.</summary>
        public static event Action<ZwoPlayer> OnPlayerLeft;
        /// <summary>The same as <see cref="ZwoRoom.OnStateChanged"/>, and there before the room is.</summary>
        public static event Action<string, ZwoData, ZwoPlayer> OnStateChanged;
        /// <summary>The same as <see cref="ZwoRoom.OnEnded"/>, and there before the room is.</summary>
        public static event Action<string> OnRoomEnded;

        /// <summary>The game is inside the app.</summary>
        public static bool InApp { get; private set; }
        /// <summary>The colours of whoever plays.</summary>
        public static ZwoTheme Theme { get; private set; }
        /// <summary>The language of the person, like "pt" or "en".</summary>
        public static string Language { get; private set; } = "en";
        /// <summary>The person reads Portuguese.</summary>
        public static bool Pt => Language.StartsWith("pt", StringComparison.OrdinalIgnoreCase);
        /// <summary>The person asked for less movement: no shaking, no flashes, no long journeys of the camera.</summary>
        public static bool Calm { get; private set; }
        /// <summary>How big the person likes letters: 1 is normal, 1.6 is large.</summary>
        public static float Letters { get; private set; } = 1;
        /// <summary>Nobody is looking: a call rings, or the app is behind another.</summary>
        public static bool Paused { get; private set; }
        /// <summary>Time and sound stop by themselves while nobody is looking. False, to see to it in your own way.</summary>
        public static bool PausesTheGame { get; set; } = true;
        /// <summary>What the message that opened the game brought. Never null.</summary>
        public static ZwoStart Start { get; private set; } = new ZwoStart();
        /// <summary>A small space for this game, that is there next time.</summary>
        public static ZwoStorage Storage { get; private set; }
        /// <summary>The room you are in, or null.</summary>
        public static ZwoRoom Room { get; private set; }

        /// <summary>
        /// How many pixels a point of the screen has. A finger is about 48 points wide, on any phone, and letters are easy to
        /// read from <c>17 * Point * Letters</c> pixels on.
        /// </summary>
        public static float Point => line.Pixels;

        /// <summary>
        /// The part of the screen that neither the phone nor the app covers, in pixels, from the bottom left as in
        /// <see cref="Screen.safeArea"/>. Nothing that is touched or read goes outside. For a canvas there is <see cref="ZwoSafeArea"/>.
        /// </summary>
        public static Rect SafeArea
        {
            get
            {
                float Side(string name) => (float)(insets.At(name) as double? ?? 0) * line.Pixels;
                return Rect.MinMaxRect(Side("left"), Side("bottom"), Screen.width - Side("right"), Screen.height - Side("top"));
            }
        }

        private static ILine line;
        private static Dictionary<string, object> insets = new Dictionary<string, object>();
        private static readonly Dictionary<int, Action<object>> waiting = new Dictionary<int, Action<object>>();
        private static int asked;
        private static bool busy;
        private static float pace = 1;

        // ---- asking

        /// <summary>
        /// Whether something works here, before you offer it: "rooms", "invite", "leaderboard" or "share". An older app may not
        /// have it, or zwo-game.json does not ask for it.
        /// </summary>
        public static bool Can(string what) => line.Can(what);

        /// <summary>
        /// Who is playing: their id, their name and their picture. With <paramref name="draws"/> their
        /// <see cref="ZwoPlayer.Look"/> comes too, here and in a room, for a game that draws people with it.
        /// </summary>
        public static void Player(Action<ZwoPlayer> then, bool draws = false) => Ask("player", draws ? new Dictionary<string, object> { ["look"] = true } : null, value =>
        {
            var it = Json.Object(value);
            var me = new ZwoPlayer { Id = it.At("id") as string ?? "me", Name = it.At("name") as string ?? "Player", IsMe = true };
            me.Show(it.At("avatarUrl") as string);
            me.Look = it.At("look") as string ?? "";
            then(me);
        });

        /// <inheritdoc cref="Player"/>
        public static Task<ZwoPlayer> PlayerAsync(bool draws = false) => Wait<ZwoPlayer>(then => Player(then, draws));

        /// <summary>Asks the person to play with others. Null when they said no, or when there is no room to be had.</summary>
        public static void JoinRoom(Action<ZwoRoom> then = null)
        {
            if (Room != null) then?.Invoke(Room);
            else Ask("join", null, value => then?.Invoke(value is true ? Room : null));
        }

        /// <inheritdoc cref="JoinRoom"/>
        public static Task<ZwoRoom> JoinRoomAsync() => Wait<ZwoRoom>(JoinRoom);

        /// <summary>
        /// Sends a result to a board of zwo-game.json. Without a name it goes to the only one there is, and with more of them to
        /// none. Answers with the best of this person and their place, or with null when it was not kept.
        /// </summary>
        public static void SubmitScore(double score, string board = null, Action<ZwoResult> then = null)
        {
            var result = new Dictionary<string, object> { ["score"] = score };
            if (board != null) result["board"] = board;
            Ask("submit", result, value =>
            {
                var it = value as Dictionary<string, object>;
                then?.Invoke(it == null ? null : new ZwoResult { Best = Json.To(it.At("best"), 0.0), Rank = Json.To(it.At("rank"), 0) });
            });
        }

        /// <inheritdoc cref="SubmitScore"/>
        public static Task<ZwoResult> SubmitScoreAsync(double score, string board = null) => Wait<ZwoResult>(then => SubmitScore(score, board, then));

        /// <summary>The first ones of a board, best first. The board is the one of this "chat", of "friends", or of "all".</summary>
        public static void TopScores(Action<ZwoScore[]> then, string board = null, string scope = "chat", int limit = 10)
        {
            var which = new Dictionary<string, object> { ["scope"] = scope, ["limit"] = (double)limit };
            if (board != null) which["board"] = board;
            Ask("top", which, value => then((value as List<object> ?? new List<object>()).Select(Json.Object).Select(it => new ZwoScore
            {
                Rank = Json.To(it.At("rank"), 0),
                Name = Json.To(it.At("name"), ""),
                Score = Json.To(it.At("score"), 0.0),
                Me = Json.To(it.At("me"), false),
            }).ToArray()));
        }

        /// <inheritdoc cref="TopScores"/>
        public static Task<ZwoScore[]> TopScoresAsync(string board = null, string scope = "chat", int limit = 10) =>
            Wait<ZwoScore[]>(then => TopScores(then, board, scope, limit));

        /// <summary>Asks the person to invite friends. True when they invited somebody.</summary>
        public static void Invite(Action<bool> then = null) => Ask("invite", null, value => then?.Invoke(value is true));

        /// <inheritdoc cref="Invite"/>
        public static Task<bool> InviteAsync() => Wait<bool>(Invite);

        /// <summary>
        /// Asks the person to send a card to the chat. True when it was sent.
        /// </summary>
        /// <param name="title">Up to 40 letters.</param>
        /// <param name="text">Up to 60 letters.</param>
        /// <param name="data">Comes back in <see cref="Start"/> when a friend opens the card.</param>
        /// <param name="path">What was done, as one line drawn over the cover: from 2 to 64 points, from 0 to 1 across and down.</param>
        public static void Share(string title, string text, object data = null, IEnumerable<Vector2> path = null, Action<bool> then = null)
        {
            var card = new Dictionary<string, object> { ["title"] = title, ["text"] = text };
            if (data != null) card["data"] = Json.From(data);
            if (path != null) card["line"] = path.Select(at => (object)new List<object> { Math.Round(at.x * 1000.0), Math.Round(at.y * 1000.0) }).ToList();
            Ask("share", card, value => then?.Invoke(value is true));
        }

        /// <inheritdoc cref="Share"/>
        public static Task<bool> ShareAsync(string title, string text, object data = null, IEnumerable<Vector2> path = null) =>
            Wait<bool>(then => Share(title, text, data, path, then));

        // ---- telling

        /// <summary>Closes the game. For a button that the person touches: the app has its own way out, always on top.</summary>
        public static void Exit() => line.Exit();

        /// <summary>A small touch of the phone.</summary>
        public static void Haptic(ZwoTouch kind = ZwoTouch.Light) => line.Haptic(kind == ZwoTouch.Win ? "win" : kind == ZwoTouch.Firm ? "firm" : "light");

        /// <summary>For a game that has more to load once it is open. Below 1, the cover stays on; at 1, the game is shown.</summary>
        public static void Progress(float done)
        {
            busy = done < 1;
            line.Progress(done);
        }

        /// <summary>
        /// The first picture is there, and the cover can go. It is said for you, unless you said a <see cref="Progress"/> below 1.
        /// </summary>
        public static void Painted() => line.Painted();

        // ---- inside

        private static void Ask(string what, object given, Action<object> then)
        {
            waiting[++asked] = then;
            line.Ask(asked, what, Json.Write(given));
        }

        private static Task<T> Wait<T>(Action<Action<T>> ask)
        {
            var done = new TaskCompletionSource<T>();
            ask(value => done.TrySetResult(value));
            return done.Task;
        }

        /// <summary>Before anything of the game, so that it finds everything here in its first line.</summary>
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        private static void Begin()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            Begin(WebLine.IsThere() ? new WebLine() : (ILine)new Desk());
#else
            Begin(new Desk());
#endif
        }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Beat()
        {
            var heart = new GameObject("Zwo") { hideFlags = HideFlags.HideInHierarchy };
            UnityEngine.Object.DontDestroyOnLoad(heart);
            heart.AddComponent<Heart>();
        }

        /// <summary>From nothing, also when the editor plays again without having forgotten the last time.</summary>
        internal static void Begin(ILine to)
        {
            line = to;
            waiting.Clear();
            Room = null;
            Start = new ZwoStart();
            Paused = busy = false;
            OnThemeChanged = null;
            OnSafeAreaChanged = null;
            OnPaused = null;
            OnLookChanged = null;
            OnRoomMessage = null;
            OnPlayerJoined = OnPlayerLeft = null;
            OnStateChanged = null;
            OnRoomEnded = null;
            Storage = new ZwoStorage(line);
            Look(Json.Object(Json.Read(line.Look())));
        }

        private static void Look(Dictionary<string, object> look)
        {
            InApp = look.At("inApp") is true;
            Theme = new ZwoTheme(Json.Object(look.At("theme")));
            Language = look.At("lang") as string ?? "en";
            Calm = look.At("calm") is true;
            Letters = Json.To(look.At("letters"), 1f);
            insets = Json.Object(look.At("insets"));
            if (look.At("start") is Dictionary<string, object> start)
                Start = new ZwoStart { From = start.At("from") as string, Data = new ZwoData(start.At("data")), Room = start.At("room") is true };
        }

        /// <summary>What was said since the last frame.</summary>
        internal static void Hear()
        {
            for (string text; (text = line.Heard()) != null;)
            {
                var m = Json.Object(Json.Read(text));
                if (m.At("id") is double id && waiting.TryGetValue((int)id, out var then))
                {
                    waiting.Remove((int)id);
                    then(m.At("value"));
                }
                if (m.At("room") is List<object> events) InRoom(events);
                switch (m.At("say") as string)
                {
                    case "theme":
                        Look(Json.Object(m.At("look")));
                        OnThemeChanged?.Invoke();
                        break;
                    case "insets":
                        Look(Json.Object(m.At("look")));
                        OnSafeAreaChanged?.Invoke();
                        break;
                    case "pause": Pause(true); break;
                    case "resume": Pause(false); break;
                    case "look": OnLookChanged?.Invoke(); break;
                }
            }
        }

        /// <summary>What the game did in this frame goes together.</summary>
        internal static void Tell() => Room?.Flush();

        internal static void Resized() => OnSafeAreaChanged?.Invoke();

        internal static void Drawn()
        {
            if (!busy) line.Painted();
        }

        private static void Pause(bool now)
        {
            if (now == Paused) return;
            Paused = now;
            if (PausesTheGame)
            {
                if (now) pace = Time.timeScale;
                Time.timeScale = now ? 0 : pace;
                AudioListener.pause = now;
            }
            OnPaused?.Invoke(now);
        }

        private static void InRoom(List<object> events)
        {
            if (Room != null)
            {
                Room.Hear(events);
                return;
            }
            var at = events.FindIndex(it => it is List<object> e && e.Count > 1 && e[0] as string == "here");
            if (at < 0) return;
            var room = Room = new ZwoRoom(Json.Object(((List<object>)events[at])[1]), line.Room, line.Leave);
            room.IsHeard = () => OnRoomMessage != null;
            room.passed = true;
            room.OnMessage += (from, data) => OnRoomMessage?.Invoke(from, data);
            room.OnPlayerJoined += it => OnPlayerJoined?.Invoke(it);
            room.OnPlayerLeft += it => OnPlayerLeft?.Invoke(it);
            room.OnStateChanged += (key, value, by) => OnStateChanged?.Invoke(key, value, by);
            room.OnEnded += why =>
            {
                Room = null;
                OnRoomEnded?.Invoke(why);
            };
            room.Hear(events.GetRange(at + 1, events.Count - at - 1));
        }
    }

    /// <summary>What beats once in each frame. It is there by itself, and nobody has to put it in a scene.</summary>
    [DefaultExecutionOrder(-32000)]
    internal sealed class Heart : MonoBehaviour
    {
        private Vector2Int size;

        private IEnumerator Start()
        {
            // The first picture has the first scene in it.
            yield return null;
            yield return new WaitForEndOfFrame();
            ZwoGames.Drawn();
            // After everything that the game does in a frame.
            for (var end = new WaitForEndOfFrame();; ZwoGames.Tell()) yield return end;
        }

        private void Update()
        {
            ZwoGames.Hear();
            if (size.x == Screen.width && size.y == Screen.height) return;
            size = new Vector2Int(Screen.width, Screen.height);
            ZwoGames.Resized();
        }
    }
}
