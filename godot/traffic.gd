extends Node3D
const Road := preload("road.gd")

const PAINT := ["465967", "ab4032", "d5d4cb", "202330", "84898d", "25483f", "692b41", "b6a48c", "284a78", "303337", "c6cacf", "80462e", "496e78"]
const COUNT := 36
var interior: Mesh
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
# F90 shell dimensions in metres (excluding side mirrors).
const LENGTH := 4.976
const WIDTH := 1.91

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
	var near_detail := false
	var acceleration := 2.0
	var retry := 0.0
	var blinker := 0.0
	var contact := false
	var headway := 1.4
	var dir := 1.0

var pool: Array[Driver] = []
var rng := RandomNumberGenerator.new()
var initial := true

func reset():
	initial = true
	for car in pool:
		car.retry = 0.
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
	var radius := 22. + quality*9.
	var close := distance < radius + (6. if car.near_detail else 0.)
	if car.near_detail != close:
		car.near_detail = close
		car.body.near_detail(close,interior)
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

func spawn(car: Driver, player, index: int, count: int):
	# A double yellow centreline rules out changing into the opposing lane.
	# Stagger both streams and spread out the initial cars at lower densities.
	car.dir = 1. if index%2 == 0 else -1.
	car.lane = car.dir*Road.CENTER
	car.x = car.lane
	for attempt in 6:
		if initial and attempt == 0:
			var slot := floori(index*.5)
			var spacing := 760./maxf(1.,ceilf(count*.5)-1.)
			car.d = player.distance + 63. + slot*spacing + rng.randf_range(-4.,4.) + (index%2)*18.
		elif car.dir>0 and (player.speed<20. or rng.randf()<.2):
			car.d = player.distance - rng.randf_range(250.,350.)
		else:
			car.d = player.distance + rng.randf_range(545.,870.)
		if car.d > 5 and car.d < 99995 and clear_lane(car, car.lane, player, 35.):
			var pace := rng.randf()
			car.cruise = 19. + pace*14.
			car.headway = lerpf(1.95,1.08,pace)
			car.acceleration = lerpf(1.55,3.25,pace)
			car.body.set_paint(Color(PAINT[rng.randi_range(0,PAINT.size()-1)]))
			car.contact = false
			car.v = car.cruise
			car.retry = 0.
			car.elapsed = 0.0
			car.body.show()
			return
	car.retry = rng.randf_range(.32,.68)

func update(dt: float, player, world, player_start: Vector2):
	if initial:
		rng.seed = 870
	var count := roundi(COUNT * clampf(player.density, 0.0, 1.0))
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
			car.retry -= dt
			if car.retry > 0.:
				continue
			spawn(car, player, i, count)
			if not car.body.visible:
				continue
		var gap := INF
		var ahead := 0.0
		if minf(absf(car.lane - player.x), absf(car.x - player.x)) < 2.1 and (player.distance - car.d) * car.dir > 0:
			gap = absf(player.distance - car.d)
			ahead = player.speed * car.dir
		for other in pool:
			if other == car or not other.body.visible or minf(absf(other.x - car.lane), absf(other.x - car.x)) > 2.1:
				continue
			var diff := (other.d - car.d) * car.dir
			if diff > 0 and diff < gap:
				gap = diff
				ahead = other.v
		var target := car.cruise
		# Begin braking before a stopped queue enters the following distance.
		var stopping := maxf(0, (car.v * car.v - ahead * ahead) / 12.)
		if gap < maxf(car.v * 2, stopping) + 9:
			target = clampf(ahead + (gap - car.v * car.headway - 7) * 0.55, 0, target)
			target = minf(target, sqrt(maxf(0, ahead * ahead + 12. * (gap - 7.))))
		var braking := target < car.v - 0.5
		car.v = move_toward(car.v, target, dt * (car.acceleration if target > car.v else 8.))
		# Give an encroaching player space inside the lane. Do not invent
		# an overtaking lane on the sand or cross the solid yellow lines.
		var to_player: float = (player.distance-car.d)*car.dir
		var encroach := 1.-smoothstep(1.6,3.25,absf(car.lane-player.x))
		var yield_width := .59*encroach*smoothstep(0.,6.,to_player)*(1.-smoothstep(16.,75.,to_player))
		var offset := car.lane + yield_width*car.dir - car.x
		var vx := signf(offset)*minf(1.95,absf(offset)*1.8)*minf(1.,car.v / 6.)
		var start := Vector2(car.x, car.d) - player_start
		car.x += vx * dt
		car.d += car.v * dt * car.dir
		var heading := atan2(-vx, maxf(0.01, car.v) * car.dir)
		resolve_contact(car, player, heading, vx, start)
		var ground := float(world.height(car.d))
		var slope := float(world.height(car.d + 1)) - ground
		var road := Transform3D(Basis.IDENTITY, Vector3(car.x, ground, -car.d))
		car.body.transform = road * Transform3D(Basis.from_euler(Vector3(atan(slope * car.dir), heading, 0)), Vector3.ZERO)
		var separation := absf(car.d - player.distance)
		update_detail(car, separation)
		# Keep position and AI at the physics rate. Throttle distant wheel animation.
		car.elapsed += dt
		if separation < 35.0 + quality * 15.0 or car.elapsed >= 0.12:
			car.blinker = fposmod(car.blinker+car.elapsed,.78) if absf(offset)>.18 else 0.
			var blink := car.blinker>0. and car.blinker<.39
			car.body.indicate(signf(offset)*car.dir if blink else 0.)
			car.body.drive(car.v, clampf(vx * car.dir * 0.15, -1.0, 1.0), braking, car.elapsed)
			car.elapsed = 0.0
	initial = false

# Swept separating axes in (road x, distance). Use the heading of each
# rendered body for this substep. This also distinguishes a bumper hit from
# a sideswipe when a slow frame ends deep inside the other car.
func resolve_contact(car: Driver, player, heading := 0., vx := 0., start := Vector2.INF):
	var delta := Vector2(car.x - player.x, car.d - player.distance)
	if not start.is_finite(): start = delta
	if (minf(absf(start.y),absf(delta.y)) > 6. and start.y*delta.y > 0.) or (
			minf(absf(start.x),absf(delta.x)) > 6. and start.x*delta.x > 0.):
		car.contact = false
		return
	var right := Vector2.from_angle(player.yaw)
	var forward := Vector2(-right.y,right.x)
	var ai_right := Vector2.from_angle(heading)
	var ai_forward := Vector2(-ai_right.y,ai_right.x)
	var entry := -INF
	var exit := INF
	var depth := INF
	var normal := Vector2.ZERO
	var hit_axis := Vector2.ZERO
	var hit_radius := 0.
	for axis: Vector2 in [right,forward,ai_right,ai_forward]:
		var radius: float = .5 * (player.width*absf(axis.dot(right)) + player.length*absf(axis.dot(forward))
			+ WIDTH*absf(axis.dot(ai_right)) + LENGTH*absf(axis.dot(ai_forward)))
		var origin := start.dot(axis)
		var end := delta.dot(axis)
		var travel := end-origin
		var overlap := radius-absf(end)
		if overlap < -.15: car.contact = false
		if absf(travel) < .000001:
			if overlap <= 0.: return
		else:
			var near := (-signf(travel)*radius-origin)/travel
			if near > entry:
				entry = near
				hit_axis = -signf(travel)*axis
				hit_radius = radius
			exit = minf(exit,(signf(travel)*radius-origin)/travel)
		if overlap < depth:
			depth = overlap
			normal = axis if end >= 0. else -axis
	if entry > 1. or exit <= maxf(0.,entry): return
	if entry >= 0.:
		normal = hit_axis
		depth = hit_radius-delta.dot(normal)
	elif depth <= 0.:
		return

	# Keep the driver's road distance continuous. Transfer any separation
	# prevented by the shoulder limit to the other body.
	var correction := normal*(depth+.01)
	var old_x: float = player.x
	player.x = clampf(old_x-correction.x,-Road.LIMIT,Road.LIMIT)
	car.x += correction.x + (player.x-old_x)
	car.d += correction.y
	var velocity: Vector2 = forward*player.speed + right*player.lateral
	var closing := (velocity-Vector2(vx,car.v*car.dir)).dot(normal)
	if closing <= 0.: return
	if not car.contact:
		player.impact.emit(closing,signf(normal.x))
		car.contact = true
	if car.dir < 0. and normal.y > .9:
		player.speed = 0.
		car.v = 0.
		return
	# Traffic follows its lane, so only its longitudinal component is free.
	var inverse_ai := normal.y*normal.y/1895.
	var impulse: float = 1.12*closing/(1./player.mass+inverse_ai)
	velocity -= normal*(impulse/player.mass)
	player.speed = maxf(0.,velocity.dot(forward))
	player.lateral = velocity.dot(right)
	car.v = maxf(0.,car.v+impulse*normal.y*car.dir/1895.)
