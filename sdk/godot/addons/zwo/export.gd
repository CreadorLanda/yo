@tool
extends EditorExportPlugin
## Makes a web export that runs in the closed page of a game in Zwo: what would not work there is taken care of, and what
## Zwo needs beside it is put there.

const FOLDER := "res://zwo"
const MANIFEST := FOLDER + "/zwo-game.json"
const WEB := "res://addons/zwo/web/"
## Only for the editor.
const TOOLS: Array[String] = ["plugin.gd", "export.gd", "dock.gd", "cli.gd", "table.gd", "project.gd"]

var _to := ""


func _get_name() -> String:
	return "Zwo"


func _supports_platform(platform: EditorExportPlatform) -> bool:
	return platform is EditorExportPlatformWeb


func _get_export_options(_platform: EditorExportPlatform) -> Array[Dictionary]:
	return [{"option": {"name": "zwo/package", "type": TYPE_BOOL}, "default_value": true}]


## Each of these is a way in which the export of somebody who does not know would open to a black page.
func _get_export_options_overrides(_platform: EditorExportPlatform) -> Dictionary:
	if not _is_ours():
		return {}
	return {
		"html/custom_html_shell": WEB + "shell.html",
		"html/canvas_resize_policy": 2,
		"html/head_include": "",
		# The page of a game has no origin, so there are no threads and no workers that outlive it.
		"variant/thread_support": false,
		"progressive_web_app/enabled": false,
		# With them, the engine makes code out of text, and a closed page runs none.
		"variant/extensions_support": false,
		# The graphics cards of phones read other textures than the ones of computers.
		"vram_texture_compression/for_mobile": true,
	}


func _get_export_option_warning(_platform: EditorExportPlatform, option: String) -> String:
	if option == "zwo/package" and _is_ours() and not FileAccess.file_exists(MANIFEST):
		return "There is no %s, which says what this game is. The Zwo dock makes one." % MANIFEST
	return ""


func _is_ours() -> bool:
	# Godot 4.3 has no such function, and there an option is only asked for with a preset at hand.
	if has_method("get_export_preset") and call("get_export_preset") == null:
		return false
	return get_option("zwo/package") == true


func _export_begin(features: PackedStringArray, _is_debug: bool, path: String, _flags: int) -> void:
	_to = path.get_base_dir() if features.has("web") and _is_ours() else ""
	if _to != "" and path.get_file() != "index.html":
		push_warning("Zwo: export to a file called index.html, which is what zwo-game.json says.")
	# Without this, Godot would take the pictures of the package for pictures of the game.
	if _to != "" and not _to.is_absolute_path() or _to.begins_with(ProjectSettings.globalize_path("res://")):
		var mark := FileAccess.open(("res://" + _to if not _to.is_absolute_path() else _to).path_join(".gdignore"), FileAccess.WRITE)
		if mark != null:
			mark.close()


func _export_file(path: String, _type: String, _features: PackedStringArray) -> void:
	if path.begins_with(WEB) or path.get_base_dir() == "res://addons/zwo" and path.get_file() in TOOLS:
		skip()


func _export_end() -> void:
	if _to == "":
		return
	var there := DirAccess.open(_to if _to.is_absolute_path() else "res://" + _to)
	if there == null:
		push_error("Zwo: cannot write in %s." % _to)
		return
	there.copy(WEB + "zwo-engine.js", there.get_current_dir().path_join("zwo-engine.js"))
	var beside := DirAccess.get_files_at(FOLDER) if DirAccess.dir_exists_absolute(FOLDER) else PackedStringArray()
	for file in beside:
		if not file.begins_with("."):
			there.copy(FOLDER.path_join(file), there.get_current_dir().path_join(file))
