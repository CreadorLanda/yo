class_name ZwoRoom
extends RefCounted
## Friends playing together, on up to eight phones. [code]await Zwo.join_room()[/code] gives it.
##
## There are three ways of telling the others something. What is yours and changes all the time, like where you are, goes in
## [code]room.me.set_value[/code]. What is the same for everybody, like the round, goes in [method set_value], and is there
## for whoever comes later. What happens once, like a shot, goes with [method send].

## Somebody arrived. Whoever was there before you is in [member players].
signal player_joined(player: ZwoPlayer)
## Somebody left for good.
signal player_left(player: ZwoPlayer)
## Somebody's network fell or their phone is showing something else, or they are back: look at [member ZwoPlayer.away].
signal player_away(player: ZwoPlayer)
## Somebody sat down, or got up to watch.
signal seat_changed(player: ZwoPlayer)
## Their name, their picture or their [member ZwoPlayer.look] came, or is another one: draw them again.
signal person_changed(player: ZwoPlayer)
## There is another host. [code]null[/code] when nobody is sitting any more.
signal host_changed(player: ZwoPlayer)
## Somebody sent this with [method send]. It comes from another phone: look at it before you use it.
signal message(from: ZwoPlayer, data: Variant)
## Something of the room changed, by anybody, you included. [param value] is [code]null[/code] when it was taken out.
signal state_changed(key: String, value: Variant, by: ZwoPlayer)
## A player changed something of their own.
signal player_changed(player: ZwoPlayer, key: String, value: Variant)
## The turn went to somebody else. Only after [method turns].
signal turn_changed(player: ZwoPlayer)
## Your network fell and is back. [param missed]: some messages were lost, and the state is all there is to go by.
signal came_back(missed: bool)
## The room is over for you: you left, it was [code]closed[/code], somebody took you out ([code]removed[/code]), or the
## network never came back ([code]lost[/code]).
signal ended(why: String)

const Values := preload("values.gd")
const Pictures := preload("pictures.gd")
## Of a message or a value, as JSON.
const MOST := 16384
## Of all that one player sets of their own, names included.
const MOST_OWN := 8192
## What was set here may be on its way to the app for this long, in ms.
const ON_ITS_WAY := 1000.0
## Messages that came before the game was listening.
const UNHEARD := 256

## You.
var me: ZwoPlayer
## Whoever has a seat, by seat. You are here too, unless you came to watch.
var players: Array[ZwoPlayer] = []
## Whoever only watches.
var watchers: Array[ZwoPlayer] = []
## The one that decides when only one phone can: who starts, where the ball is. It is the player in the lowest seat, and when
## they leave, the next one.
var host: ZwoPlayer
## You are the host.
var is_host: bool:
	get:
		return host != null and host == me

var _people := {}
var _state := {}
## Each value as it is now, in JSON, to not say the same twice.
var _said := {}
## What this phone last set under each name, and when.
var _wrote := {}
## What is about to go to the app, and what of it the game has not been told.
var _box: Array = []
var _told: Array = []
var _unheard: Array = []
var _post: Callable
var _go: Callable
## Whether anybody would hear a message. The autoload passes them on, and only it knows whether somebody listens there.
var _is_heard: Callable
var _over := false
var _zero := 0.0
var _seed := "0"
var _latest := 0.0
var _drawn := 0
var _turns: ZwoTurns


## Sends something to everybody else, or only to [param to] (a [ZwoPlayer] or a list of them), in order and without losses:
## up to 16 KB and 60 a second. [param fast] may be lost and never waits, for what is old a moment later.
func send(data: Variant, to: Variant = null, fast := false) -> void:
	var plain: Variant = Values.encode(data)
	if not _may("room.send") or not _fits(JSON.stringify(plain), "room.send"):
		return
	var how := {}
	if to != null:
		how.to = ([to] if to is ZwoPlayer else Array(to)).map(func(it: ZwoPlayer) -> String: return it.id)
	if fast:
		how.fast = true
	join(_box, ["msg", plain, how])


## Sets something of the room, for everybody: the round, the board. Anybody may, and the last one written is the one that
## stays. With [code]null[/code] it is taken out.
func set_value(key: String, value: Variant = null) -> void:
	_write("set", key, value)


## Something of the room. [param other] is what you get when there is nothing.
func get_value(key: String, other: Variant = null) -> Variant:
	return Values.like(_state.get(key), other)


## Everything that is set in the room.
func all_values() -> Dictionary:
	return _state.duplicate()


## Seconds, on a clock that is the same for everybody.
func time() -> float:
	_latest = maxf(_latest, _now() + _zero)
	return _latest / 1000.0


## A number from 0 up to 1, the same on every phone. Without a name, each call gives the next one, so every phone has to ask
## as many times. With a name, it is always the number of that name, also for whoever comes later.
## [codeblock]
## var card := int(room.random("round %d" % round) * 52)
## [/codeblock]
func random(name := "") -> float:
	if name == "":
		name = "#%d" % _drawn
		_drawn += 1
	return number_of("%s %s" % [_seed, name])


## Whose turn it is, for games that are played in turns.
func turns() -> ZwoTurns:
	if _turns == null:
		_turns = ZwoTurns.new(self)
	return _turns


## Leaves the room. The game goes on without it.
func leave() -> void:
	if _over:
		return
	_flush()
	_end("left")
	_go.call()


## A number from 0 up to 1, the same on every phone for the same words.
static func number_of(words: String) -> float:
	var h := 2166136261
	for i in words.length():
		var letter := words.unicode_at(i)
		if letter > 0xffff:
			letter = 0xd800 + ((letter - 0x10000) >> 10)
		h = _times(h ^ letter, 16777619)
	h = _times(h ^ (h >> 15), h | 1)
	h ^= (h + _times(h ^ (h >> 7), h | 61)) & 0xffffffff
	return ((h ^ (h >> 14)) & 0xffffffff) / 4294967296.0


static func _times(a: int, b: int) -> int:
	return (a * b) & 0xffffffff


## In milliseconds. The tests have a clock of their own.
static var _clock := func() -> float: return Time.get_ticks_usec() / 1000.0


static func _now() -> float:
	return _clock.call()


# ---- what this phone does


func _init(here: Dictionary, post: Callable, go: Callable) -> void:
	_post = post
	_go = go
	_settle(here)


func _may(what: String) -> bool:
	if _over:
		push_warning("Zwo: %s did nothing, for this room is over." % what)
	elif me.watching:
		push_warning("Zwo: %s did nothing, for you are watching. See room.me.watching." % what)
	else:
		return true
	return false


static func _fits(text: String, where: String) -> bool:
	if text.length() > MOST:
		push_warning("Zwo: %s did nothing: it was given %d characters, and %d is the most." % [where, text.length(), MOST])
	return text.length() <= MOST


## Something of the room, or of this player. It is seen here at once, and by the others when it gets there.
func _write(kind: String, key: String, value: Variant) -> void:
	var where := '%s.set_value("%s")' % ["room" if kind == "set" else "room.me", key]
	var plain: Variant = Values.encode(value)
	var text := JSON.stringify(plain)
	if not _may(where) or not _fits(text, where) or _said.get(kind + key) == text:
		return
	if kind == "mine" and plain != null:
		var size := key.length() + text.length()
		for name: String in me._own:
			if name != key:
				size += name.length() + JSON.stringify(Values.encode(me._own[name])).length()
		if size > MOST_OWN:
			push_warning("Zwo: %s did nothing: with it, what is yours would be %d characters, and %d is the most. For more there is room.set_value." % [where, size, MOST_OWN])
			return
	_said[kind + key] = text
	# A copy: what the game goes on changing is not what was said.
	var copy: Variant = Values.decode(plain)
	if kind == "set":
		_keep(_state, key, copy)
		_wrote[key] = [text, _now()]
	else:
		_keep(me._own, key, copy)
	join(_box, [kind, key] if plain == null else [kind, key, plain])
	_told.append([kind, key])


func _write_mine(key: String, value: Variant) -> void:
	_write("mine", key, value)


static func _keep(all: Dictionary, key: String, value: Variant) -> void:
	if value == null:
		all.erase(key)
	else:
		all[key] = value


## Puts one more thing in what is about to go. Of what is set, the last value is enough, unless something was sent after it.
static func join(box: Array, op: Array) -> void:
	for i in range(box.size() - 1, -1, -1):
		if op[0] == "msg" or box[i][0] == "msg":
			break
		if box[i][0] == op[0] and box[i][1] == op[1]:
			box[i] = op
			return
	box.append(op)


## What a frame does goes together, at the end of it.
func _flush() -> void:
	if _over:
		return
	# Told when the game is done with what it is doing, so that it finds everything it was setting.
	for i in 1000:
		if _told.is_empty():
			break
		var it: Array = _told.pop_front()
		if it[0] == "set":
			state_changed.emit(it[1], _state.get(it[1]), me)
		else:
			player_changed.emit(me, it[1], me._own.get(it[1]))
		_look()
	# Nothing that was sent is lost for having come before the game was ready for it.
	while _unheard and _listens():
		var it: Array = _unheard.pop_front()
		message.emit(it[0], it[1])
	if _box:
		var box := _box
		_box = []
		_post.call(box)


func _listens() -> bool:
	return _is_heard.call() if _is_heard.is_valid() else not message.get_connections().is_empty()


func _look() -> void:
	if _turns != null and _turns._look():
		turn_changed.emit(_turns.player)


# ---- what the app says


## What the app says, in order.
func _hear(events: Array) -> void:
	for event: Variant in events:
		if _over or not event is Array or event.is_empty():
			continue
		var given: Array = event.slice(1)
		given.resize(4)
		match event[0]:
			"here":
				_settle(given[0])
			"in":
				_arrive(given[0])
			"out":
				_depart(given[0], given[1] == true)
			"seat":
				if _people.has(given[0]):
					_sit(_people[given[0]], given[1])
					_is_back(_people[given[0]])
			"host":
				_lead(given[0])
			"msg":
				if _people.has(given[0]):
					var data: Variant = Values.decode(given[1])
					if _unheard.is_empty() and _listens():
						message.emit(_people[given[0]], data)
					elif _unheard.size() < UNHEARD:
						_unheard.append([_people[given[0]], data])
			"set":
				_set_by(given[0], Values.decode(given[1]), _people.get(given[2]))
			"mine":
				_own_of(_people.get(given[0]), given[1], Values.decode(given[2]))
			"clock":
				_zero = float(given[0]) - _now()
			"back":
				came_back.emit(given[0] is Dictionary and given[0].get("missed") == true)
			"slow":
				push_warning("Zwo: dropped, for at most 60 messages go in a second, and 64 KB fit in the room. For where things are, use room.me.set_value.")
			"end":
				_end(str(given[0]))
	if not _over:
		_look()


func _sort() -> void:
	players.assign(_people.values().filter(func(it: ZwoPlayer) -> bool: return not it.watching))
	players.sort_custom(func(a: ZwoPlayer, b: ZwoPlayer) -> bool: return a.seat < b.seat)
	watchers.assign(_people.values().filter(func(it: ZwoPlayer) -> bool: return it.watching))


func _lead(id: Variant) -> void:
	var next: ZwoPlayer = _people.get(id)
	if next == host:
		return
	if host != null:
		host.is_host = false
	host = next
	if host != null:
		host.is_host = true
	host_changed.emit(host)


func _arrive(someone: Dictionary) -> void:
	var id := str(someone.get("id"))
	var is_new := not _people.has(id)
	if is_new:
		_people[id] = ZwoPlayer.new()
		_people[id].id = id
	var it: ZwoPlayer = _people[id]
	var were := [it.name, it.avatar, it.look]
	it.name = str(someone.get("name", ""))
	Pictures.show(it, someone.get("avatar"))
	it.look = str(someone.get("look", ""))
	if is_new:
		it.seat = _seat_of(someone.get("seat"))
		_sort()
		player_joined.emit(it)
	else:
		_sit(it, someone.get("seat"))
		if were != [it.name, it.avatar, it.look]:
			person_changed.emit(it)
	_is_back(it)


func _is_back(it: ZwoPlayer) -> void:
	if it.away:
		it.away = false
		player_away.emit(it)


static func _seat_of(seat: Variant) -> int:
	return -1 if seat == null else int(seat)


func _sit(it: ZwoPlayer, seat: Variant) -> void:
	if it.seat == _seat_of(seat):
		return
	it.seat = _seat_of(seat)
	_sort()
	seat_changed.emit(it)


## [param fell]: it is only their network, and their seat is kept for them.
func _depart(id: Variant, fell := false) -> void:
	var it: ZwoPlayer = _people.get(id)
	if it == null or it == me:
		return
	if fell:
		it.away = true
		player_away.emit(it)
		return
	_people.erase(id)
	_sort()
	player_left.emit(it)
	if host == it:
		_lead(players[0].id if players else null)


func _set_by(key: String, value: Variant, by: ZwoPlayer) -> void:
	var text := Values.text(value)
	var mine: Array = _wrote.get(key, [text, 0.0])
	# The app tells which one stands when two crossed. It may not have heard yet of the last that this phone set.
	if _said.get("set" + key) == text or (by != null and by == me and mine[0] != text and _now() - mine[1] < ON_ITS_WAY):
		return
	_said["set" + key] = text
	_keep(_state, key, value)
	state_changed.emit(key, value, by)


func _own_of(it: ZwoPlayer, key: String, value: Variant) -> void:
	if it == null or it == me:
		return
	it._put(key, value, _now())
	player_changed.emit(it, key, value)


## What there is now, against what there was: what is gone goes, and what is different is told.
static func _against(was: Dictionary, now: Variant, tell: Callable) -> void:
	var all: Dictionary = now if now is Dictionary else {}
	for key: String in was.keys():
		if not all.has(key):
			tell.call(key, null)
	for key: String in all:
		var value: Variant = Values.decode(all[key])
		if not was.has(key) or Values.text(was[key]) != Values.text(value):
			tell.call(key, value)


## All of it, on coming in and after the network fell.
func _settle(here: Dictionary) -> void:
	_zero = float(here.clock) - _now()
	# Two halves of a room that lost each other may each have gone on. When they meet, one of them moves to the other's.
	# Time only ever goes on, in one room. In another one it begins again.
	var luck := str(Values.decode(here.seed))
	if luck != _seed:
		_latest = 0
	_seed = luck
	var there := {}
	for someone: Dictionary in here.people:
		there[someone.id] = true
	for id: String in _people.keys():
		if not there.has(id):
			_depart(id)
	for someone: Dictionary in here.people:
		_arrive(someone)
	# The first time nobody is `me` yet, and what this player had comes back too. After that it is known better here.
	var mine: Dictionary = here.mine
	for id: String in _people:
		_against(_people[id]._own, mine.get(id), func(key: String, value: Variant) -> void: _own_of(_people.get(id), key, value))
	if _people.has(here.me) and me != _people[here.me]:
		if me != null:
			me.is_me = false
			me._write = Callable()
		me = _people[here.me]
		me.is_me = true
		me._write = _write_mine
	_against(_state, here.state, func(key: String, value: Variant) -> void: _set_by(key, value, null))
	_lead(here.host)


func _end(why: String) -> void:
	if _over:
		return
	_over = true
	ended.emit(why)
