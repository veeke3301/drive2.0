extends SceneTree
var game
var failures := 0

func _initialize():
	run.call_deferred()

func check(ok: bool, what: String):
	if not ok:
		push_error(what)
		failures += 1

func shot(id):
	if DisplayServer.get_name()=="headless": return
	for i in 2: await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg("/tmp/"+id+".jpg",.95)

func run():
	game = load("res://main.tscn").instantiate()
	root.add_child(game)
	game.panel.intro.hide()
	game.panel.section = "garage"
	game.panel.prefs[0] = 2
	game.set_process(false)
	game.set_physics_process(false)
	var shop = game.workshop
	for id in shop.available().slice(1):
		if not OS.get_cmdline_user_args().is_empty() and not id in OS.get_cmdline_user_args(): continue
		shop.select(id)
		while shop.busy: await process_frame
		check(shop.selected==id,"load "+id)
		print(id, " mirror sizes ",game.mirrors.sizes)
		for size in game.mirrors.sizes: check(size.x>.10 and size.x<.3 and size.y>.035 and size.y<.14,"mirror "+id)
		if shop.selected!=id: continue
		check(not shop.rig.roof_backings.is_empty(),"roof "+id)
		check(not shop.rig.glazing.is_empty(),"windows "+id)
		if id=="clk":
			var inner_found := false
			for part in shop.rig.get_child(0).find_children("*","MeshInstance3D",true,false):
				if part.mesh.surface_get_material(0).resource_name=="glass.int.005":
					inner_found = not part.visible
			check(inner_found,"CLK clear inner glazing")
		for wheel in shop.rig.wheels:
			check(wheel.get_child_count()>0,"empty wheel "+id)
		game.orbit = 2.45
		game._process(.02)
		await shot(id+"garage")
		game.panel.hide()
		game.camera.position = Vector3(-2.28,.65,-2.62)
		game.camera.look_at(Vector3(-.84,.5,-1.62))
		game.camera.fov = 32
		await shot(id+"wheel")
		game.panel.show()
		game.panel.menu = false
		game.mode = 0
		game.change_mode()
		game.panel.fingers[0] = "gas"
		for i in 150:
			if i==139: game.panel.fingers[1] = "right"
			game._physics_process(1./60)
		game._process(.05)
		check(game.motion.speed>6 and game.motion.angle>0 and shop.rig.hubs[0].rotation.y<0 and shop.rig.phase>0,"drive "+id)
		print("ROAD ",id," ",game.motion.speed*3.6," km/h")
		await shot(id+"road")
		game.switch_camera()
		game._process(.02)
		if id=="clk":
			check(shop.rig.readouts.size()==5 and shop.rig.readouts[3].text==str(roundi(game.motion.speed*3.6)),"CLK speed")
		for part in shop.rig.roof_backings:
			check(part.material_overlay==shop.rig.roof_backings[part],"headlining "+id)
		await shot(id+"driver")
		for i in 3:
			check(game.mirrors.surfaces[i].visible and game.mirrors.surfaces[i].mesh is ArrayMesh,"glass "+id)
			check(game.mirrors.cameras[i].global_basis.is_finite(),"reflection "+id)
		game.switch_camera()
		game._process(.02)
		await shot(id+"hood")
		game.panel.fingers.clear()
		game.panel.fingers[2]="brake"
		for i in 180: game._physics_process(1./60)
		check(game.motion.speed<1.,"brake "+id)
		game.panel.menu = true
		game.change_mode()
	shop.select("m5_2020")
	check(not shop.rig and game.instruments.visible and game.car.exterior.visible,"base car")
	game.queue_free()
	await create_timer(.4).timeout
	quit(failures)
