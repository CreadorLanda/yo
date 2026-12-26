# Zwo for Godot 4

Bring a Godot game to [Zwo](https://github.com/CreadorLanda/yo), the messenger: who is playing, rooms with friends, boards,
progress that follows the person to another phone, and the colours of whoever plays. All of it is one name in your scripts,
`Zwo`, and it works with Play, in the editor, before there is any phone.

For Godot 4.3 and newer, in GDScript. The game goes out as a web export. (Godot does not export C# to the web.)

## Five minutes

**From a game that is already finished.** You need [Node](https://nodejs.org) 20 or newer, and Godot.

```sh
npx zwo new godot
```

It makes a folder with a race of tyres over the hills, for one person or for eight. Import that folder in Godot and press
Play. Then press **Run in Zwo Studio**, in the Zwo dock on the right: Godot exports the game, and the Studio opens with it on
phones, on your screen. Open a second phone there to race against yourself, or point the camera of your own at the code.

The first time, Godot asks for its export templates: **Editor, Manage Export Templates, Download**.

**In a game that you already have.**

1. Copy the folder `addons/zwo` into your project.
2. In **Project, Project Settings, Plugins**, turn on Zwo. The dock comes up.
3. Press **Get this project ready**. It makes the export preset, and a folder `zwo/` with what your game is
   (`zwo-game.json`), its icon and its cover. Change them when you like.
4. Press **Run in Zwo Studio**.

The game has to use the Compatibility renderer, which is the only one that Godot has for the web: **Project Settings,
Rendering, Renderer**.

## What there is

```gdscript
func _ready() -> void:
	var me := await Zwo.player()
	$Name.text = me.name
	$Face.texture = me.avatar
```

Everything has its documentation in the editor: press F1 and look for `Zwo`, `ZwoRoom`, `ZwoPlayer`. What the person likes is
known from the first line of your game, with nothing to wait for.

### The person

| | |
|---|---|
| `Zwo.theme` | their colours: `main`, `on_main`, `pop`, `ground`, `card`, `ink`, `dim`, and `dark` |
| `Zwo.language`, `Zwo.pt` | `tr()` already uses it |
| `Zwo.letters`, `Zwo.calm` | how big they like letters, and whether they asked for less movement |
| `Zwo.safe_area`, `Zwo.unit` | what neither the phone nor the app covers, and how many units of your game a point of the screen has |

For buttons and words, two things do all of that by themselves. Put your interface inside a `ZwoSafeArea`, and give it the
theme of the person:

```gdscript
$SafeArea.theme = Zwo.theme.ui()    # colours, letters and buttons as big as a finger, and it follows the person
```

A button that is not the main one has the type variation `Quiet`, and labels have `Title` and `Dim`. What you draw yourself
hears `Zwo.theme_changed`.

### Keeping things

```gdscript
var level: int = Zwo.storage.get_value("level", 1)
Zwo.storage.set_value("level", level + 1)
```

It is there next time, on another phone too. Files in `user://` are not: in the app they are gone when the game closes.

Any value of Godot can be kept, and sent to others, except objects: a `Vector2` comes back as a `Vector2`.

### Boards and the chat

```gdscript
var result := await Zwo.submit_score(1200)          # best and rank, or empty
for line in await Zwo.top_scores():
	print(line.rank, " ", line.name, " ", line.score)

await Zwo.share("Race", "31,4 s", {"seconds": 31.4})   # the person sees the card first, and sends it or not
var brought: Variant = Zwo.start.get("data")            # what a friend's card brought, when the game was opened from one
await Zwo.invite()
```

### Good manners

When a call rings, time and sound stop by themselves, and go on after. If you would rather see to it, put
`Zwo.pauses_the_game = false` and hear `Zwo.paused_changed`. `Zwo.haptic("light")` is a small touch of the phone: also
`"firm"` and `"win"`.

A game with a lot to load after it opens says `Zwo.progress(0.4)` in its first `_ready()`, and `Zwo.progress(1)` when it is
done. Until then the cover stays on.

## Playing together

```gdscript
var room := await Zwo.join_room()     # null when the person said no
if room == null:
	return
```

```gdscript
# Something of yours, that everybody sees. In every frame, if you like: only the last one travels.
func _process(_delta: float) -> void:
	if Zwo.room == null:
		return
	Zwo.room.me.set_value("at", position)
	for player in Zwo.room.players:
		if not player.is_me:
			_body_of(player).position = player.smooth("at", Vector2.ZERO)   # goes from one value to the next

# Something of the room, the same for all, and there for whoever comes later.
room.set_value("round", 3)
room.state_changed.connect(func(key, value, by): ...)

# Something that happens once.
room.send({"shot": position, "angle": rotation})
room.message.connect(func(from, data): ...)
```

- `room.is_host` is for what only one phone can decide. When the host leaves, or shows something else, there is another one.
- `room.time()` is the same clock for everybody, in seconds, and `room.random("round 3")` the same luck.
- `room.turns()` says whose turn it is: `is_mine`, `player`, `next()`. It jumps over whoever left.
- `await Zwo.player(true)` brings `look` too, the character that they made in Zwo, for a game that draws people. In a room
  `player.look` is there then. `Zwo.look_changed` and `room.person_changed` say when to draw somebody again.
- `player.away` is somebody whose network fell, or whose phone shows something else. Their seat is kept for 45 seconds.
- `room.me.set_value` takes up to 8 KB for all that is yours, and the room 64 KB.
- `room.me.watching` is somebody who only came to watch, and what they set goes nowhere.

The signals of the room are on `Zwo` too, as `Zwo.room_message` and so on, so that you can connect them in `_ready()`.

**To try it in the editor**, turn on more than one instance in **Debug, Customize Run Instances**, and press Play: they are in
the same room. In the Studio there are up to eight phones, and the network can be as bad as you want.

## In a browser

What the export preset takes care of, and why:

| | |
|---|---|
| Threads off | The page of a game has no origin, and without one a browser gives no shared memory. |
| Extensions off | With them, the engine makes code out of text, and a closed page runs none. |
| The page | `addons/zwo/web/shell.html`: the loading screen in the colours of the person, and plain words when their phone cannot run it. |
| Textures for phones | Without them, 3D games are black on most of them. |

An empty game of Godot 4.8 weighs 31 MB, and 9.3 MB travel. It needs a web view that knows WebAssembly with SIMD in a closed
page: **iOS 16.4**, or **Android System WebView 97**, which the Play Store updates by itself also on Android 8. On anything
older the person reads what to update.

Sounds that are files, or that your game puts in an `AudioStreamWAV`, play as they are. `AudioStreamGenerator` is mixed on the
same thread as the game, and stutters on slow phones.

`JavaScriptBridge.eval` does nothing in the app. For what you need from the page there is `Zwo`.

## From a terminal

```sh
godot --headless --export-release Zwo build/index.html
npx zwo check
npx zwo submit
```

## Working on the addon

This folder is a project of Godot, with the addon and its tests.

```sh
bun ../games/tests/stories.ts /tmp/stories.json
godot --headless --path . --import
godot --headless --path . -s tests/run.gd -- /tmp/stories.json    # the room, against the answers of the web SDK
GODOT=godot node tests/browser.mjs                                # the template, exported, with two phones in a real Chrome
```

`addons/zwo/web/zwo-engine.js` and `looks.json` are made in [`sdk/games`](../games), with `bun run build`.

MIT.
