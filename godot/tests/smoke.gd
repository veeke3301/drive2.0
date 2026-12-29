extends SceneTree

func _initialize():
	run.call_deferred()

func frame(id: String):
	for i in 4:
		await process_frame
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png("/tmp/"+id+".png")

func run():
	var game = load("res://main.tscn").instantiate()
	root.add_child(game)
	await frame("garage")
	game.panel.touch(0,Vector2(100,root.get_visible_rect().size.y-65),true)
	if game.panel.menu:
		push_error("Start button failed")
		quit(1)
		return
	await process_frame
	await process_frame
	game.panel.touch(1,root.get_visible_rect().size-Vector2(95,90),true)
	for i in 12:
		await physics_frame
	await frame("highway")
	game.switch_camera()
	await frame("cabin")
	if game.motion.speed <= 0 or not game.mirrors.enabled:
		push_error("Drive or mirrors failed")
		quit(1)
		return
	game.switch_camera()
	await frame("hood")
	game.queue_free()
	await create_timer(.35).timeout
	print("Garage, throttle, road and camera checks passed")
	quit()
