extends Node3D
## Road station increases towards -Z. Adjacent tiles share boundary samples.
const LENGTH := 160
# Keep near-ground spacing tight, relaxing it beyond the outer ridgeline.
var offsets := PackedFloat32Array([14.,18.,23.,30.,40.,53.,70.,85.])
var tiles := {}
var sun := DirectionalLight3D.new()
var env := Environment.new()
var sky_mat := ProceduralSkyMaterial.new()
var relief := FastNoiseLite.new()
var shoulder := 14.
var ground := ShaderMaterial.new()
var road := ShaderMaterial.new()
var props := {}
var tile := -999

func _ready() -> void:
	for x in range(96,801,8):
		offsets.append(x)
	for x in range(816,1601,16):
		offsets.append(x)
	road.shader = preload("res://highway.gdshader")
	road.set_shader_parameter("aggregate",preload("res://surfaces/asphalt_02-Diffuse.webp"))
	road.set_shader_parameter("grain_normal",preload("res://surfaces/asphalt_02-nor_gl.webp"))
	ground.shader = road.shader
	ground.set_shader_parameter("desert",true)
	ground.set_shader_parameter("aggregate",preload("res://surfaces/stony_dirt_path-Diffuse.webp"))
	ground.set_shader_parameter("grain_normal",preload("res://surfaces/stony_dirt_path-nor_gl.webp"))
	relief.frequency = .004
	relief.fractal_octaves = 5
	relief.seed = 83721
	sky_mat.sky_curve = .64
	sky_mat.sky_energy_multiplier = .45
	sky_mat.sun_angle_max = 8.
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = sky_mat
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.fog_enabled = true
	env.fog_density = .00038
	env.fog_sun_scatter = .24
	env.glow_enabled = true
	env.glow_intensity = .22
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
	sun.light_color = Color("ff8943").lerp(Color("ffe7c6"),warm)
	sun.light_energy = light * 1.12
	sky_mat.sky_top_color = Color("091327").lerp(Color("28629a"),light)
	var haze := Color("162037").lerp(Color("de9461").lerp(Color("7d9fbd"),warm),light)
	sky_mat.sky_horizon_color = haze
	sky_mat.ground_horizon_color = haze
	sky_mat.ground_bottom_color = Color("0d0e17").lerp(Color("90765e"),light)
	env.fog_light_color = haze

func height(distance: float) -> float:
	return 5.*sin(distance/295.) + 1.7*sin(distance/113.) + 11.*sin(distance/913.)

func update_world(distance: float) -> void:
	var next := floori(distance / LENGTH)
	if next == tile:
		return
	tile = next
	for i in tiles.keys():
		if absi(i-tile) > 7:
			tiles[i].queue_free()
			tiles.erase(i)
	for i in range(tile-7,tile+8):
		if not tiles.has(i):
			tiles[i] = build(i)

func terrain_y(x: float, s: float) -> float:
	var a := absf(x)-shoulder
	var terrain := height(s) + smoothstep(0.,18.,a)*(.9*relief.get_noise_2d(x*6,s*6)-.4)
	if a<=18.:
		return terrain
	var ridge := absf(relief.get_noise_2d(x,s))
	var rock := absf(relief.get_noise_2d(x*3.6,s*3.1))
	var rubble := relief.get_noise_2d(x*9.,s*7.)
	var relief_scale := minf(a,580.)*smoothstep(18.,380.,a)
	return terrain + relief_scale*(.048+.34*ridge+.108*rock+.028*rubble)


func strip(parent: Node3D, s: int, side: int) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var width := offsets.size() if side else 2
	var corners := PackedInt32Array([-width-1,-1,0,-width-1,0,-width])
	if side < 0:
		corners.reverse()
	# UV.x is world X, UV.y follows -Z. Reuse this basis for rock grain.
	surface.set_tangent(Plane(1,0,0,1))
	for row in range(21):
		var d := s+row*8
		var base := height(d)
		for col in range(width):
			var x: float = side*(offsets[col]-14.+shoulder) if side else (2.*col-1.)*shoulder
			var y := base
			if side:
				y = terrain_y(x,d)
				var tint := smoothstep(7.,58.,y-base)
				var c := Color("bd9f7b").lerp(Color("594e4a"),tint)
				surface.set_color(c.darkened(.24*absf(relief.get_noise_2d(x*2.,d*2.))))
				surface.set_uv2(Vector2(tint,y))
			surface.set_uv(Vector2(x,d))
			surface.add_vertex(Vector3(x,y,-d))
			if col and row:
				var k := row*width+col
				for idx in corners:
					surface.add_index(k+idx)
	surface.generate_normals()
	var node := MeshInstance3D.new()
	node.mesh = surface.commit()
	node.material_override = ground if side else road
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(node)

func build(index: int) -> Node3D:
	var root := Node3D.new()
	add_child(root)
	var s := index*LENGTH
	for side in [0,-1,1]:
		strip(root,s,side)
	var rng := RandomNumberGenerator.new()
	rng.seed = index+31273
	var batches := {}
	for key in props:
		batches[key] = []
	for i in range(295):
		var x := (shoulder+.6+pow(rng.randf(),1.7)*44.) * (-1 if i%2 else 1)
		var d := s+rng.randf()*LENGTH
		var point := Vector3(x,terrain_y(x,d),-d)
		var size := rng.randf_range(.25,2.1)*smoothstep(0.,6.,absf(x)-shoulder)
		if i%3:
			batches.stone.append([point, Vector3(size,size*.64,size*.88),Color("947965").darkened(rng.randf()*.36)])
		else:
			batches.brush.append([point,Vector3(2.,2.,1.95)*size,Color("d6cf9d").darkened(rng.randf()*.3)])
	var pole_x := shoulder+4.
	for step in range(0,LENGTH,40):
		var d := s+step
		var pole := Vector3(pole_x,terrain_y(pole_x,d),-d)
		batches.timber.append([pole+Vector3.UP*5.,Vector3(.26,10,.26),Color("594436")])
		batches.timber.append([pole+Vector3.UP*9.5,Vector3(4.,.19,.18),Color("594436")])
		for delta in [-1.8,1.8]:
			batches.timber.append([pole+Vector3(delta,9.77,0),Vector3(.17,.43,.17),Color("524839")])
			var anchor := pole+Vector3(delta,9.98,0)
			var end := Vector3(anchor.x,terrain_y(pole_x,d+40)+9.98,-d-40)
			for j in range(8):
				var t := (j+1)*.125
				var b := (pole+Vector3(delta,9.98,0)).lerp(end,t)-Vector3.UP*sin(PI*t)*1.25
				batches.wire.append([(anchor+b)*.5,Vector3(.04,.04,b.distance_to(anchor)),Color("302f2c"),(anchor-b).normalized()])
				anchor = b
		for side in [-1,1]:
			var marker := Vector3(side*(shoulder-.45),height(d)+.48,-d)
			batches.marker.append([marker,Vector3(.11,.96,.08),Color("ede6d9")])
			batches.marker.append([marker+Vector3.UP*.32,Vector3(.12,.15,.09),Color("e48122")])
	for step in range(0,LENGTH,8):
		var d := s+step
		var post := Vector3(-shoulder-5.,terrain_y(-shoulder-5.,d),-d)
		var other := Vector3(-shoulder-5.,terrain_y(-shoulder-5.,d+8),-d-8)
		batches.timber.append([post+Vector3.UP*.64,Vector3(.14,1.56,.14),Color("7c634d")])
		for h in [.56,1.14]:
			batches.wire.append([(post+other)*.5+Vector3.UP*h,Vector3(.045,.045,post.distance_to(other)),Color("62544b"),(post-other).normalized()])
	if index%3 == 0:
		var sign := Vector3(shoulder+1.,height(s),-s)
		batches.sign.append([sign+Vector3.UP,Vector3(.09,2.,.09),Color("87827c")])
		batches.sign.append([sign+Vector3.UP*2.,Vector3(.87,.87,.08),Color("faaf30")])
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
