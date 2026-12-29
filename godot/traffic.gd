extends Node3D

const PAINT := ["465967", "ab4032", "d5d4cb", "202330", "84898d"]
const COUNT := 30

class Driver:
	var body := MeshInstance3D.new()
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
	var paint := Color(PAINT[index % PAINT.size()])
	var mesh := SurfaceTool.new()
	mesh.begin(Mesh.PRIMITIVE_TRIANGLES)
	var roof := 1.35 + (index % 3) * 0.16
	var tail := 0.7 + (index % 3) * 0.45
	var rings := [[0.15, 0.81, -2.15, 2.15], [0.53, 0.94, -2.3, 2.32],
		[0.87, 0.89, -2.18, 2.18], [0.95, 0.87, -1.27, 1.98],
		[roof - 0.05, 0.74, -0.51, tail], [roof, 0.67, -0.39, tail - 0.09]]
	var prev := PackedVector3Array()
	for i in rings.size():
		var r: Array = rings[i]
		var w: float = r[1]
		var h: float = r[0]
		var ring := PackedVector3Array([Vector3(-w,h,r[2]), Vector3(w,h,r[2]), Vector3(w,h,r[3]), Vector3(-w,h,r[3])])
		if i > 0:
			mesh.set_color(Color("202d35") if i == 4 else paint)
			for j in 4:
				var k := (j + 1) % 4
				quad(mesh, prev[j], prev[k], ring[k], ring[j])
		prev = ring
	quad(mesh, prev[0], prev[1], prev[2], prev[3])
	for side in [-1.0, 1.0]:
		for end in [-1.0, 1.0]:
			mesh.set_color(Color("ce221d") if end > 0 else Color("fff7d9"))
			var center := Vector3(side * 0.59, 0.65, end * 2.30)
			var dx := Vector3.RIGHT * 0.24
			var dy := Vector3.UP * 0.08
			quad(mesh, center-dx-dy, center+dx-dy, center+dx+dy, center-dx+dy)
			var tire := CylinderMesh.new()
			tire.top_radius = 0.34
			tire.bottom_radius = 0.34
			tire.height = 0.24
			tire.radial_segments = 12
			tire.rings = 0
			var t := Transform3D(Basis(Vector3.FORWARD, PI / 2), Vector3(side * 0.84, 0.34, end * 1.46))
			mesh.set_color(Color("151617"))
			for vertex in tire.get_faces():
				mesh.add_vertex(t * vertex)
	mesh.generate_normals()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.metallic = 0.38
	mat.roughness = 0.32
	mesh.set_material(mat)
	car.body.mesh = mesh.commit()
	add_child(car.body)
	car.body.hide()
	return car

func quad(mesh: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3):
	for p in [a,b,c,a,c,d]:
		mesh.add_vertex(p)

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
		car.lane = car.dir * (1.8 + 3.6 * rng.randi_range(0, 2))
		car.x = car.lane
		car.d = player.distance + rng.randf_range(70 if initial else 520, 800)
		if car.dir > 0 and rng.randf() < 0.22:
			car.d = player.distance - rng.randf_range(180, 350)
		if car.d > 5 and car.d < 99995 and clear_lane(car, car.lane, player, 55):
			car.cruise = rng.randf_range(18, 38)
			car.v = car.cruise
			car.cooldown = 0
			car.body.show()
			return

func update(dt: float, player, world):
	if initial:
		rng.seed = 870
	var count := roundi(COUNT * player.density)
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
			if car.cooldown <= 0 and target < car.cruise - 2:
				for offset in [-3.6, 3.6]:
					var lane: float = car.lane + offset * car.dir
					if lane * car.dir > 0 and absf(lane) < 9.1 and clear_lane(car, lane, player, 50):
						car.lane = lane
						car.cooldown = 7
						break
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
		car.body.position = Vector3(car.x, world.height(car.d), -car.d)
		var slope := float(world.height(car.d + 1)) - car.body.position.y
		car.body.rotation = Vector3(atan(slope * car.dir), atan2(-vx, car.v * car.dir), 0)
	initial = false
