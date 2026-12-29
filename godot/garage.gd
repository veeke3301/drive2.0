extends Node3D
## Showroom centred on the parked car. Batch static fixtures per finish.
const STEEL := "36404a"
const BLACK := "171e25"
const LAMP := "d7efff"
const COPPER := "ff762f"
var batches := {}

func block(color: String, x: float,y: float,z: float, w: float,h: float,d: float) -> void:
	if not batches.has(color):
		batches[color] = []
	batches[color].append(Transform3D(Basis.from_scale(Vector3(w,h,d)), Vector3(x,y,z)))

func _ready() -> void:
	block(BLACK,0,-.12,0,18,.2,18)
	for i in range(-4,5):
		for j in range(-4,5):
			block("545b61",2*i,-.05,2*j,1.99,.1,1.99)
	block(BLACK,0,5.6,0,18,.2,18)
	for s in [-1,1]:
		block(BLACK,s*8,2.7,0,.2,5.6,16)
		block(BLACK,0,2.7,s*8,16,5.6,.2)
		block(COPPER,s*1.78,.004,0,.035,.005,6.6)
		for edge in [-1,1]:
			block(COPPER,s*1.48,.004,edge*3.3,.64,.005,.035)
		for z in range(-7,8,2):
			block(STEEL,s*7.9,2.7,z,.14,5.4,1.96)
			block(BLACK,s*7.68,2.7,z,.4,5.4,.28)
			block(LAMP,s*7.46,2.75,z,.05,4.,.065)
			block(STEEL,0,5.3,z,16,.32,.24)
		for z in [-3.6,-1.2,1.2,3.6]:
			block(BLACK,s*2.35,4.76,z,.4,.19,2.35)
			block(LAMP,s*2.35,4.65,z,.32,.05,2.24)
		block(COPPER,0,4.5,s*7.7,16,.06,.05)
		for x in [-5.9,5.9]:
			block(STEEL,x,2.7,s*7.8,3.2,5.4,.29)
			block(COPPER,x-1.,2.7,s*7.62,.21,5.4,.07)
			block(BLACK,x,.55,s*7.18,2.65,1.1,.94)
			block("939ca0",x,1.12,s*7.18,2.78,.06,1.)
			for k in range(5):
				block(STEEL,x,.19+k*.187,s*6.67,2.54,.16,.09)
				block("939ca0",x,.24+k*.187,s*6.6,1.88,.028,.05)
	# Ribbed sectional shutter opposite the illuminated brand wall.
	for i in range(22):
		block(STEEL,0,.1+.2*i,7.77,8.35,.188,.18)
	for x in [-3.9,3.9]:
		block(LAMP,x,2.1,7.64,.04,4.2,.06)
	var sign := Label3D.new()
	sign.text = "D R I V E   /   2.0"
	sign.font_size = 128
	sign.pixel_size = .006
	sign.position = Vector3(0,2.6,-7.65)
	sign.outline_size = 0
	add_child(sign)
	block(COPPER,0,1.84,-7.65,4.9,.05,.05)
	for color in batches:
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(color)
		mat.roughness = .36
		mat.metallic = .32
		if color in [LAMP,COPPER]:
			mat.emission_enabled = true
			mat.emission = Color(color)
			mat.emission_energy_multiplier = 2.2 if color==LAMP else .82
		var mesh := BoxMesh.new()
		mesh.material = mat
		var parts: Array = batches[color]
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = mesh
		mm.instance_count = parts.size()
		for i in parts.size():
			mm.set_instance_transform(i,parts[i])
		var display := MultiMeshInstance3D.new()
		display.multimesh = mm
		add_child(display)
	batches.clear()
	for s in [-1,1]:
		var light := OmniLight3D.new()
		light.position = Vector3(s*2.2,3.8,s*1.75)
		light.light_color = Color("fff0da") if s>0 else Color(LAMP)
		light.light_energy = 5.
		light.omni_range = 11.
		light.shadow_enabled = s>0
		add_child(light)
	var probe := ReflectionProbe.new()
	probe.size = Vector3(15,9,15)
	probe.position.y = 1.65
	probe.interior = true
	probe.box_projection = true
	probe.max_distance = 15.
	add_child(probe)
