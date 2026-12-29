extends SceneTree
## CPU only. Measure surface generation separately from the render thread.
func _initialize():
	run.call_deferred()

func run():
	var world = preload("res://world.gd").new()
	root.add_child(world)
	world.set_process(false)
	var samples := []
	var previous := [{}, {}, {}]
	for i in 27:
		var start := Time.get_ticks_usec()
		var section: Array = world.terrain.section(i*world.LENGTH)
		var elapsed := Time.get_ticks_usec()-start
		if i >= 2:
			samples.append(elapsed)
		for side in 3:
			var first := {}
			var last := {}
			for point in section[side][Mesh.ARRAY_VERTEX]:
				if point.z == -i*world.LENGTH:
					first[point.x] = point.y
				if point.z == -(i+1)*world.LENGTH:
					last[point.x] = point.y
			if first.is_empty() or last.is_empty() or (i>0 and first!=previous[side]):
				push_error("Seam mismatch at %s on surface %s" % [i,side])
				quit(1)
				return
			previous[side] = last
	samples.sort()
	print("25 chunks median (us) ", samples[12], " p96 ", samples[23])
	world.queue_free()
	await process_frame
	quit()
