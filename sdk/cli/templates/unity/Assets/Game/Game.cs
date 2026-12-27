using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using Zwo;

/// <summary>
/// Spinning tops in a ring that shrinks: push the others out, and be the last one in it. Alone against the computer, or with
/// friends, where each phone moves its own top and says where it is.
/// </summary>
public sealed class Game : MonoBehaviour
{
    private const float Ring = 4, Smallest = 0.9f, Shrinks = 28, Count = 3;

    /// <summary>When a round of friends begins, on the clock of the room, and its number.</summary>
    public struct Round
    {
        public int number;
        public double at;
    }

    private readonly List<Top> robots = new List<Top>();
    private readonly Dictionary<string, Top> friends = new Dictionary<string, Top>();
    private Top me;
    private Sounds sounds;
    private Transform ground;
    private Round round;
    private float time, over, hurried;
    private int row, best;
    private bool begun, won, sent;
    private Vector2? finger;

    private static ZwoTheme Look => ZwoGames.Theme;
    private static string Say(string pt, string en) => ZwoGames.Pt ? pt : en;
    /// <summary>With somebody else in it. Until then the computer plays.</summary>
    private static bool WithFriends => ZwoGames.Room != null && ZwoGames.Room.Players.Count > 1;
    private float Size => Mathf.Lerp(Ring, Smallest, Mathf.Max(0, time) / Shrinks);

    /// <summary>There is nothing to put in a scene: the game makes all of itself.</summary>
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Open() => new GameObject("Game").AddComponent<Game>();

    private void Start()
    {
        sounds = gameObject.AddComponent<Sounds>();
        best = ZwoGames.Storage.Get("best", 0);
        ZwoGames.OnThemeChanged += Dress;
        ZwoGames.OnStateChanged += (key, value, by) => { if (key == "round") Begin(value.As<Round>()); };
        ZwoGames.OnPlayerJoined += who => { sounds.Note(3); CallRound(); };
        ZwoGames.OnPlayerLeft += who => { if (!WithFriends) Alone(); };
        ZwoGames.OnRoomEnded += why => Alone();
        Dress();
        Alone();
        // Somebody opened the game from an invitation: friends are waiting.
        if (ZwoGames.Start.Room) Join();
    }

    /// <summary>Everything again, in the colours of now.</summary>
    private void Dress()
    {
        var camera = Camera.main != null ? Camera.main : new GameObject("Camera") { tag = "MainCamera" }.AddComponent<Camera>();
        camera.orthographic = true;
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = Look.Ground;
        camera.transform.position = new Vector3(0, 0, -10);
        if (ground != null) Destroy(ground.gameObject);
        ground = new GameObject("Ground").transform;
        Shapes.Put(Shapes.Disc, Color.Lerp(Look.Card, Look.Main, 0.42f), 0, 2.06f, ground).transform.localPosition = new Vector3(0, -0.035f, 0);
        Shapes.Put(Shapes.Disc, Color.Lerp(Look.Card, Look.Main, Look.Dark ? 0.12f : 0.1f), 1, 2, ground);
        Shapes.Put(Shapes.Cloth, Look.Pop, 1, 2, ground);
        Shapes.Put(Shapes.Ring, Color.Lerp(Look.Card, Look.Main, 0.3f), 1, 1, ground);
        var (at, isOut) = me == null ? (Vector2.zero, false) : (me.At, me.Out);
        me?.Remove();
        me = new Top(ZwoGames.Room?.Me.Color ?? Look.Main, Look.Ink, Look.Pop) { At = at, Out = isOut };
    }

    // ---- a round

    private void Clear()
    {
        foreach (var it in robots.Concat(friends.Values)) it.Remove();
        robots.Clear();
        friends.Clear();
        time = over = 0;
        won = sent = false;
        finger = null;
    }

    /// <summary>Against one more of the computer's for every few that were beaten.</summary>
    private void Alone()
    {
        Clear();
        me.Place(new Vector2(0, -2));
        var many = Mathf.Min(1 + row / 2, 4);
        for (var i = 0; i < many; i++)
        {
            robots.Add(new Top(Color.Lerp(Look.Dim, Look.Card, 0.25f), Look.Ink, Look.Card));
            robots[i].Place(Quaternion.Euler(0, 0, (i - (many - 1) / 2f) * 50) * new Vector2(0, 2.2f));
        }
    }

    /// <summary>Only one phone calls it, and everybody begins at the same moment.</summary>
    private void CallRound()
    {
        var room = ZwoGames.Room;
        if (room != null && room.IsHost && WithFriends) room.Set("round", new Round { number = round.number + 1, at = room.Seconds + Count });
    }

    private void Begin(Round next)
    {
        if (!WithFriends) return;
        Clear();
        round = next;
        begun = true;
        Dress();
        var players = ZwoGames.Room.Players;
        me.Place(Spot(players.ToList().IndexOf(ZwoGames.Room.Me), players.Count));
    }

    private static Vector2 Spot(int n, int of) => Quaternion.Euler(0, 0, n * 360f / of) * new Vector2(0, -2.4f);

    private void FixedUpdate()
    {
        var dt = Time.fixedDeltaTime;
        if (WithFriends) time = round.number > 0 ? (float)(ZwoGames.Room.Seconds - round.at) : -1;
        else if (begun) time += dt;
        if (time < 0 || !begun) return;
        var watching = WithFriends && ZwoGames.Room.Me.Watching;
        if (watching) me.Out = true;
        me.Wish = finger ?? Vector2.zero;
        var was = me.Out;
        me.Step(dt, over > 0 ? 99 : Size);
        foreach (var it in robots)
        {
            Think(it);
            it.Step(dt, over > 0 && !it.Out ? 99 : Size);
        }
        var all = robots.Concat(friends.Values).ToList();
        foreach (var it in robots)
            if (me.Bump(it, true)) Hit();
        foreach (var it in friends.Values)
            if (me.Bump(it, false)) Hit();
        for (var i = 1; i < robots.Count; i++)
            for (var j = 0; j < i; j++) robots[i].Bump(robots[j], true);
        if (me.Out && !was) sounds.Note(-6, 0.8f);
        if (over == 0 && (me.Out || watching ? !WithFriends || all.Count(it => !it.Out) < 2 : all.Count > 0 && all.All(it => it.Out))) End();
        if (over > 0 && (over += dt) > 5) CallRound();
    }

    private void Hit()
    {
        if (Time.time < hurried) return;
        hurried = Time.time + 0.12f;
        sounds.Note(Random.Range(0, 5));
        ZwoGames.Haptic(ZwoTouch.Firm);
    }

    /// <summary>Goes for whoever is there, and not too near the edge.</summary>
    private void Think(Top it)
    {
        var to = me.Out ? Vector2.zero : me.At + me.Speed * 0.15f - it.At;
        var edge = Mathf.InverseLerp(Size - 1.8f, Size - 0.4f, it.At.magnitude);
        it.Wish = Vector2.Lerp(to.normalized * Mathf.Min(0.42f + row * 0.05f, 0.85f), -it.At.normalized, edge);
    }

    private void End()
    {
        over = 0.001f;
        won = !me.Out;
        ZwoGames.Haptic(won ? ZwoTouch.Win : ZwoTouch.Firm);
        foreach (var step in won ? new[] { 5, 7, 9 } : new[] { -2, -4 }) sounds.Note(step, 0.7f);
        if (WithFriends)
        {
            var room = ZwoGames.Room;
            if (won) room.Me.Set("wins", room.Me.Get("wins", 0) + 1);
            return;
        }
        if (won) row++;
        if (row > best) ZwoGames.Storage.Set("best", best = row);
        if (!won) ZwoGames.SubmitScore(row);
    }

    // ---- every frame

    private void Update()
    {
        var touches = Input.GetMouseButton(0);
        var at = (Vector2)Input.mousePosition;
        // Where the finger landed is the middle of a stick, and how far it goes from there is how much the top is pushed.
        if (Input.GetMouseButtonDown(0)) stick = at;
        finger = touches ? Vector2.ClampMagnitude((at - stick) / (46 * ZwoGames.Point), 1) : (Vector2?)null;
        if (touches && !WithFriends) begun = true;
        var keys = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
        if (keys != Vector2.zero) (finger, begun) = (keys, begun || !WithFriends);

        if (WithFriends) Friends();
        var dt = Time.deltaTime;
        foreach (var it in robots.Concat(friends.Values)) it.Draw(dt);
        me.Draw(dt);
        ground.localScale = Vector3.one * Size;
        var camera = Camera.main;
        camera.orthographicSize = Mathf.Max(Ring * 1.3f, Ring * 1.12f / camera.aspect);
    }

    private Vector2 stick;

    private void Friends()
    {
        var room = ZwoGames.Room;
        room.Me.Set("at", me.At);
        room.Me.Set("out", me.Out ? round.number : 0);
        foreach (var gone in friends.Keys.Where(id => room.Players.All(it => it.Id != id)).ToList())
        {
            friends[gone].Remove();
            friends.Remove(gone);
        }
        foreach (var player in room.Players.Where(it => !it.IsMe))
        {
            if (!friends.TryGetValue(player.Id, out var it)) friends[player.Id] = it = new Top(player.Color, Look.Ink, Look.Pop) { Title = player.Name };
            var to = player.Smooth("at", it.At);
            it.Speed = (to - it.At) / Mathf.Max(Time.deltaTime, 0.001f);
            it.At = to;
            it.Out = player.Get("out", 0) == round.number;
            it.Dim = player.Away;
        }
    }

    // ---- words and buttons

    private void OnGUI()
    {
        var at = Words.Free.y;
        if (WithFriends && time < 0) Words.Line(Mathf.CeilToInt(-time).ToString(), at, 46, Look.Ink);
        else if (over > 0) Ended(at);
        else if (!begun) Hello(at);
        else if (row > 0 && !WithFriends) Words.Line(row.ToString(), at, 40, Look.Ink);
        foreach (var it in friends.Values)
            if (!it.Out) Words.Name(it.Title, it.At + Vector2.up * 0.85f, Look.Dim);
    }

    private void Hello(float at)
    {
        at = Words.Line(Say("Arrasta para empurrar. Quem fica no ringue ganha.", "Drag to push. Whoever stays in the ring wins."), at, 17, Look.Ink);
        if (best > 0) Words.Line(Say($"O teu melhor: {best}", $"Your best: {best}"), at, 15, Look.Dim);
        if (ZwoGames.Can("rooms") && Words.Button(ZwoGames.Room == null ? Say("Com amigos", "With friends") : Say("Convidar", "Invite"), Bottom, 0, 1, Look.Card, Look.Ink)) Join();
    }

    private float Bottom => Words.Free.yMax - Mathf.Max(48, 30 * ZwoGames.Letters + 16) * ZwoGames.Point;

    private void Ended(float at)
    {
        if (WithFriends)
        {
            var last = ZwoGames.Room.Players.FirstOrDefault(it => it.IsMe ? !me.Out : friends.TryGetValue(it.Id, out var top) && !top.Out);
            at = Words.Line(won ? Say("Ganhaste", "You won") : last == null ? Say("Ninguém ficou", "Nobody stayed") : Say($"{last.Name} ganhou", $"{last.Name} won"), at, 26, Look.Ink);
            foreach (var it in ZwoGames.Room.Players.OrderByDescending(it => it.Get("wins", 0)).Take(4)) at = Words.Line($"{it.Name}  {it.Get("wins", 0)}", at, 15, Look.Dim);
            return;
        }
        at = Words.Line(won ? Say("Ganhaste", "You won") : Say($"{row} seguidas", $"{row} in a row"), at, 26, Look.Ink);
        if (!won) Words.Line(Say($"O teu melhor: {best}", $"Your best: {best}"), at, 15, Look.Dim);
        var share = !won && row > 0 && !sent && ZwoGames.Can("share");
        if (Words.Button(won ? Say("O próximo", "Next one") : Say("Outra vez", "Again"), Bottom, 0, share ? 2 : 1, Look.Main, Look.OnMain))
        {
            if (!won) row = 0;
            Alone();
        }
        // The person sees the card first, and sends it or not.
        else if (share && Words.Button(Say("Enviar", "Send"), Bottom, 1, 2, Look.Card, Look.Ink))
            ZwoGames.Share(Application.productName, Say($"{row} vitórias seguidas", $"{row} wins in a row"), row, null, yes => sent = yes);
    }

    private async void Join()
    {
        if (ZwoGames.Room != null)
        {
            ZwoGames.Invite();
            return;
        }
        var room = await ZwoGames.JoinRoomAsync();
        if (room == null) return;
        Dress();
        if (room.Has("round")) Begin(room.Get<Round>("round"));
        else CallRound();
    }
}
