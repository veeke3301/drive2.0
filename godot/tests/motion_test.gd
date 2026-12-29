extends SceneTree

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
	check(car.x > 5.5 and car.yaw < 0, "steering")
	for i in 240:
		car.step(1.0/60, 0, 1, 0, self)
	check(car.speed == 0, "braking")
	car.reset()
	car.density = 0.5
	for i in 600:
		car.step(1.0/60, 0, 0, 0, self)
	check(car.traffic.pool.size() == 15 and car.traffic.pool[0].body.visible, "pool")
	car.density = 0
	car.step(1.0/60, 0, 0, 0, self)
	for vehicle in car.traffic.pool:
		check(not vehicle.body.visible, "traffic off")
	print("Driving checks failed: ", failures)
	quit(failures)
