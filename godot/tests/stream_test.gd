extends SceneTree

func _initialize():
	run.call_deferred()

func run():
	var world = preload("res://world.gd").new()
	root.add_child(world)
	var limit := Time.get_ticks_msec()+20000
	while world.cache.size()<19 and Time.get_ticks_msec()<limit:
		await process_frame
	if world.cache.size()!=19:
		push_error("Terrain warm-up failed")
		quit(1)
		return
	var before := Time.get_ticks_usec()
	world.update_world(400.)
	print("Warm start CPU time (ms): ", (Time.get_ticks_usec()-before)/1000.)
	for i in range(3,22):
		var expected := i+7
		while not world.cache.has(expected) and Time.get_ticks_msec()<limit:
			await process_frame
		if not world.cache.has(expected):
			push_error("Missing upcoming segment")
			quit(1)
			return
		var start := Time.get_ticks_usec()
		world.update_world(i*160.)
		var elapsed := Time.get_ticks_usec()-start
		if world.tiles.size()!=15 or not world.tiles.has(expected):
			quit(1)
			return
		var road = world.tiles[expected].get_child(0).mesh
		if road.get_surface_count()!=1 or road.get_aabb().size.x!=28:
			quit(1)
			return
		if i==21:
			print("Last segment activation CPU time (ms): ",elapsed/1000.)
		await process_frame
	world.queue_free()
	await process_frame
	print("19 streamed highway sections, bounded active set and clean shutdown passed")
	quit()
