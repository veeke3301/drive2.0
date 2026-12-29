extends "res://world.gd"
## Forest routes ported from DRIVE 0.7.0. Station is the original longitudinal
## coordinate (not arc length), so landmarks and the timed finish retain their IDs.
const CHUNK := 96
const PERIOD := 1728.
var route: int = 1
var bridges := {}
var rain: GPUParticles3D
var lamps: Array[OmniLight3D] = []

func _ready() -> void:
	super()
	road.shader = preload("res://forest.gdshader")
	road.set_shader_parameter("wet",route==2)
	var pine := CylinderMesh.new()
	pine.top_radius = .015
	pine.bottom_radius = .5
	pine.height = 1.
	pine.radial_segments = 8
	pine.material = props.timber.material
	props.pine = pine
	var glow := StandardMaterial3D.new()
	glow.emission_enabled = true
	glow.emission = Color("ffac60")
	glow.emission_energy_multiplier = 4.
	props.lamp = BoxMesh.new()
	props.lamp.material = glow
	for i in 4:
		var lamp := OmniLight3D.new()
		lamp.light_color = Color("ffb36b")
		lamp.omni_range = 14.
		lamp.light_energy = 7.
		add_child(lamp)
		lamps.append(lamp)
	if route==2:
		rain = GPUParticles3D.new()
		var material := ParticleProcessMaterial.new()
		material.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
		material.emission_box_extents = Vector3(12,1,18)
		material.direction = Vector3(.13,-1,0)
		material.spread = 3
		material.initial_velocity_min = 19.
		material.initial_velocity_max = 24.
		rain.process_material = material
		rain.amount = 1900
		rain.lifetime = .61
		rain.local_coords = true
		rain.visibility_aabb = AABB(Vector3(-16,-19,-20),Vector3(32,23,40))
		var drop := BoxMesh.new()
		drop.size = Vector3(.011,.24,.011)
		var sheen := StandardMaterial3D.new()
		sheen.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		sheen.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		sheen.albedo_color = Color(.7,.8,.97,.31)
		drop.material = sheen
		rain.draw_pass_1 = drop
		rain.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(rain)

func set_hour(hour: float) -> void:
	super(hour if route==1 else 17.9)
	env.fog_density = .007 if route==1 else .018
	if route==2:
		sky_mat.sky_top_color = Color("132745")
		sky_mat.sky_horizon_color = Color("506e90")
		sky_mat.ground_horizon_color = sky_mat.sky_horizon_color
		env.fog_light_color = sky_mat.sky_horizon_color
		env.fog_sun_scatter = 0.
		sun.light_energy = .23
		sun.light_color = Color("86afff")

func sample_hash(n: int) -> float:
	var a := n & 0xffffffff
	a = ((a ^ (a >> 16))*2146121005) & 0xffffffff
	a = ((a ^ (a >> 15))*2221713035) & 0xffffffff
	return float(a ^ (a >> 16))/4294967296.

func noise_line(s: float, key: int) -> float:
	var n := floori(s)
	return lerpf(sample_hash(n+key),sample_hash(n+key+1),smoothstep(0.,1.,s-n))

func town(s: float) -> float:
	var p := fposmod(s,PERIOD)
	return smoothstep(0.,1.,minf((p-178.)/110.,(637.-p)/109.))

func field(s: float) -> float:
	var e := s-18.
	return lerpf(22.*sin(e/46.)+8.*sin(e/26.+1.6)+35.*noise_line(e/130.,85)-18.,-22.,town(s))

func hill(s: float) -> float:
	return lerpf(3.6*sin(s/90.)+1.4*cos(s/45.)+7.*noise_line(s/105.,45),2.2,town(s))

func bridge(s: float) -> Dictionary:
	var id := floori(s/PERIOD)
	if not bridges.has(id):
		var a := id*PERIOD + 528.
		var b := a+216.
		var enter := (field(a+.01)-field(a-.01))*50.
		var leave := (field(b+.01)-field(b-.01))*50.
		var x := field(a)+24.*enter
		bridges[id] = {"start":field(a),"end":field(b),"enter":enter,"leave":leave,
			"x":x,"slope":(field(b)-36.*leave-x)/156.,
			"y":hill(a+48.),"rise":(hill(a+144.)-hill(a+48.))/96.}
	return bridges[id]

func center(s: float) -> float:
	var e := fposmod(s,PERIOD)-528.
	if e<=0. or e>=216.:
		return field(s)
	var b := bridge(s)
	if e<48.:
		return b.start+e*(b.enter+(b.slope-b.enter)*e/96.)
	if e>144.:
		e = 216.-e
		return b.end-e*(b.leave+(b.slope-b.leave)*e/144.)
	return b.x+(e-24.)*b.slope

func height(distance: float) -> float:
	var e := fposmod(distance,PERIOD)-576.
	var blend := smoothstep(0.,24.,72.-absf(e-48.))
	if blend==0.:
		return hill(distance)
	var b := bridge(distance)
	return lerpf(hill(distance),b.y+b.rise*e,blend)

func transform_at(x: float,distance: float) -> Transform3D:
	var angle := -atan(center(distance+.5)-center(distance-.5))
	var basis_y := Basis(Vector3.UP,angle)
	var origin := Vector3(center(distance),height(distance),-distance)
	return Transform3D(basis_y,origin+basis_y.x*x)

func tunnel(s: float) -> bool:
	return absf(fposmod(s,PERIOD)-1056.)<48.

func update_world(distance: float) -> void:
	if route==2:
		rain.position = transform_at(0.,distance+6.).origin+Vector3.UP*10.
		rain.visible = not tunnel(distance)
	var first := floori(distance/24.)*24-24
	for i in lamps.size():
		var s := first+24*i
		lamps[i].visible = route==2 or tunnel(s) or town(s)==1.
		lamps[i].position = transform_at(3.5,s).origin+Vector3.UP*4.4
	var index := floori(distance/CHUNK)
	if tile==index:
		return
	tile = index
	for i in tiles.keys():
		if absi(i-index)>4:
			tiles[i].queue_free()
			tiles.erase(i)
	for i in range(index-4,index+5):
		if not tiles.has(i):
			tiles[i] = build(i)

func add_part(batch: Array, t: Transform3D, pos: Vector3, size: Vector3, color: String) -> void:
	batch.append([Transform3D(t.basis*Basis.from_scale(size),t*pos),Color(color)])

func build(index: int) -> Node3D:
	var root := Node3D.new()
	add_child(root)
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var columns := [-140.,-30.,-9.,-5.,5.,9.,30.,140.]
	var rng := RandomNumberGenerator.new()
	rng.seed = index+1704
	var boxes := []
	var pines := []
	var lights := []
	for row in range(49):
		var s := index*CHUNK+row*2
		var p := posmod(s,1728)
		var t := transform_at(0.,s)
		for j in columns.size():
			var x: float = columns[j]
			var v := t * Vector3(clampf(x,-9.,9.),0,0)
			if absf(x)>9.:
				v.x += x-signf(x)*9.
				v.y += (absf(x)-9.)*(.25+.4*relief.get_noise_2d(x,s))
			if absf(x)>5. and p>=576 and p<=672:
				v.y = -4.
			surface.set_uv(Vector2(x,s))
			surface.add_vertex(v)
			if row and j:
				var k := row*columns.size()+j
				for n in [k-9,k-1,k,k-9,k,k-8]:
					surface.add_index(n)
		if row==48:
			break
		if p>=1008 and p<1104:
			add_part(boxes,t,Vector3(0,5.9,-1),Vector3(13,.5,3.8),"45392e")
			for side in [-1,1]:
				add_part(boxes,t,Vector3(side*5.8,2.4,-1),Vector3(.55,7,3.8),"766354")
				if s%6==0:
					add_part(lights,t,Vector3(side*3.5,5.53,0),Vector3(.24,.16,2),"ffffff")
			continue
		if p>=576 and p<672:
			for side in [-1,1]:
				add_part(boxes,t,Vector3(side*5.,.53,0),Vector3(.2,1.3,2.8),"969692")
			add_part(boxes,t,Vector3(0,-3.3,0),Vector3(145,.2,3),"356377")
			continue
		if s%24==0 and (route==2 or town(s)==1.):
			add_part(boxes,t,Vector3(5.65,2.4,0),Vector3(.14,5.6,.14),"414952")
			add_part(boxes,t,Vector3(4.5,5.2,0),Vector3(2.5,.12,.15),"414952")
			add_part(lights,t,Vector3(3.5,5.07,0),Vector3(.85,.18,.38),"ffffff")
		for side in [-1,1]:
			if p>=288 and p<528:
				if s%16==0:
					var h := rng.randi_range(1,3)
					add_part(boxes,t,Vector3(side*14,h*1.5-.5,0),Vector3(9,h*3+1,12),"866856" if h==1 else "96948a")
					add_part(boxes,t,Vector3(side*14,h*3,0),Vector3(9.5,.4,12.5),"35353b")
					for floor_index in h:
						for z in [-4,0,4]:
							add_part(lights if route==2 and rng.randf()<.6 else boxes,t,Vector3(side*9.5,floor_index*3+1.6,z),Vector3(.12,1.5,2),"344354")
				continue
			var x: float = side*rng.randf_range(8.,30.)
			var tree := t
			tree.origin += t.basis.x*signf(x)*minf(9.,absf(x))
			if absf(x)>9.:
				tree.origin.x += x-signf(x)*9.
				tree.origin.y += (absf(x)-9.)*(.25+.4*relief.get_noise_2d(signf(x)*30.,s))
			var h := rng.randf_range(8.,20.)
			add_part(boxes,tree,Vector3(0,h*.27,0),Vector3(.33,h*.68,.33),"534030")
			for tier in 3:
				var w := h*(.39-.067*tier)
				add_part(pines,tree,Vector3(0,h*(.42+.17*tier),0),Vector3(w,h*.54,w),"213d31" if tier==0 else "32553b")
		if route==1 and s in [0,2500]:
			for side in [-1,1]:
				add_part(boxes,t,Vector3(side*5.4,2.8,0),Vector3(.34,6,.35),"d74b20")
			add_part(boxes,t,Vector3(0,5.6,0),Vector3(11.3,1,.4),"242930")
			var label := Label3D.new()
			label.text = "С Т А Р Т" if s==0 else "Ф И Н И Ш"
			label.font_size = 100
			label.pixel_size = .008
			label.transform = t.translated_local(Vector3(0,5.6,.23))
			root.add_child(label)
	surface.generate_normals()
	var terrain := MeshInstance3D.new()
	terrain.mesh = surface.commit()
	terrain.material_override = road
	root.add_child(terrain)
	batch_parts(root,boxes,props.timber)
	batch_parts(root,pines,props.pine)
	batch_parts(root,lights,props.lamp)
	return root

func batch_parts(parent: Node3D, items: Array, shape: Mesh) -> void:
	if items.is_empty():
		return
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = shape
	mm.instance_count = items.size()
	for i in items.size():
		mm.set_instance_transform(i,items[i][0])
		mm.set_instance_color(i,items[i][1])
	var node := MultiMeshInstance3D.new()
	node.multimesh = mm
	parent.add_child(node)
