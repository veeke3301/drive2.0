extends Node
const Road := preload("road.gd")

signal impact(relative_speed: float, side: float)

# SI units, positive lateral velocity and steering point to the right.
var mass := 1895.0
var wheelbase := 2.982
var radius := 0.348
var gears: Array = [5.0, 3.2, 2.143, 1.72, 1.314, 1.0, 0.822, 0.64]
const TRAFFIC = preload("traffic.gd")

var speed := 0.0
var rpm := 800.0
var gear := 1
var distance := 400.0
var x := Road.CENTER
var yaw := 0.0
var roll := 0.0
var pitch := 0.0
var abs_enabled := true
var esc_enabled := true
var density := 0.45
var slip := 0.0
var traffic := TRAFFIC.new()
var lateral := 0.0
var turn_rate := 0.0
var shift_time := 0.0
var angle := 0.0
var acceleration := 0.0
var dive := 0.0
var dive_rate := 0.0
var roll_rate := 0.0

var vehicle_id := "m5_2020"
var length := 4.976
var width := 1.91
var torque_peak := 750.
var power_kw := 460.
var final_drive := 3.15
var rwd := false
var inertia := 3400.

func set_profile(id: String):
	var p: Dictionary = preload("vehicle_profiles.gd").DATA[id]
	vehicle_id = id
	length = p.get("length",4.976)
	width = p.get("width",1.91)
	mass = p.get("mass",1895.)
	wheelbase = p.get("base",2.982)
	radius = p.get("radius",.348)
	gears = p.get("gears",[5.,3.2,2.143,1.72,1.314,1.,.822,.64])
	final_drive = p.get("final",3.15)
	rwd = p.get("rwd",false)
	torque_peak = p.get("nm",750.)
	power_kw = p.get("kw",460.)
	inertia = 3400.*mass/1895.*pow(wheelbase/2.982,2)
	reset()

func _ready() -> void:
	add_child(traffic)

func reset() -> void:
	distance = 400.0
	x = Road.CENTER
	speed = 0.0
	gear = 1
	rpm = 800.0
	yaw = 0.0
	pitch = 0.0
	roll = 0.0
	lateral = 0.0
	turn_rate = 0.0
	shift_time = 0.0
	angle = 0.0
	acceleration = 0.0
	dive = 0.0
	dive_rate = 0.0
	roll_rate = 0.0
	slip = 0.0
	traffic.reset()

func drivetrain(dt: float, gas: float) -> float:
	var wheel_rpm := speed * 60.0 / (TAU * radius)
	var ratio: float = gears[gear - 1] * final_drive
	var engine := wheel_rpm * ratio
	shift_time = maxf(0.0, shift_time - dt)
	if shift_time == 0.0:
		var old := gear
		if gear < gears.size() and engine > 2900.0 + gas * 3870.0:
			gear += 1
		elif gear > 1 and engine < 1200.0 + gas * 2600.0:
			gear -= 1
		if gear != old:
			shift_time = 0.17
			ratio = gears[gear - 1] * final_drive
			engine = wheel_rpm * ratio
	rpm = move_toward(rpm, clampf(maxf(800.0 + gas * 2200.0, engine), 800.0, 7200.0), dt * 20000)
	# Profile-specific torque plateau with a power cap.
	var torque := minf(torque_peak, power_kw * 1000.0 * 60.0 / (TAU * rpm))
	torque *= clampf(0.42 + rpm / 3000.0, 0.0, 1.0)
	var cut := 0.3 if shift_time > 0.07 else 1.0
	return torque * gas * ratio * 0.88 * cut / radius

func step(delta: float, gas: float, brake: float, steer: float, world) -> void:
	# Keep relative displacement below one car length on a delayed frame.
	var slices := maxi(1, ceili(delta * 30.0))
	for i in slices:
		advance(delta / slices, gas, brake, steer, world)

func advance(delta: float, gas: float, brake: float, steer: float, world) -> void:
	var before := Vector2(x, distance)
	var slope := (float(world.height(distance + 1.5)) - float(world.height(distance - 1.5))) / 3.0
	var steps := maxi(1, ceili(delta * 120.0))
	for i in steps:
		integrate(delta / steps, gas, brake, steer, slope)
	pitch = atan(slope) + dive
	traffic.update(delta, self, world, before)

func integrate(dt: float, gas: float, brake: float, steer: float, slope: float) -> void:
	var asphalt := absf(x) <= Road.PAVEMENT
	var mu := 1.10 if asphalt else 0.51
	var gravity := 9.81
	var drive := drivetrain(dt, gas)
	var resistance := 0.5 * 1.2 * 0.76 * speed * speed
	resistance += mass * (gravity * slope + (0.13 if asphalt else 1.8))
	var front := clampf(0.55 - acceleration * 0.54 / (gravity * wheelbase), 0.32, 0.78)
	var stopping := 1.23 * mass * gravity * brake
	var locked := not abs_enabled and stopping > mass * gravity * mu
	if locked:
		mu *= 0.76
	# AWD transfer clutch redistributes torque according to dynamic axle loads.
	var split := 0. if rwd else clampf(front, 0.32, 0.5)
	var limit := mass * mu * gravity
	var bias := front if abs_enabled else 0.66
	var fx1 := clampf(drive * split - stopping * bias, -limit * front, limit * front)
	var fx2 := clampf(drive * (1.0 - split) - stopping * (1.0 - bias), -limit * (1.0 - front), limit * (1.0 - front))
	# Under power a saturated rear axle had zero lateral grip. With ESC,
	# reserve part of the rear friction circle for directional control.
	if rwd and esc_enabled and fx2 > 0.:
		fx2 = minf(fx2,.96*limit*(1.-front))
	slip = maxf(0.0, (drive - limit) / limit) if not locked else 1.0
	acceleration = (fx1 + fx2 - resistance) / mass
	speed = clampf(speed + dt * acceleration, 0.0, 85.0)
	var lock := 0.53 / (1.0 + speed * speed / 82.0)
	var assist := clampf(yaw * 0.7, -lock, lock) * (1.0 - absf(steer)) if esc_enabled else 0.0
	angle = lerpf(angle, steer * lock + assist, 1.0 - exp(-10.0 * dt))
	# Bicycle model, friction circles at each axle.
	var a := wheelbase * 0.45
	var b := wheelbase - a
	var v := maxf(speed, 5.0)
	var alpha := angle - atan((lateral + a * turn_rate) / v)
	var beta := -atan((lateral - b * turn_rate) / v)
	var capacity1 := sqrt(maxf(0, pow(limit * front, 2) - fx1 * fx1))
	var capacity2 := sqrt(maxf(0, pow(limit * (1.0 - front), 2) - fx2 * fx2))
	var fy1 := clampf(115000 * alpha, -capacity1, capacity1)
	var fy2 := clampf(128000 * beta, -capacity2, capacity2)
	var ay := (fy1 + fy2) / mass
	lateral += dt * (ay - speed * turn_rate)
	turn_rate += dt * (fy1 * a - fy2 * b) / inertia
	if esc_enabled:
		turn_rate = lerpf(turn_rate, clampf(speed * angle / wheelbase, -mu * gravity / v, mu * gravity / v), 3.5 * dt)
		lateral *= exp(-3.0 * dt)
	if speed < 5.0:
		turn_rate = speed * tan(angle) / wheelbase
		lateral = b * turn_rate
	yaw = clampf(yaw - turn_rate * dt, -1.32, 1.32)
	distance += dt * (speed * cos(yaw) + lateral * sin(yaw))
	x += dt * (lateral * cos(yaw) - speed * sin(yaw))
	if absf(x) > Road.LIMIT:
		x = signf(x) * Road.LIMIT
		yaw = 0.0
		lateral = 0.0
		turn_rate = 0.0
		speed *= exp(-dt * 1.2)
	if distance >= 100000.0:
		distance = 100000.0
		speed = 0.0
	roll_rate += dt * (120.0 * (ay * 0.006 - roll) - 14.0 * roll_rate)
	roll += dt * roll_rate
	dive_rate += dt * (140.0 * ((acceleration * 0.004 if speed > 0 else 0.0) - dive) - 17.0 * dive_rate)
	dive += dt * dive_rate
