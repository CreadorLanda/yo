@tool
extends ScrollContainer
## The Zwo dock: the game on phones, what the server would say of it, and how the person who plays likes things.

const Cli := preload("cli.gd")
const Project := preload("project.gd")
const Desk := preload("desk.gd")
const EN := {
	"studio": "Run in Zwo Studio",
	"studio_about": "The game on phones, on your screen and on yours. Each press sends it again.",
	"check": "Check",
	"check_about": "What the server would say.",
	"stop": "Close the Studio",
	"prepare": "Get this project ready",
	"prepare_about": "Makes the export preset, and the folder zwo/ with what the game is, its icon and its cover.",
	"restart": "Ready. Open the project again to see the new export preset.",
	"exporting": "Exporting…",
	"opening": "Opening the Studio…",
	"checking": "Looking…",
	"clean": "Nothing to say. It can be sent: npx zwo submit",
	"sent": "The phones have it.",
	"templates": "The export templates of this Godot are missing. They are in Editor, Manage Export Templates.",
	"not_exported": "It could not be exported. The Output says why.",
	"node": "The Studio needs Node, from nodejs.org. Install it and try again.",
	"wrong": "This did not work. The Output says why.",
	"person": "Who plays, with Play",
	"dark": "Dark theme",
	"letters": "Large letters",
	"calm": "Less movement",
	"phone": "The clock and the strip of the app",
	"levels": {"error": "Has to change", "warning": "A reviewer will look", "hint": "Could be better"},
}
const PT := {
	"studio": "Abrir no Zwo Studio",
	"studio_about": "O jogo em telemóveis, no ecrã e no teu. Cada toque envia-o outra vez.",
	"check": "Verificar",
	"check_about": "O que o servidor diria.",
	"stop": "Fechar o Studio",
	"prepare": "Preparar este projeto",
	"prepare_about": "Faz a exportação, e a pasta zwo/ com o que o jogo é, o ícone e a capa.",
	"restart": "Pronto. Abre outra vez o projeto para veres a exportação nova.",
	"exporting": "A exportar…",
	"opening": "A abrir o Studio…",
	"checking": "A ver…",
	"clean": "Nada a dizer. Já o podes enviar: npx zwo submit",
	"sent": "Os telemóveis já o têm.",
	"templates": "Faltam os modelos de exportação deste Godot. Estão em Editor, Gerir Modelos de Exportação.",
	"not_exported": "Não se conseguiu exportar. A Saída diz porquê.",
	"node": "O Studio precisa do Node, de nodejs.org. Instala-o e tenta outra vez.",
	"wrong": "Isto não correu bem. A Saída diz porquê.",
	"person": "Quem joga, com o Play",
	"dark": "Tema escuro",
	"letters": "Letras grandes",
	"calm": "Menos movimento",
	"phone": "O relógio e a faixa da app",
	"levels": {"error": "Tem de mudar", "warning": "Quem revê vai olhar", "hint": "Podia ser melhor"},
}

var _words := EN
var _lang := "en"
var _all: VBoxContainer
var _buttons: VBoxContainer
var _news: Label
var _list: VBoxContainer
var _stop: Button
var _studio: Cli
var _is_open := false
var _others: Array[Cli] = []


func _init() -> void:
	name = "Zwo"
	horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED


func _ready() -> void:
	if TranslationServer.get_tool_locale().begins_with("pt"):
		_words = PT
		_lang = "pt"
	_all = VBoxContainer.new()
	_all.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_all.add_theme_constant_override("separation", 10)
	add_child(_all)
	_buttons = VBoxContainer.new()
	_all.add_child(_buttons)
	_news = _label("")
	_news.hide()
	_all.add_child(_news)
	_list = VBoxContainer.new()
	_all.add_child(_list)
	_person()
	refresh()


func _exit_tree() -> void:
	for it in _others + ([_studio] if _studio != null else []):
		it.stop()


## Which buttons there are: a project that is not ready has one.
func refresh() -> void:
	for it in _buttons.get_children():
		it.queue_free()
	if not Project.is_ready():
		_button("prepare", _on_prepare, true)
		return
	_button("studio", _on_studio, true)
	_button("check", _on_check)
	_stop = _button("stop", _on_stop)
	_stop.visible = _studio != null


func _button(what: String, pressed: Callable, main := false) -> Button:
	var it := Button.new()
	it.text = _words[what]
	it.tooltip_text = _words.get(what + "_about", "")
	it.custom_minimum_size.y = 34 * EditorInterface.get_editor_scale()
	it.pressed.connect(pressed)
	if main:
		var ground := StyleBoxFlat.new()
		ground.bg_color = Color("5b3df5")
		ground.set_corner_radius_all(roundi(6 * EditorInterface.get_editor_scale()))
		var over := ground.duplicate() as StyleBoxFlat
		over.bg_color = Color("6f54f7")
		it.add_theme_stylebox_override("normal", ground)
		it.add_theme_stylebox_override("hover", over)
		it.add_theme_stylebox_override("pressed", ground)
		for state: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
			it.add_theme_color_override(state, Color.WHITE)
	_buttons.add_child(it)
	if main:
		_buttons.add_child(_label(_words[what + "_about"], true))
	return it


func _label(text: String, soft := false) -> Label:
	var it := Label.new()
	it.text = text
	it.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if soft:
		it.modulate.a = 0.65
	return it


func _say(what: String) -> void:
	_news.text = _words.get(what, what)
	_news.show()
	for it in _list.get_children():
		it.queue_free()


# ---- how the person who plays likes things, for the stand-in (desk.gd)


func _person() -> void:
	var settings := Desk.read(Desk.SETTINGS)
	var looks := Desk.read("res://addons/zwo/looks.json")
	_all.add_child(HSeparator.new())
	_all.add_child(_label(_words.person))
	var colors := OptionButton.new()
	for text: String in looks.get("names", {}).get(_lang, []):
		colors.add_item(text)
	colors.selected = int(settings.get("color", 0))
	colors.item_selected.connect(_keep.bind("color"))
	_all.add_child(colors)
	var languages := OptionButton.new()
	languages.add_item("Português")
	languages.add_item("English")
	languages.selected = 0 if str(settings.get("lang", _lang)) == "pt" else 1
	languages.item_selected.connect(func(at: int) -> void: _keep(["pt", "en"][at], "lang"))
	_all.add_child(languages)
	for it: Array in [["dark", false], ["letters", false], ["calm", false], ["phone", true]]:
		var box := CheckBox.new()
		box.text = _words[it[0]]
		box.button_pressed = float(settings.get("letters", 1)) > 1 if it[0] == "letters" else settings.get(it[0], it[1])
		box.toggled.connect(func(on: bool) -> void: _keep((1.6 if on else 1.0) if it[0] == "letters" else on, it[0]))
		_all.add_child(box)


func _keep(value: Variant, what: String) -> void:
	var settings := Desk.read(Desk.SETTINGS)
	settings[what] = value
	var file := FileAccess.open(Desk.SETTINGS, FileAccess.WRITE)
	if file != null:
		file.store_string(JSON.stringify(settings))


# ---- the buttons


func _on_prepare() -> void:
	var again := Project.prepare()
	EditorInterface.get_resource_filesystem().scan()
	refresh()
	if again:
		_say("restart")


func _on_studio() -> void:
	if not await _export(true):
		return
	if _studio != null and _studio.is_running():
		_say("sent")
		return
	_say("opening")
	_is_open = false
	_studio = Cli.new()
	_studio.line.connect(_on_studio_line)
	_studio.ended.connect(_on_studio_ended)
	_studio.zwo(["dev", ProjectSettings.globalize_path("res://"), "--json"])
	_stop.show()


## The first thing that it says, over a few lines, is where it is.
func _on_studio_line(_text: String) -> void:
	var it := _answer(_studio.said()) if _studio != null and not _is_open else {}
	if it.has("url"):
		_is_open = true
		OS.shell_open(it.url)
		_say("sent")


func _on_studio_ended(code: int, said: String) -> void:
	_studio.stop()
	_studio = null
	_stop.hide()
	if code == 0 or code > 128:
		_news.hide()
	else:
		_fail(code, said)


func _on_stop() -> void:
	if _studio != null:
		_studio.stop()


func _on_check() -> void:
	if not await _export(false):
		return
	_say("checking")
	var it := Cli.new()
	_others.append(it)
	it.zwo(["check", ProjectSettings.globalize_path("res://"), "--json"])
	var given: Array = await it.ended
	it.stop()
	_others.erase(it)
	var report := _answer(given[1])
	if report.has("findings"):
		# What the engine itself is made of is not for whoever makes a game to change.
		_show(report.findings.filter(func(it: Dictionary) -> bool: return it.level == "error" or it.get("path") != "index.js"))
	else:
		_fail(given[0], given[1])


## What `zwo --json` answers, among whatever the shell of the person says as it opens.
static func _answer(said: String) -> Dictionary:
	var from := said.find("\n{") + 1
	var to := said.rfind("}")
	var json := JSON.new()
	if to < from or json.parse(said.substr(from, to - from + 1)) != OK:
		return {}
	return json.data if json.data is Dictionary else {}


func _show(findings: Array) -> void:
	if findings.is_empty():
		_say("clean")
		return
	_say("")
	_news.hide()
	for it: Dictionary in findings:
		var title := _label("%s  %s" % [_words.levels.get(it.level, it.level), it.get("path", "")])
		title.modulate = {"error": Color("ff6b70"), "warning": Color("ffb90f")}.get(it.level, Color(1, 1, 1, 0.65))
		_list.add_child(title)
		_list.add_child(_label(str(it.message.get(_lang, ""))))
		_list.add_child(_label(str(it.get("fix", {}).get(_lang, "")), true))


## With this very Godot, in a process of its own, so that it is the same as from a terminal.
func _export(debug: bool) -> bool:
	_say("exporting")
	EditorInterface.save_all_scenes()
	var it := Cli.new()
	_others.append(it)
	var folder := ProjectSettings.globalize_path("res://")
	it.run(OS.get_executable_path(), ["--headless", "--path", folder, "--export-debug" if debug else "--export-release", Project.preset(), "%s/index.html" % Project.OUT])
	var given: Array = await it.ended
	it.stop()
	_others.erase(it)
	if given[0] == 0 and FileAccess.file_exists("res://%s/index.wasm" % Project.OUT):
		return true
	if "export template" in str(given[1]):
		_say("templates")
	else:
		_say("not_exported")
	print(given[1])
	return false


func _fail(code: int, said: String) -> void:
	# 126 and 127 are how a shell says that there is no such program, and 9009 how Windows does.
	_say("node" if code in [126, 127, 9009] else "wrong")
	if said != "":
		print(said)
