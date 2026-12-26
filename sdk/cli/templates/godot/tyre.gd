class_name Tyre
extends Node2D
## A tyre that rolls over the hills. Pressed, it weighs more: good on the way down, and bad on the way up.

signal landed(well: bool)

const RADIUS := 34.0
const WEIGHT := 600.0
const PRESSED := 3.6
## Somebody runs behind it with a stick, so it never stops.
const SLOWEST := 190.0
const FASTEST := 1400.0

var hills: Hills
var color := Color.WHITE
## The name over it, and how many lines up it goes, so that the ones who are side by side can be read.
var title := ""
var lift := 0
## How far round it has turned, and the steps of whoever runs behind it.
var turned := 0.0
var steps := 0.0
var speed := Vector2.ZERO
var pressed := false
var flying := false


func start() -> void:
	speed = Vector2(SLOWEST, 0)
	flying = false
	position = Vector2(0, hills.at(0) - RADIUS)


func step(delta: float) -> void:
	speed.y += WEIGHT * (PRESSED if pressed else 1.0) * delta
	position += speed * delta
	var ground := hills.at(position.x) - RADIUS
	var way := hills.along(position.x)
	if position.y < ground:
		flying = flying or position.y < ground - 14.0
	else:
		position.y = ground
		var before := speed.length()
		# What goes into the ground is lost: whoever comes down along the hill keeps it all.
		var after := speed.dot(way)
		if flying:
			var well := after > before * 0.93
			after *= 1.07 if well else 1.0
			landed.emit(well)
		flying = false
		speed = way * clampf(after * (1.0 - 0.12 * delta), SLOWEST, FASTEST)
	turned += speed.x / RADIUS * delta


func _process(delta: float) -> void:
	steps += minf(speed.x, 650) / 42 * delta
	queue_redraw()


## A child with a stick, always on the ground: when the tyre flies, they run under it.
func _draw_child(look: ZwoTheme) -> void:
	var foot := Vector2(-58, hills.at(position.x - 58) - position.y)
	var hip := foot - Vector2(0, 27 + absf(sin(steps)) * 5)
	var neck := hip + Vector2(9, -29)
	var skin := Color("6b4226")
	for side: float in [0.0, PI]:
		var swing := sin(steps + side)
		draw_polyline([hip, hip + Vector2(6 + swing * 9, 14), foot + Vector2(swing * 20, minf(0, cos(steps + side) * 12))], skin, 6, true)
	draw_line(hip + Vector2(0, 2), neck, color, 15, true)
	draw_circle(neck, 7.5, color, true, -1, true)
	draw_circle(neck + Vector2(4, -13), 11, skin, true, -1, true)
	draw_arc(neck + Vector2(3, -15), 9, PI * 0.95, TAU * 0.98, 12, Color("241a18"), 6, true)
	var hand := neck + Vector2(21, 14 + sin(steps) * 3)
	draw_line(neck + Vector2(2, 3), hand, skin, 5.5, true)
	draw_line(hand, hand + (Vector2(-14, -20) - hand).limit_length(44), look.pop, 4, true)


func _draw() -> void:
	var look := Zwo.theme
	_draw_child(look)
	draw_circle(Vector2.ZERO, RADIUS, Color("26232e"), true, -1, true)
	draw_arc(Vector2.ZERO, RADIUS * 0.74, 0, TAU, 32, Color("4a4557"), 3, true)
	draw_circle(Vector2.ZERO, RADIUS * 0.56, color, true, -1, true)
	draw_circle(Vector2.ZERO, RADIUS * 0.2, look.ground, true, -1, true)
	for i in 12:
		draw_set_transform(Vector2.ZERO, turned + i * TAU / 12)
		draw_rect(Rect2(-3, -RADIUS - 2, 6, 7), Color("26232e"))
		if i % 3 == 0:
			draw_circle(Vector2(0, RADIUS * 0.38), 3.5, look.ground, true, -1, true)
	draw_set_transform(Vector2.ZERO)
	var font := ThemeDB.fallback_font
	var size := roundi(look.letter * 0.72)
	var wide := font.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	draw_string(font, Vector2(-wide / 2, -RADIUS - 20 - lift * size), title, HORIZONTAL_ALIGNMENT_LEFT, -1, size, look.ink)
