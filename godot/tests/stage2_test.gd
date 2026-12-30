extends SceneTree
const Profiles := preload("res://vehicle_profiles.gd")
var failures := 0

func check(ok: bool, label: String):
	if not ok:
		push_error(label)
		failures += 1

func _initialize():
	run.call_deferred()

func run():
	var game = load("res://main.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.set_physics_process(false)
	game.panel.intro.hide()
	game.panel.prefs[1] = 0
	await process_frame
	await process_frame
	game.panel.touch(0,game.panel.areas["garage"].get_center(),true)
	await process_frame
	await process_frame
	check(game.panel.choosing_car and not game.panel.areas.has("import"),"garage list")
	for id in Profiles.IDS:
		check(game.panel.areas.has("car/"+id)==(id in game.workshop.available()),"list availability "+id)
	game._process(.02)
	check(game.camera.h_offset>0.,"garage layout")
	game.panel.touch(0,game.panel.areas["car/m5_2020"].get_center(),true)
	game._process(.02)
	check(not game.panel.choosing_car and game.camera.h_offset==0.,"select by name")
	var rig = preload("res://vehicle_rig.gd").new()
	root.add_child(rig)
	rig.add_child(rig.bounce)
	for key in ["windshield","glass_broken.003"]:
		var glass := StandardMaterial3D.new()
		glass.resource_name = key
		rig.detail(glass,"clk",0)
		var alpha := glass.albedo_color.a
		check(glass.transparency==BaseMaterial3D.TRANSPARENCY_ALPHA and alpha < .3,"alpha "+key)
		check(glass.depth_draw_mode==BaseMaterial3D.DEPTH_DRAW_DISABLED,"depth "+key)
		rig.set_cabin_view(true)
		check(glass.albedo_color.a < .06,"driver visibility "+key)
		rig.set_cabin_view(false)
		check(is_equal_approx(glass.albedo_color.a,alpha),"restore "+key)
	rig.profile = Profiles.DATA.clk
	var shell = game.car.exterior.find_child("Coachwork",true,false)
	var liner := StandardMaterial3D.new()
	liner.resource_name = "merrbokgor.005"
	rig.detail(liner,"clk",19)
	check(liner.transparency==BaseMaterial3D.TRANSPARENCY_DISABLED,"CLK roof is opaque")
	rig.bind_roof(shell,liner,"clk")
	rig.set_cabin_view(true)
	check(shell.material_overlay is ShaderMaterial,"source roof backing")
	rig.set_cabin_view(false)
	check(not shell.material_overlay,"exterior roof restored")
	var mirrors = game.mirrors
	# Sloping reflector cut from a plane with no assumption of fixed world X.
	rig.faces[0] = [Vector3(-1.,1.,-.5),Vector3(-.84,1.,-.55),Vector3(-1.,1.08,-.5)]
	mirrors.configure(Profiles.DATA.clk,rig)
	mirrors.refresh(true,1)
	check(mirrors.surfaces[0].visible and mirrors.sizes[0].x>.16,"inclined reflector")
	check(not mirrors.surfaces[1].visible and not mirrors.surfaces[2].visible,"missing reflections disabled")
	mirrors.configure(Profiles.DATA.m5_2020,null)
	rig.free()
	game.panel.menu = false
	game.change_mode()
	for id in Profiles.IDS:
		var spec: Dictionary = Profiles.DATA[id]
		game.workshop.spec = spec
		game.motion.set_profile(id)
		for mode in [1,2,0]:
			game.mode = mode
			game.panel.prefs[6] = 1
			game.pan(Vector2(148,-56))
			for i in 90: game._process(1./60.)
			check(game.look.length()<.001,"recenter "+id)
			check(game.mirrors.enabled==(mode==1),"mirrors "+id)
			if mode==1:
				check(game.camera.position.is_equal_approx(spec.get("eye",mirrors.DRIVER)),"eye "+id)
				for cam in mirrors.cameras:
					check((cam.cull_mask & (mirrors.MIRROR_LAYER|mirrors.PLAYER_LAYER))==0,"camera layers")
					check(-cam.global_basis.z.z>.85,"rear view")
			elif mode==2:
				check(game.camera.position.is_equal_approx(spec.get("hood",Vector3(0,1.135,-1.185))),"hood "+id)
			else:
				check(game.camera.position.z>5.,"chase "+id)
	game.queue_free()
	await create_timer(.4).timeout
	print("Stage 2 checks failed: ",failures)
	quit(failures)
