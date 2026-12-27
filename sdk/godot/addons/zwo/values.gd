extends RefCounted
## Godot's values as JSON, and back as they were.
##
## What JSON has goes as it is. The rest goes in an object with a single key that begins with "~": a [Vector2] is
## [code]{"~Vector2": [1.5, 2]}[/code]. JSON has one kind of number, so a whole number is an [int], and a [float] that
## happens to be whole says so.

## The largest number that JSON carries without losing a unit.
const EXACT := 9007199254740991
const DEEPEST := 24


## The value as JSON can say it. Of what cannot travel, like a node, nothing is left but [code]null[/code].
static func encode(value: Variant, deep := 0) -> Variant:
	if deep > DEEPEST:
		push_warning("Zwo: this goes round in circles, or is too deep to be sent.")
		return null
	match typeof(value):
		TYPE_NIL, TYPE_BOOL, TYPE_STRING:
			return value
		TYPE_STRING_NAME, TYPE_NODE_PATH:
			return String(value)
		TYPE_INT:
			return value if value >= -EXACT and value <= EXACT else {"~int": str(value)}
		TYPE_FLOAT:
			if not is_finite(value):
				push_warning("Zwo: NaN and infinity cannot be sent.")
				return null
			return {"~float": value} if value == floorf(value) else value
		TYPE_DICTIONARY:
			var plain := true
			for key: Variant in value:
				plain = plain and (key is String or key is StringName) and not String(key).begins_with("~")
			if plain:
				var all := {}
				for key: Variant in value:
					all[String(key)] = encode(value[key], deep + 1)
				return all
			var pairs := []
			for key: Variant in value:
				pairs.append([encode(key, deep + 1), encode(value[key], deep + 1)])
			return {"~Dictionary": pairs}
		TYPE_ARRAY:
			var list := []
			for it: Variant in value:
				list.append(encode(it, deep + 1))
			return {"~Array[%s]" % type_string(value.get_typed_builtin()): list} if value.is_typed() else list
		TYPE_PACKED_BYTE_ARRAY:
			return {"~PackedByteArray": Marshalls.raw_to_base64(value)}
		TYPE_PACKED_INT32_ARRAY, TYPE_PACKED_INT64_ARRAY, TYPE_PACKED_FLOAT32_ARRAY, TYPE_PACKED_FLOAT64_ARRAY, TYPE_PACKED_STRING_ARRAY:
			return {"~" + type_string(typeof(value)): Array(value)}
		TYPE_PACKED_VECTOR2_ARRAY, TYPE_PACKED_VECTOR3_ARRAY, TYPE_PACKED_VECTOR4_ARRAY, TYPE_PACKED_COLOR_ARRAY:
			var list := []
			for it: Variant in value:
				list.append(_numbers(it))
			return {"~" + type_string(typeof(value)): list}
	var numbers := _numbers(value)
	if numbers.is_empty():
		push_warning("Zwo: a value of the type %s cannot be sent or kept." % type_string(typeof(value)))
		return null
	return {"~" + type_string(typeof(value)): numbers}


## The value that somebody encoded. It may come from another phone, so whatever is not as it should be is [code]null[/code].
static func decode(value: Variant, deep := 0) -> Variant:
	if deep > DEEPEST * 2:
		return null
	match typeof(value):
		TYPE_FLOAT:
			return int(value) if value == floorf(value) and absf(value) <= EXACT else value
		TYPE_ARRAY:
			var list := []
			for it: Variant in value:
				list.append(decode(it, deep + 1))
			return list
		TYPE_DICTIONARY:
			if value.size() == 1 and String(value.keys()[0]).begins_with("~"):
				return _special(String(value.keys()[0]).substr(1), value.values()[0], deep)
			var all := {}
			for key: Variant in value:
				all[key] = decode(value[key], deep + 1)
			return all
	return value


static func _special(kind: String, given: Variant, deep: int) -> Variant:
	match kind:
		"int":
			return String(given).to_int() if given is String else null
		"float":
			return float(given) if given is float or given is int else null
		"PackedByteArray":
			return Marshalls.base64_to_raw(given) if given is String else null
	if not given is Array:
		return null
	if kind == "Dictionary":
		var all := {}
		for pair: Variant in given:
			if pair is Array and pair.size() == 2:
				all[decode(pair[0], deep + 1)] = decode(pair[1], deep + 1)
		return all
	if kind.begins_with("Array["):
		var type := _type_of(kind.trim_prefix("Array[").trim_suffix("]"))
		var list := []
		for it: Variant in given:
			var one: Variant = decode(it, deep + 1)
			if typeof(one) != type:
				return null
			list.append(one)
		return Array(list, type, &"", null)
	match kind:
		"PackedInt32Array":
			return PackedInt32Array(_only_numbers(given))
		"PackedInt64Array":
			return PackedInt64Array(_only_numbers(given))
		"PackedFloat32Array":
			return PackedFloat32Array(_only_numbers(given))
		"PackedFloat64Array":
			return PackedFloat64Array(_only_numbers(given))
		"PackedStringArray":
			return PackedStringArray(given.filter(func(it: Variant) -> bool: return it is String))
		"PackedVector2Array":
			return PackedVector2Array(_all_of("Vector2", given))
		"PackedVector3Array":
			return PackedVector3Array(_all_of("Vector3", given))
		"PackedVector4Array":
			return PackedVector4Array(_all_of("Vector4", given))
		"PackedColorArray":
			return PackedColorArray(_all_of("Color", given))
	return _whole(kind, _only_numbers(given))


static func _type_of(kind: String) -> int:
	for type in range(1, TYPE_MAX):
		if type_string(type) == kind:
			return type
	return TYPE_NIL


static func _only_numbers(list: Array) -> Array:
	return list.filter(func(it: Variant) -> bool: return it is float or it is int)


static func _all_of(kind: String, list: Array) -> Array:
	return list.map(func(it: Variant) -> Variant: return _whole(kind, _only_numbers(it)) if it is Array else null).filter(
		func(it: Variant) -> bool: return it != null
	)


static func _numbers(v: Variant) -> Array:
	match typeof(v):
		TYPE_VECTOR2, TYPE_VECTOR2I:
			return [v.x, v.y]
		TYPE_VECTOR3, TYPE_VECTOR3I:
			return [v.x, v.y, v.z]
		TYPE_VECTOR4, TYPE_VECTOR4I, TYPE_QUATERNION:
			return [v.x, v.y, v.z, v.w]
		TYPE_COLOR:
			return [v.r, v.g, v.b, v.a]
		TYPE_PLANE:
			return [v.x, v.y, v.z, v.d]
		TYPE_RECT2, TYPE_RECT2I, TYPE_AABB:
			return _numbers(v.position) + _numbers(v.size)
		TYPE_TRANSFORM2D:
			return _numbers(v.x) + _numbers(v.y) + _numbers(v.origin)
		TYPE_BASIS:
			return _numbers(v.x) + _numbers(v.y) + _numbers(v.z)
		TYPE_TRANSFORM3D:
			return _numbers(v.basis) + _numbers(v.origin)
	return []


static func _whole(kind: String, n: Array) -> Variant:
	match [kind, n.size()]:
		["Vector2", 2]:
			return Vector2(n[0], n[1])
		["Vector2i", 2]:
			return Vector2i(n[0], n[1])
		["Vector3", 3]:
			return Vector3(n[0], n[1], n[2])
		["Vector3i", 3]:
			return Vector3i(n[0], n[1], n[2])
		["Vector4", 4]:
			return Vector4(n[0], n[1], n[2], n[3])
		["Vector4i", 4]:
			return Vector4i(n[0], n[1], n[2], n[3])
		["Quaternion", 4]:
			return Quaternion(n[0], n[1], n[2], n[3])
		["Color", 4]:
			return Color(n[0], n[1], n[2], n[3])
		["Plane", 4]:
			return Plane(n[0], n[1], n[2], n[3])
		["Rect2", 4]:
			return Rect2(n[0], n[1], n[2], n[3])
		["Rect2i", 4]:
			return Rect2i(n[0], n[1], n[2], n[3])
		["AABB", 6]:
			return AABB(Vector3(n[0], n[1], n[2]), Vector3(n[3], n[4], n[5]))
		["Transform2D", 6]:
			return Transform2D(Vector2(n[0], n[1]), Vector2(n[2], n[3]), Vector2(n[4], n[5]))
		["Basis", 9]:
			return Basis(Vector3(n[0], n[1], n[2]), Vector3(n[3], n[4], n[5]), Vector3(n[6], n[7], n[8]))
		["Transform3D", 12]:
			return Transform3D(Vector3(n[0], n[1], n[2]), Vector3(n[3], n[4], n[5]), Vector3(n[6], n[7], n[8]), Vector3(n[9], n[10], n[11]))
	return null


## As it is written, to know whether two are the same.
static func text(value: Variant) -> String:
	return JSON.stringify(encode(value))


## What was kept, or [param other] when there is nothing. A whole number where a [float] was asked for, or a list where a typed
## one was, comes back as what was asked for, so that it goes into a variable with a type.
static func like(value: Variant, other: Variant) -> Variant:
	if value == null:
		return other
	match typeof(other):
		TYPE_FLOAT:
			return float(value) if value is int else value
		TYPE_INT:
			return int(value) if value is float and value == floorf(value) else value
		TYPE_ARRAY:
			if value is Array and other.is_typed() and not value.is_same_typed(other):
				return Array(value, other.get_typed_builtin(), other.get_typed_class_name(), other.get_typed_script())
	return value
