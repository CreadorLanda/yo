@tool
extends RefCounted
## Runs programs of this computer without holding the editor back: Godot itself, to export, and `zwo`, the command line.

## It ended, or could not begin (127). [param said] is all that it wrote.
signal ended(code: int, said: String)
## A line, as soon as it is written.
signal line(text: String)

var _pid := 0
var _said := ""
var _guard := Mutex.new()
## Of the two that it writes to, how many have nothing more to say.
var _silent := 0
var _threads: Array[Thread] = []


func run(program: String, words: PackedStringArray) -> void:
	var it := OS.execute_with_pipe(program, words)
	if it.is_empty():
		ended.emit.call_deferred(127, "")
		return
	_pid = it.pid
	# Both at once: a program stops when nobody reads one of them.
	for pipe: FileAccess in [it.stdio, it.stderr]:
		_threads.append(Thread.new())
		_threads[-1].start(_listen.bind(pipe, it.pid))
	_threads.append(Thread.new())
	_threads[-1].start(_wait.bind(it.pid))


## `zwo`, from npm, wherever Node is on this computer.
func zwo(words: PackedStringArray) -> void:
	var command := PackedStringArray(["npx", "--yes", "zwo"])
	# For whoever works on the command line itself.
	if OS.has_environment("ZWO_COMMAND"):
		command = OS.get_environment("ZWO_COMMAND").split(" ")
	words = command + words
	if OS.get_name() == "Windows":
		run("cmd.exe", PackedStringArray(["/d", "/c"]) + words)
		return
	# Through the shell of the person: an editor that was opened with a click knows nothing of where Node was installed.
	var quoted := PackedStringArray()
	for word in words:
		quoted.append("'%s'" % word.replace("'", "'\\''"))
	var shell := OS.get_environment("SHELL")
	run(shell if shell != "" else "/bin/sh", ["-ilc", "exec " + " ".join(quoted)])


## What it wrote until now.
func said() -> String:
	_guard.lock()
	var all := _said
	_guard.unlock()
	return all


func is_running() -> bool:
	return _pid > 0


## Ends it, with what it began: `npx` is a program that runs another one that runs `zwo`.
func stop() -> void:
	if _pid > 0 and OS.get_name() == "Windows":
		OS.execute("taskkill", ["/T", "/F", "/PID", str(_pid)])
	elif _pid > 0:
		# Not with OS.execute, which puts the words in quotes of its own.
		OS.create_process("/bin/sh", ["-c", 'end() { for it in $(pgrep -P "$1"); do end "$it"; done; kill "$1" 2>/dev/null; }; end %d' % _pid])
	for thread in _threads:
		if thread.is_started():
			thread.wait_to_finish()
	_threads.clear()


func _listen(pipe: FileAccess, pid: int) -> void:
	while true:
		var text := pipe.get_line()
		if text != "":
			_guard.lock()
			_said += text + "\n"
			_guard.unlock()
			line.emit.call_deferred(text)
		elif not OS.is_process_running(pid):
			_guard.lock()
			_silent += 1
			_guard.unlock()
			return
		else:
			OS.delay_msec(5)


func _wait(pid: int) -> void:
	while OS.is_process_running(pid) or _silent < 2:
		OS.delay_msec(20)
	_pid = 0
	ended.emit.call_deferred(OS.get_process_exit_code(pid), _said)
