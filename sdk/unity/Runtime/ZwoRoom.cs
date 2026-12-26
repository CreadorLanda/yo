using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace Zwo
{
    /// <summary>
    /// Friends playing together, on up to eight phones. <see cref="ZwoGames.JoinRoom"/> gives it.
    /// <para>There are three ways of telling the others something. What is yours and changes all the time, like where you are,
    /// goes in <c>room.Me.Set</c>. What is the same for everybody, like the round, goes in <see cref="Set"/>, and is there for
    /// whoever comes later. What happens once, like a shot, goes with <see cref="Send"/>.</para>
    /// </summary>
    public sealed class ZwoRoom
    {
        /// <summary>Of a message or a value, as JSON.</summary>
        private const int Most = 16384;
        /// <summary>Of all that one player sets of their own, names included.</summary>
        private const int MostOwn = 8192;
        /// <summary>What was set here may be on its way to the app for this long, in ms.</summary>
        private const double OnItsWay = 1000;
        /// <summary>Messages that came before the game was listening.</summary>
        private const int MostUnheard = 256;

        /// <summary>Somebody arrived. Whoever was there before you is in <see cref="Players"/>.</summary>
        public event Action<ZwoPlayer> OnPlayerJoined;
        /// <summary>Somebody left for good.</summary>
        public event Action<ZwoPlayer> OnPlayerLeft;
        /// <summary>Somebody's network fell or their phone is showing something else, or they are back: look at <see cref="ZwoPlayer.Away"/>.</summary>
        public event Action<ZwoPlayer> OnPlayerAway;
        /// <summary>Somebody sat down, or got up to watch.</summary>
        public event Action<ZwoPlayer> OnSeatChanged;
        /// <summary>Their name, their picture or their <see cref="ZwoPlayer.Look"/> came, or is another one: draw them again.</summary>
        public event Action<ZwoPlayer> OnPersonChanged;
        /// <summary>There is another host, and null while nobody is sitting.</summary>
        public event Action<ZwoPlayer> OnHostChanged;
        /// <summary>Somebody sent this with <see cref="Send"/>. It comes from another phone: look at it before you use it.</summary>
        public event Action<ZwoPlayer, ZwoData> OnMessage;
        /// <summary>Something of the room changed, by anybody, you included.</summary>
        public event Action<string, ZwoData, ZwoPlayer> OnStateChanged;
        /// <summary>A player changed something of their own.</summary>
        public event Action<ZwoPlayer, string, ZwoData> OnPlayerChanged;
        /// <summary>The turn went to somebody else. Only after <see cref="Turns"/>.</summary>
        public event Action<ZwoPlayer> OnTurn;
        /// <summary>Your network fell and is back. True when messages were lost, and the state is all there is to go by.</summary>
        public event Action<bool> OnBack;
        /// <summary>The room is over for you: <c>left</c>, <c>closed</c>, <c>removed</c> or <c>lost</c>.</summary>
        public event Action<string> OnEnded;

        /// <summary>You.</summary>
        public ZwoPlayer Me { get; private set; }
        /// <summary>Whoever has a seat, by seat. You are here too, unless you came to watch.</summary>
        public IReadOnlyList<ZwoPlayer> Players => players;
        /// <summary>Whoever only watches.</summary>
        public IReadOnlyList<ZwoPlayer> Watchers => watchers;
        /// <summary>
        /// The one that decides when only one phone can: who starts, where the ball is. It is the player in the lowest seat, and
        /// when they leave, the next one.
        /// </summary>
        public ZwoPlayer Host { get; private set; }
        /// <summary>You are the host.</summary>
        public bool IsHost => Host != null && Host == Me;
        /// <summary>You left, or it ended.</summary>
        public bool IsOver { get; private set; }

        private readonly Ordered<ZwoPlayer> people = new Ordered<ZwoPlayer>();
        private readonly Ordered<object> state = new Ordered<object>();
        /// <summary>Each value as it is now, in JSON, to not say the same twice.</summary>
        private readonly Dictionary<string, string> said = new Dictionary<string, string>();
        /// <summary>What this phone last set under each name, and when.</summary>
        private readonly Dictionary<string, (string text, double at)> wrote = new Dictionary<string, (string, double)>();
        private readonly Queue<(bool shared, string key)> told = new Queue<(bool, string)>();
        private readonly Queue<(ZwoPlayer, ZwoData)> unheard = new Queue<(ZwoPlayer, ZwoData)>();
        private readonly Action<string> post;
        private readonly Action go;
        private List<object> box = new List<object>();
        private List<ZwoPlayer> players = new List<ZwoPlayer>();
        private List<ZwoPlayer> watchers = new List<ZwoPlayer>();
        private ZwoTurns turns;
        private double zero, latest;
        private string seed = "0";
        private int drawn;
        /// <summary>Whether anybody would hear a message at <see cref="ZwoGames"/>, which passes them on.</summary>
        internal Func<bool> IsHeard = () => false;

        /// <summary>In milliseconds. The tests have a clock of their own.</summary>
        internal static Func<double> Now = () => Time.realtimeSinceStartupAsDouble * 1000;

        /// <summary>
        /// Sends something to everybody else, or only to the ones in <paramref name="to"/>, in order and without losses: up to
        /// 16 KB and 60 a second. <paramref name="fast"/> may be lost and never waits, for what is old a moment later.
        /// </summary>
        public void Send(object data, IEnumerable<ZwoPlayer> to = null, bool fast = false)
        {
            var plain = Json.From(data);
            if (!May("room.Send") || !Fits(Json.Write(plain), "room.Send")) return;
            var how = new Dictionary<string, object>();
            if (to != null) how["to"] = to.Select(it => (object)it.Id).ToList();
            if (fast) how["fast"] = true;
            Join("msg", plain, how);
        }

        /// <summary>Only to one.</summary>
        public void Send(object data, ZwoPlayer to, bool fast = false) => Send(data, new[] { to }, fast);

        /// <summary>
        /// Sets something of the room, for everybody: the round, the board. Anybody may, and the last one written is the one that
        /// stays. With null it is taken out.
        /// </summary>
        public void Set(string key, object value) => Write(true, key, value);

        /// <summary>Something of the room. <paramref name="other"/> is what you get when there is nothing.</summary>
        public T Get<T>(string key, T other = default) => Json.To(state.At(key), other);

        /// <summary>There is something under this name.</summary>
        public bool Has(string key) => state.ContainsKey(key);

        /// <summary>Everything that is set in the room.</summary>
        public Dictionary<string, ZwoData> All() => state.Keys.ToDictionary(key => key, key => new ZwoData(state[key]));

        /// <summary>Seconds, on a clock that is the same for everybody.</summary>
        public double Seconds => (latest = Math.Max(latest, Now() + zero)) / 1000;

        /// <summary>
        /// A number from 0 up to 1, the same on every phone: <c>room.Random("round 3")</c>. Without a name, each call gives the
        /// next one, so every phone has to ask as many times. With one, it is always the number of that name, also for whoever
        /// comes later.
        /// </summary>
        public float Random(string name = null) => (float)NumberOf($"{seed} {name ?? "#" + drawn++}");

        /// <summary>Whose turn it is, for games that are played in turns.</summary>
        public ZwoTurns Turns => turns ??= new ZwoTurns(this);

        /// <summary>Leaves the room. The game goes on without it.</summary>
        public void Leave()
        {
            if (IsOver) return;
            Flush();
            End("left");
            go();
        }

        /// <summary>A number from 0 up to 1, the same on every phone for the same words.</summary>
        internal static double NumberOf(string words)
        {
            unchecked
            {
                var h = 2166136261u;
                for (var i = 0; i < words.Length; i++)
                    // Of a letter that takes two places, the first one.
                    if (i == 0 || !char.IsLowSurrogate(words[i]) || !char.IsHighSurrogate(words[i - 1])) h = (h ^ words[i]) * 16777619u;
                h = (h ^ (h >> 15)) * (h | 1);
                h ^= h + (h ^ (h >> 7)) * (h | 61);
                return (h ^ (h >> 14)) / 4294967296.0;
            }
        }

        // ---- what this phone does

        internal ZwoRoom(Dictionary<string, object> here, Action<string> post, Action go)
        {
            this.post = post;
            this.go = go;
            Settle(here);
        }

        private bool May(string what)
        {
            if (!IsOver && !Me.Watching) return true;
            Debug.LogWarning($"Zwo: {what} did nothing, for {(IsOver ? "this room is over" : "you are watching. See room.Me.Watching")}.");
            return false;
        }

        private static bool Fits(string text, string where)
        {
            if (text.Length <= Most) return true;
            Debug.LogWarning($"Zwo: {where} did nothing: it was given {text.Length} characters, and {Most} is the most.");
            return false;
        }

        /// <summary>Something of the room, or of this player. It is seen here at once, and by the others when it gets there.</summary>
        private void Write(bool shared, string key, object value)
        {
            var where = $"{(shared ? "room" : "room.Me")}.Set(\"{key}\")";
            var plain = Json.From(value);
            var text = Json.Sorted(plain);
            var name = (shared ? "set" : "mine") + key;
            if (!May(where) || !Fits(text, where) || (said.TryGetValue(name, out var before) && before == text)) return;
            if (!shared && plain != null)
            {
                var size = key.Length + text.Length + Me.Own.Keys.Where(it => it != key).Sum(it => it.Length + Json.Write(Me.Own[it]).Length);
                if (size > MostOwn)
                {
                    Debug.LogWarning($"Zwo: {where} did nothing: with it, what is yours would be {size} characters, and {MostOwn} is the most. For more there is room.Set.");
                    return;
                }
            }
            said[name] = text;
            Keep(shared ? state : Me.Own, key, plain);
            if (shared) wrote[key] = (text, Now());
            if (plain == null) Join(shared ? "set" : "mine", key);
            else Join(shared ? "set" : "mine", key, plain);
            told.Enqueue((shared, key));
        }

        private static void Keep(Ordered<object> all, string key, object value)
        {
            if (value == null) all.Remove(key);
            else all[key] = value;
        }

        /// <summary>
        /// Puts one more thing in what is about to go. Of what is set, the last value is enough, unless something was sent after it.
        /// </summary>
        private void Join(params object[] op)
        {
            for (var i = box.Count - 1; i >= 0 && (string)op[0] != "msg"; i--)
            {
                var was = (List<object>)box[i];
                if ((string)was[0] == "msg") break;
                if ((string)was[0] != (string)op[0] || (string)was[1] != (string)op[1]) continue;
                box[i] = op.ToList();
                return;
            }
            box.Add(op.ToList());
        }

        /// <summary>What a frame does goes together, at the end of it.</summary>
        internal void Flush()
        {
            if (IsOver) return;
            // Told when the game is done with what it is doing, so that it finds everything it was setting.
            for (var i = 0; i < 1000 && told.Count > 0; i++)
            {
                var (shared, key) = told.Dequeue();
                if (shared) OnStateChanged?.Invoke(key, new ZwoData(state.At(key)), Me);
                else OnPlayerChanged?.Invoke(Me, key, new ZwoData(Me.Own.At(key)));
                Look();
            }
            // Nothing that was sent is lost for having come before the game was ready for it.
            while (unheard.Count > 0 && Listens)
            {
                var (from, data) = unheard.Dequeue();
                OnMessage?.Invoke(from, data);
            }
            if (box.Count == 0) return;
            var all = box;
            box = new List<object>();
            post(Json.Write(all));
        }

        /// <summary>One of those that hear the room is ZwoGames, which passes it on.</summary>
        private bool Listens => IsHeard() || (OnMessage?.GetInvocationList().Length ?? 0) > (passed ? 1 : 0);
        internal bool passed;

        private void Look()
        {
            if (turns != null && turns.Look()) OnTurn?.Invoke(turns.Player);
        }

        // ---- what the app says

        /// <summary>What the app says, in order.</summary>
        internal void Hear(List<object> events)
        {
            foreach (var it in events)
            {
                if (IsOver || !(it is List<object> e) || e.Count == 0) continue;
                object At(int i) => i < e.Count ? e[i] : null;
                ZwoPlayer Who(int i) => At(i) is string id && people.TryGetValue(id, out var player) ? player : null;
                switch (At(0) as string)
                {
                    case "here": Settle(Json.Object(At(1))); break;
                    case "in": Arrive(Json.Object(At(1))); break;
                    case "out": Depart(Who(1), At(2) is true); break;
                    case "seat":
                        if (Who(1) == null) break;
                        Sit(Who(1), SeatOf(At(2)));
                        IsBack(Who(1));
                        break;
                    case "host": Lead(Who(1)); break;
                    case "msg":
                        if (Who(1) == null) break;
                        var data = new ZwoData(At(2));
                        if (unheard.Count == 0 && Listens) OnMessage?.Invoke(Who(1), data);
                        else if (unheard.Count < MostUnheard) unheard.Enqueue((Who(1), data));
                        break;
                    case "set": SetBy(At(1) as string ?? "", At(2), Who(3)); break;
                    case "mine": OwnOf(Who(1), At(2) as string ?? "", At(3)); break;
                    case "clock":
                        if (At(1) is double time) zero = time - Now();
                        break;
                    case "back": OnBack?.Invoke(Json.Object(At(1)).At("missed") is true); break;
                    case "slow": Debug.LogWarning("Zwo: dropped, for at most 60 messages go in a second, and 64 KB fit in the room. For where things are, use room.Me.Set."); break;
                    case "end": End(At(1) as string); break;
                }
            }
            if (!IsOver) Look();
        }

        private void Sort()
        {
            players = people.Values.Where(it => !it.Watching).OrderBy(it => it.Seat).ToList();
            watchers = people.Values.Where(it => it.Watching).ToList();
        }

        private void Lead(ZwoPlayer next)
        {
            if (next == Host) return;
            if (Host != null) Host.IsHost = false;
            Host = next;
            if (next != null) next.IsHost = true;
            OnHostChanged?.Invoke(next);
        }

        private static int SeatOf(object seat) => seat is double at ? (int)at : -1;

        private void Arrive(Dictionary<string, object> someone)
        {
            var id = someone.At("id") as string ?? "";
            var isNew = !people.TryGetValue(id, out var it);
            if (isNew) people[id] = it = new ZwoPlayer { Id = id };
            var were = (it.Name, it.Avatar, it.Look);
            it.Name = someone.At("name") as string ?? "";
            it.Show(someone.At("avatar") as string);
            it.Look = someone.At("look") as string ?? "";
            if (isNew)
            {
                it.Seat = SeatOf(someone.At("seat"));
                Sort();
                OnPlayerJoined?.Invoke(it);
            }
            else
            {
                Sit(it, SeatOf(someone.At("seat")));
                if (were != (it.Name, it.Avatar, it.Look)) OnPersonChanged?.Invoke(it);
            }
            IsBack(it);
        }

        private void IsBack(ZwoPlayer it)
        {
            if (!it.Away) return;
            it.Away = false;
            OnPlayerAway?.Invoke(it);
        }

        private void Sit(ZwoPlayer it, int seat)
        {
            if (it.Seat == seat) return;
            it.Seat = seat;
            Sort();
            OnSeatChanged?.Invoke(it);
        }

        /// <param name="fell">It is only their network, and their seat is kept for them.</param>
        private void Depart(ZwoPlayer it, bool fell = false)
        {
            if (it == null || it == Me) return;
            if (fell)
            {
                it.Away = true;
                OnPlayerAway?.Invoke(it);
                return;
            }
            people.Remove(it.Id);
            Sort();
            OnPlayerLeft?.Invoke(it);
            if (Host == it) Lead(players.FirstOrDefault());
        }

        private void SetBy(string key, object value, ZwoPlayer by)
        {
            var text = Json.Sorted(value);
            if (said.TryGetValue("set" + key, out var before) && before == text) return;
            // The app tells which one stands when two crossed. It may not have heard yet of the last that this phone set.
            if (by != null && by == Me && wrote.TryGetValue(key, out var mine) && mine.text != text && Now() - mine.at < OnItsWay) return;
            said["set" + key] = text;
            Keep(state, key, value);
            OnStateChanged?.Invoke(key, new ZwoData(value), by);
        }

        private void OwnOf(ZwoPlayer it, string key, object value)
        {
            if (it == null || it == Me) return;
            it.Put(key, value, Now());
            OnPlayerChanged?.Invoke(it, key, new ZwoData(value));
        }

        /// <summary>What there is now, against what there was: what is gone goes, and what is different is told.</summary>
        private static void Against(Ordered<object> was, Dictionary<string, object> now, Action<string, object> tell)
        {
            foreach (var key in was.Keys)
                if (!now.ContainsKey(key)) tell(key, null);
            foreach (var it in now)
                if (!was.ContainsKey(it.Key) || !Json.Same(was[it.Key], it.Value)) tell(it.Key, it.Value);
        }

        /// <summary>All of it, on coming in and after the network fell.</summary>
        private void Settle(Dictionary<string, object> here)
        {
            zero = (here.At("clock") is double time ? time : 0) - Now();
            // Two halves of a room that lost each other may each have gone on. When they meet, one of them moves to the other's.
            // Time only ever goes on, in one room. In another one it begins again.
            var luck = Json.Write(here.At("seed"));
            if (luck != seed) latest = 0;
            seed = luck;
            var all = (here.At("people") as List<object> ?? new List<object>()).Select(Json.Object).ToList();
            foreach (var it in people.Values)
                if (!all.Any(someone => someone.At("id") as string == it.Id)) Depart(it);
            all.ForEach(Arrive);
            // The first time nobody is Me yet, and what this player had comes back too. After that it is known better here.
            var mine = Json.Object(here.At("mine"));
            foreach (var it in people.Values) Against(it.Own, Json.Object(mine.At(it.Id)), (key, value) => OwnOf(it, key, value));
            if (here.At("me") is string id && people.TryGetValue(id, out var me) && me != Me)
            {
                if (Me != null)
                {
                    Me.IsMe = false;
                    Me.Write = null;
                }
                Me = me;
                Me.IsMe = true;
                Me.Write = (key, value) => Write(false, key, value);
            }
            Against(state, Json.Object(here.At("state")), (key, value) => SetBy(key, value, null));
            Lead(here.At("host") is string host && people.TryGetValue(host, out var first) ? first : null);
        }

        private void End(string why)
        {
            if (IsOver) return;
            IsOver = true;
            OnEnded?.Invoke(why);
        }
    }

    /// <summary>Whose turn it is. The same on every phone.</summary>
    public sealed class ZwoTurns
    {
        private readonly ZwoRoom room;
        private string was;

        internal ZwoTurns(ZwoRoom room)
        {
            this.room = room;
            was = Place();
        }

        /// <summary>Whose turn it is now. Null only when nobody is sitting.</summary>
        // Every phone works it out the same way, so whoever leaves in their turn holds nobody back, not even for a moment.
        public ZwoPlayer Player => room.Players.FirstOrDefault(it => it.Id == Kept().id) ?? After(Kept().seat);
        /// <summary>It is the turn of whoever plays on this phone.</summary>
        public bool IsMine => Player?.IsMe ?? false;
        /// <summary>How many turns have been played.</summary>
        public int Count => Kept().count;

        /// <summary>
        /// The turn goes on to the next one who is there, or to the one you say. For whoever's turn it is. The host may too, for
        /// somebody who takes too long.
        /// </summary>
        public void Next(ZwoPlayer to = null)
        {
            var now = Player;
            if ((now?.IsMe ?? false) || room.IsHost) Give(to ?? After(now?.Seat ?? -1), Count + 1);
            else Debug.LogWarning("Zwo: Turns.Next did nothing, for it is not your turn. See Turns.IsMine.");
        }

        /// <summary>What is kept in the room, under "turn": who it is, where they sit, and how many turns there have been.</summary>
        private (string id, int seat, int count) Kept()
        {
            var it = room.Get<ZwoData>("turn");
            return it.IsNull ? ("", -1, 0) : (it["id"].As(""), it["seat"].As(-1), it["count"].As(0));
        }

        private ZwoPlayer After(int seat) => room.Players.FirstOrDefault(it => it.Seat > seat) ?? room.Players.FirstOrDefault();

        private void Give(ZwoPlayer to, int count)
        {
            if (to != null) room.Set("turn", new Dictionary<string, object> { ["id"] = to.Id, ["seat"] = to.Seat, ["count"] = count });
        }

        private string Place() => $"{Player?.Id} {Count}";

        /// <summary>Whether the turn went to somebody else since the last time that this was asked.</summary>
        internal bool Look()
        {
            var (id, _, count) = Kept();
            // The host writes down that the turn went on, so that it does not go back to whoever left if they return.
            if (id != "" && room.IsHost && Player != null && Player.Id != id) Give(Player, count);
            if (Place() == was) return false;
            was = Place();
            return true;
        }
    }
}
