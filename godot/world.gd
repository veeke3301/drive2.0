extends Node3D
const Road := preload("road.gd")
## Road station increases towards -Z. Adjacent tiles share boundary samples.
const LENGTH := 160
# Keep near-ground spacing tight, relaxing it beyond the outer ridgeline.
var offsets := PackedFloat32Array([shoulder,8.,10.,13.,17.,22.,29.,39.,52.,68.,85.])
var tiles := {}
var sun := DirectionalLight3D.new()
var env := Environment.new()
var sky_mat := ShaderMaterial.new()
var relief := FastNoiseLite.new()
const shoulder := Road.SHOULDER
var ground := ShaderMaterial.new()
var road := ShaderMaterial.new()
var props := {}
var tile := -999
var terrain
var worker := Thread.new()
var pending := -999
var cache := {}

func _exit_tree():
	if worker.is_started():
		worker.wait_to_finish()

func _process(_dt):
	# Prepare one section at a time in the garage, then stay ahead of the car.
	if worker.is_started():
		if worker.is_alive():
			return
		var arrays = worker.wait_to_finish()
		if not tiles.has(pending):
			cache[pending] = arrays
	var center := 2 if tile == -999 else tile
	for index in cache.keys():
		if abs(index-center)>9:
			cache.erase(index)
	for offset in range(0,10):
		for index in [center+offset,center-offset]:
			if not tiles.has(index) and not cache.has(index):
				pending = index
				if worker.start(terrain.section.bind(index*LENGTH)) != OK:
					set_process(false)
				return
	set_process(false)

func _ready() -> void:
	for x in range(96,805,12):
		offsets.append(x)
	for x in range(820,1601,20):
		offsets.append(x)
	road.shader = preload("res://highway.gdshader")
	road.set_shader_parameter("aggregate",preload("res://surfaces/asphalt_02-Diffuse.webp"))
	road.set_shader_parameter("grain_normal",preload("res://surfaces/asphalt_02-nor_gl.webp"))
	road.set_shader_parameter("sand",preload("res://surfaces/stony_dirt_path-Diffuse.webp"))
	ground.shader = road.shader
	for material in [road,ground]:
		material.set_shader_parameter("lane",Road.LANE)
		material.set_shader_parameter("asphalt_edge",Road.PAVEMENT)
		material.set_shader_parameter("shoulder",shoulder)
	ground.set_shader_parameter("desert",true)
	ground.set_shader_parameter("aggregate",preload("res://surfaces/stony_dirt_path-Diffuse.webp"))
	ground.set_shader_parameter("grain_normal",preload("res://surfaces/stony_dirt_path-nor_gl.webp"))
	relief.frequency = .004
	relief.fractal_octaves = 3
	relief.fractal_gain = .36
	relief.seed = 83721
	terrain = preload("terrain.gd").new(relief,offsets,shoulder)
	var sky_noise := FastNoiseLite.new()
	sky_noise.seed = 4207
	sky_noise.frequency = .028
	sky_noise.fractal_octaves = 5
	var cloud_map := sky_noise.get_seamless_image(256,256,false,false,.15)
	cloud_map.generate_mipmaps()
	sky_mat.shader = preload("desert_sky.gdshader")
	sky_mat.set_shader_parameter("clouds",ImageTexture.create_from_image(cloud_map))
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = sky_mat
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.fog_enabled = true
	env.fog_sky_affect = .065
	env.fog_density = .00044
	env.fog_sun_scatter = .16
	env.glow_enabled = true
	env.glow_intensity = .32
	env.glow_bloom = .035
	env.glow_hdr_threshold = 1.12
	var atmosphere := WorldEnvironment.new()
	atmosphere.environment = env
	add_child(atmosphere)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 115.
	sun.light_angular_distance = .52
	add_child(sun)
	set_hour(16.6)
	for key in ["stone","brush","timber","wire","sign","marker"]:
		var shape: PrimitiveMesh
		if key in ["stone","brush"]:
			shape = SphereMesh.new()
			shape.radial_segments = 6
			shape.rings = 2
			shape.height = 1.
		else:
			shape = BoxMesh.new()
		var mat := StandardMaterial3D.new()
		mat.vertex_color_use_as_albedo = true
		mat.vertex_color_is_srgb = true
		shape.material = mat
		props[key] = shape
	props.brush = scrub()
	var stone := SurfaceTool.new()
	stone.create_from(props.stone,0)
	stone.deindex()
	var mesh := SurfaceTool.new()
	mesh.begin(Mesh.PRIMITIVE_TRIANGLES)
	mesh.set_material(props.stone.material)
	mesh.set_smooth_group(-1)
	for point in stone.commit_to_arrays()[Mesh.ARRAY_VERTEX]:
		mesh.add_vertex(point*(1.+.18*sin(point.z*13.+point.y*21.+point.x*5.)))
	mesh.generate_normals()
	props.stone = mesh.commit()

# Multiple tapered offshoots give clumps an open silhouette without alpha cards.
func scrub() -> ArrayMesh:
	var twigs := SurfaceTool.new()
	twigs.begin(Mesh.PRIMITIVE_TRIANGLES)
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.vertex_color_is_srgb = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	twigs.set_material(mat)
	twigs.set_smooth_group(-1)
	for i in 28:
		var az := i*2.39996
		var axis := Vector3(cos(az),0,sin(az))
		var across := axis.cross(Vector3.UP)
		var crown := axis*(.09+.017*(i%9))+Vector3.UP*(.20+.12*sin(az*1.12))
		var stem := crown*.65
		for point in [across*.015,stem,-across*.015]:
			twigs.set_color(Color("605238"))
			twigs.add_vertex(point)
		for j in [-1,0,1]:
			var tip: Vector3 = crown+across*.054*j+Vector3.UP*.045*(1-absf(j))
			twigs.set_color(Color("938257"))
			twigs.add_vertex(stem-across*.021)
			twigs.set_color(Color("f3dfa0"))
			twigs.add_vertex(tip)
			twigs.set_color(Color("b59f62"))
			twigs.add_vertex(stem+across*.021)
	twigs.generate_normals()
	return twigs.commit()

func set_hour(hour: float) -> void:
	var angle := (hour - 6.) * PI / 12.
	var light := smoothstep(-.08,.22,sin(angle))
	var warm := smoothstep(.02,.58,sin(angle))
	sun.rotation = Vector3(-angle,.79,0.)
	sun.light_color = Color("ff8943").lerp(Color("fff0da"),warm)
	sun.light_energy = light * 1.04
	# Keep body contours readable under the night sky without another light.
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("91aede")
	env.ambient_light_sky_contribution = lerpf(.35,1.,light)
	env.ambient_light_energy = lerpf(.43,1.,light)
	var haze := Color("263a55").lerp(Color("eb925b").lerp(Color("bdd9ec"),warm),light)
	sky_mat.set_shader_parameter("zenith",Color("142342").lerp(Color("3577c0"),light))
	sky_mat.set_shader_parameter("horizon",haze)
	sky_mat.set_shader_parameter("ground",Color("0d0e17").lerp(Color("8e7663"),light))
	sky_mat.set_shader_parameter("cloud_tint",Color("273147").lerp(Color("ffd1b0").lerp(Color("fffafa"),warm),light))
	env.fog_light_color = haze

func height(distance: float) -> float:
	return terrain.height(distance)

func update_world(distance: float) -> void:
	var next := floori(distance / LENGTH)
	if next == tile:
		return
	tile = next
	set_process(true)
	for i in tiles.keys():
		if absi(i-tile) > 7:
			tiles[i].queue_free()
			tiles.erase(i)
	for i in range(tile-7,tile+8):
		if not tiles.has(i):
			tiles[i] = build(i)

func terrain_y(x: float, s: float) -> float:
	return terrain.terrain_y(x,s)

func strip(parent: Node3D, arrays: Array, side: int) -> void:
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = ground if side else road
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(node)

func build(index: int) -> Node3D:
	var root := Node3D.new()
	add_child(root)
	var s := index*LENGTH
	var surfaces: Array
	if cache.has(index):
		surfaces = cache[index]
		cache.erase(index)
	elif pending==index and worker.is_started():
		surfaces = worker.wait_to_finish()
	else:
		surfaces = terrain.section(s)
	for i in 3:
		strip(root,surfaces[i],[0,-1,1][i])
	var batches := roadside(index)
	for key in batches:
		var group: Array = batches[key]
		if group.is_empty():
			continue
		var m := MultiMesh.new()
		m.transform_format = MultiMesh.TRANSFORM_3D
		m.use_colors = true
		m.mesh = props[key]
		m.instance_count = group.size()
		for i in group.size():
			var item: Array = group[i]
			var basis := Basis.from_scale(item[1])
			if item.size()>3:
				basis = Basis.looking_at(item[3])*basis
			m.set_instance_transform(i,Transform3D(basis,item[0]))
			m.set_instance_color(i,item[2])
		var node := MultiMeshInstance3D.new()
		node.multimesh = m
		node.visibility_range_end = 210. if key in ["stone","brush"] else 600.
		root.add_child(node)
	return root

func fence_post(side:int, station:float) -> Vector3:
	var x := side*(shoulder+3.1+.34*sin(station*.037)+.15*sin(station*.113))
	return Vector3(x,terrain_y(x,station),-station)

func roadside(index: int) -> Dictionary:
	var s := index*LENGTH
	var rng := RandomNumberGenerator.new()
	rng.seed = index+31273
	var batches := {}
	for key in props:
		batches[key] = []
	for i in range(315):
		var x := (shoulder+1.95+pow(rng.randf(),1.7)*44.) * (-1 if i%2 else 1)
		var d := s+rng.randf()*LENGTH
		var point := Vector3(x,terrain_y(x,d),-d)
		var cluster := smoothstep(-.42,.34,relief.get_noise_2d(x*10.,d*7.))
		var size := rng.randf_range(.32,1.92)*smoothstep(.25,5.,absf(x)-shoulder-1.6)*(.45+.82*cluster)
		if i%2:
			batches.stone.append([point, Vector3(size,size*.46,size*.88),Color("947965").darkened(rng.randf()*.36)])
		else:
			batches.brush.append([point,Vector3(2.5,1.67,2.4)*size,Color("d4bc93").lerp(Color("919663"),cluster)])
	var pole_x := -shoulder-5.8
	for step in range(0,LENGTH,40):
		var d := s+step
		var pole := Vector3(pole_x,terrain_y(pole_x,d),-d)
		batches.timber.append([pole+Vector3.UP*4.25,Vector3(.23,8.5,.23),Color("594436")])
		batches.timber.append([pole+Vector3.UP*8.15,Vector3(4.,.19,.18),Color("594436")])
		for delta in [-1.8,1.8]:
			batches.timber.append([pole+Vector3(delta,8.42,0),Vector3(.17,.43,.17),Color("524839")])
			var anchor := pole+Vector3(delta,8.63,0)
			var end := Vector3(anchor.x,terrain_y(pole_x,d+40)+8.63,-d-40)
			for j in range(8):
				var t := (j+1)*.125
				var b := (pole+Vector3(delta,8.63,0)).lerp(end,t)-Vector3.UP*sin(PI*t)*1.25
				batches.wire.append([(anchor+b)*.5,Vector3(.052,.052,b.distance_to(anchor)),Color("302f2c"),(anchor-b).normalized()])
				anchor = b
		for side in [-1,1]:
			var marker := Vector3(side*(shoulder+1.93),terrain_y(side*(shoulder+1.93),d)+.48,-d)
			batches.marker.append([marker,Vector3(.11,.96,.08),Color("ede6d9")])
			batches.marker.append([marker+Vector3.UP*.32,Vector3(.12,.15,.09),Color("e48122")])
	# Identical post samples at both ends of a streamed section.
	for side in [-1,1]:
		for step in range(0,LENGTH,5):
			var post := fence_post(side,s+step)
			var other := fence_post(side,s+step+5)
			var timber := Color("816955") if side<0 else Color("c5b9a2")
			batches.timber.append([post+Vector3.UP*.58,Vector3(.105,1.47,.105),timber.darkened(rng.randf()*.19)])
			for h in [.41,.94]:
				batches.wire.append([(post+other)*.5+Vector3.UP*h,Vector3(.065,.092,post.distance_to(other)),timber.darkened(.14),(post-other).normalized()])
	if index%3 == 0:
		var sign := Vector3(shoulder+2.25,terrain_y(shoulder+2.25,s),-s)
		batches.sign.append([sign+Vector3.UP,Vector3(.09,2.,.09),Color("87827c")])
		batches.sign.append([sign+Vector3.UP*2.,Vector3(.87,.87,.08),Color("faaf30")])
	return batches
