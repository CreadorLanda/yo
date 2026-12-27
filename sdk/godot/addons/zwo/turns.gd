class_name ZwoTurns
extends RefCounted
## Whose turn it is, for games that are played in turns. The same on every phone. [method ZwoRoom.turns] gives it.

## Whose turn it is now. [code]null[/code] only when nobody is sitting.
var player: ZwoPlayer:
	get:
		return _current()
## It is the turn of whoever plays on this phone.
var is_mine: bool:
	get:
		var now := _current()
		return now != null and now.is_me
## How many turns have been played.
var count: int:
	get:
		return _kept().count

var _room: WeakRef
var _was: String


func _init(room: ZwoRoom) -> void:
	_room = weakref(room)
	_was = _place()


## The turn goes on to the next one who is there, or to the one you say. For whoever's turn it is. The host may too, for
## somebody who takes too long.
func next(to: ZwoPlayer = null) -> void:
	var room: ZwoRoom = _room.get_ref()
	var now := _current()
	if (now != null and now.is_me) or room.is_host:
		_give(to if to != null else _after(now.seat if now != null else -1), count + 1)
	else:
		push_warning("Zwo: turns.next did nothing, for it is not your turn. See turns.is_mine.")


## What is kept in the room, under "turn": who it is, where they sit, and how many turns there have been.
func _kept() -> Dictionary:
	var room: ZwoRoom = _room.get_ref()
	var it: Variant = room.get_value("turn") if room != null else null
	if it is Dictionary and it.get("id") is String and it.get("seat") is int and it.get("count") is int:
		return it
	return {"id": "", "seat": -1, "count": 0}


func _after(seat: int) -> ZwoPlayer:
	var room: ZwoRoom = _room.get_ref()
	for it in room.players:
		if it.seat > seat:
			return it
	return room.players[0] if room.players else null


## Every phone works it out the same way, so whoever leaves in their turn holds nobody back, not even for a moment.
func _current() -> ZwoPlayer:
	var room: ZwoRoom = _room.get_ref()
	if room == null:
		return null
	var kept := _kept()
	for it in room.players:
		if it.id == kept.id:
			return it
	return _after(kept.seat)


func _give(to: ZwoPlayer, turn: int) -> void:
	if to != null:
		var room: ZwoRoom = _room.get_ref()
		room.set_value("turn", {"id": to.id, "seat": to.seat, "count": turn})


func _place() -> String:
	var now := _current()
	return "%s %d" % [now.id if now != null else "", count]


## Whether the turn went to somebody else since the last time that this was asked.
func _look() -> bool:
	var room: ZwoRoom = _room.get_ref()
	var kept := _kept()
	var now := _current()
	# The host writes down that the turn went on, so that it does not go back to whoever left if they return.
	if kept.id != "" and room.is_host and now != null and now.id != kept.id:
		_give(now, kept.count)
	var place := _place()
	if place == _was:
		return false
	_was = place
	return true
