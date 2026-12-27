@tool
extends EditorPlugin
## What the addon adds to the editor: `Zwo` for every script, a web export that runs in the closed page of a game, the dock,
## and a table where the instances that Godot runs together meet.

const Export := preload("export.gd")
const Dock := preload("dock.gd")
const Table := preload("table.gd")
const Project := preload("project.gd")

var _export: EditorExportPlugin
var _dock: Control
var _table: RefCounted


func _enable_plugin() -> void:
	add_autoload_singleton("Zwo", "res://addons/zwo/zwo.gd")


func _disable_plugin() -> void:
	remove_autoload_singleton("Zwo")


func _enter_tree() -> void:
	_export = Export.new()
	add_export_plugin(_export)
	# An export from a terminal has nobody to look at the rest.
	if DisplayServer.get_name() == "headless" and not OS.has_environment("ZWO_DOCK"):
		return
	_dock = Dock.new()
	add_control_to_dock(DOCK_SLOT_RIGHT_UL, _dock)
	_table = Table.new()
	_table.start()
	if not Project.is_ready() or OS.has_environment("ZWO_DOCK"):
		_come_forward.call_deferred()


## In front of the other docks, for whoever has just turned the addon on.
func _come_forward() -> void:
	# The editor puts back the docks as they were the last time, a moment after it opens.
	await get_tree().create_timer(1).timeout
	var tab: Control = _dock
	while tab != null:
		var around := tab.get_parent()
		if tab.has_method("make_visible"):
			# From 4.6 on, a dock has a box of its own around it that knows how.
			tab.call("make_visible")
			return
		if around is TabContainer:
			around.current_tab = around.get_tab_idx_from_control(tab)
			return
		tab = around as Control


func _exit_tree() -> void:
	remove_export_plugin(_export)
	if _dock != null:
		remove_control_from_docks(_dock)
		_dock.queue_free()
	if _table != null:
		_table.stop()
