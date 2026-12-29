extends Node3D
## Original touring sedan study. Local origin is on pavement, forward is -Z.

var wheels: Array[Node3D] = []
var hubs: Array[Node3D] = []
var headlights: Array[SpotLight3D] = []
var steering := Node3D.new()
var readout := Label3D.new()
var paint := finish("185abb", 0.66, 0.22)
var rubber := finish("151619", 0, 0.83)
var leather := finish("352b2a", 0, 0.62)
var alloy := finish("abb2bc", 0.83, 0.26)
var dark := finish("101218", 0.35, 0.35)
var glass := finish("52617433", 0.2, 0.1)
var led := finish("d7f4ff", 0, 0.15, 1.6)
var strip := finish("5aa6ff", 0, 0.28, 1.2)
var tail := finish("f20a19", 0, 0.18, 0.65)
var amber := finish("ff8c13", 0, 0.25, 0.0)
var batches := {}

func finish(hex: String, metal: float, rough: float, glow := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.metallic = metal
	m.roughness = rough
	m.emission_enabled = true
	m.emission = m.albedo_color
	m.emission_energy_multiplier = glow
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if m.albedo_color.a < 1:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	return m

func part(parent: Node3D, mesh: Mesh, m: Material, p: Vector3, angles := Vector3.ZERO) -> MeshInstance3D:
	var obj := MeshInstance3D.new()
	obj.mesh = mesh
	obj.material_override = m
	obj.position = p
	obj.rotation = angles
	parent.add_child(obj)
	if parent == self and m != glass:
		if not batches.has(m):
			batches[m] = []
		batches[m].append(obj)
	if m == glass:
		obj.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return obj

func block(p: Vector3, size: Vector3, m: Material, angles := Vector3.ZERO, parent: Node3D = self):
	var mesh := BoxMesh.new()
	mesh.size = size
	part(parent, mesh, m, p, angles)

func disc(parent: Node3D, x: float, radius: float, width: float, m: Material):
	var c := CylinderMesh.new()
	c.top_radius = radius
	c.bottom_radius = radius
	c.height = width
	c.radial_segments = 36
	part(parent, c, m, Vector3(x,0,0), Vector3(0,0,PI/2))

func ring(parent: Node3D, pos: Vector3, radius: float, thickness: float, angles: Vector3, m: Material):
	var t := TorusMesh.new()
	t.inner_radius = radius - thickness
	t.outer_radius = radius + thickness
	t.rings = 40
	t.ring_segments = 10
	part(parent,t,m,pos,angles)

func loft(rows: Array, m: Material):
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(1,rows.size()):
		for j in range(1, rows[i].size()):
			for v in [rows[i-1][j-1], rows[i-1][j], rows[i][j], rows[i][j], rows[i][j-1], rows[i-1][j-1]]:
				st.add_vertex(v)
	st.generate_normals()
	st.index()
	part(self,st.commit(),m,Vector3.ZERO)

func shell():
	var body := []
	for i in 101:
		var z := (i - 50) * 0.049
		var end := maxf(0,absf(z)-2.08)
		var w := 0.947 - end * end * 0.9 + 0.018*cos(z*4.2)
		var y := 0.92 + z * 0.036 - end * end * 0.77
		var a := absf(absf(z)-1.49)
		var sill := 0.155
		if a < 0.395:
			sill = 0.354 + sqrt(0.156025-a*a)
		var row := []
		for v in [Vector2(-w+0.07,sill), Vector2(-w,sill+0.03), Vector2(-w,y-0.045), Vector2(-w+0.06,y), Vector2(-0.57,y+0.018), Vector2(-0.51,y), Vector2(0,y+0.025), Vector2(0.51,y), Vector2(0.57,y+0.018), Vector2(w-0.06,y), Vector2(w,y-0.045), Vector2(w,sill+0.03), Vector2(w-0.07,sill)]:
			row.append(Vector3(v.x,v.y,z))
		body.append(row)
	loft(body,paint)
	# Glazing and curved roof follow the same cross sections.
	var roof := []
	var windows := []
	for r in [Vector3(0.86,0.86,-1.19), Vector3(0.70,1.389,-0.39), Vector3(0.69,1.444,0.02), Vector3(0.69,1.442,0.65), Vector3(0.71,1.385,1.01), Vector3(0.85,0.97,1.85)]:
		var row := [Vector3(-r.x,r.y,r.z),Vector3(-r.x*0.78,r.y+0.027,r.z),Vector3(0,r.y+0.042,r.z),Vector3(r.x*0.78,r.y+0.027,r.z),Vector3(r.x,r.y,r.z)]
		roof.append(row)
		windows.append([row[0],Vector3(-0.875,0.89,r.z),Vector3(-0.87,0.88,r.z)])
	loft(roof.slice(1,5),dark)
	loft(roof.slice(0,2),glass)
	loft(roof.slice(4),glass)
	for s in [-1,1]:
		var side := []
		for row in windows:
			side.append([row[0]*Vector3(s,1,1),row[1]*Vector3(s,1,1)])
		loft(side,glass)
		block(Vector3(s*0.78,1.13,-0.79),Vector3(0.054,0.056,1),paint,Vector3(-0.58,s*-0.2,0))
		block(Vector3(s*0.79,1.17,0.43),Vector3(0.055,0.56,0.10),dark,Vector3(0,0,s*0.32))
		block(Vector3(s*0.78,1.16,1.37),Vector3(0.095,0.15,0.99),paint,Vector3(0.46,s*0.18,0))
		block(Vector3(s*0.946,0.23,0),Vector3(0.05,0.09,2.1),dark)
		for z in [0.26,1.21]:
			block(Vector3(s*0.949,0.806,z),Vector3(0.04,0.034,0.17),paint)
		block(Vector3(s*1.035,1.03,-0.65),Vector3(0.21,0.117,0.04),dark)
		block(Vector3(s*0.959,0.99,-0.696),Vector3(0.24,0.06,0.08),paint)
	block(Vector3(0,1.29,-0.55),Vector3(0.26,0.09,0.04),dark)
	block(Vector3(0,0.355,0),Vector3(1.37,0.42,4.78),rubber)

func fascia():
	block(Vector3(0,0.45,-2.433),Vector3(1.65,0.55,0.046),paint)
	block(Vector3(0,0.53,2.43),Vector3(1.64,0.70,0.05),paint)
	block(Vector3(0,0.32,-2.46),Vector3(0.94,0.181,0.046),dark)
	block(Vector3(0,0.241,2.46),Vector3(1.66,0.16,0.06),dark)
	block(Vector3(0,0.50,2.465),Vector3(0.53,0.125,0.024),alloy)
	block(Vector3(0,0.922,2.394),Vector3(1.53,0.031,0.145),dark)
	for s in [-1,1]:
		block(Vector3(s*0.202,0.602,-2.46),Vector3(0.383,0.215,0.035),alloy)
		block(Vector3(s*0.202,0.602,-2.48),Vector3(0.362,0.194,0.023),rubber)
		for i in range(9):
			block(Vector3(s*(0.041+i*0.04),0.60,-2.495),Vector3(0.012,0.185,0.02),dark)
		block(Vector3(s*0.666,0.334,-2.46),Vector3(0.279,0.19,0.04),rubber)
		block(Vector3(s*0.612,0.634,-2.46),Vector3(0.421,0.14,0.04),dark)
		for x in [0.514,0.704]:
			block(Vector3(s*x,0.599,-2.485),Vector3(0.151,0.018,0.01),led)
			for k in [-1,1]:
				block(Vector3(s*x+k*0.08,0.624,-2.485),Vector3(0.015,0.066,0.01),led,Vector3(0,0,-0.34*k))
		block(Vector3(s*0.617,0.751,2.46),Vector3(0.465,0.14,0.04),dark)
		block(Vector3(s*0.617,0.717,2.486),Vector3(0.44,0.032,0.01),tail)
		block(Vector3(s*0.733,0.797,2.486),Vector3(0.21,0.019,0.01),amber)
		block(Vector3(s*0.82,0.756,2.486),Vector3(0.034,0.084,0.01),tail)
		for x in [0.525,0.654]:
			ring(self,Vector3(s*x,0.224,2.50),0.051,0.008,Vector3(PI/2,0,0),alloy)
		var lamp := SpotLight3D.new()
		lamp.position = Vector3(s*0.616,0.64,-2.52)
		lamp.rotation.x = -0.084
		lamp.spot_range = 85
		lamp.spot_angle = 20
		lamp.light_energy = 9
		lamp.visible = false
		add_child(lamp)
		headlights.append(lamp)

func wheel(s: int, z: float):
	var hub := Node3D.new()
	hub.position = Vector3(s*0.83,0.353,z)
	add_child(hub)
	hubs.append(hub)
	var w := Node3D.new()
	hub.add_child(w)
	wheels.append(w)
	disc(w,0,0.351,0.255,rubber)
	disc(w,s*0.129,0.256,0.011,dark)
	disc(w,s*0.136,0.191,0.009,alloy)
	ring(w,Vector3(s*0.14,0,0),0.247,0.009,Vector3(0,0,PI/2),alloy)
	block(Vector3(s*0.145,0,0.151),Vector3(0.012,0.146,0.064),tail,Vector3.ZERO,hub)
	for i in 10:
		var a := PI*i/10
		block(Vector3(s*0.156,0,0),Vector3(0.013,0.491,0.016),dark,Vector3(a,0,0),w)
	disc(w,s*0.17,0.055,0.021,dark)

func cabin():
	for s in [-1,1]:
		for z in [0.34,1.22]:
			block(Vector3(s*0.39,0.89,z),Vector3(0.455,0.52,0.15),leather,Vector3(0.15,0,0))
			block(Vector3(s*0.39,1.22,z+0.07),Vector3(0.245,0.18,0.125),leather)
	block(Vector3(0,0.949,-0.835),Vector3(1.54,0.151,0.51),rubber)
	block(Vector3(0,0.98,-0.572),Vector3(1.52,0.009,0.013),strip)
	block(Vector3(0,1.058,-0.591),Vector3(0.265,0.124,0.032),dark)
	block(Vector3(-0.39,1.052,-0.573),Vector3(0.318,0.132,0.054),dark)
	readout.position = Vector3(-0.39,1.064,-0.537)
	readout.pixel_size = 0.00095
	readout.font_size = 38
	readout.outline_size = 0
	add_child(readout)
	steering.position = Vector3(-0.39,1.001,-0.355)
	add_child(steering)
	ring(steering,Vector3.ZERO,0.163,0.017,Vector3(PI/2,0,0),leather)
	block(Vector3.ZERO,Vector3(0.32,0.035,0.025),dark,Vector3.ZERO,steering)
	block(Vector3(0,-0.079,0),Vector3(0.032,0.147,0.021),alloy,Vector3.ZERO,steering)
	block(Vector3.ZERO,Vector3(0.126,0.09,0.066),rubber,Vector3.ZERO,steering)

func _ready():
	shell()
	fascia()
	cabin()
	for s in [-1,1]:
		wheel(s,-1.49)
		wheel(s,1.49)
	# Collapse fixed pieces by finish without sharing materials between vehicles.
	for m in batches:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for obj in batches[m]:
			st.append_from(obj.mesh,0,obj.transform)
			obj.queue_free()
		var merged := MeshInstance3D.new()
		merged.mesh = st.commit()
		merged.material_override = m
		add_child(merged)
	batches.clear()

func drive(speed_mps: float, steer_normalized: float, brake: bool, delta: float):
	for i in wheels.size():
		wheels[i].rotate_x(-speed_mps*delta/0.351)
		if hubs[i].position.z < 0:
			hubs[i].rotation.y = -steer_normalized*0.38
	steering.rotation.z = -steer_normalized*2.85
	tail.emission_energy_multiplier = 3.2 if brake else 0.65
	amber.emission_energy_multiplier = 2.0 if Input.is_key_pressed(KEY_B) and Time.get_ticks_msec()%900 < 450 else 0.0
	readout.text = "%03d km/h" % roundi(absf(speed_mps)*3.6)
