extends SceneTree
# Run only against the isolated XDG directory created in tools/apk.sh.
func _initialize():
	run.call_deferred()

func run():
	var expected := OS.get_environment("XDG_DATA_HOME").path_join("godot/app_userdata/DRIVE 2.0")
	if OS.get_user_data_dir()!=expected or not FileAccess.file_exists("user://drive.cfg"):
		push_error("Existing user data path changed")
		quit(1)
		return
	var game = load("res://main.tscn").instantiate()
	root.add_child(game)
	var ok: bool = game.panel.prefs[1]==4 and game.panel.intro.visible
	var tap := InputEventScreenTouch.new()
	tap.pressed = true
	game.panel._input(tap)
	ok = ok and not game.panel.intro.visible and game.panel.menu
	game.queue_free()
	await create_timer(.35).timeout
	print("Legacy settings and intro skip passed: ",ok)
	quit(0 if ok else 1)
