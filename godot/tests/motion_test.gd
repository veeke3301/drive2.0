extends SceneTree

var car := preload("res://motion.gd").new()
var failures := 0

class SideRoad:
	extends RefCounted

	func height(_d: float) -> float:
		return 2.0

	func transform_at(x: float, d: float) -> Transform3D:
		return Transform3D(Basis(Vector3.UP, PI/2), Vector3(-d, 2.0, -x))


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
	check(car.x > 5.5 and car.yaw < 0, "steering")
	for i in 240:
		car.step(1.0/60, 0, 1, 0, self)
	check(car.speed == 0, "braking")
	car.reset()
	car.density = 0.5
	for i in 600:
		car.step(1.0/60, 0, 0, 0, self)
	check(car.traffic.pool.size() == 15 and car.traffic.pool[0].body.visible, "pool")
	var first = car.traffic.pool[0]
	var second = car.traffic.pool[1]
	check(first.body.get_script() == preload("res://fleet.gd").CARS[0], "registry")
	check(first.meshes.size() > 0 and first.meshes[0].mesh == second.meshes[0].mesh, "shared geometry")
	check(first.body.tint != second.body.tint, "paint variation")
	car.traffic.quality = 0
	car.traffic.night = true
	var route := SideRoad.new()
	car.x = 1.8
	car.step(1.0/60, 0, 0, 0, route)
	check(first.body.visible and first.detail == 0, "route and quality switch")
	check(first.body.night and first.body.headlights.is_empty(), "AI night lamps without dynamic lights")
	for vehicle in car.traffic.pool:
		if vehicle.body.visible:
			check(is_equal_approx(absf(vehicle.lane), 1.8), "two-lane placement")
			check(vehicle.body.position.is_equal_approx(Vector3(-vehicle.d, 2, -vehicle.x)), "road transform")
	car.traffic.quality = 4
	car.traffic.night = false
	car.step(1.0/60, 0, 0, 0, self)
	check(first.detail == 4 and first.body.visible and not first.body.night, "return to highway")
	car.density = 1.0
	car.step(1.0/60, 0, 0, 0, self)
	check(car.traffic.pool.size() == 30 and first == car.traffic.pool[0], "full density and reuse")
	for vehicle in car.traffic.pool:
		if vehicle.body.visible:
			check(absf(vehicle.lane) <= 9.01, "highway lane bounds")
	car.density = 0
	car.step(1.0/60, 0, 0, 0, self)
	for vehicle in car.traffic.pool:
		check(not vehicle.body.visible, "traffic off")
	print("Driving checks failed: ", failures)
	quit(failures)
