extends SceneTree
const Road := preload("res://road.gd")

var car := preload("res://motion.gd").new()
var failures := 0


func height(_d: float) -> float:
	return 0.0

func check(passed: bool, label: String):
	if not passed:
		push_error(label)
		failures += 1

func _initialize():
	run.call_deferred()

func run():
	root.add_child(car)
	car.density = 0.0
	for i in 240:
		car.step(1.0/60, 1, 0, 0, self)
	print("Speed at 4s: ", car.speed * 3.6)
	check(car.speed > 26 and car.speed < 36 and car.gear >= 2, "launch")
	for i in 30:
		car.step(1.0/60, 0, 0, 0.7, self)
	check(car.x > Road.CENTER+.1 and car.yaw < 0, "steering")
	for i in 240:
		car.step(1.0/60, 0, 1, 0, self)
	check(car.speed == 0, "braking")
	car.reset()
	car.density = 0.5
	for i in 600:
		car.step(1.0/60, 0, 0, 0, self)
	check(car.traffic.pool.size() == 18 and car.traffic.pool[0].body.visible, "pool")
	var first = car.traffic.pool[0]
	var second = car.traffic.pool[1]
	check(first.body.get_script() == preload("res://fleet.gd").CARS[0], "registry")
	check(first.meshes.size() > 0 and first.meshes[0].mesh == second.meshes[0].mesh, "shared geometry")
	check(first.body.tint != second.body.tint, "paint variation")
	car.traffic.quality = 0
	car.traffic.night = true
	car.step(1.0/60, 0, 0, 0, self)
	check(first.body.visible and first.detail == 0, "LOD change")
	check(first.body.night and first.body.headlights.is_empty(), "AI night lamps without dynamic lights")
	car.traffic.quality = 4
	car.traffic.night = false
	car.step(1.0/60, 0, 0, 0, self)
	check(first.detail == 4 and first.body.visible and not first.body.night, "return to highway")
	car.density = 1.0
	car.step(1.0/60, 0, 0, 0, self)
	check(car.traffic.pool.size() == 36 and first == car.traffic.pool[0], "full density and reuse")
	for vehicle in car.traffic.pool:
		if vehicle.body.visible:
			check(is_equal_approx(vehicle.lane,vehicle.dir*Road.CENTER), "directional lane centre")
	car.density = 1.0/36.
	first.lane = car.x
	first.x = car.x
	first.d = car.distance + 7.
	first.dir = 1.
	first.v = 16.
	first.cruise = 16.
	car.speed = 75.
	car.step(.12, 0, 0, 0, self)
	check(first.d - car.distance >= 4.97 and first.v > car.speed, "delayed frame rear collision")
	check(first.x == car.x, "no lateral teleport")
	first.d = car.distance - 4.9
	first.v = 31.
	car.speed = 10.
	car.step(1./60, 0, 0, 0, self)
	check(car.speed > 10 and first.v < car.speed, "rear impact momentum")
	first.d = car.distance + 8.
	first.v = 36.
	first.dir = -1.
	car.speed = 75.
	car.step(.12, 0, 0, 0, self)
	check(car.speed == 0 and first.d > car.distance, "oncoming collision")
	first.x = car.x + 1.8
	first.d = car.distance
	car.traffic.resolve_contact(first, car)
	check(first.x - car.x >= 1.91, "side separation")
	car.reset()
	car.density = 1.
	var samples := []
	for frame in 660:
		var start := Time.get_ticks_usec()
		car.step(1./60.,1.,0.,.13*sin(frame*.018),self)
		if frame >= 60:
			samples.append(Time.get_ticks_usec()-start)
		check(is_finite(car.distance) and is_finite(car.speed),"finite player state")
	for driver in car.traffic.pool:
		check(driver.body.transform.is_finite(),"finite traffic transform")
	samples.sort()
	print("motion CPU 36 cars, 600 steps p50/p95 us ",samples[300]," ",samples[570])
	car.density = 0
	car.step(1.0/60, 0, 0, 0, self)
	for vehicle in car.traffic.pool:
		check(not vehicle.body.visible, "traffic off")
	for id in preload("res://vehicle_profiles.gd").IDS:
		car.set_profile(id)
		for frame in 300:
			car.step(1./60.,1.,0.,0.,self)
		check(car.speed>12 and car.gear<=car.gears.size(),"gearing "+id)
		first.x = car.x
		first.d = car.distance + (car.length+4.976)*.5-.02
		first.dir = -1.
		first.v = 20.
		car.traffic.resolve_contact(first,car)
		check(car.speed==0 and first.v==0,"nose "+id)
		first.d = car.distance
		first.x = car.x + (car.width+1.91)*.5-.02
		car.traffic.resolve_contact(first,car)
		check(first.x-car.x >= (car.width+1.91)*.5,"flank "+id)
	print("Driving checks failed: ", failures)
	quit(failures)
