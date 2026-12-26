// dotnet run -- stories.json [folder for pictures]
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using UnityEngine;
using Zwo;

/// <summary>The app, as the tests need it: it answers what it is told to, and keeps what it hears.</summary>
internal sealed class FakeLine : ILine
{
    public readonly Queue<string> Next = new Queue<string>();
    public readonly List<string> Said = new List<string>();
    public string Store = "{\"level\":3}";
    public string Start = "";
    public string Heard() => Next.Count > 0 ? Next.Dequeue() : null;
    public string Theme = "{\"dark\":false,\"main\":\"#5b3df5\",\"onMain\":\"#fbfbff\",\"pop\":\"#FFB90F\",\"ground\":\"#f6f7fd\",\"card\":\"#e5e7f7\",\"ink\":\"#161729\",\"dim\":\"#595c71\"}";
    public string Look() => $"{{\"inApp\":true,\"theme\":{Theme},\"insets\":{{\"top\":48,\"right\":0,\"bottom\":20,\"left\":0}},\"lang\":\"pt\",\"calm\":false,\"letters\":1{Start}}}";
    public string Kept() => Store;
    public void Ask(int id, string what, string given) => Said.Add($"ask {id} {what} {given}");
    public bool Can(string what) => true;
    public bool Keep(string key, string value) { Said.Add($"keep {key} {value}"); return value.Length < 100; }
    public void Drop(string key) => Said.Add($"drop {key}");
    public void Room(string ops) => Said.Add($"room {ops}");
    public void Leave() => Said.Add("leave");
    public void Haptic(string kind) => Said.Add($"haptic {kind}");
    public void Progress(float done) => Said.Add($"progress {done}");
    public void Painted() => Said.Add("painted");
    public void Exit() => Said.Add("exit");
    public float Pixels => 2;
}

internal static class Program
{
    private static int right, wrong;

    private static bool Must(bool yes, string what)
    {
        if (yes) right++;
        else if (++wrong < 25) Console.WriteLine($"WRONG: {what}");
        return yes;
    }

    private static int Main(string[] args)
    {
        Values();
        Asked();
        foreach (var story in (List<object>)Json.Read(File.ReadAllText(args[0]))) Live(Json.Object(story));
        ZwoRoom.Now = () => Time.realtimeSinceStartupAsDouble * 1000;
        Played(args.Length > 1 ? args[1] : null);
        Console.WriteLine($"{right} right, {wrong} wrong");
        return wrong > 0 ? 1 : 0;
    }

    private enum Kind { None, Red, Blue }
    private struct Shot { public Vector2 at; public float angle; public Kind kind; public int[] hits; public List<string> names; }
    private sealed class Save { public int level = 1; public string name = "x"; public Dictionary<string, int> best = new Dictionary<string, int>(); public Shot last; }

    private static void Values()
    {
        T Travel<T>(T value) => Json.To<T>(Json.Read(Json.Write(Json.From(value))), default);
        Must(Travel(3) == 3 && Travel(-2.5f) == -2.5f && Travel(1e300) == 1e300 && Travel("ção \"✓\" \n 😀") == "ção \"✓\" \n 😀" && Travel(true), "plain values");
        Must(Json.Write(Json.From(0.1f)) == "0.1", "a float is written as it is read");
        Must(Travel(new Vector2(1.5f, -2)).Equals(new Vector2(1.5f, -2)) && Travel(new Vector3(1, 2, 3)).z == 3 && Travel(new Color(0.5f, 0, 1, 1)).b == 1, "vectors and colours");
        Must(Travel(new[] { 4, 4, 0 }).SequenceEqual(new[] { 4, 4, 0 }) && Travel(new List<Vector2> { new Vector2(1, 2) })[0].y == 2 && Travel(Kind.Blue) == Kind.Blue, "lists and enums");
        var save = Travel(new Save { level = 7, best = { ["a"] = 3 }, last = new Shot { at = new Vector2(1, 2), kind = Kind.Red, hits = new[] { 1 }, names = new List<string> { "Zé" } } });
        Must(save.level == 7 && save.best["a"] == 3 && save.last.at.y == 2 && save.last.kind == Kind.Red && save.last.hits[0] == 1 && save.last.names[0] == "Zé", "classes and structs by their fields");
        ZwoData data = new ZwoData(Json.Read("{\"at\":[1,2],\"n\":3,\"who\":{\"name\":\"Ana\"}}"));
        Vector2 at = data["at"];
        int n = data["n"];
        Must(at.y == 2 && n == 3 && data["who"]["name"] == "Ana" && data["at"].Count == 2 && data["nothing"]["at"].IsNull, "what came from others goes straight into a variable");
        // Another phone may send anything.
        foreach (var text in new[] { "[1]", "{\"at\":\"x\"}", "\"x\"", "[\"a\",\"b\"]", "[[1,2],[3]]", "{", "[1,", "\"\\u12", "nul", new string('[', 300) })
        {
            var strange = new ZwoData(Json.Read(text));
            Must(strange.As(new Vector2(9, 9)).x == 9 && strange.As(7) == 7 && strange.As<Shot>().angle == 0, $"{text} is nothing");
        }
        var circle = new List<object>();
        circle.Add(circle);
        Must(Json.Write(Json.From(circle)).Length < 200, "what goes round in circles ends");
        Must(Json.From(new GameObject("x")) == null && Json.From(float.NaN) == null, "what cannot travel is left out");
    }

    /// <summary>What a game asks for, by a function and by waiting.</summary>
    private static void Asked()
    {
        var line = new FakeLine { Start = ",\"start\":{\"from\":\"Yara\",\"data\":{\"metres\":62},\"room\":true}" };
        ZwoGames.Begin(line);
        Must(ZwoGames.InApp && ZwoGames.Pt && ZwoGames.Theme.Main.b > 0.9f && ZwoGames.Start.From == "Yara" && ZwoGames.Start.Data["metres"] == 62 && ZwoGames.Start.Room, "who plays is known at once");
        Must(ZwoGames.SafeArea.yMax == Screen.height - 96 && ZwoGames.SafeArea.yMin == 40, "what is free of the screen, in pixels, from below");
        Must(ZwoGames.Storage.Get("level", 1) == 3 && ZwoGames.Storage.Set("at", new Vector2(1, 2)) && !ZwoGames.Storage.Set("big", new string('x', 200)) && ZwoGames.Storage.Get("big", "") == "", "storage");
        void Say(string text) { line.Next.Enqueue(text); ZwoGames.Hear(); }
        string name = null;
        ZwoGames.Player(me => name = me.Name);
        var waited = ZwoGames.PlayerAsync();
        Must(name == null && !waited.IsCompleted, "no answer comes at once");
        Say("{\"id\":2,\"value\":{\"id\":\"b\",\"name\":\"Kiluanji\"}}");
        Say("{\"id\":1,\"value\":{\"id\":\"a\",\"name\":\"Nzinga\"}}");
        Must(name == "Nzinga" && waited.Result.Name == "Kiluanji", "each question gets its own answer");
        ZwoGames.SubmitScore(1200);
        Must(line.Said.Last() == "ask 3 submit {\"score\":1200}", line.Said.Last());
        var result = ZwoGames.SubmitScoreAsync(31.4, "time");
        Say("{\"id\":4,\"value\":{\"best\":30,\"rank\":2}}");
        Must(result.Result.Best == 30 && result.Result.Rank == 2, "a result");
        var none = ZwoGames.SubmitScoreAsync(1);
        Say("{\"id\":5,\"value\":null}");
        Must(none.Result == null, "a result that was not kept");
        var top = ZwoGames.TopScoresAsync();
        Say("{\"id\":6,\"value\":[{\"rank\":1,\"name\":\"Ana\",\"score\":9,\"me\":true}]}");
        Must(top.Result.Single().Name == "Ana" && top.Result[0].Me, "a board");
        ZwoGames.Share("Race", "1:02", new { }, new[] { new Vector2(0, 0.5f), new Vector2(1, 1) });
        Must(line.Said.Last() == "ask 7 share {\"title\":\"Race\",\"text\":\"1:02\",\"data\":{},\"line\":[[0,500],[1000,1000]]}", line.Said.Last());

        // Heard before there is a room, and by somebody who only listens at ZwoGames.
        var heard = new List<string>();
        var room = ZwoGames.JoinRoomAsync();
        Say("{\"room\":[[\"here\",{\"me\":\"a\",\"people\":[{\"id\":\"a\",\"name\":\"A\",\"seat\":0},{\"id\":\"b\",\"name\":\"B\",\"seat\":1}],\"host\":\"a\",\"state\":{},\"mine\":{},\"seed\":7,\"clock\":5000}],[\"msg\",\"b\",{\"x\":1}]]}");
        Say("{\"id\":8,\"value\":true}");
        Must(room.Result == ZwoGames.Room && room.Result.Players.Count == 2 && room.Result.IsHost, "a room");
        ZwoGames.OnRoomMessage += (from, data) => heard.Add($"{from.Name} {data}");
        ZwoGames.Tell();
        Must(heard.SequenceEqual(new[] { "B {\"x\":1}" }), "a message from before the game was listening");
        room.Result.Me.Set("at", new Vector2(1, 2));
        room.Result.Me.Set("at", new Vector2(3, 4));
        room.Result.Send(new Shot { angle = 1.5f, names = null }, room.Result.Players[1]);
        ZwoGames.Tell();
        Must(line.Said.Last().StartsWith("room [[\"mine\",\"at\",[3,4]],[\"msg\",{\"at\":[0,0],\"angle\":1.5") && line.Said.Last().EndsWith("{\"to\":[\"b\"]}]]"), line.Said.Last());
        var paused = new List<bool>();
        ZwoGames.OnPaused += paused.Add;
        Say("{\"say\":\"pause\"}");
        Must(ZwoGames.Paused && Time.timeScale == 0 && AudioListener.pause, "time and sound stop in a pause");
        Say("{\"say\":\"resume\"}");
        Must(!ZwoGames.Paused && Time.timeScale == 1 && paused.SequenceEqual(new[] { true, false }), "and go on after it");
        string ended = null;
        ZwoGames.OnRoomEnded += why => ended = why;
        room.Result.Leave();
        Must(ended == "left" && ZwoGames.Room == null && line.Said.Last() == "leave", "leaving");

        // The stand-in of the editor.
        ZwoGames.Begin(new Desk());
        ZwoRoom alone = null;
        ZwoGames.JoinRoom(it => alone = it);
        ZwoGames.Hear();
        Must(alone != null && alone.Me.Name == "Player" && alone.Random("a") == alone.Random("a"), "a room for one");
        ZwoGames.Storage.Set("level", 4);
        Must(Json.Object(Json.Read(new Desk().Kept())).At("level") is 4.0, "what is kept is there the next time");
    }

    // ---- the same as the web SDK, step by step (sdk/games/tests/stories.ts)

    private static bool Same(object a, object b) => (a, b) switch
    {
        (double x, double y) => Math.Abs(x - y) <= 1e-6 * Math.Max(1, Math.Abs(x)),
        (List<object> x, List<object> y) => x.Count == y.Count && x.Zip(y, Same).All(it => it),
        (Dictionary<string, object> x, Dictionary<string, object> y) => x.Count == y.Count && x.All(it => y.ContainsKey(it.Key) && Same(it.Value, y[it.Key])),
        _ => Equals(a, b),
    };

    private static void Live(Dictionary<string, object> story)
    {
        var now = (double)story["now"];
        ZwoRoom.Now = () => now;
        var fired = new List<object>();
        var posted = new List<object>();
        void Fire(params object[] it) => fired.Add(it.ToList());
        var room = new ZwoRoom(Json.Object(story["first"]), ops => posted.AddRange((List<object>)Json.Read(ops)), () => { });
        var turns = story["turns"] is true ? room.Turns : null;
        room.OnPlayerJoined += it => Fire("join", it.Id);
        room.OnPlayerLeft += it => Fire("leave", it.Id);
        room.OnPlayerAway += it => Fire("away", it.Id);
        room.OnSeatChanged += it => Fire("seat", it.Id);
        room.OnPersonChanged += it => Fire("person", it.Id);
        room.OnHostChanged += it => Fire("host", it?.Id);
        room.OnMessage += (from, data) => Fire("message", from.Id, data.Value);
        room.OnStateChanged += (key, value, by) => Fire("state", key, value.Value, by?.Id);
        room.OnPlayerChanged += (it, key, value) => Fire("player", it.Id, key, value.Value);
        room.OnTurn += it => Fire("turn", it?.Id);
        room.OnBack += missed => Fire("back", new Dictionary<string, object> { ["missed"] = missed });
        room.OnEnded += why => Fire("end", why);
        List<object> Ids(IEnumerable<ZwoPlayer> all) => all.Select(it => (object)it.Id).ToList();
        object Seen() => new Dictionary<string, object>
        {
            ["players"] = Ids(room.Players),
            ["watchers"] = Ids(room.Watchers.OrderBy(it => it.Id, StringComparer.Ordinal)),
            ["away"] = Ids(room.Players.Where(it => it.Away)),
            ["host"] = room.Host?.Id,
            ["isHost"] = room.IsHost,
            ["all"] = room.All().ToDictionary(it => it.Key, it => it.Value.Value),
            ["own"] = room.Players.ToDictionary(it => it.Id, it => it.Get<ZwoData>("at").Value),
            ["smooth"] = room.Players.Select(it => it.Smooth("at", new ZwoData(0.0)).Value).ToList(),
            ["turn"] = turns == null ? null : new List<object> { turns.Player?.Id, (double)turns.Count },
            ["time"] = room.Seconds * 1000,
            ["random"] = new List<object> { (double)room.Random("x"), (double)room.Random() },
        };
        var opened = Seen();
        if (!Must(Same(opened, story["opened"]), $"story {story["seed"]}: opens as {Json.Write(opened)}, and not {Json.Write(story["opened"])}")) return;
        var n = 0;
        foreach (var step in ((List<object>)story["steps"]).Select(Json.Object))
        {
            now = (double)step["at"];
            fired.Clear();
            posted.Clear();
            if (step.At("hear") is List<object> events) room.Hear(events);
            if (step.At("set") is List<object> set) room.Set((string)set[0], new ZwoData(set.ElementAtOrDefault(1)));
            if (step.At("mine") is List<object> mine) room.Me.Set((string)mine[0], new ZwoData(mine.ElementAtOrDefault(1)));
            if (step.At("send") is List<object> send)
                room.Send(new ZwoData(send[0]), send[1] is List<object> to ? room.Players.Concat(room.Watchers).Where(it => to.Contains(it.Id)) : null, send[2] is true);
            if (step.ContainsKey("next")) turns?.Next(room.Players.FirstOrDefault(it => it.Id == step["next"] as string));
            room.Flush();
            var at = $"story {story["seed"]}, step {n++}";
            if (!Must(Same(fired, step["fired"]), $"{at}: told {Json.Write(fired)}, and not {Json.Write(step["fired"])}")) return;
            if (!Must(Same(posted, step["posted"]), $"{at}: sent {Json.Write(posted)}, and not {Json.Write(step["posted"])}")) return;
            var seen = Seen();
            if (!Must(Same(seen, step["seen"]), $"{at}: sees {Json.Write(seen)}, and not {Json.Write(step["seen"])}")) return;
        }
    }

    // ---- the game of the template

    private static readonly List<object> film = new List<object>();
    private static void Shoot(string name)
    {
        object Plain(object it) => it is float f ? (double)f : it is int i ? (double)i : it;
        var camera = Camera.main;
        film.Add(new Dictionary<string, object>
        {
            ["name"] = name, ["wide"] = (double)Screen.width, ["high"] = (double)Screen.height, ["size"] = (double)camera.orthographicSize, ["ground"] = Engine.Css(camera.backgroundColor),
            ["drawn"] = Engine.Drawn.Select(it => (object)it.Select(Plain).ToList()).ToList(),
        });
    }

    private static void Played(string folder)
    {
        void Run(float seconds) { for (var i = 0; i < seconds * 60; i++) Engine.Frame(); }
        Engine.Open(typeof(ZwoGames), typeof(Game));
        Run(0.5f);
        Shoot("hello");
        // Somebody who plays as people do: a fifth of a second late, for whoever is nearer to the edge than they are.
        var (won, lost, notes) = (0, 0, Engine.Notes);
        var length = new List<float>();
        var seen = new Queue<Vector2>();
        Vector2 Wish()
        {
            var game = Engine.All.SelectMany(it => it.Parts).OfType<Game>().Single();
            object Of(string field) => typeof(Game).GetField(field, System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance).GetValue(game);
            var me = (Top)Of("me");
            var near = ((List<Top>)Of("robots")).Where(it => !it.Out).OrderBy(it => (it.At - me.At).magnitude).FirstOrDefault();
            var ahead = me.At + me.Speed * 0.3f;
            var way = near == null || near.At.magnitude < ahead.magnitude * 0.8f ? -ahead : near.At * 1.1f - ahead;
            seen.Enqueue(way);
            return seen.Count > 12 ? seen.Dequeue() : Vector2.zero;
        }
        bool Says(params string[] any) => Engine.Drawn.Any(it => it[0] as string == "text" && any.Contains(it[5] as string));
        for (var round = 0; round < 40; round++)
        {
            var began = Time.time;
            for (var i = 0; i < 60 * 60 && !Says("O próximo", "Outra vez"); i++)
            {
                if (!Input.Down) { Input.mousePosition = new Vector2(360, 400); Input.Down = true; Engine.Frame(); }
                var way = Wish();
                Input.mousePosition = new Vector2(360, 400) + Vector2.ClampMagnitude(way, 1) * 92;
                Engine.Frame();
                if (round == 1 && i == 200) Shoot("play");
                if (round == 1 && i == 700) Shoot("late");
            }
            Input.Down = false;
            length.Add(Time.time - began);
            Run(1);
            if (Says("O próximo")) won++; else lost++;
            if (film.Count < 5) Shoot(Says("O próximo") ? "won" : "lost");
            Engine.Press = Says("O próximo") ? "O próximo" : "Outra vez";
            Run(0.2f);
        }
        length.Sort();
        Console.WriteLine($"alone: {won} won and {lost} lost, a round takes {length[4]:0}, {length[20]:0}, {length[36]:0} s");
        Must(won > 3 && lost > 3 && Engine.Notes > notes, "a round is neither lost nor won by itself");

        // Two phones cannot run in one process: the other one is told by the line, as it would be.
        var line = new FakeLine { Start = ",\"start\":{\"room\":true}", Store = "{}" };
        Engine.Open(typeof(Game));
        ZwoGames.Begin(line);
        void Say(string text) { line.Next.Enqueue(text); ZwoGames.Hear(); }
        void Beat(float seconds, Action each = null) { for (var i = 0; i < seconds * 60; i++) { each?.Invoke(); ZwoGames.Hear(); Engine.Frame(); ZwoGames.Tell(); } }
        Beat(0.1f);
        var id = line.Said.Last(it => it.StartsWith("ask") && it.Contains("join")).Split(' ')[1];
        Say("{\"room\":[[\"here\",{\"me\":\"a\",\"people\":[{\"id\":\"a\",\"name\":\"Nzinga\",\"seat\":0},{\"id\":\"b\",\"name\":\"Kiluanji\",\"seat\":1},{\"id\":\"c\",\"name\":\"Yara\",\"seat\":2}],\"host\":\"a\",\"state\":{},\"mine\":{},\"seed\":7,\"clock\":5000}]]}");
        Say($"{{\"id\":{id},\"value\":true}}");
        Beat(0.2f);
        Must(ZwoGames.Room.Has("round"), "the host calls a round");
        var t = 0f;
        void Others()
        {
            t += 1 / 60f;
            var out_ = t > 9 ? 1 : 0;
            if (t > 14 && t < 15) return;
            Say($"{{\"room\":[[\"mine\",\"b\",\"at\",[{(2.1 * Math.Cos(t)).ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)},{(0.7 * Math.Sin(t)).ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)}]],[\"mine\",\"c\",\"at\",[-1.6,1.2]],[\"mine\",\"c\",\"out\",{out_}]]}}");
        }
        Beat(1.5f, Others);
        Shoot("friends count");
        Beat(5, Others);
        Shoot("friends");
        Must(line.Said.Any(it => it.Contains("[\"mine\",\"at\",[")), "says where it is");
        Beat(6, Others);
        Must(!Says("Ganhaste"), "goes on while there are two");
        Say("{\"room\":[[\"mine\",\"b\",\"out\",1]]}");
        Beat(0.5f);
        Shoot("friends won");
        Must(Says("Ganhaste") && ZwoGames.Room.Me.Get("wins", 0) == 1, "the last one in the ring wins");
        Beat(6);
        Must(ZwoGames.Room.Get<Game.Round>("round").number == 2, "and another round begins");
        // For the cover and the icon: two more come, and while it counts to three everybody stands still.
        ZwoGames.Room.Hear((List<object>)Json.Read("[[\"in\",{\"id\":\"d\",\"name\":\"Bento\",\"seat\":3}],[\"in\",{\"id\":\"e\",\"name\":\"Lweji\",\"seat\":4}]]"));
        void Stand(string at) => Beat(0.7f, () => ZwoGames.Room.Hear((List<object>)Json.Read(at)));
        Screen.height = 1560;
        Stand("[[\"mine\",\"b\",\"at\",[1.75,0.4]],[\"mine\",\"c\",\"at\",[-1.7,1.1]],[\"mine\",\"d\",\"at\",[0.8,-1.72]],[\"mine\",\"e\",\"at\",[0.1,2.2]]]");
        Shoot("cover");
        Shoot("icon");
        Screen.height = 1280;
        var strange = Debug.Said.Where(it => !it.StartsWith("Zwo:")).ToList();
        Must(strange.Count == 0, string.Join("\n", strange));
        if (folder != null)
            File.WriteAllText(Path.Combine(folder, "film.json"), Json.Write(new Dictionary<string, object>
            {
                ["pictures"] = Engine.Pictures.Select(it => (object)new Dictionary<string, object>
                {
                    ["wide"] = (double)it.width, ["high"] = (double)it.height, ["alpha"] = Convert.ToBase64String(it.Pixels.Select(p => p.a).ToArray()),
                }).ToList(),
                ["film"] = film,
            }));
    }
}
