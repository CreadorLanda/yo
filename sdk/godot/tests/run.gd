extends SceneTree
## Every test that needs no browser:
##
##     bun ../games/tests/stories.ts /tmp/stories.json
##     godot --headless --path . -s tests/run.gd -- /tmp/stories.json

const Values := preload("res://addons/zwo/values.gd")
const Desk := preload("res://addons/zwo/desk.gd")
const Table := preload("res://addons/zwo/table.gd")
const Pictures := preload("res://addons/zwo/pictures.gd")

var _wrong := 0
var _right := 0


func _initialize() -> void:
	# What is done wrong on purpose here says so, many times.
	Engine.print_error_messages = false
	_values()
	_from_strangers()
	_stories()
	_is_let_go()
	Engine.print_error_messages = true
	await _alone()
	await _together()
	print("%d right, %d wrong" % [_right, _wrong])
	quit(1 if _wrong else 0)


func must(yes: bool, what: String) -> bool:
	if yes:
		_right += 1
	else:
		_wrong += 1
		if _wrong < 25:
			print("WRONG: ", what)
	return yes


## The same, numbers within what a float of 32 bits can tell apart.
func same(a: Variant, b: Variant) -> bool:
	if (a is float or a is int) and (b is float or b is int):
		return absf(a - b) <= 1e-6 * maxf(1, absf(a))
	if typeof(a) != typeof(b):
		return false
	if a is Array:
		if a.size() != b.size():
			return false
		for i: int in a.size():
			if not same(a[i], b[i]):
				return false
		return true
	if a is Dictionary:
		if a.size() != b.size():
			return false
		for key: Variant in a:
			if not b.has(key) or not same(a[key], b[key]):
				return false
		return true
	return a == b


## There and back, through the text that travels, with the type that it had.
func _values() -> void:
	var board: Array[int] = [4, 4, 0]
	var path: Array[Vector2] = [Vector2(1, 2.5), Vector2.ZERO]
	for value: Variant in [
		null, true, 3, -7, 3.0, 0.1, -2.75, 1e300, 9007199254740993, "ção ✓", "", [], {}, [1, 2.0, "x", null], {"a": 1, "b": {"c": [true]}},
		Vector2(1.5, -2), Vector2i(3, 4), Vector3(1, 2, 3), Vector3i(1, 2, 3), Vector4(1, 2, 3, 4), Vector4i(1, 2, 3, 4), Color(0.1, 0.2, 0.3, 0.4),
		Rect2(1, 2, 3, 4), Rect2i(1, 2, 3, 4), Quaternion(0, 0, 0, 1), Plane(0, 1, 0, 5), AABB(Vector3.ONE, Vector3(2, 3, 4)),
		Transform2D(0.5, Vector2(3, 4)), Basis(Vector3.UP, 0.5), Transform3D(Basis(Vector3.UP, 0.5), Vector3(1, 2, 3)),
		{1: "one", Vector2i(2, 3): "pit"}, {"~odd": 1}, board, path,
		PackedByteArray([1, 2, 255]), PackedInt32Array([1, -2]), PackedFloat32Array([1.5, 2]), PackedStringArray(["a", "b"]),
		PackedVector2Array([Vector2(1, 2), Vector2(3, 4)]), PackedColorArray([Color.RED]),
	]:
		var back: Variant = Values.decode(JSON.parse_string(JSON.stringify(Values.encode(value))))
		var alike := typeof(back) == typeof(value) and (same(back, value) or str(back) == str(value))
		if value is Array:
			alike = alike and value.is_same_typed(back)
		must(alike, "%s came back as %s" % [value, back])
	must(Values.encode(Node) == null and Values.encode(NAN) == null, "what cannot travel is left out")
	must(Values.like(3, 1.5) is float and Values.like(3.0, 1) is int, "a number comes back as what was asked for")
	var typed: Array[int] = []
	must((Values.like([1, 2], typed) as Array).is_same_typed(typed), "a list goes into a variable with a type")
	var round_and_round := []
	round_and_round.append(round_and_round)
	must(JSON.stringify(Values.encode(round_and_round)).length() < 100, "what goes round in circles ends")
	round_and_round.clear()


## Another phone may send anything.
func _from_strangers() -> void:
	for text: String in [
		'{"~Vector2":[1]}', '{"~Vector2":["a","b"]}', '{"~Vector2":3}', '{"~Object":[1]}', '{"~Array[int]":["a"]}', '{"~int":[]}', '{"~":[]}', '{"~Array[]":[1]}',
	]:
		must(Values.decode(JSON.parse_string(text)) == null, "%s is nothing" % text)
	must(Values.decode(JSON.parse_string('{"~Dictionary":[[1,2],[3],4]}')) == {1: 2}, "a pair that is no pair is left out")
	must(Pictures.from("data:image/jpeg;base64,AAAA") == null and Pictures.from("https://x") == null, "a picture that is none is none")
	var deep: Variant = 1
	for i in 200:
		deep = [deep]
	must(Values.decode(deep) is Array, "something very deep does not break it")


## The same as the web SDK, step by step (sdk/games/tests/stories.ts).
func _stories() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		must(false, "there are no stories: give the file that sdk/games/tests/stories.ts writes")
		return
	var all: Array = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	for story: Dictionary in all:
		_live(story)
	ZwoRoom._clock = func() -> float: return Time.get_ticks_usec() / 1000.0


func _live(story: Dictionary) -> void:
	var now := [float(story.now)]
	ZwoRoom._clock = func() -> float: return now[0]
	var fired := []
	var posted := []
	var room := ZwoRoom.new(story.first, func(ops: Array) -> void: posted.append_array(ops), func() -> void: pass)
	var turns: ZwoTurns = room.turns() if story.turns else null
	var plain := func(it: Variant) -> Variant: return it.id if it is ZwoPlayer else Values.encode(it)
	var hears := {
		"join": room.player_joined, "leave": room.player_left, "away": room.player_away, "seat": room.seat_changed, "person": room.person_changed, "host": room.host_changed,
		"turn": room.turn_changed, "end": room.ended,
	}
	for event: String in hears:
		hears[event].connect(func(it: Variant) -> void: fired.append([event, plain.call(it)]))
	room.message.connect(func(from: ZwoPlayer, data: Variant) -> void: fired.append(["message", from.id, plain.call(data)]))
	room.state_changed.connect(func(key: String, value: Variant, by: ZwoPlayer) -> void: fired.append(["state", key, plain.call(value), plain.call(by)]))
	room.player_changed.connect(func(who: ZwoPlayer, key: String, value: Variant) -> void: fired.append(["player", who.id, key, plain.call(value)]))
	room.came_back.connect(func(missed: bool) -> void: fired.append(["back", {"missed": missed}]))
	if not _is_seen(story, 0, room, turns, story.opened):
		return
	for i: int in story.steps.size():
		var step: Dictionary = story.steps[i]
		now[0] = float(step.at)
		fired.clear()
		posted.clear()
		if step.has("hear"):
			room._hear(step.hear)
		if step.has("set"):
			room.set_value(step.set[0], Values.decode(step.set[1]))
		if step.has("mine"):
			room.me.set_value(step.mine[0], Values.decode(step.mine[1]))
		if step.has("send"):
			var to: Variant = null
			if step.send[1] != null:
				to = (room.players + room.watchers).filter(func(it: ZwoPlayer) -> bool: return it.id in step.send[1])
			room.send(Values.decode(step.send[0]), to, step.send[2])
		if step.has("next") and turns != null:
			var next := room.players.filter(func(it: ZwoPlayer) -> bool: return it.id == step.next)
			turns.next(next[0] if next else null)
		room._flush()
		if not must(same(fired, step.fired), "story %d, step %d: told %s, and not %s" % [story.seed, i, fired, step.fired]):
			return
		if not must(same(posted, step.posted), "story %d, step %d: sent %s, and not %s" % [story.seed, i, posted, step.posted]):
			return
		if not _is_seen(story, i + 1, room, turns, step.seen):
			return


func _is_seen(story: Dictionary, step: int, room: ZwoRoom, turns: ZwoTurns, expected: Dictionary) -> bool:
	var ids := func(all: Array) -> Array: return all.map(func(it: ZwoPlayer) -> String: return it.id)
	var watchers: Array = ids.call(room.watchers)
	watchers.sort()
	var own := {}
	for player in room.players:
		own[player.id] = Values.encode(player.get_value("at"))
	var seen := {
		"players": ids.call(room.players),
		"watchers": watchers,
		"away": ids.call(room.players.filter(func(it: ZwoPlayer) -> bool: return it.away)),
		"host": room.host.id if room.host != null else null,
		"isHost": room.is_host,
		"all": Values.encode(room.all_values()),
		"own": own,
		"smooth": room.players.map(func(it: ZwoPlayer) -> Variant: return _unwrapped(it.smooth("at", 0))),
		"turn": [turns.player.id if turns.player != null else null, turns.count] if turns != null else null,
		"time": room.time() * 1000,
		"random": [room.random("x"), room.random()],
	}
	return must(same(seen, expected), "story %d, after step %d: sees %s, and not %s" % [story.seed, step, seen, expected])


## A number that happens to be whole says that it is a float, and a story knows nothing of that.
func _unwrapped(value: Variant) -> Variant:
	if value is Array:
		return value.map(_unwrapped)
	if value is Dictionary:
		var all := {}
		for key: Variant in value:
			all[key] = _unwrapped(value[key])
		return all
	return value


## A room that nobody holds any more is gone, and what it kept with it.
func _is_let_go() -> void:
	var here := {"me": "a", "people": [{"id": "a", "name": "A", "seat": 0}], "host": "a", "state": {}, "mine": {}, "seed": 1, "clock": 0}
	var room := ZwoRoom.new(here, func(_ops: Array) -> void: pass, func() -> void: pass)
	room.turns().next()
	room.me.set_value("at", 1)
	room._flush()
	var held := [weakref(room), weakref(room.me), weakref(room.turns())]
	room = null
	must(held.all(func(it: WeakRef) -> bool: return it.get_ref() == null), "a room holds on to itself")


func _alone() -> void:
	var desk := Desk.new()
	var heard := []
	desk.heard.connect(func(m: Dictionary) -> void: heard.append(m))
	must(desk.look().theme.main == "#5b3df5", "the look of whoever plays is there")
	desk.keep("a", "3")
	must(Desk.new().kept().a == 3, "what is kept is there the next time")
	desk.drop("a")
	Engine.print_error_messages = false
	must(not desk.keep("big", JSON.stringify("x".repeat(70000))), "more than fits is not kept")
	Engine.print_error_messages = true
	desk.ask(1, "player")
	must(heard.is_empty(), "no answer comes at once")
	await process_frame
	must(heard.size() == 1 and heard[0].id == 1 and heard[0].value.name == "Player", "there is somebody who plays")
	heard.clear()
	desk.ask(2, "join")
	await process_frame
	must(heard.size() == 2 and heard[0].room[0][0] == "here" and heard[1].value == true, "there is a room for one")


## Three instances at the table of the editor.
func _together() -> void:
	var table := Table.new()
	if not must(table.start(), "the table opens"):
		return
	var rooms: Array[ZwoRoom] = []
	var desks := []
	for i in 3:
		var desk := Desk.new()
		desks.append(desk)
		desk.heard.connect(func(m: Dictionary) -> void:
			if not m.has("room"):
				return
			if m.room[0][0] == "here":
				rooms.append(ZwoRoom.new(m.room[0][1], desk.room, desk.leave))
			else:
				rooms[desks.find(desk)]._hear(m.room)
		)
		desk.ask(1, "join")
		await _pass(desks, rooms, 0.3)
		must(rooms.size() == i + 1, "instance %d sits down" % (i + 1))
	must(rooms.all(func(it: ZwoRoom) -> bool: return it.players.size() == 3 and it.host.id == rooms[0].me.id), "all of them see each other")
	must(is_equal_approx(rooms[0].random("card"), rooms[2].random("card")), "they have the same luck")
	var said := []
	rooms[1].message.connect(func(from: ZwoPlayer, data: Variant) -> void: said.append([from.id, data]))
	rooms[0].send({"at": Vector2(1, 2)})
	rooms[2].send("only for one", rooms[2].players[1])
	rooms[0].set_value("round", 1)
	rooms[1].set_value("round", 2)
	rooms[2].set_value("round", 3)
	rooms[0].me.set_value("at", Vector2(5, 6))
	await _pass(desks, rooms, 0.4)
	must(said.size() == 2 and said.has([rooms[0].me.id, {"at": Vector2(1, 2)}]) and said.has([rooms[2].me.id, "only for one"]), "what is said gets there: %s" % [said])
	var rounds := rooms.map(func(it: ZwoRoom) -> int: return it.get_value("round", 0))
	must(rounds[0] == rounds[1] and rounds[1] == rounds[2] and rounds[0] > 0, "when three write at once, all end with the same: %s" % [rounds])
	must(rooms[2].players[0].get_value("at") == Vector2(5, 6), "what is of one is seen by all")
	rooms[0].leave()
	await _pass(desks, rooms, 0.3)
	must(rooms[1].is_host and rooms[2].players.size() == 2, "when the host leaves there is another one")
	table.stop()
	await _pass(desks, rooms, 0.3)
	must(rooms[1]._over, "without the table the room is over")
	# Each of these hears itself, and would never be let go.
	for desk: RefCounted in desks:
		for it: Dictionary in desk.heard.get_connections():
			desk.heard.disconnect(it.callable)


func _pass(desks: Array, rooms: Array[ZwoRoom], seconds: float) -> void:
	var until := Time.get_ticks_msec() + seconds * 1000
	while Time.get_ticks_msec() < until:
		for desk: RefCounted in desks:
			desk.poll()
		for room in rooms:
			room._flush()
		await process_frame
