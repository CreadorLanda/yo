extends RefCounted
## Where the instances that the editor runs meet, on this computer. It does what the app does between phones (section 6 of
## docs/tech/creators.md), and lives in the editor, so that any of them can leave and the others go on.

const Room := preload("room.gd")
const FILE := "res://.godot/zwo-table.json"

var _server := TCPServer.new()
var _thread := Thread.new()
var _on := false
## By id: the wire, the name and the seat of each one.
var _people := {}
var _state := {}
var _mine := {}
var _host: Variant = null
var _seed := 0
var _born := 0
var _count := 0


## Opens it, and writes down where it is.
func start() -> bool:
	if _server.listen(0, "127.0.0.1") != OK:
		return false
	var file := FileAccess.open(FILE, FileAccess.WRITE)
	if file == null:
		return false
	file.store_string(JSON.stringify({"port": _server.get_local_port()}))
	file.close()
	_on = true
	_thread.start(_run)
	return true


func stop() -> void:
	if not _on:
		return
	_on = false
	_thread.wait_to_finish()
	_server.stop()
	for id: String in _people:
		_people[id].wire.stream_peer.disconnect_from_host()
	_people.clear()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(FILE))


## A thread of its own: an editor that is behind another window draws ten times a second, and a room would be as slow.
func _run() -> void:
	var waiting: Array[PacketPeerStream] = []
	while _on:
		while _server.is_connection_available():
			var tcp := _server.take_connection()
			tcp.set_no_delay(true)
			var wire := PacketPeerStream.new()
			wire.stream_peer = tcp
			waiting.append(wire)
		for wire: PacketPeerStream in waiting.duplicate():
			wire.stream_peer.poll()
			if wire.stream_peer.get_status() != StreamPeerTCP.STATUS_CONNECTED:
				waiting.erase(wire)
			elif wire.get_available_packet_count() > 0:
				var hi: Variant = JSON.parse_string(wire.get_packet().get_string_from_utf8())
				waiting.erase(wire)
				if hi is Dictionary:
					_enter(wire, int(hi.get("most", 8)))
		for id: String in _people.keys():
			var wire: PacketPeerStream = _people[id].wire
			wire.stream_peer.poll()
			while wire.get_available_packet_count() > 0:
				var ops: Variant = JSON.parse_string(wire.get_packet().get_string_from_utf8())
				if ops is Array:
					_does(id, ops)
			if wire.stream_peer.get_status() != StreamPeerTCP.STATUS_CONNECTED:
				_leave(id)
		OS.delay_msec(3)


func _tell(id: String, events: Array) -> void:
	_people[id].wire.put_packet(JSON.stringify(events).to_utf8_buffer())


func _tell_others(id: String, events: Array) -> void:
	for other: String in _people:
		if other != id:
			_tell(other, events)


static func _of(id: String, it: Dictionary) -> Dictionary:
	return {"id": id, "name": it.name, "seat": it.seat}


## Whoever sits in the lowest seat decides.
func _elect() -> Array:
	var first: Variant = null
	for id: String in _people:
		if _people[id].seat != null and (first == null or _people[id].seat < _people[first].seat):
			first = id
	if first == _host:
		return []
	_host = first
	return [["host", first]]


func _enter(wire: PacketPeerStream, most: int) -> void:
	if _people.is_empty():
		_state = {}
		_seed = randi()
		_born = Time.get_ticks_msec()
	var taken := _people.values().map(func(it: Dictionary) -> Variant: return it.seat)
	var free := range(mini(most, 8)).filter(func(at: int) -> bool: return not at in taken)
	var seat: Variant = free[0] if free else null
	_count += 1
	var id := "p%d" % _count
	_people[id] = {"wire": wire, "name": "Player %d" % (seat + 1) if seat != null else "Watcher", "seat": seat}
	_mine[id] = {}
	var host_changed := _elect()
	_tell(id, [["here", {
		"me": id,
		"seat": seat,
		"people": _people.keys().map(func(other: String) -> Dictionary: return _of(other, _people[other])),
		"host": _host,
		"state": _state,
		"mine": _mine,
		"seed": _seed,
		"clock": Time.get_ticks_msec() - _born,
	}]])
	_tell_others(id, [["in", _of(id, _people[id])]] + host_changed)


func _leave(id: String) -> void:
	_people.erase(id)
	_mine.erase(id)
	_tell_others(id, [["out", id]] + _elect())


func _does(id: String, ops: Array) -> void:
	if _people[id].seat == null:
		return
	var events := []
	for op: Variant in ops:
		if not op is Array or op.size() < 2:
			continue
		var value: Variant = op[2] if op.size() > 2 else null
		match op[0]:
			"set":
				if value == null:
					_state.erase(op[1])
				else:
					_state[op[1]] = value
				# To whoever wrote it too: when two cross, the one that is told last stands for everybody.
				events.append(["set", op[1], value, id])
			"mine":
				_mine[id][op[1]] = value
				events.append(["mine", id, op[1], value])
			"msg":
				var to: Variant = value.get("to") if value is Dictionary else null
				if to is Array:
					for other: Variant in to:
						if _people.has(other) and other != id:
							_tell(other, [["msg", id, op[1]]])
				else:
					events.append(["msg", id, op[1]])
	_tell_others(id, events)
	var written := events.filter(func(event: Array) -> bool: return event[0] == "set")
	if written:
		_tell(id, written)
