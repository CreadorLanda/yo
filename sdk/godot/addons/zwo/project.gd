@tool
extends RefCounted
## What a project needs to be a game of Zwo. Nothing that is there already is touched.

const FOLDER := "res://zwo"
const MANIFEST := FOLDER + "/zwo-game.json"
const CONFIG := "res://zwo.config.json"
const PRESETS := "res://export_presets.cfg"
const PRESET := "Zwo"
const OUT := "build"


static func is_ready() -> bool:
	return FileAccess.file_exists(MANIFEST) and FileAccess.file_exists(CONFIG) and preset() != ""


## Answers with whether the editor has to open again, to see a new export preset.
static func prepare() -> bool:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(FOLDER))
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://" + OUT))
	# Godot would import the pictures of the package, and what it exported before, as if they were of the game.
	_write(FOLDER + "/.gdignore", "")
	_write("res://%s/.gdignore" % OUT, "")
	_write(CONFIG, '{\n  "run": "godot --headless --export-release %s %s/index.html",\n  "out": "%s",\n  "public": "zwo"\n}\n' % [PRESET, OUT, OUT])
	if not FileAccess.file_exists(MANIFEST):
		_write(MANIFEST, JSON.stringify(_manifest(), "  ", false) + "\n")
	_pictures()
	for setting: String in ["rendering/textures/vram_compression/import_etc2_astc"]:
		if not ProjectSettings.get_setting(setting, false):
			ProjectSettings.set_setting(setting, true)
			ProjectSettings.save()
	if preset() != "":
		return false
	_add_preset()
	return true


## The name of the export preset that makes the package, or nothing.
static func preset() -> String:
	var all := ConfigFile.new()
	if all.load(PRESETS) != OK:
		return ""
	for section in all.get_sections():
		if section.ends_with(".options") or all.get_value(section, "platform", "") != "Web":
			continue
		# A web preset from before the addon takes its options as they are by default, and that is to be for Zwo.
		if all.get_value(section + ".options", "zwo/package", true):
			return all.get_value(section, "name", "")
	return ""


static func _add_preset() -> void:
	var all := ConfigFile.new()
	all.load(PRESETS)
	var n := 0
	while all.has_section("preset.%d" % n):
		n += 1
	var section := "preset.%d" % n
	var values := {
		"name": PRESET, "platform": "Web", "runnable": true, "dedicated_server": false, "custom_features": "zwo", "export_filter": "all_resources",
		"include_filter": "", "exclude_filter": "", "export_path": OUT + "/index.html",
	}
	for key: String in values:
		all.set_value(section, key, values[key])
	all.set_value(section + ".options", "zwo/package", true)
	all.save(PRESETS)


static func _write(path: String, text: String) -> void:
	if FileAccess.file_exists(path):
		return
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file != null:
		file.store_string(text)


static func _name() -> String:
	var name := str(ProjectSettings.get_setting("application/config/name", "")).strip_edges()
	return name.left(40) if name != "" else "Jogo"


static func _slug(text: String) -> String:
	var plain := ""
	for letter in text.to_lower():
		var at := "áàâãäéèêëíìîïóòôõöúùûüçñ".find(letter)
		plain += "aaaaaeeeeiiiiooooouuuucn"[at] if at >= 0 else letter
	var words := RegEx.create_from_string("[a-z0-9]+").search_all(plain)
	return "-".join(words.map(func(it: RegExMatch) -> String: return it.get_string())).left(24).trim_suffix("-")


static func _manifest() -> Dictionary:
	var country := OS.get_locale().get_slice("_", 1).to_lower() if "_" in OS.get_locale() else "app"
	var whose := _slug(OS.get_environment("USERNAME" if OS.get_name() == "Windows" else "USER"))
	return {
		"format": "zwo.game",
		"version": 1,
		"id": "%s.%s.%s" % [country, whose if whose != "" else "eu", _slug(_name()) if _slug(_name()) != "" else "jogo"],
		"release": "1.0.0",
		"name": _name(),
		"about": {"pt": "Um jogo feito com o Godot.", "en": "A game made with Godot."},
		"category": "other",
		"icon": "icon.webp",
		"entry": "index.html",
		"engine": "godot",
		"orientation": "any",
		"cover": "cover.webp",
		"players": {"min": 1, "max": 1},
		"permissions": ["storage"],
		"network": [],
		"age_rating": "4+",
		"locales": ["pt", "en"],
	}


## To begin with, the icon of the project, and a cover with it in the middle.
static func _pictures() -> void:
	var from := str(ProjectSettings.get_setting("application/config/icon", ""))
	var texture: Variant = load(from) if from != "" and ResourceLoader.exists(from) else null
	var icon: Image = texture.get_image() if texture is Texture2D else null
	if icon == null or icon.is_empty():
		icon = Image.create(64, 64, false, Image.FORMAT_RGBA8)
		icon.fill(Color("5b3df5"))
	if icon.is_compressed():
		icon.decompress()
	icon.convert(Image.FORMAT_RGBA8)
	var back := Color("e5e7f7")
	if not FileAccess.file_exists(FOLDER + "/icon.webp"):
		var it := Image.create(512, 512, false, Image.FORMAT_RGBA8)
		it.fill(back)
		var on := icon.duplicate() as Image
		on.resize(512, 512, Image.INTERPOLATE_LANCZOS)
		it.blend_rect(on, Rect2i(0, 0, 512, 512), Vector2i.ZERO)
		it.convert(Image.FORMAT_RGB8)
		it.save_webp(FOLDER + "/icon.webp", true, 0.9)
	if not FileAccess.file_exists(FOLDER + "/cover.webp"):
		var it := Image.create(720, 1560, false, Image.FORMAT_RGBA8)
		it.fill(back)
		var on := icon.duplicate() as Image
		on.resize(360, 360, Image.INTERPOLATE_LANCZOS)
		it.blend_rect(on, Rect2i(0, 0, 360, 360), Vector2i(180, 520))
		it.convert(Image.FORMAT_RGB8)
		it.save_webp(FOLDER + "/cover.webp", true, 0.9)
