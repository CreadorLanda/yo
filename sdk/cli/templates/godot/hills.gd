class_name Hills
extends Node2D
## The hills: how high they are at any place, and how they look. The same seed gives the same hills on every phone.

const LENGTH := 24000.0
## How many units of the game a metre has, for the numbers that people read.
const METRE := 30.0

var _phases: Array[float] = [0.0, 0.0, 0.0]


func grow(luck: float) -> void:
	_phases = [luck * 9.0, luck * 31.0, luck * 77.0]


## The top of the hill at [param x]. Down is more, as everywhere in Godot.
func at(x: float) -> float:
	# They begin low, and are as high as they get after a third of the way.
	var much := clampf(x / (LENGTH / 3), 0.25, 1.0)
	var waves := sin(x / 210.0 + _phases[0]) * 120.0 + sin(x / 390.0 + _phases[1]) * 85.0 + sin(x / 121.0 + _phases[2]) * 13.0
	return waves * much + x * 0.02


## Where the hill goes at [param x], as an arrow of length 1.
func along(x: float) -> Vector2:
	return Vector2(8, at(x + 4) - at(x - 4)).normalized()


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	var look := Zwo.theme
	var seen := get_viewport_transform().affine_inverse() * get_viewport_rect()
	var grass := look.ground.lerp(look.main, 0.5 if look.dark else 0.62)
	_sun(seen, look)
	_far(seen, 0.35, 150.0, look.ground.lerp(look.main, 0.2))
	_far(seen, 0.6, 40.0, look.ground.lerp(look.main, 0.34))
	var top := PackedVector2Array()
	var x := floorf(seen.position.x / 14) * 14
	while x < seen.end.x + 14:
		top.append(Vector2(x, at(x)))
		x += 14
	_trees(seen, grass.lerp(look.ink, 0.42))
	_fill(top, seen, grass)
	draw_polyline(top, grass.lerp(look.ink, 0.35), 9, true)
	for deep: float in [150.0, 330.0, 560.0]:
		var layer := PackedVector2Array()
		for it in top:
			layer.append(it + Vector2(0, deep + sin(it.x / 260 + deep) * 26))
		_fill(layer, seen, grass.lerp(look.ink, 0.05 + deep / 4200))
	# A row of cloth along the way, and the flags where it ends.
	for n in range(int(seen.position.x / 90), int(seen.end.x / 90) + 2):
		_diamond(Vector2(n * 90, at(n * 90) + 34), 7, look.pop)
	for side: float in [0.0, LENGTH]:
		if side > seen.position.x - 90 and side < seen.end.x + 90:
			_flag(side, look)


func _trees(seen: Rect2, color: Color) -> void:
	for n in range(int(seen.position.x / 170) - 1, int(seen.end.x / 170) + 2):
		# The same luck for the same tree, so that it is where it was when it comes back.
		var luck := absf(fmod(sin(n * 91.7) * 43758.5, 1.0))
		if luck < 0.45:
			continue
		var foot := Vector2(n * 170 + luck * 90, 0)
		foot.y = at(foot.x) + 6
		var tall := 60 + luck * 90
		draw_line(foot, foot + Vector2(tall * 0.08, -tall), color, 9, true)
		for crown: Vector2 in [Vector2(-0.1, -1.0), Vector2(0.34, -1.17)]:
			draw_set_transform(foot + crown * tall, 0, Vector2(1, 0.36))
			draw_circle(Vector2.ZERO, tall * (0.62 if crown.x < 0 else 0.42), color, true, -1, true)
		draw_set_transform(Vector2.ZERO)


func _sun(seen: Rect2, look: ZwoTheme) -> void:
	var at_sun := seen.position + seen.size * Vector2(0.8, 0.34)
	draw_circle(at_sun, seen.size.x * 0.12, look.ground.lerp(look.pop, 0.55), true, -1, true)


## Hills far away, that go by more slowly.
func _far(seen: Rect2, slow: float, up: float, color: Color) -> void:
	var top := PackedVector2Array()
	for i in 31:
		var x := seen.position.x + seen.size.x * i / 30
		var far := x * slow + up * 40
		top.append(Vector2(x, seen.get_center().y - up + sin(far / 190) * 46 + sin(far / 83) * 18))
	_fill(top, seen, color)


func _fill(top: PackedVector2Array, seen: Rect2, color: Color) -> void:
	var shape := top.duplicate()
	shape.append(Vector2(top[-1].x, maxf(seen.end.y, top[-1].y) + 400))
	shape.append(Vector2(top[0].x, maxf(seen.end.y, top[0].y) + 400))
	draw_colored_polygon(shape, color)


func _flag(x: float, look: ZwoTheme) -> void:
	var foot := Vector2(x, at(x))
	draw_line(foot, foot - Vector2(0, 190), look.ink, 7, true)
	draw_colored_polygon([foot - Vector2(0, 190), foot - Vector2(-82, 160), foot - Vector2(0, 130)], look.pop)


func _diamond(middle: Vector2, size: float, color: Color) -> void:
	draw_colored_polygon([middle - Vector2(0, size), middle + Vector2(size, 0), middle + Vector2(0, size), middle - Vector2(size, 0)], color)
