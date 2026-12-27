extends Node
## Everything a game can ask of Zwo. It is there from the first line of your game, as [code]Zwo[/code].
##
## In the editor there is no app, and something stands in for it: a person called "Player", a room for the instances that
## Godot runs together, and what is kept goes to a file. In the browser and in the app nothing in your game has to change.

## The person changed theme, or the size of their letters.
signal theme_changed
## What is free of the screen changed: the phone turned, or the app showed something.
signal safe_area_changed
## Nobody is looking any more, or somebody is looking again. See [member pauses_the_game].
signal paused_changed(paused: bool)
## The person made their character anew, and you draw people with it: ask [method player] again.
signal look_changed
## The same as [signal ZwoRoom.message], and there before the room is.
signal room_message(from: ZwoPlayer, data: Variant)
## The same as [signal ZwoRoom.player_joined], and there before the room is.
signal room_player_joined(player: ZwoPlayer)
## The same as [signal ZwoRoom.player_left], and there before the room is.
signal room_player_left(player: ZwoPlayer)
## The same as [signal ZwoRoom.state_changed], and there before the room is.
signal room_state_changed(key: String, value: Variant, by: ZwoPlayer)
## The same as [signal ZwoRoom.ended], and there before the room is.
signal room_ended(why: String)

signal _answered(id: int, value: Variant)

const Line := preload("line.gd")
const Desk := preload("desk.gd")
const Values := preload("values.gd")
const Pictures := preload("pictures.gd")
## A room is there within this of the person saying yes, in seconds.
const ROOM_WITHIN := 30.0

## The colours of whoever plays.
var theme := ZwoTheme.new()
## The game is inside the app.
var in_app := false
## The language of the person, like "pt" or "en". [code]tr()[/code] already uses it.
var language := "en"
## The person reads Portuguese.
var pt: bool:
	get:
		return language.begins_with("pt")
## The person asked for less movement: no shaking, no flashes, no long journeys of the camera.
var calm := false
## How big the person likes letters: 1 is normal, 1.6 is large.
var letters := 1.0
## Nobody is looking: a call rings, or the app is behind another.
var paused := false
## Time and sound stop by themselves while nobody is looking. Put it to [code]false[/code] to see to it in your own way.
var pauses_the_game := true
## What the message that opened the game brought: [code]from[/code], the first name of whoever sent it, [code]data[/code],
## what you gave to [method share], and [code]room[/code], when friends are already waiting in one. It was made on somebody
## else's phone: look at it before you use it.
var start := {}
## A small space for this game: up to 64 KB and 64 names. It is there next time, on another phone too.
var storage := Storage.new()
## The room you are in, or [code]null[/code].
var room: ZwoRoom
## The part of the screen that neither the phone nor the app covers, in the units of your game. Nothing that is touched or
## read goes outside. For buttons and words there is [ZwoSafeArea], which does it by itself.
var safe_area: Rect2:
	get:
		return _free()

## How many units of your game a point of the screen has. A finger is about 48 points wide, on any phone.
var unit: float:
	get:
		return _pixels() / maxf(get_tree().root.get_final_transform().get_scale().x, 0.001)

var _line: RefCounted
var _asked := 0
var _insets := {"top": 0, "right": 0, "bottom": 0, "left": 0}
var _busy := false
var _was_paused := false
var _was_muted := false


## What is kept of this game, for this person.
class Storage:
	extends RefCounted
	var _line: RefCounted
	var _all := {}

	## Something that was kept. [param other] is what you get when there is nothing.
	func get_value(key: String, other: Variant = null) -> Variant:
		return Values.like(Values.decode(_all.get(key)), other)

	## Keeps something. False, and a word in the console, when it does not fit. [code]null[/code] takes it out.
	func set_value(key: String, value: Variant) -> bool:
		if value == null:
			erase(key)
			return true
		var plain: Variant = Values.encode(value)
		if plain == null or not _line.keep(key, JSON.stringify(plain)):
			return false
		_all[key] = plain
		return true

	func erase(key: String) -> void:
		_all.erase(key)
		_line.drop(key)

	func keys() -> Array:
		return _all.keys()


func _init() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	# After everything that the game does in a frame, so that it all goes together.
	process_priority = 1 << 20
	_line = Line.new() if Line.is_there() else Desk.new()
	storage._line = _line
	storage._all = _line.kept()
	_look(_line.look())
	_line.heard.connect(_hear)
	_line.open()


func _ready() -> void:
	get_tree().root.size_changed.connect(_on_resized)
	theme._fit(unit)
	# The first picture has the first scene in it.
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	if not _busy:
		painted()


func _process(_delta: float) -> void:
	_line.poll()
	if room != null:
		room._flush()


## Whether something works here, before you offer it: "rooms", "invite", "leaderboard" or "share". An older app may not have
## it, or [code]zwo-game.json[/code] does not ask for it.
func can(what: String) -> bool:
	return _line.can(what)


## Who is playing: their [member ZwoPlayer.id], their name and their picture.
## [codeblock]
## var me := await Zwo.player()
## [/codeblock]
## With [param draws] their [member ZwoPlayer.look] comes too, here and in a room, for a game that draws people with it.
func player(draws := false) -> ZwoPlayer:
	var it: Variant = await _ask("player", {"look": true} if draws else null)
	var me := ZwoPlayer.new()
	me.is_me = true
	if it is Dictionary:
		me.id = str(it.get("id", "me"))
		me.name = str(it.get("name", "Player"))
		me.avatar = Pictures.from(str(it.get("avatarUrl", "")))
		me.look = str(it.get("look", ""))
	return me


## Asks the person to play with others. [code]null[/code] when they said no, or when there is no room to be had.
## [codeblock]
## var room := await Zwo.join_room()
## if room == null:
##     return
## [/codeblock]
func join_room() -> ZwoRoom:
	if room != null:
		return room
	if await _ask("join") != true:
		return null
	# The room comes right behind the answer.
	var until := Time.get_ticks_msec() + ROOM_WITHIN * 1000
	while room == null and Time.get_ticks_msec() < until:
		await get_tree().process_frame
	return room


## Sends a result to a board of [code]zwo-game.json[/code]. Without a name it goes to the only one there is, and with more
## of them to none. Answers with [code]best[/code] and [code]rank[/code], or with nothing in it when it was not kept.
func submit_score(score: float, board := "") -> Dictionary:
	var result := {"score": score}
	if board != "":
		result.board = board
	var it: Variant = await _ask("submit", result)
	return Values.decode(it) if it is Dictionary else {}


## The first ones of a board, best first: [code]rank[/code], [code]name[/code], [code]score[/code] and [code]me[/code]. The
## board is the one of this "chat", of "friends", or of "all".
func top_scores(board := "", scope := "chat", limit := 10) -> Array[Dictionary]:
	var which := {"scope": scope, "limit": limit}
	if board != "":
		which.board = board
	var it: Variant = await _ask("top", which)
	var all: Array[Dictionary] = []
	if it is Array:
		all.assign(Values.decode(it))
	return all


## Asks the person to invite friends. True when they invited somebody.
func invite() -> bool:
	return await _ask("invite") == true


## Asks the person to send a card to the chat: a title of up to 40 letters and a text of up to 60. [param data] comes back in
## [member start] when a friend opens it. [param line] is what was done, as one line drawn over the cover: from 2 to 64
## points, from 0 to 1 across and down. True when it was sent.
func share(title: String, text: String, data: Variant = null, line := PackedVector2Array()) -> bool:
	var card := {"title": title, "text": text}
	if data != null:
		card.data = Values.encode(data)
	if line:
		card.line = Array(line).map(func(at: Vector2) -> Array: return [roundi(at.x * 1000), roundi(at.y * 1000)])
	return await _ask("share", card) == true


## Closes the game. For a button that the person touches: the app has its own way out, always on top.
func exit() -> void:
	_line.exit()


## A small touch of the phone: "light" for a step, "firm" for a hit, "win" for the good moments.
func haptic(kind := "light") -> void:
	_line.haptic(kind)


## For a game that has more to load once it is open. Below 1, the cover stays on; at 1, the game is shown.
func progress(done: float) -> void:
	_busy = done < 1
	_line.progress(done)


## The first picture is there, and the cover can go. It is said for you, unless you said a [method progress] below 1.
func painted() -> void:
	_line.painted()


func _ask(what: String, given: Variant = null) -> Variant:
	_asked += 1
	var id := _asked
	_line.ask(id, what, given)
	while true:
		var it: Array = await _answered
		if it[0] == id:
			return it[1]
	return null


func _hear(m: Dictionary) -> void:
	if m.has("id"):
		_answered.emit(int(m.id), m.get("value"))
	if m.get("room") is Array:
		_in_room(m.room)
	match m.get("say"):
		"theme":
			_look(m.look)
			theme_changed.emit()
		"insets":
			_look(m.look)
			safe_area_changed.emit()
		"pause", "resume":
			_pause(m.say == "pause")
		"look":
			look_changed.emit()


func _look(look: Dictionary) -> void:
	in_app = look.get("inApp", false)
	language = str(look.get("lang", "en"))
	calm = look.get("calm", false)
	letters = float(look.get("letters", 1))
	_insets = look.insets
	if look.get("start") is Dictionary:
		start = Values.decode(look.start)
	theme._dress(look.theme, letters)
	RenderingServer.set_default_clear_color(theme.ground)
	TranslationServer.set_locale(language)


func _pause(now: bool) -> void:
	if now == paused:
		return
	paused = now
	if pauses_the_game:
		if now:
			_was_paused = get_tree().paused
			_was_muted = AudioServer.is_bus_mute(0)
		get_tree().paused = now or _was_paused
		AudioServer.set_bus_mute(0, now or _was_muted)
	paused_changed.emit(now)


func _in_room(events: Array) -> void:
	if room != null:
		room._hear(events)
		return
	for i in events.size():
		if events[i] is Array and events[i][0] == "here":
			_sit(ZwoRoom.new(events[i][1], _line.room, _line.leave))
			room._hear(events.slice(i + 1))
			return


func _sit(it: ZwoRoom) -> void:
	room = it
	it.message.connect(room_message.emit)
	it._is_heard = _listens
	it.player_joined.connect(room_player_joined.emit)
	it.player_left.connect(room_player_left.emit)
	it.state_changed.connect(room_state_changed.emit)
	it.ended.connect(_on_ended)


## One of those that hear the room is this.
func _listens() -> bool:
	return not room_message.get_connections().is_empty() or room.message.get_connections().size() > 1


func _on_ended(why: String) -> void:
	room = null
	room_ended.emit(why)


func _on_resized() -> void:
	theme._fit(unit)
	safe_area_changed.emit()


## Of the screen, for each point.
func _pixels() -> float:
	return DisplayServer.screen_get_scale() if OS.has_feature("web") else 1.0


func _free() -> Rect2:
	var root := get_tree().root
	var pixels := _pixels()
	var from := Vector2(_insets.left, _insets.top) * pixels
	var to := Vector2(root.size) - Vector2(_insets.right, _insets.bottom) * pixels
	var on_screen := root.get_final_transform()
	return root.get_visible_rect().intersection(Rect2(on_screen.affine_inverse() * from, Vector2.ZERO).expand(on_screen.affine_inverse() * to))
