extends Node3D
var world = preload("world.gd").new()
var motion = preload("motion.gd").new()
var car = preload("fleet.gd").CARS[0].new()
var instruments = preload("instruments.gd").new()
var garage = preload("garage.gd").new()
var mirrors = preload("mirrors.gd").new()
var sound = preload("engine.gd").new()
var panel = preload("panel.gd").new()
var camera := Camera3D.new()
var selected := 0
var classic := false
var finished := false
var timer := 0.
var zoom := 6.3
var mode := 0
var orbit := 2.45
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
	car.add_child(instruments)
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
	car.set_paint(Color(panel.COLORS[p[12]]))
	motion.traffic.quality = p[9]
	motion.density = p[1]*.25
	sound.volume_db = linear_to_db(maxf(.00001,p[3]*.25))
	hour = [14.,16.8,21.,15.][p[4]]
	world.set_hour(14 if panel.menu else hour)

func change_mode():
	if not panel.menu and (selected != panel.selected or classic != panel.classic):
		selected = panel.selected
		classic = panel.classic
		remove_child(world)
		world.queue_free()
		if selected:
			world = preload("routes.gd").new()
			world.route = selected
		else:
			world = preload("world.gd").new()
			if "classic" in world:
				world.classic = classic
		add_child(world)
	timer = 0.
	finished = false
	camera.environment = garage.studio if panel.menu else null
	garage.visible = panel.menu
	instruments.visible = true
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
		if selected or classic:
			motion.x = 1.8
		if selected:
			motion.distance = 0.
		world.update_world(motion.distance)
		place_car()

func switch_camera():
	mode = (mode+1)%3
	glance = Vector2.ZERO

func pan(offset: Vector2):
	if panel.menu and not panel.inside:
		orbit -= offset.x*.007
	else:
		glance.x = clampf(glance.x-offset.x*.005,-2.,2.)
		glance.y = clampf(glance.y-offset.y*.004,-.55,.55)

func held(action: String, key: Key) -> float:
	return float(action in panel.fingers.values() or Input.is_key_pressed(key))

func place_car():
	var base := Transform3D(Basis.IDENTITY,Vector3(motion.x,world.height(motion.distance),-motion.distance))
	if selected:
		base = world.transform_at(motion.x,motion.distance)
	car.transform = base * Transform3D(Basis.from_euler(Vector3(motion.pitch,motion.yaw,motion.roll)),Vector3.UP*.012)

func _physics_process(dt):
	if panel.menu or finished:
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
	if selected==1 and (timer>0 or gas>0 or motion.distance>.25):
		timer += dt
	motion.step(dt,gas,brake,steering,world)
	if (selected or classic) and absf(motion.x)>3.9:
		motion.x = clampf(motion.x,-3.9,3.9)
		motion.yaw = 0
		motion.lateral = 0
		motion.speed *= exp(-dt*1.2)
	if selected==1 and motion.distance>=2500:
		finished = true
		motion.speed = 0
	world.update_world(motion.distance)
	place_car()
	car.drive(motion.speed,steering,brake>0,dt)

func _process(dt):
	panel.queue_redraw()
	var night: bool = not panel.menu and (hour > 17.45 or hour < 6.5 or selected==2)
	car.set_night(night)
	motion.traffic.night = night
	var inside: bool = panel.inside if panel.menu else mode==1
	if panel.menu and not inside:
		orbit += dt*.085
		camera.fov = 40
		camera.position = Vector3(sin(orbit)*zoom,1.43+.2*sin(orbit*2),cos(orbit)*zoom)
		camera.look_at(Vector3(0,.63,0))
	else:
		if panel.prefs[4] == 3 and not panel.menu:
			hour = fmod(hour+dt*.04,24.)
			world.set_hour(hour)
		camera.fov = 50+10*panel.prefs[5]
		var view := 1 if inside else mode
		camera.position = [Vector3(0,2.65,7.3),Vector3(-.39,1.22+.055*(panel.prefs[6]-1),.03),Vector3(0,1.135,-1.185)][view]
		camera.rotation = Vector3(glance.y-[.19,.08,.07][view],glance.x,0)
		if not panel.menu:
			sound.update_sound(motion.rpm,gas,motion.speed,inside)
	instruments.update_dash(motion,steering)
	mirrors.refresh(inside,panel.prefs[0])
