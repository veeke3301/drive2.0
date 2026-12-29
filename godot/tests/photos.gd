extends SceneTree

var game
var camera
func _initialize():
	shoot.call_deferred()

func photo(id:String, eye:Vector3, focus:Vector3, lens:float):
	camera.position = eye
	camera.fov = lens
	camera.look_at(game.car.to_global(focus))
	for i in 3:
		await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("/tmp/"+id+".png")
	print("Captured ",id)

func shoot():
	game = load("res://main.tscn").instantiate()
	root.add_child(game)
	camera = game.camera
	for i in 6:
		await process_frame
	game.set_process(false)
	game.set_physics_process(false)
	game.panel.hide()
	await photo("front",Vector3(-4.2,1.24,-6.8),Vector3(0,.68,0),25.)
	await photo("rear",Vector3(4.5,1.3,6.6),Vector3(0,.7,0),25.)
	await photo("side",Vector3(-8.9,1.12,0),Vector3(0,.73,0),22.)
	await photo("wheel",Vector3(-2.51,.59,-2.14),Vector3(-.92,.414,-1.47),34.)
	await photo("lens",Vector3(-1.54,.87,-3.62),Vector3(-.51,.675,-2.36),28.)
	game.panel.menu = false
	game.change_mode()
	game.motion.step(.016,0,0,0,game.world)
	game.place_car()
	await photo("road",Vector3(1.45,2.1,6.45),Vector3(0,.85,-2.2),49.)
	game.mirrors.refresh(true,4)
	await photo("driver",Vector3(-.39,1.22,.03),Vector3(-.39,1.08,-1.),70.)
	game.queue_free()
	await create_timer(.35).timeout
	quit()
