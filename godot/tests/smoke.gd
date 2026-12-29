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
	await frame("classic_play")
	game.switch_camera()
	await frame("cabin")
	if game.motion.speed <= 0 or not game.mirrors.enabled:
		push_error("Drive or mirrors failed")
		quit(1)
		return
	game.switch_camera()
	await frame("hood")
	game.panel.touch(1,Vector2.ZERO,false)
	game.mode = 0
	game.panel.classic = false
	game.change_mode()
	await frame("highway_play")
	if game.world.classic or game.motion.traffic.two_lane:
		quit(1)
		return
	for route in [1,2]:
		game.panel.selected = route
		game.change_mode()
		for i in 3:
			await physics_frame
		if game.world.route!=route or not game.motion.traffic.two_lane:
			quit(1)
			return
		game.motion.distance = 2499.99
		game.motion.speed = 20.
		for i in 3:
			await physics_frame
		if route==1 and not game.finished:
			quit(1)
			return
	game.queue_free()
	await create_timer(.35).timeout
	print("Garage, throttle, road and camera checks passed")
	quit()
