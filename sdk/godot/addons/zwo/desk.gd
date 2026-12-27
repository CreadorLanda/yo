extends RefCounted
## What answers in the place of the app, so that a game runs with Play, with no browser and no phone.
##
## How the person likes things is chosen in the Zwo dock. When Godot runs more than one instance (Debug, Customize Run
## Instances), they play together: the editor has a table for them (table.gd).

signal heard(m: Dictionary)

const Room := preload("room.gd")
const KEPT := "user://zwo.json"
## Written by the dock. The folder is not part of the project.
const SETTINGS := "res://.godot/zwo.json"
## What the server allows.
const MOST_KEPT := 65536
const NAMES := 64
## As the app: twenty packets a second.
const PACE := 50.0

var _settings := {}
var _manifest := {}
var _store := {}
var _bests := {}
var _wire: PacketPeerStream
var _joining := 0
var _here := false
var _box: Array = []
var _sent := 0.0


func _init() -> void:
	_settings = read(SETTINGS)
	_manifest = read("res://zwo/zwo-game.json")
	var kept_before := read(KEPT)
	_store = kept_before.get("store", {})
	_bests = kept_before.get("bests", {})


static func read(path: String) -> Dictionary:
	var it: Variant = JSON.parse_string(FileAccess.get_file_as_string(path)) if FileAccess.file_exists(path) else null
	return it if it is Dictionary else {}


func open() -> void:
	pass


## The colours are worked out by the same code as in the app, for a few themes (sdk/games/tools/looks.mjs).
func look() -> Dictionary:
	var looks := read(get_script().resource_path.get_base_dir() + "/looks.json")
	var dark: bool = _settings.get("dark", false)
	var colors: Array = looks.get("dark" if dark else "light", [{}])
	var phone: bool = _settings.get("phone", true)
	return {
		"inApp": false,
		"theme": colors[clampi(int(_settings.get("color", 0)), 0, colors.size() - 1)],
		"insets": {"top": 48 if phone else 0, "right": 0, "bottom": 20 if phone else 0, "left": 0},
		"lang": _settings.get("lang", OS.get_locale_language()),
		"calm": _settings.get("calm", false),
		"letters": _settings.get("letters", 1.0),
		"paused": false,
		"start": null,
	}


func kept() -> Dictionary:
	return _store.duplicate(true)


func can(what: String) -> bool:
	var needs := {"player": "profile.basic", "rooms": "rooms", "invite": "rooms", "leaderboard": "leaderboard", "share": "share"}
	return needs.has(what)


func ask(id: int, what: String, given: Variant = null) -> void:
	var value: Variant = null
	match what:
		"player":
			value = {"id": "alone", "name": "Player"}
		"join":
			_missing("Zwo.join_room", "rooms")
			_joining = id
			_connect()
			return
		"submit":
			_missing("Zwo.submit_score", "leaderboard")
			value = _submit(str(given.get("board", "")), float(given.score))
		"top":
			var board := str(given.get("board", "")) if given is Dictionary else ""
			value = [{"rank": 1, "name": "Player", "score": _bests[board], "me": true}] if _bests.has(board) else []
		"invite":
			print("Zwo: in the app, the person is asked who to invite. Here, run more instances: Debug, Customize Run Instances.")
			value = true
		"share":
			_missing("Zwo.share", "share")
			print("Zwo: in the app, the person is asked whether to send this card to the chat: ", given)
			value = true
	# Never at once: in the app no answer comes before the end of the line that asked.
	_answer.call_deferred(id, value)


func _answer(id: int, value: Variant) -> void:
	heard.emit({"id": id, "value": value})


## Says what the app would: that one word is missing in the manifest.
func _missing(what: String, permission: String) -> void:
	if not _manifest.is_empty() and not permission in _manifest.get("permissions", []):
		push_warning('Zwo: you called %s, but zwo/zwo-game.json does not list the permission "%s".' % [what, permission])


func _submit(board: String, score: float) -> Dictionary:
	var less := false
	for it: Dictionary in _manifest.get("leaderboards", []):
		if it.get("id") == board or board == "":
			less = it.get("order") == "asc"
			break
	var was: float = _bests.get(board, score)
	_bests[board] = minf(was, score) if less else maxf(was, score)
	_save()
	return {"best": _bests[board], "rank": 1}


func keep(key: String, text: String) -> bool:
	var all := _store.duplicate()
	all[key] = JSON.parse_string(text)
	if all.size() > NAMES or JSON.stringify(all).length() > MOST_KEPT:
		push_warning("Zwo: storage.set_value did nothing: at most 64 names, and 64 KB.")
		return false
	_store = all
	_save()
	return true


func drop(key: String) -> void:
	_store.erase(key)
	_save()


func _save() -> void:
	var file := FileAccess.open(KEPT, FileAccess.WRITE)
	if file != null:
		file.store_string(JSON.stringify({"store": _store, "bests": _bests}))


func haptic(_kind: String) -> void:
	pass


func progress(_done: float) -> void:
	pass


func painted() -> void:
	pass


func exit() -> void:
	(Engine.get_main_loop() as SceneTree).quit()


# ---- the room


## To the table that the editor has open, or alone.
func _connect() -> void:
	var port := int(read("res://.godot/zwo-table.json").get("port", 0))
	if port > 0:
		var tcp := StreamPeerTCP.new()
		if tcp.connect_to_host("127.0.0.1", port) == OK:
			var until := Time.get_ticks_msec() + 300
			while tcp.get_status() == StreamPeerTCP.STATUS_CONNECTING and Time.get_ticks_msec() < until:
				OS.delay_msec(2)
				tcp.poll()
			if tcp.get_status() == StreamPeerTCP.STATUS_CONNECTED:
				tcp.set_no_delay(true)
				_wire = PacketPeerStream.new()
				_wire.stream_peer = tcp
				var most: int = _manifest.get("players", {}).get("max", 8)
				_wire.put_packet(JSON.stringify({"hi": true, "most": most}).to_utf8_buffer())
				return
	var alone := {
		"me": "alone",
		"seat": 0,
		"people": [{"id": "alone", "name": "Player", "seat": 0}],
		"host": "alone",
		"state": {},
		"mine": {},
		"seed": randi(),
		"clock": 0,
	}
	_hear.call_deferred([["here", alone]])


func _hear(events: Array) -> void:
	heard.emit({"room": events})
	if _joining:
		_here = true
		heard.emit({"id": _joining, "value": true})
		_joining = 0


func room(ops: Array) -> void:
	for op: Array in ops:
		Room.join(_box, op)


func leave() -> void:
	_here = false
	if _wire != null:
		_wire.stream_peer.disconnect_from_host()
		_wire = null


## Once in each frame.
func poll() -> void:
	if _wire == null:
		return
	_wire.stream_peer.poll()
	while _wire != null and _wire.get_available_packet_count() > 0:
		var events: Variant = JSON.parse_string(_wire.get_packet().get_string_from_utf8())
		if events is Array:
			_hear(events)
	if _wire == null:
		return
	if _wire.stream_peer.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		_wire = null
		if _here:
			_hear([["end", "lost"]])
		return
	var now := Time.get_ticks_usec() / 1000.0
	if _box and now - _sent >= PACE:
		_sent = now
		_wire.put_packet(JSON.stringify(_box).to_utf8_buffer())
		_box = []
