class_name ZwoPlayer
extends RefCounted
## Somebody in a room. It is the same object for as long as they are there.

const Values := preload("values.gd")
const Smooth := preload("smooth.gd")
const COLORS: Array[Color] = [
	Color("7856e5"), Color("fe9e0e"), Color("599efe"), Color("f85102"), Color("139987"), Color("e864c5"), Color("41ce84"), Color("a3503a")
]

## The same each time this person plays this game, and another one in every other game.
var id: String
## Their first name.
var name: String
## A small picture, or [code]null[/code] when they show none.
var avatar: Texture2D
## What their character looks like in 3D games, as they made it in Zwo: a short text, and empty when the game does not know who they are.
## docs/tech/worlds.md says how it is read.
var look := ""
## Where they sit, from 0 on, and -1 when they only watch.
var seat := -1
## They came to watch: they see everything and change nothing.
var watching: bool:
	get:
		return seat < 0
## Their network fell, or their phone is showing something else. They may be back: their seat is kept for 45 seconds.
var away := false
## A colour of their own, the same on every phone.
var color: Color:
	get:
		return Color("888899") if watching else COLORS[seat % COLORS.size()]
var is_me := false
var is_host := false

## What is set here goes to the room, and only for whoever is playing on this phone.
var _write: Callable
var _own := {}
var _tracks := {}


## Something that this player set with [method set_value]. [param other] is what you get when there is nothing.
func get_value(key: String, other: Variant = null) -> Variant:
	return Values.like(_own.get(key), other)


## Sets something of yours that everybody sees, like where you are. Only for [member ZwoRoom.me]. Call it in every frame if
## you like: only the last value travels, about twenty times a second. With [code]null[/code] it is taken out.
## [codeblock]
## room.me.set_value("at", position)
## [/codeblock]
func set_value(key: String, value: Variant = null) -> void:
	if _write.is_valid():
		_write.call(key, value)
	else:
		push_warning("Zwo: only room.me can be set. For everybody there is room.set_value.")


## Something that a player sets, as it should be drawn in this frame. The others say where they are about twenty times a
## second, and a screen shows sixty: this goes from one value to the next without steps. For yourself, it is what you set.
## [codeblock]
## other.position = player.smooth("at", other.position)
## [/codeblock]
func smooth(key: String, other: Variant = null) -> Variant:
	if is_me or not _own.has(key):
		return get_value(key, other)
	var now := ZwoRoom._now()
	if not _tracks.has(key):
		_tracks[key] = Smooth.new(_own[key], now)
	return _tracks[key].read(now)


func _put(key: String, value: Variant, now: float) -> void:
	if value == null:
		_own.erase(key)
		_tracks.erase(key)
		return
	_own[key] = value
	if _tracks.has(key):
		_tracks[key].push(value, now)
