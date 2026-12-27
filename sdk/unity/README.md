# Zwo for Unity

Bring a Unity game to [Zwo](https://github.com/CreadorLanda/yo), the messenger: who is playing, rooms with friends, boards,
progress that follows the person to another phone, and the colours of whoever plays. All of it is one class, `ZwoGames`, and
it works with Play, in the editor, before there is any phone.

For Unity 2021.3 and newer, with the **Web** (WebGL) build module, which the Unity Hub adds in *Installs, Add modules*.

> The package compiles against Unity's own assemblies, its C# runs in tests, and its page and its library run in a real
> Chrome under the rules of the server. No Unity editor has opened it yet. If something in the editor is not as it says here,
> [tell us](https://github.com/CreadorLanda/yo/issues).

## Five minutes

**From a game that is already finished.** You need [Node](https://nodejs.org) 20 or newer, and Unity.

```sh
npx zwo new unity
```

It makes a folder with a game of spinning tops, for one person or for eight. Add that folder in the Unity Hub, open it, and
press Play. Then open **Window, Zwo** and press **Run in Zwo Studio**: Unity builds the game, and the Studio opens with it on
phones, on your screen. Open a second phone there to play with yourself, or point the camera of your own at the code.

The first build for the web takes Unity several minutes. The ones after it are much faster.

**In a game that you already have.**

1. In **Window, Package Manager, +, Add package from git URL**:

   ```
   https://github.com/CreadorLanda/yo.git?path=/sdk/unity
   ```

2. Open **Window, Zwo** and press **Get this project ready**. It sets the web build up, and makes a folder `zwo/` beside
   `Assets/` with what your game is (`zwo-game.json`), its icon and its cover. Change them when you like.
3. Press **Run in Zwo Studio**.

## What there is

```csharp
using Zwo;

ZwoGames.Player(me => Debug.Log(me.Name));        // with a function that hears the answer
var me = await ZwoGames.PlayerAsync();             // or waiting for it, in any async method
```

Whatever takes a moment has both. What the person likes is known from the first line of your game, with nothing to wait for,
and your editor has a line about each thing.

### The person

| | |
|---|---|
| `ZwoGames.Theme` | their colours: `Main`, `OnMain`, `Pop`, `Ground`, `Card`, `Ink`, `Dim`, and `Dark` |
| `ZwoGames.Language`, `Pt` | their language |
| `ZwoGames.Letters`, `Calm` | how big they like letters, and whether they asked for less movement |
| `ZwoGames.SafeArea`, `Point` | what neither the phone nor the app covers, and how many pixels a point of the screen has |

For a canvas, put an empty object in it with the component **Zwo, Safe Area**, and your buttons and words inside that.
`ZwoGames.OnThemeChanged` says when the colours are others.

### Keeping things

```csharp
var level = ZwoGames.Storage.Get("level", 1);
ZwoGames.Storage.Set("level", level + 1);
```

It is there next time, on another phone too. `PlayerPrefs` and files are not: in the app they are gone when the game closes.

Numbers, text, lists, vectors, colours, and classes or structs with public fields can be kept, and sent to others. Mark your
own classes with `[System.Serializable]`, so that Unity does not take their fields out of the build.

### Boards and the chat

```csharp
ZwoGames.SubmitScore(1200);
var result = await ZwoGames.SubmitScoreAsync(31.4, "time");            // Best and Rank, or null when it was not kept
foreach (var line in await ZwoGames.TopScoresAsync()) Debug.Log($"{line.Rank} {line.Name} {line.Score}");

await ZwoGames.ShareAsync("Race", "31.4 s", new { seconds = 31.4 });   // the person sees the card first, and sends it or not
float seconds = ZwoGames.Start.Data["seconds"];                        // what a friend's card brought, when opened from one
await ZwoGames.InviteAsync();
```

### Good manners

When a call rings, time and sound stop by themselves (`Time.timeScale`, `AudioListener.pause`), and go on after. If you would
rather see to it, put `ZwoGames.PausesTheGame = false` and hear `ZwoGames.OnPaused`. `ZwoGames.Haptic(ZwoTouch.Light)` is a
small touch of the phone: also `Firm` and `Win`.

A game with a lot to load after it opens says `ZwoGames.Progress(0.4f)` in its first `Start`, and `ZwoGames.Progress(1)` when
it is done. Until then the cover stays on.

## Playing together

```csharp
var room = await ZwoGames.JoinRoomAsync();     // null when the person said no
if (room == null) return;
```

```csharp
// Something of yours, that everybody sees. In every frame, if you like: only the last one travels.
void Update()
{
    if (ZwoGames.Room == null) return;
    ZwoGames.Room.Me.Set("at", transform.position);
    foreach (var player in ZwoGames.Room.Players)
        if (!player.IsMe) BodyOf(player).position = player.Smooth("at", Vector3.zero);   // goes from one value to the next
}

// Something of the room, the same for all, and there for whoever comes later.
room.Set("round", 3);
room.OnStateChanged += (key, value, by) => { if (key == "round") Begin(value); };

// Something that happens once.
room.Send(new Shot { at = transform.position, angle = 30 });
room.OnMessage += (from, data) => Fire(data.As<Shot>());
```

- `room.IsHost` is for what only one phone can decide. When the host leaves, or shows something else, there is another one.
- `room.Seconds` is the same clock for everybody, and `room.Random("round 3")` the same luck.
- `room.Turns` says whose turn it is: `IsMine`, `Player`, `Next()`. It jumps over whoever left.
- `ZwoGames.PlayerAsync(true)` brings `Look` too, the character that they made in Zwo, for a game that draws people. In a
  room `player.Look` is there then. `ZwoGames.OnLookChanged` and `room.OnPersonChanged` say when to draw somebody again.
- `player.Away` is somebody whose network fell, or whose phone shows something else. Their seat is kept for 45 seconds.
- `room.Me.Set` takes up to 8 KB for all that is yours, and the room 64 KB.
- `room.Me.Watching` is somebody who only came to watch, and what they set goes nowhere.

The events of the room are on `ZwoGames` too, as `ZwoGames.OnRoomMessage` and so on, so that you can hear them from the start.

In the editor you are alone in the room. To play with others while you make it, the Studio has up to eight phones, and a
network that can be as bad as you want.

## In a browser

What **Get this project ready** sets, and why:

| | |
|---|---|
| Template | `Zwo`: the loading screen in the colours of the person, and plain words when their phone cannot run the game. |
| Compression | Off. The server keeps a compressed copy and says so to the phone. |
| Threads, data caching | Off. The page of a game has no origin, and without one a browser gives neither. |
| Run in background | On. The game is inside the app, and the browser never thinks that it has the focus. |

It needs a web view that runs WebAssembly in a closed page: **iOS 16**, or **Android System WebView 97**, which the Play Store
updates by itself. On anything older the person reads what to update.

After every build with that template, what is in `zwo/` goes beside it. The game can also be built from a terminal:

```sh
unity -batchmode -quit -projectPath . -executeMethod Zwo.Editor.ZwoBuild.FromTerminal
npx zwo check
npx zwo submit
```

## Working on the package

There is no Unity in these tests, for it wants a licence. They need the .NET SDK 8, and the folder with `~` in its name is one
that Unity does not look at.

```sh
cd Tests~
dotnet build compile -p:For=editor        # against Unity's own assemblies, from NuGet, as the editor
dotnet build compile -p:For=web           # and as a game on the web
bun ../../games/tests/stories.ts /tmp/stories.json
dotnet run --project run -- /tmp/stories.json /tmp/film     # the C#, against the answers of the web SDK, and the game played
node run/draw.mjs /tmp/film                                 # what the game drew, as pictures
EMCC=emcc node page/page.mjs                                # the page and the .jslib, with two phones in a real Chrome
```

`WebGLTemplates~/Zwo/zwo-engine.js` and `Editor/looks.json` are made in [`sdk/games`](../games), with `bun run build`.

MIT.
