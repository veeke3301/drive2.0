extends Node3D
## Adapted mdobby26 M5 exterior. Source credit and changes in ASSETS_LICENSES.md.
## Geometry is shared and the paint and lamp state belong to each vehicle.
const MODEL := preload("res://models/m5_2020.glb")
const PAINT := preload("res://m5_paint.gdshader")
const WHEEL_FINISH := preload("res://m5_wheel.gdshader")
const RADIUS := 0.335436
static var liners: ArrayMesh
static var glass := ShaderMaterial.new()
static var distant_glass := StandardMaterial3D.new()
var windows: MeshInstance3D
var cabin: MeshInstance3D
var exterior: Node3D = MODEL.instantiate()
var tint := Color("244f93")
var traffic := false
var headlights: Array[SpotLight3D] = []
var wheels: Array[MeshInstance3D] = []
var calipers: Array[MeshInstance3D] = []
var paint := ShaderMaterial.new()
var front := ShaderMaterial.new()
var rear := ShaderMaterial.new()
var night := false
var braking := false
var signal_side := 0.
var angle := 0.0

func _ready():
	add_child(exterior)
	var body: MeshInstance3D = exterior.find_child("Coachwork", true, false)
	paint.shader = PAINT
	paint.set_shader_parameter("atlas",body.mesh.surface_get_material(0).albedo_texture)
	set_paint(tint)
	body.material_override = paint
	if glass.shader == null:
		glass.shader = preload("m5_glass.gdshader")
		distant_glass.albedo_color = Color("192534")
		distant_glass.roughness = .13
		distant_glass.cull_mode = BaseMaterial3D.CULL_DISABLED
	windows = exterior.find_child("Windows",true,false)
	windows.material_override = distant_glass if traffic else glass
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
	if not liners:
		liners = make_liners()
	var arches := MeshInstance3D.new()
	arches.mesh = liners
	arches.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(arches)
	if traffic:
		cabin = MeshInstance3D.new()
		cabin.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		cabin.hide()
		add_child(cabin)
	front.shader = preload("res://m5_optics.gdshader")
	rear.shader = front.shader
	rear.set_shader_parameter("tail",true)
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
	front.set_shader_parameter("power",3.4 if night else 0.0)
	rear.set_shader_parameter("power",3.3 if braking else (0.94 if night else 0.14))

func drive(speed_mps: float, steer_normalized: float, brake: bool, delta: float):
	if braking != brake:
		braking = brake
		_update_lamps()
	angle = fposmod(angle - speed_mps * delta / RADIUS,TAU)
	var spin := Basis(Vector3.RIGHT,angle)
	var steer := Basis(Vector3.UP,-steer_normalized * 0.38)
	for i in wheels.size():
		wheels[i].basis = steer * spin if i < 2 else spin
		if i < 2 and calipers[i].visible:
			var pivot := wheels[i].position
			calipers[i].transform = Transform3D(steer,pivot - steer * pivot)


# Follow the four imported hubs. Close the inner wheel wells behind the
# tyres, retaining clearance for steering, without duplicating body panels.
func make_liners() -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var felt := StandardMaterial3D.new()
	felt.albedo_color = Color("101115")
	felt.roughness = .96
	felt.cull_mode = BaseMaterial3D.CULL_DISABLED
	surface.set_material(felt)
	for wheel in wheels:
		var hub := wheel.position
		var inner := Vector3(signf(hub.x)*.51,hub.y,hub.z)
		var lip := Vector3(signf(hub.x)*.875,hub.y,hub.z)
		for j in 28:
			var a := -.33 + j*(PI+.66)/28.
			var b := -.33 + (j+1)*(PI+.66)/28.
			var r := Vector3(0,sin(a),cos(a))*.392
			var t := Vector3(0,sin(b),cos(b))*.392
			for point in [inner,inner+r,inner+t,inner+r,lip+r,lip+t,inner+r,lip+t,inner+t]:
				surface.add_vertex(point)
	surface.generate_normals()
	return surface.commit()

func near_detail(enabled: bool, interior: Mesh):
	cabin.mesh = interior if enabled else null
	cabin.visible = enabled and interior != null
	windows.material_override = glass if cabin.visible else distant_glass
	for caliper in calipers:
		caliper.visible = enabled

func indicate(turn: float):
	if signal_side != turn:
		signal_side = turn
		front.set_shader_parameter("indicator",turn)
		rear.set_shader_parameter("indicator",turn)
