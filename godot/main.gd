extends Node3D
var world = preload("world.gd").new()
var motion = preload("motion.gd").new()
var car = preload("car.gd").new()
var garage = preload("garage.gd").new()
var mirrors = preload("mirrors.gd").new()
var sound = preload("engine.gd").new()
var panel = preload("panel.gd").new()
var camera := Camera3D.new()
var mode := 0
var orbit := 0.32
var glance := Vector2.ZERO
var hour := 16.7
var steering := 0.0
var gas := 0.0
var brake := 0.0
var tilt := 0.0

func _ready():
	panel.game = self
	for node in [world,garage,motion,car,mirrors,sound,panel]:
		add_child(node)
	car.add_child(camera)
	camera.near = 0.035
	camera.far = 1850
	camera.current = true
	mirrors.setup(car)
	change_mode()

func configure():
	var p = panel.prefs
	var q: int = p[0]
	get_viewport().scaling_3d_scale = [0.55,0.7,0.85,1.,1.][q]
	get_viewport().msaa_3d = [0,0,1,1,2][q]
	world.sun.shadow_enabled = q > 0
	world.sun.directional_shadow_max_distance = 35+q*32
	world.env.glow_enabled = q >= 2
	motion.abs_enabled = p[7] == 1
	motion.esc_enabled = p[8] == 1
	motion.density = p[1]*.25
	sound.volume_db = linear_to_db(maxf(.00001,p[3]*.25))
	hour = [12.,16.8,21.,15.][p[4]]
	world.set_hour(14 if panel.menu else hour)

func change_mode():
	garage.visible = panel.menu
	car.visible = not panel.menu
	world.visible = not panel.menu
	motion.traffic.visible = not panel.menu
	sound.stream_paused = panel.menu
	steering = 0
	tilt = 0
	glance = Vector2.ZERO
	motion.reset()
	configure()
	if panel.menu:
		car.transform = Transform3D.IDENTITY
		car.drive(0,0,false,0)
	else:
		world.update_world(motion.distance)
		place_car()

func switch_camera():
	mode = (mode+1)%3
	glance = Vector2.ZERO

func pan(offset: Vector2):
	if panel.menu:
		orbit -= offset.x*.007
	else:
		glance.x = clampf(glance.x-offset.x*.005,-2.,2.)
		glance.y = clampf(glance.y-offset.y*.004,-.55,.55)

func held(action: String, key: Key) -> float:
	return float(action in panel.fingers.values() or Input.is_key_pressed(key))

func place_car():
	car.position = Vector3(motion.x,world.height(motion.distance)+.035,-motion.distance)
	car.rotation = Vector3(motion.pitch,motion.yaw,motion.roll)

func _physics_process(dt):
	if panel.menu:
		return
	gas = held("gas",KEY_W)
	brake = held("brake",KEY_S)
	var target := held("right",KEY_D)-held("left",KEY_A)
	if panel.prefs[2] == 1:
		target += panel.wheel
	elif panel.prefs[2] == 2:
		tilt -= Input.get_gyroscope().z*dt
		tilt = lerpf(tilt,Input.get_gravity().x/9.81,dt*4.)
		target += tilt*2.7
	steering = move_toward(steering,clampf(target,-1,1),dt*3.5)
	motion.step(dt,gas,brake,steering,world)
	world.update_world(motion.distance)
	place_car()
	car.drive(motion.speed,steering,brake>0,dt)

func _process(dt):
	panel.queue_redraw()
	for lamp in car.headlights:
		lamp.visible = not panel.menu and (hour > 17.45 or hour < 6.5)
	if panel.menu:
		orbit += dt*.085
		camera.fov = 39
		camera.position = Vector3(sin(orbit)*5.5,1.56,cos(orbit)*5.5)
		camera.look_at(Vector3(0,.82,0))
	else:
		if panel.prefs[4] == 3:
			hour = fmod(hour+dt*.04,24.)
			world.set_hour(hour)
		camera.fov = 50+10*panel.prefs[5]
		camera.position = [Vector3(0,2.65,6.6),Vector3(-.39,1.22+.055*(panel.prefs[6]-1),.03),Vector3(0,1.04,-1.05)][mode]
		camera.rotation = Vector3(glance.y-[.19,.08,.04][mode],glance.x,0)
		sound.update_sound(motion.rpm,gas,motion.speed,mode==1)
	mirrors.refresh(not panel.menu and mode==1,panel.prefs[0])
