extends Node3D
## Adapted mdobby26 M5 exterior. Source credit and changes in ASSETS_LICENSES.md.
## Geometry is shared and the paint and lamp state belong to each vehicle.
const MODEL := preload("res://models/m5_2020.glb")
const PAINT := preload("res://m5_paint.gdshader")
const WHEEL_FINISH := preload("res://m5_wheel.gdshader")
const RADIUS := 0.335436
var exterior: Node3D = MODEL.instantiate()
var tint := Color("244f93")
var traffic := false
var headlights: Array[SpotLight3D] = []
var wheels: Array[MeshInstance3D] = []
var calipers: Array[MeshInstance3D] = []
var paint := ShaderMaterial.new()
var front := StandardMaterial3D.new()
var rear := StandardMaterial3D.new()
var night := false
var braking := false
var angle := 0.0

func _ready():
	add_child(exterior)
	var body: MeshInstance3D = exterior.find_child("Coachwork", true, false)
	paint.shader = PAINT
	paint.set_shader_parameter("atlas",body.mesh.surface_get_material(0).albedo_texture)
	set_paint(tint)
	body.material_override = paint
	var glass := StandardMaterial3D.new()
	glass.albedo_color = Color("1a2331") if traffic else Color("2735413b")
	glass.roughness = 0.105
	glass.metallic = 0.36
	glass.cull_mode = BaseMaterial3D.CULL_DISABLED
	if not traffic:
		glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var windows: MeshInstance3D = exterior.find_child("Windows",true,false)
	windows.material_override = glass
	windows.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var wheel_finish := ShaderMaterial.new()
	wheel_finish.shader = WHEEL_FINISH
	wheel_finish.set_shader_parameter("atlas",paint.get_shader_parameter("atlas"))
	var caliper_finish := StandardMaterial3D.new()
	caliper_finish.albedo_color = Color("cb9229")
	caliper_finish.roughness = 0.36
	caliper_finish.metallic = 0.56
	for suffix in ["FL","FR","RL","RR"]:
		wheels.append(exterior.find_child("Wheel"+suffix,true,false))
		calipers.append(exterior.find_child("Caliper"+suffix,true,false))
		wheels.back().material_override = wheel_finish
		calipers.back().material_override = caliper_finish
	for lens in [front,rear]:
		lens.albedo_color = Color("b9cadc") if lens == front else Color("820315")
		lens.cull_mode = BaseMaterial3D.CULL_DISABLED
		lens.roughness = 0.14
		lens.emission_enabled = true
		lens.emission = Color("cfe9ff") if lens == front else Color("ff0e1e")
	exterior.find_child("FrontLens",true,false).material_override = front
	exterior.find_child("RearLens",true,false).material_override = rear
	if traffic:
		for mesh in exterior.find_children("*","MeshInstance3D",true,false):
			mesh.lod_bias = 0.45
			if mesh != body:
				mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for caliper in calipers:
			caliper.visible = false
	else:
		for side in [-1,1]:
			var lamp := SpotLight3D.new()
			lamp.position = Vector3(0.64*side,0.695,-2.49)
			lamp.rotation.x = -0.07
			lamp.light_color = Color("edf6ff")
			lamp.spot_range = 85
			lamp.spot_angle = 19
			lamp.light_energy = 11
			add_child(lamp)
			headlights.append(lamp)
	_update_lamps()

func set_paint(color: Color):
	tint = color
	paint.set_shader_parameter("tint",tint)

func set_night(on: bool):
	if on != night:
		night = on
		_update_lamps()

func _update_lamps():
	for lamp in headlights:
		lamp.visible = night
	front.emission_energy_multiplier = 2.4 if night else 0.22
	rear.emission_energy_multiplier = 2.2 if braking else (0.65 if night else 0.095)

func drive(speed_mps: float, steer_normalized: float, brake: bool, delta: float):
	if braking != brake:
		braking = brake
		_update_lamps()
	angle = fposmod(angle - speed_mps * delta / RADIUS,TAU)
	var spin := Basis(Vector3.RIGHT,angle)
	var steer := Basis(Vector3.UP,-steer_normalized * 0.38)
	for i in wheels.size():
		wheels[i].basis = steer * spin if i < 2 else spin
		if i < 2 and not traffic:
			var pivot := wheels[i].position
			calipers[i].transform = Transform3D(steer,pivot - steer * pivot)
