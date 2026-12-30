extends Node3D
var workshop = preload("workshop.gd").new()
var world = preload("world.gd").new()
var motion = preload("motion.gd").new()
var car = preload("fleet.gd").CARS[0].new()
var instruments = preload("instruments.gd").new()
var garage = preload("garage.gd").new()
var mirrors = preload("mirrors.gd").new()
var sound = preload("engine.gd").new()
var panel = preload("panel.gd").new()
var camera := Camera3D.new()
var zoom := 6.3
var mode := 0
var orbit := 2.45
var glance := Vector2.ZERO
var hour := 16.7
var steering := 0.0
var gas := 0.0
var brake := 0.0
var tilt := 0.0
var chase_yaw := 0.
var look := Vector2.ZERO
var rush := 0.0

func _ready():
	Engine.max_fps = 60
	panel.game = self
	workshop.game = self
	add_child(workshop)
	for node in [world,garage,motion,car,mirrors,sound,panel]:
		add_child(node)
	car.add_child(instruments)
	motion.traffic.interior = instruments.shell_mesh
	car.add_child(camera)
	camera.near = 0.08
	camera.far = 1850
	camera.current = true
	mirrors.setup(car)
	garage.probe.cull_mask = 1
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
	if workshop.rig:
		workshop.rig.set_paint(Color(panel.COLORS[p[12]]),workshop.original)
	else:
		car.set_paint(Color(panel.COLORS[p[12]]))
	motion.traffic.quality = p[9]
	motion.density = p[1]*.25
	sound.volume_db = linear_to_db(maxf(.00001,p[3]*.25))
	hour = [14.,16.8,21.,15.][p[4]]
	world.set_hour(14 if panel.menu else hour)

func change_mode():
	panel.release_inputs()
	camera.environment = garage.studio if panel.menu else null
	garage.visible = panel.menu
	instruments.visible = not workshop.rig
	world.visible = not panel.menu
	motion.traffic.visible = not panel.menu
	sound.stream_paused = panel.menu
	steering = 0
	tilt = 0
	glance = Vector2.ZERO
	look = Vector2.ZERO
	chase_yaw = 0.
	rush = 0.
	motion.reset()
	configure()
	if panel.menu:
		car.transform = Transform3D.IDENTITY
		car.drive(0,0,false,0)
	else:
		world.update_world(motion.distance)
		place_car()

func switch_camera():
	look = Vector2.ZERO
	mode = (mode+1)%3
	glance = Vector2.ZERO

func pan(offset: Vector2):
	if panel.menu and not panel.inside:
		orbit -= offset.x*.007
	else:
		if not panel.menu and mode==0:
			glance.x = wrapf(glance.x-offset.x*.005,-PI,PI)
		else:
			glance.x = clampf(glance.x-offset.x*.005,-2.,2.)
		glance.y = clampf(glance.y-offset.y*.004,-.55,.55)

func held(action: String, key: Key) -> float:
	return float(action in panel.fingers.values() or Input.is_key_pressed(key))

func place_car():
	var base := Transform3D(Basis.IDENTITY,Vector3(motion.x,world.height(motion.distance),-motion.distance))
	car.transform = base * Transform3D(Basis.from_euler(Vector3(motion.pitch,motion.yaw,motion.roll)),Vector3.UP*.012)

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
		# Ignore small sensor offsets while the tablet is held level.
		target += signf(tilt)*maxf(0.,absf(tilt)-.025)*2.7
	steering = move_toward(steering,clampf(target,-1,1),dt*3.5)
	motion.step(dt,gas,brake,steering,world)
	world.update_world(motion.distance)
	place_car()
	if workshop.rig:
		workshop.rig.drive(motion.speed,motion.angle,brake>0,dt,night_drive())
	else:
		car.drive(motion.speed,steering,brake>0,dt)

func night_drive() -> bool:
	return not panel.menu and (hour > 17.45 or hour < 6.5)

func _process(dt):
	if not panel.menu:
		panel.queue_redraw()
	var night := night_drive()
	car.set_night(night and not workshop.rig)
	if workshop.rig and panel.menu:
		workshop.rig.drive(0,0,false,0,false)
	motion.traffic.night = night
	var inside: bool = panel.inside if panel.menu else mode==1
	camera.h_offset = 0.
	camera.near = .022 if inside else (.05 if mode==2 and not panel.menu else .08)
	if workshop.rig: workshop.rig.set_cabin_view(inside)
	if panel.menu and not inside:
		orbit += minf(dt,.05)*.085
		camera.fov = 38
		var scale_factor: float = motion.length/4.976
		var radius := zoom*scale_factor
		if panel.choosing_car:
			radius = maxf(radius,8.35*scale_factor)
			camera.h_offset = radius*tan(deg_to_rad(19.))*423./panel.size.y
		camera.position = Vector3(sin(orbit)*radius,(1.43+.2*sin(orbit*2))*scale_factor,cos(orbit)*radius)
		camera.look_at(Vector3(0,.63*scale_factor,0))
	else:
		if panel.prefs[4] == 3 and not panel.menu:
			hour = fmod(hour+dt*.04,24.)
			world.set_hour(hour)
		camera.fov = 50+10*panel.prefs[5]
		var view := 1 if inside else mode
		if not panel.menu and not "look" in panel.fingers.values():
			glance *= exp(-dt*5.5)
		var weight := 1.-exp(-dt*14.)
		look.x = wrapf(lerp_angle(look.x,glance.x,weight),-PI,PI)
		look.y = lerpf(look.y,glance.y,weight)
		if view!=0:
			var eye: Vector3 = workshop.spec.get("eye",Vector3(-.39,1.22,.03))
			camera.position = eye+Vector3.UP*.055*(panel.prefs[6]-1) if inside else workshop.spec.get("hood",Vector3(0,1.135,-1.185))
			camera.rotation = Vector3(look.y-(.08 if inside else .07),look.x,0)
		if not panel.menu:
			# Damp the rig relative to the chassis so no world-position lag
			# accumulates at 300 km/h. Driver and hood stay rigidly mounted.
			chase_yaw = lerpf(chase_yaw,motion.yaw,1.-exp(-dt*9.))
			rush = lerpf(rush,smoothstep(12.,78.,motion.speed),1.-exp(-dt*3.))
			if view == 0:
				chase_view()
			sound.update_sound(motion.rpm,gas,motion.speed,inside)
	if inside:
		if workshop.rig: workshop.rig.update_display(motion)
		else: instruments.update_dash(motion,steering)
	mirrors.refresh(inside,panel.prefs[0])


func chase_view():
	# Rotate the arm AND the view around the car. Use road grade rather
	# than body pitch to keep the camera above ground under hard braking.
	var yaw := chase_yaw + look.x
	var elevation := clampf(.288 - .026*rush - look.y,.148,.82)
	var radius := 6.95 - .32*rush + 1.65*smoothstep(.27,.75,elevation)
	radius += .65*(motion.length-4.976)
	var viewport_size := get_viewport().get_visible_rect().size
	var aspect := viewport_size.x/maxf(viewport_size.y,1.)
	# Keep room for a broadside view on narrower tablets.
	radius *= maxf(1.,1.4/maxf(aspect,1.))
	var arm := Vector3(sin(yaw),0,cos(yaw))*radius*cos(elevation)
	var focus := Vector3(0,.77*motion.length/4.976,0)
	var grade: float = world.height(motion.distance-arm.z)-world.height(motion.distance)
	arm.y = radius*sin(elevation) + grade
	# The camera is a child of the player. Apply the inverse once, including
	# roll, so the viewing direction and orbit always share the same pivot.
	var local: Basis = car.basis.inverse()
	camera.position = local*(focus+arm)
	camera.fov += 5.*rush
	# Keep the rear bumper visible at the narrowest FOV and high elevations.
	var offset := lerpf(.10,.19,smoothstep(50.,62.,camera.fov))
	offset *= 1.-smoothstep(.26,.55,elevation)
	var framing := atan(offset*tan(deg_to_rad(camera.fov)*.5))
	camera.basis = local*Basis.looking_at(-arm,Vector3.UP)*Basis(Vector3.RIGHT,framing)


func _notification(what):
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and is_node_ready():
		panel.release_inputs()
		gas = 0.
		steering = 0.
		sound.stream_paused = true
	elif what == NOTIFICATION_APPLICATION_FOCUS_IN and is_node_ready():
		sound.stream_paused = panel.menu
