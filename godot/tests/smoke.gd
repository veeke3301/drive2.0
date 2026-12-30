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
	await create_timer(2.85).timeout
	if game.panel.intro.visible:
		push_error("Intro failed to finish")
		quit(1)
		return
	await frame("garage")
	game.panel.settings = true
	game.panel.queue_redraw()
	await frame("settings")
	game.panel.settings = false
	game.panel.queue_redraw()
	await process_frame
	await process_frame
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
	var ai = game.motion.traffic
	if ai.pool.is_empty() or ai.interior == null:
		push_error("Missing car interior for nearby traffic")
		quit(1)
		return
	var close = ai.pool[0]
	ai.update_detail(close,10.)
	if close.body.cabin.mesh != game.instruments.shell_mesh or not close.body.calipers[0].visible or close.body.windows.material_override != game.car.windows.material_override:
		push_error("Near glass, brakes or shared cockpit failed")
		quit(1)
		return
	ai.update_detail(close,200.)
	if close.body.cabin.visible or close.body.calipers[0].visible:
		push_error("Distant LOD still drawing detailed brakes or interior")
		quit(1)
		return
	await frame("highway_play")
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
	game.panel.touch(2,Vector2(166,root.get_visible_rect().size.y-92),true)
	game._notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	if not game.panel.fingers.is_empty() or game.gas != 0:
		quit(1)
		return
	game._notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	for station in [3200.,50000.,99980.,400.]:
		game.motion.distance = station
		game.world.update_world(station)
		await physics_frame
		if game.world.tiles.size()!=15 or not game.car.global_position.is_finite():
			quit(1)
			return
	game.motion.speed = 81.
	game.motion.yaw = .25
	game.place_car()
	game._process(.05)
	if game.camera.fov <= 50+10*game.panel.prefs[5] or not game.camera.basis.is_finite() or absf(game.camera.global_rotation.y)>=.25:
		push_error("Chase camera damping or FOV failed")
		quit(1)
		return
	if not test_orbit(game):
		quit(1)
		return
	game.panel.menu = true
	game.change_mode()
	if not game.garage.visible or game.motion.speed!=0:
		quit(1)
		return
	game.queue_free()
	await create_timer(.35).timeout
	print("Garage, throttle, road and camera checks passed")
	quit()

# Regression for free-look on a stationary car, then on a moving one.
# Check the actual projected GLB bounds at the tablet's aspect ratio.
func test_orbit(game) -> bool:
	var shell: MeshInstance3D = game.car.exterior.find_child("Coachwork",true,false)
	var bounds := shell.get_aabb()
	print("Imported shell (m): ",bounds.size)
	if absf(bounds.size.z-4.976)>.03 or absf(bounds.size.x-2.114)>.03:
		return false
	var corners := AABB(Vector3(-1.06,0,-2.49),Vector3(2.12,1.49,4.98))
	for speed in [0.,40.,83.]:
		game.motion.speed = speed
		game.panel.prefs[5] = 0
		game.panel.fingers[9] = "look"
		for i in 300:
			if i==180:
				game.panel.touch(9,Vector2.ZERO,false)
			if i<180:
				game.pan(Vector2(11.,6.*cos(i*.071)))
			game.motion.distance += speed/60.
			game.motion.yaw = .1*sin(i*.04)
			game.motion.pitch = .037*cos(i*.03)
			game.motion.roll = .055*sin(i*.08)
			game.place_car()
			game._process(1./60.)
			var to_camera: Transform3D = game.camera.transform.affine_inverse()
			for k in 8:
				var point := to_camera*corners.get_endpoint(k)
				var half_height: float = -point.z*tan(deg_to_rad(game.camera.fov)*.5)
				if not point.is_finite() or absf(point.y)>half_height or absf(point.x)>half_height*2400./1504.:
					push_error("Body left frame at %s m/s frame %s, corner %s" % [speed,i,k])
					return false
		if absf(wrapf(game.look.x,-PI,PI))>.01 or absf(game.look.y)>.01:
			push_error("Orbit did not return after release")
			return false
	print("900 chase poses passed at 0, 144 and 299 km/h")
	return true
