extends Node2D
## The smallest game with a room: everybody is a dot that goes where they touch. The test in a browser plays it.

var _at := Vector2(60, 60)
var _name := ""


func _ready() -> void:
	var me := await Zwo.player()
	_name = me.name
	print("tiny: %s, in the app: %s, %s, letters %s, free %s" % [me.name, Zwo.in_app, Zwo.language, Zwo.letters, Zwo.safe_area])
	Zwo.room_message.connect(func(from: ZwoPlayer, data: Variant) -> void: print("tiny: %s says %s" % [from.name, data]))
	Zwo.room_state_changed.connect(func(key: String, value: Variant, _by: ZwoPlayer) -> void: print("tiny: %s is %s" % [key, value]))
	Zwo.storage.set_value("times", Zwo.storage.get_value("times", 0) + 1)
	var room := await Zwo.join_room()
	print("tiny: room %s" % ("none" if room == null else "of %d, seat %d" % [room.players.size(), room.me.seat]))


func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		_at = event.position
		if Zwo.room != null:
			Zwo.room.send({"touched": _at})
			Zwo.room.set_value("last", _at)
			Zwo.haptic("firm")


func _process(_delta: float) -> void:
	if Zwo.room != null:
		Zwo.room.me.set_value("at", _at)
	queue_redraw()


func _draw() -> void:
	draw_rect(Zwo.safe_area, Zwo.theme.card)
	draw_string(ThemeDB.fallback_font, Zwo.safe_area.position + Vector2(20, 40), _name, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Zwo.theme.ink)
	if Zwo.room == null:
		draw_circle(_at, 20, Zwo.theme.main)
		return
	for player in Zwo.room.players:
		draw_circle(player.smooth("at", Vector2(60, 60)), 20, player.color)
