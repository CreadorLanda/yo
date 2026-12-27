extends RefCounted
## The line to the app, in a browser: `zwo-engine.js`, which the page of the game brings with it, does the talking.

## `{ id, value }` for something that was asked, `{ say, look }`, or `{ room }`.
signal heard(m: Dictionary)

var _js: JavaScriptObject
## It goes on hearing for as long as somebody holds this.
var _ear: JavaScriptObject


static func is_there() -> bool:
	return OS.has_feature("web") and JavaScriptBridge.get_interface("zwoEngine") != null


func _init() -> void:
	_js = JavaScriptBridge.get_interface("zwoEngine")
	_ear = JavaScriptBridge.create_callback(_on_heard)


func open() -> void:
	_js.hear(_ear)


func _on_heard(given: Array) -> void:
	var m: Variant = JSON.parse_string(str(given[0]))
	if m is Dictionary:
		heard.emit(m)


func look() -> Dictionary:
	return JSON.parse_string(_js.look())


func kept() -> Dictionary:
	return JSON.parse_string(_js.kept())


func can(what: String) -> bool:
	return _js.can(what)


func ask(id: int, what: String, given: Variant = null) -> void:
	_js.ask(id, what, JSON.stringify(given))


func keep(key: String, text: String) -> bool:
	return _js.keep(key, text)


func drop(key: String) -> void:
	_js.drop(key)


func room(ops: Array) -> void:
	_js.room(JSON.stringify(ops))


func leave() -> void:
	_js.leave()


func haptic(kind: String) -> void:
	_js.haptic(kind)


func progress(done: float) -> void:
	_js.progress(done)


func painted() -> void:
	_js.painted()


func exit() -> void:
	_js.exit()


func poll() -> void:
	pass
