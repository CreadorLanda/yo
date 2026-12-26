@icon("icon.svg")
class_name ZwoSafeArea
extends MarginContainer
## Keeps what is inside away from the clock of the phone and from the strip of the app. Make it as big as the screen, and put
## the buttons and the words of your game in it.

## How far from the edges besides that, in points of the screen.
@export_range(0, 100) var margin := 16:
	set(value):
		margin = value
		_fit()


func _ready() -> void:
	if not Engine.is_editor_hint():
		_zwo().safe_area_changed.connect(_fit)
	_fit()


## By its place and not by its name: on the first opening of a project the autoload is not there yet, and a script that
## names it would not compile.
func _zwo() -> Node:
	return get_node(^"/root/Zwo")


func _fit() -> void:
	var free := Rect2()
	var whole := Rect2()
	var more := float(margin)
	if is_inside_tree() and not Engine.is_editor_hint():
		free = _zwo().safe_area
		whole = get_viewport_rect()
		more *= _zwo().unit
	add_theme_constant_override("margin_left", roundi(free.position.x - whole.position.x + more))
	add_theme_constant_override("margin_top", roundi(free.position.y - whole.position.y + more))
	add_theme_constant_override("margin_right", roundi(whole.end.x - free.end.x + more))
	add_theme_constant_override("margin_bottom", roundi(whole.end.y - free.end.y + more))
