extends Node2D
## The race: who is in it, when it begins, and what is said at the end.

## The same hills every time for whoever plays alone, so that there is something to learn.
const ALONE := 0.42
const COUNT := 3.0

var room: ZwoRoom
## The time of the race. Below 0, it has not begun.
var time := -1.0
var waiting := true
var done := false
var others := {}
var best: float = Zwo.storage.get_value("best", 0.0)
## Where the best race was at each fifth of a second, and where this one is.
var ghost: PackedInt32Array = Zwo.storage.get_value("ghost", PackedInt32Array())
var way := PackedInt32Array()
var well := 0

var say := {
	"hint": "Carrega nas descidas. Larga nas subidas.",
	"best": "O teu melhor: %s",
	"record": "O teu melhor tempo até hoje",
	"again": "Outra vez",
	"friends": "Com amigos",
	"invite": "Convidar",
	"send": "Enviar",
	"sent": "Enviado",
} if Zwo.pt else {
	"hint": "Press on the way down. Let go on the way up.",
	"best": "Your best: %s",
	"record": "Your best time so far",
	"again": "Again",
	"friends": "With friends",
	"invite": "Invite",
	"send": "Send",
	"sent": "Sent",
}

@onready var hills: Hills = $Hills
@onready var tyre: Tyre = $Tyre
@onready var shadow: Tyre = $Shadow
@onready var camera: Camera2D = $Camera
@onready var sounds: Sounds = $Sounds
@onready var points: Label = %Points
@onready var news: Label = %News
@onready var end: Control = %End


func _ready() -> void:
	for it: Tyre in [tyre, shadow]:
		it.hills = hills
	tyre.landed.connect(_on_landed)
	for button: Array in [[%Again, say.again, _again], [%Friends, say.friends, _with_friends], [%Send, say.send, _send]]:
		button[0].text = button[1]
		button[0].pressed.connect(button[2])
	%Free.theme = Zwo.theme.ui()
	_dress()
	Zwo.theme_changed.connect(_dress)
	_line_up(ALONE)
	# Somebody opened the game from an invitation: friends are waiting.
	if Zwo.start.get("room"):
		_with_friends()


func _dress() -> void:
	tyre.color = room.me.color if room != null else Zwo.theme.main
	shadow.color = Zwo.theme.dim


# ---- a race


## Everybody at the flag, on hills that are the same on every phone.
func _line_up(luck: float) -> void:
	hills.grow(luck)
	tyre.start()
	tyre.pressed = false
	way.clear()
	time = -1.0
	well = 0
	done = false
	waiting = room == null
	end.hide()
	news.text = say.hint
	shadow.visible = waiting and not ghost.is_empty()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton or event is InputEventKey:
		tyre.pressed = event.is_pressed() and not done
		if tyre.pressed and waiting:
			waiting = false
			time = 0.0


func _physics_process(delta: float) -> void:
	if room != null and room.get_value("race") != null:
		time = room.time() - room.get_value("race").at
	elif not waiting:
		time += delta
	if time < 0 and not waiting:
		points.text = str(ceili(-time))
		return
	if waiting:
		return
	if not done and time > 1.5:
		news.text = ""
	tyre.step(delta)
	if done:
		return
	if way.size() <= int(time * 5):
		way.append(roundi(tyre.position.x))
	points.text = _seconds(time)
	if tyre.position.x >= Hills.LENGTH:
		_finish()


func _process(delta: float) -> void:
	# The camera goes ahead of the tyre, and further away when it is fast or high.
	var high := maxf(0, hills.at(tyre.position.x) - tyre.position.y)
	var far := clampf(tyre.speed.x / 2200 + high / 800, 0, 0.62)
	var seen := get_viewport_rect().size / camera.zoom
	var to := tyre.position + Vector2(seen.x * 0.2 + tyre.speed.x * 0.1, minf(high * 0.4, 260) - seen.y * 0.1)
	if done:
		to = Vector2(Hills.LENGTH + 60, hills.at(Hills.LENGTH) - seen.y * 0.12)
	camera.zoom = camera.zoom.lerp(Vector2.ONE * (1.2 - far * (0.5 if Zwo.calm else 1.0)), 1 - exp(-2.5 * delta))
	camera.position = camera.position.lerp(to, 1 - exp(-9 * delta)) if (camera.position - to).length() < 3000 else to
	if room != null:
		_show_others(delta)
	elif shadow.visible:
		var at := clampf(time * 5, 0, ghost.size() - 1.001)
		_place(shadow, lerpf(ghost[int(at)], ghost[mini(int(at) + 1, ghost.size() - 1)], at - int(at)))


## A tyre that is moved by somebody else.
func _place(it: Tyre, x: float, y := INF) -> void:
	it.position = Vector2(x, minf(y, hills.at(x) - Tyre.RADIUS))
	it.turned = x / Tyre.RADIUS


func _on_landed(is_well: bool) -> void:
	well = well + 1 if is_well else 0
	sounds.note(well if is_well else -6, 0.8 if is_well else 0.4)
	if is_well:
		Zwo.haptic("light")


func _finish() -> void:
	done = true
	tyre.pressed = false
	var mine := time
	var is_record := room == null and (best == 0 or mine < best)
	sounds.note(5)
	sounds.note(7)
	sounds.note(9)
	Zwo.haptic("win" if is_record or room != null else "firm")
	points.text = _seconds(mine)
	news.text = say.record if is_record else say.best % _seconds(best) if room == null else ""
	%Send.text = say.send
	%Send.disabled = false
	%Send.visible = Zwo.can("share")
	%Friends.visible = Zwo.can("rooms")
	%Friends.text = say.friends if room == null else say.invite
	end.show()
	if room != null:
		room.me.set_value("time", mine)
	else:
		Zwo.submit_score(roundi(mine * 1000))
	if is_record:
		best = mine
		ghost = way.duplicate()
		Zwo.storage.set_value("best", best)
		Zwo.storage.set_value("ghost", ghost)


func _seconds(much: float) -> String:
	return ("%.1f" % much).replace(".", "," if Zwo.pt else ".")


func _again() -> void:
	if room == null:
		_line_up(ALONE)
	else:
		_call_race()


func _send() -> void:
	%Send.disabled = true
	# The person sees the card first, and sends it or not.
	if await Zwo.share(ProjectSettings.get_setting("application/config/name"), points.text + " s", {"seconds": time}):
		%Send.text = say.sent
	else:
		%Send.disabled = false


# ---- with others


func _with_friends() -> void:
	if room != null:
		Zwo.invite()
		return
	room = await Zwo.join_room()
	if room == null:
		return
	room.state_changed.connect(func(key: String, _value: Variant, _by: ZwoPlayer) -> void: if key == "race": _on_race())
	room.player_joined.connect(func(_who: ZwoPlayer) -> void: sounds.note(3))
	room.ended.connect(func(_why: String) -> void: _alone_again())
	_dress()
	if room.get_value("race") == null:
		_call_race()
	else:
		_on_race()


## Everybody hears of it, and everybody begins at the same moment.
func _call_race() -> void:
	var last: Dictionary = room.get_value("race", {"n": 0})
	room.set_value("race", {"n": last.n + 1, "at": room.time() + COUNT})


func _on_race() -> void:
	room.me.set_value("time", null)
	_line_up(room.random("hills %d" % room.get_value("race").n))


func _alone_again() -> void:
	room = null
	for it: Tyre in others.values():
		it.queue_free()
	others.clear()
	_dress()
	_line_up(ALONE)


func _show_others(delta: float) -> void:
	room.me.set_value("at", tyre.position.round())
	for id: String in others.keys():
		if not room.players.any(func(it: ZwoPlayer) -> bool: return it.id == id):
			others[id].queue_free()
			others.erase(id)
	var results: Array[ZwoPlayer] = []
	for player in room.players:
		if player.get_value("time") != null:
			results.append(player)
		if player.is_me:
			continue
		if not others.has(player.id):
			others[player.id] = Tyre.new()
			others[player.id].hills = hills
			$Others.add_child(others[player.id])
		var it: Tyre = others[player.id]
		it.title = player.name
		it.lift = player.seat % 3
		it.color = player.color
		it.modulate.a = 0.4 if player.away else 1.0
		var at: Vector2 = player.smooth("at", Vector2.ZERO)
		it.speed.x = (at.x - it.position.x) / maxf(delta, 0.001)
		_place(it, at.x, at.y)
	if done:
		results.sort_custom(func(a: ZwoPlayer, b: ZwoPlayer) -> bool: return a.get_value("time") < b.get_value("time"))
		var lines := PackedStringArray()
		for player in results:
			lines.append("%d. %s  %s" % [lines.size() + 1, player.name, _seconds(player.get_value("time"))])
		news.text = "\n".join(lines)
