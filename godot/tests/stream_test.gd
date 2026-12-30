extends SceneTree
const Road := preload("res://road.gd")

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
		if road.get_surface_count()!=1 or not is_equal_approx(road.get_aabb().size.x,2.*Road.SHOULDER):
			quit(1)
			return
		# Allow the full travel of the car centre plus its half diagonal
		# for a sideways slide. Rails run almost parallel to the highway.
		var groups: Dictionary = world.roadside(expected)
		for key in groups:
			for item in groups[key]:
				var margin: float = absf(item[0].x)-item[1].x*.5
				if item.size()>3:
					margin -= absf(item[3].x)*item[1].z*.5
				if margin<Road.LIMIT+Road.CAR_CLEARANCE:
					push_error("Roadside intrusion %s at %s" % [key,item[0]])
					quit(1)
					return
		if i==21:
			print("Last segment activation CPU time (ms): ",elapsed/1000.)
		await process_frame
	world.queue_free()
	await process_frame
	print("19 streamed highway sections, bounded active set and clean shutdown passed")
	quit()
