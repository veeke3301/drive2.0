extends Node3D
var studio := Environment.new()
var probe := ReflectionProbe.new()
var finishes := {}

func panel(pos:Vector3, size:Vector3, color:String, energy:=0.):
	var node := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size = size
	node.mesh = shape
	if not finishes.has(color):
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(color)
		mat.roughness = .42
		mat.metallic = .25
		mat.emission_enabled = energy>0
		mat.emission = Color(color)
		mat.emission_energy_multiplier = energy
		finishes[color] = mat
	node.material_override = finishes[color]
	node.position = pos
	add_child(node)

# Original linear HDR equirectangular softbox panorama.
func light_tent() -> ImageTexture:
	var image := Image.create(512,256,false,Image.FORMAT_RGBF)
	for y in 256:
		for x in 512:
			var v := y/256.
			var u := x/512.
			var l := .035+.16*(1.-v)
			if v>.095 and v<.24 and absf(fmod(u*4.,1.)-.5)<.29:
				l = 6.5
			elif v>.31 and v<.465 and absf(fmod(u*6.,1.)-.5)<.068:
				l = 3.2
			image.set_pixel(x,y,Color(l*.92,l,l*1.12))
	return ImageTexture.create_from_image(image)

func _ready():
	studio.background_mode = Environment.BG_SKY
	studio.sky = Sky.new()
	var pano := PanoramaSkyMaterial.new()
	pano.panorama = light_tent()
	studio.sky.sky_material = pano
	studio.tonemap_mode = Environment.TONE_MAPPER_ACES
	studio.glow_enabled = true
	studio.glow_intensity = .16
	var floor_node := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(26,26)
	var mat := ShaderMaterial.new()
	mat.shader = preload("concrete.gdshader")
	plane.material = mat
	floor_node.mesh = plane
	add_child(floor_node)
	panel(Vector3(0,6,0),Vector3(24,.1,24),"101317")
	for s in [-1,1]:
		panel(Vector3(s*10,3,0),Vector3(.1,6,21),"23272c")
		panel(Vector3(0,3,s*10),Vector3(20,6,.1),"292d35")
		for i in range(-9,10):
			panel(Vector3(i,3,s*9.91),Vector3(.04,6,.08),"15191e")
			panel(Vector3(s*9.91,3,i),Vector3(.08,6,.04),"15191e")
		for z in [-6,-3,0,3,6]:
			panel(Vector3(2.4*s,5.22,z),Vector3(2.85,.16,2.85),"15191e")
			panel(Vector3(2.4*s,5.12,z),Vector3(2.72,.05,2.71),"eff5ff",3.3)
			panel(Vector3(9.8*s,2.9,z),Vector3(.08,4.6,.38),"e4f2ff",3.)
		for x in [-7,-6.5,6.5,7]:
			panel(Vector3(x,3,s*9.74),Vector3(.22,5,.06),"ffdfbd",2.)
		panel(Vector3(0,.29,s*9.78),Vector3(19,.036,.08),"fff4d8",2.)
		var sign := Sprite3D.new()
		sign.texture = preload("brand/vektra.svg")
		sign.pixel_size = .0028
		sign.shaded = false
		sign.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		sign.position = Vector3(0,2.5,s*9.69)
		sign.rotation.y = PI if s>0 else 0
		add_child(sign)
		var light := OmniLight3D.new()
		light.position = Vector3(s*3.,4.2,s*2.6)
		light.light_color = Color("fff0da") if s>0 else Color("deebff")
		light.light_energy = 4.
		light.omni_range = 12.
		light.shadow_enabled = s>0
		add_child(light)
	probe.size = Vector3(21,12,21)
	probe.position.y = 1.65
	probe.interior = false
	probe.box_projection = true
	probe.max_distance = 23.
	add_child(probe)
