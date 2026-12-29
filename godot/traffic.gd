extends Node3D

const PAINT := ["465967", "ab4032", "d5d4cb", "202330", "84898d"]
const COUNT := 30
const FLEET := preload("res://fleet.gd")
const DETAIL := [0.1, 0.22, 0.4, 0.7, 1.0]
const SHADOW_RANGE := [0.0, 40.0, 68.0, 100.0, 165.0]
var quality := 2:
	set(value):
		quality = clampi(value, 0, 4)
var night := false:
	set(value):
		if night != value:
			night = value
			for driver in pool:
				driver.body.set_night(night)
var two_lane := false

class Driver:
	var body
	var meshes: Array[Node] = []
	var casters: Array[Node] = []
	var detail := -1
	var casts := false
	var elapsed := 0.0
	var x := 0.0
	var lane := 0.0
	var d := 0.0
	var v := 0.0
	var cruise := 0.0
	var cooldown := 0.0
	var dir := 1.0

var pool: Array[Driver] = []
var rng := RandomNumberGenerator.new()
var initial := true

func reset():
	initial = true
	for car in pool:
		car.body.hide()

func create_car(index: int) -> Driver:
	var car := Driver.new()
	car.body = FLEET.CARS[index % FLEET.CARS.size()].new()
	car.body.traffic = true
	car.body.tint = Color(PAINT[index % PAINT.size()])
	add_child(car.body)
	car.body.set_night(night)
	car.meshes = car.body.find_children("*", "MeshInstance3D", true, false)
	for mesh in car.meshes:
		if mesh.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_ON:
			car.casters.append(mesh)
	car.body.hide()
	return car

func update_detail(car: Driver, distance: float):
	# The GLB importer generates mesh LODs shared by all instances.
	var casts: bool = distance < SHADOW_RANGE[quality]
	if car.detail == quality and car.casts == casts:
		return
	car.detail = quality
	car.casts = casts
	for mesh in car.meshes:
		mesh.lod_bias = DETAIL[quality]
	for mesh in car.casters:
		mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if casts else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func clear_lane(car: Driver, lane: float, player, space: float) -> bool:
	if absf(player.x - lane) < 2.4 and absf(player.distance - car.d) < space:
		return false
	for other in pool:
		if other != car and other.body.visible and absf(other.d - car.d) < space:
			if minf(absf(other.lane - lane), absf(other.x - lane)) < 2.4:
				return false
	return true

func spawn(car: Driver, player):
	for attempt in 12:
		car.dir = 1.0 if rng.randf() > 0.4 else -1.0
		car.lane = car.dir * (1.8 if two_lane else 1.8 + 3.6 * rng.randi_range(0, 2))
		car.x = car.lane
		car.d = player.distance + rng.randf_range(70 if initial else 520, 800)
		if car.dir > 0 and rng.randf() < 0.22:
			car.d = player.distance - rng.randf_range(180, 350)
		if car.d > 5 and car.d < 99995 and clear_lane(car, car.lane, player, 55):
			car.cruise = rng.randf_range(11, 20) if two_lane else rng.randf_range(18, 38)
			car.v = car.cruise
			car.cooldown = 0
			car.elapsed = 0.0
			car.body.show()
			return

func update(dt: float, player, world):
	var narrow: bool = world.has_method("transform_at") or ("classic" in world and world.classic)
	if two_lane != narrow:
		two_lane = narrow
		reset()
	if initial:
		rng.seed = 870
	var count := roundi((10 if two_lane else COUNT) * clampf(player.density, 0.0, 1.0))
	while pool.size() < count:
		pool.append(create_car(pool.size()))
	for i in pool.size():
		var car := pool[i]
		if i >= count:
			car.body.hide()
			continue
		if car.d < player.distance - 360 or car.d > player.distance + 900 or car.d < 0 or car.d > 100000:
			car.body.hide()
		if not car.body.visible:
			spawn(car, player)
			if not car.body.visible:
				continue
		var gap := INF
		var ahead := 0.0
		if absf(car.lane - player.x) < 2.1 and (player.distance - car.d) * car.dir > 0:
			gap = absf(player.distance - car.d)
			ahead = player.speed * car.dir
		for other in pool:
			if other == car or not other.body.visible or absf(other.x - car.lane) > 2.1:
				continue
			var diff := (other.d - car.d) * car.dir
			if diff > 0 and diff < gap:
				gap = diff
				ahead = other.v
		car.cooldown -= dt
		var target := car.cruise
		if gap < car.v * 2 + 9:
			target = clampf(ahead + (gap - car.v * 1.4 - 7) * 0.55, 0, target)
			if not two_lane and car.cooldown <= 0 and target < car.cruise - 2:
				for offset in [-3.6, 3.6]:
					var lane: float = car.lane + offset * car.dir
					if lane * car.dir > 0 and absf(lane) < 9.1 and clear_lane(car, lane, player, 50):
						car.lane = lane
						car.cooldown = 7
						break
		var braking := target < car.v - 0.5
		car.v = move_toward(car.v, target, dt * (2 if target > car.v else 8))
		var vx := clampf((car.lane - car.x) * 1.6, -1.8, 1.8)
		car.x += vx * dt
		car.d += car.v * dt * car.dir
		if absf(car.d - player.distance) < 4.65 and absf(car.x - player.x) < 1.86:
			var relative: float = player.speed - car.v * car.dir
			player.impact.emit(absf(relative), signf(car.x - player.x))
			if car.dir > 0:
				player.speed = maxf(0, minf(player.speed, car.v - 1))
				car.v = maxf(car.v, player.speed + 1)
			else:
				player.speed = 0
			car.x = player.x + (1.95 if player.x < car.x else -1.95)
			car.cooldown = 2
		var ground := float(world.height(car.d))
		var slope := float(world.height(car.d + 1)) - ground
		var road := Transform3D(Basis.IDENTITY, Vector3(car.x, ground, -car.d))
		if world.has_method("transform_at"):
			road = world.transform_at(car.x, car.d)
		var heading := atan2(-vx, maxf(0.01, car.v) * car.dir)
		car.body.transform = road * Transform3D(Basis.from_euler(Vector3(atan(slope * car.dir), heading, 0)), Vector3.ZERO)
		var separation := absf(car.d - player.distance)
		update_detail(car, separation)
		# Keep position and AI at the physics rate. Throttle distant wheel animation.
		car.elapsed += dt
		if separation < 35.0 + quality * 15.0 or car.elapsed >= 0.12:
			car.body.drive(car.v, clampf(vx * car.dir * 0.15, -1.0, 1.0), braking, car.elapsed)
			car.elapsed = 0.0
	initial = false
