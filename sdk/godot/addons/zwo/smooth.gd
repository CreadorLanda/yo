extends RefCounted
## What a player sets arrives about twenty times a second, and never quite on time. This plays it back a moment later,
## going from one value to the next, so that it moves as it did on the phone it came from. All times are in milliseconds.

const Values := preload("values.gd")
const MOST := 12

var _times: Array[float] = []
var _values: Array = []
## How long there is between two values, how far they come from when they should, and how long after it is drawn.
var _step := 50.0
var _late := 0.0
var _behind := 90.0
var _drawn: float


func _init(first: Variant, began: float) -> void:
	_times.append(began)
	_values.append(first)
	_drawn = began


## Another value came.
func push(value: Variant, now: float) -> void:
	var last := _times[-1]
	var off := now - last - _step
	if off > _step * 2:
		# It was standing still until a step ago, and was not on its way all this time.
		_add(now - _step, _values[-1])
		_add(now, value)
	else:
		# They were sent at an even pace, however they come: each one goes where it should have come, and only a little of
		# the difference is believed.
		_late = maxf(_late * 0.97, absf(off))
		_step += off * 0.01
		_add(last + maxf(1, _step + off * 0.15), value)


## How it is to be drawn now.
func read(now: float) -> Variant:
	# A network that got worse asks for more time. It is taken little by little, where nobody sees it.
	var most := (now - _drawn) * 0.05
	_behind += clampf(_step * 1.5 + _late + 8 - _behind, -most, most)
	_drawn = now
	var when := now - _behind
	var i := _times.size() - 1
	while i > 0 and _times[i] > when:
		i -= 1
	if i + 1 == _times.size() or when <= _times[i]:
		return _values[i]
	return between(_values[i], _values[i + 1], (when - _times[i]) / (_times[i + 1] - _times[i]))


func _add(time: float, value: Variant) -> void:
	_times.append(time)
	_values.append(value)
	if _times.size() > MOST:
		_times.pop_front()
		_values.pop_front()


## A value between two others, for whatever is made of numbers. The rest changes at once.
static func between(a: Variant, b: Variant, much: float) -> Variant:
	var type := typeof(b)
	if type == TYPE_INT or type == TYPE_FLOAT:
		return lerpf(a, b, much) if a is float or a is int else b
	if typeof(a) != type:
		return b
	match type:
		TYPE_VECTOR2, TYPE_VECTOR3, TYPE_VECTOR4, TYPE_COLOR:
			return a.lerp(b, much)
		TYPE_QUATERNION, TYPE_BASIS:
			return a.slerp(b, much)
		TYPE_TRANSFORM2D, TYPE_TRANSFORM3D:
			return a.interpolate_with(b, much)
		TYPE_VECTOR2I:
			return Vector2(a).lerp(b, much)
		TYPE_VECTOR3I:
			return Vector3(a).lerp(b, much)
		TYPE_ARRAY:
			var list := []
			for i: int in b.size():
				list.append(between(a[i], b[i], much) if i < a.size() else b[i])
			return list
		TYPE_DICTIONARY:
			var all := {}
			for key: Variant in b:
				all[key] = between(a[key], b[key], much) if key in a else b[key]
			return all
	return b
