class_name ZwoTheme
extends RefCounted
## The colours of whoever plays. [code]Zwo.theme[/code] has them, and [signal Zwo.theme_changed] says when they change.

## The person uses the dark one.
var dark := false
## The colour they chose. For what matters most: one thing at a time.
var main: Color
## What to write on [member main].
var on_main: Color
## The opposite of [member main], for the one other thing that has to be seen. In the violet of Zwo it is gold.
var pop: Color
## The floor: what is behind everything.
var ground: Color
## A step up from [member ground]: a board, a wall, a panel.
var card: Color
## Words and lines.
var ink: Color
## Words that can wait.
var dim: Color

## The size of a letter that is easy to read, in the units of your game: a phone has more or fewer pixels, a game is
## stretched to fit them, and people like letters of different sizes. All of that is in here.
var letter: float:
	get:
		return 17 * _unit * _letters

var _letters := 1.0
var _unit := 1.0
var _ui := Theme.new()


## The same, for buttons, labels and panels: put it in the [member Control.theme] of the root of your interface, once. It
## changes by itself with the person. Letters are as big as they like them, and buttons as big as a finger. A button that is
## not the main one has the variation [code]"Quiet"[/code], and labels have [code]"Title"[/code] and [code]"Dim"[/code].
func ui() -> Theme:
	return _ui


func _fill() -> void:
	_ui.default_font_size = roundi(letter)
	_button("Button", main, on_main)
	_ui.set_type_variation("Quiet", "Button")
	_button("Quiet", card, ink)
	_ui.set_color("font_color", "Label", ink)
	_ui.set_type_variation("Title", "Label")
	_ui.set_font_size("font_size", "Title", roundi(48 * _unit * minf(_letters, 1.3)))
	_ui.set_type_variation("Dim", "Label")
	_ui.set_color("font_color", "Dim", dim)
	for panel: String in ["Panel", "PanelContainer"]:
		_ui.set_stylebox("panel", panel, _box(card, 24 * _unit, 20 * _unit, 20 * _unit))


func _button(type: String, ground_color: Color, words: Color) -> void:
	# At least 48 points high with letters of any size, which is what a finger needs.
	var above := maxf(12 * _unit, 24 * _unit - letter * 0.7)
	var box := func(color: Color) -> StyleBoxFlat: return _box(color, 24 * _unit, 24 * _unit, above)
	_ui.set_stylebox("normal", type, box.call(ground_color))
	_ui.set_stylebox("hover", type, box.call(ground_color))
	_ui.set_stylebox("pressed", type, box.call(ground_color.lerp(ground, 0.25)))
	_ui.set_stylebox("disabled", type, box.call(ground_color.lerp(ground, 0.5)))
	var ring: StyleBoxFlat = box.call(Color.TRANSPARENT)
	ring.draw_center = false
	ring.set_border_width_all(ceili(2 * _unit))
	ring.border_color = ink
	_ui.set_stylebox("focus", type, ring)
	for state: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
		_ui.set_color(state, type, words)
	_ui.set_color("font_disabled_color", type, words.lerp(ground_color, 0.4))


static func _box(color: Color, round_by: float, side: float, top: float) -> StyleBoxFlat:
	var it := StyleBoxFlat.new()
	it.bg_color = color
	it.set_corner_radius_all(roundi(round_by))
	it.content_margin_left = side
	it.content_margin_right = side
	it.content_margin_top = top
	it.content_margin_bottom = top
	return it


func _dress(look: Dictionary, letters: float) -> void:
	dark = look.dark
	main = Color(look.main)
	on_main = Color(look.onMain)
	pop = Color(look.pop)
	ground = Color(look.ground)
	card = Color(look.card)
	ink = Color(look.ink)
	dim = Color(look.dim)
	_letters = letters
	_fill()


## [param unit]: how many units of the game a point of the screen has.
func _fit(unit: float) -> void:
	if not is_equal_approx(unit, _unit):
		_unit = unit
		_fill()
