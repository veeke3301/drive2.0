extends Node
## Three rear-facing cameras share the vehicle's World3D. Mirror surfaces use
## their own visibility layer, so their render targets cannot feed each other.

const MIRROR_LAYER := 1 << 18
const WIDTH := [128, 192, 256, 384, 512]
const HZ := [6, 10, 15, 20, 30]
const DRIVER := Vector3(-0.39, 1.22, 0.03)
var targets: Array[SubViewport] = []
var cameras: Array[Camera3D] = []
var surfaces: Array[MeshInstance3D] = []
var next_update: Array[int] = []
var sizes := [Vector2.ZERO,Vector2.ZERO,Vector2.ZERO]
var driver := DRIVER
var vehicle: Node3D
var last_quality := -1
var enabled := false

func setup(car: Node3D):
	vehicle = car
	for side in [-1, 0, 1]:
		var center: bool = side == 0
		var point := Vector3(0, 1.29, -0.55) if center else Vector3(0.949 * side, 1.046, -0.522)
		var view := SubViewport.new()
		view.world_3d = car.get_world_3d()
		view.render_target_update_mode = SubViewport.UPDATE_DISABLED
		view.gui_disable_input = true
		add_child(view)
		targets.append(view)
		next_update.append(0)
		var cam := Camera3D.new()
		cam.cull_mask &= ~MIRROR_LAYER
		cam.keep_aspect = Camera3D.KEEP_WIDTH
		cam.fov = 54.0 if center else 46.0
		cam.near = 0.05
		cam.far = 700.0
		view.add_child(cam)
		cameras.append(cam)
		var panel := MeshInstance3D.new()
		panel.layers = MIRROR_LAYER
		panel.position = point
		panel.rotation.y = -side * 0.292
		panel.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var quad := QuadMesh.new()
		quad.size = Vector2(0.245, 0.075) if center else Vector2(0.168, 0.091)
		panel.mesh = quad
		sizes[side+1] = quad.size
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_texture = view.get_texture()
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		mat.texture_repeat = false
		mat.uv1_scale = Vector3(-1, 1, 1)
		mat.uv1_offset = Vector3(1, 0, 0)
		panel.material_override = mat
		panel.visible = false
		car.add_child(panel)
		surfaces.append(panel)

func refresh(active: bool, quality: int):
	quality = clampi(quality, 0, 4)
	if not active:
		if enabled:
			for i in targets.size():
				targets[i].render_target_update_mode = SubViewport.UPDATE_DISABLED
				surfaces[i].visible = false
		enabled = false
		return
	var eye := vehicle.get_viewport().get_camera_3d()
	var shift := Vector3.ZERO
	if eye:
		shift = (vehicle.to_local(eye.global_position) - driver).limit_length(0.2)
	var now := Time.get_ticks_msec()
	var interval := roundi(1000.0 / HZ[quality])
	for i in targets.size():
		var panel := surfaces[i]
		var side := i - 1
		var view := targets[i]
		if quality != last_quality or not enabled:
			var size: Vector2 = sizes[i]
			view.size = Vector2i(WIDTH[quality], roundi(WIDTH[quality] * size.y / size.x))
			panel.visible = true
			next_update[i] = now
		if now < next_update[i]:
			continue
		# Aim outwards on the flanks, leaving the rear quarter at the inner edge.
		# Eye movement changes the angle around the nominal driver's viewpoint.
		var p := panel.position
		if side != 0:
			p.x += .083 * side
			p.z += .042
		cameras[i].environment = eye.environment if eye else null
		var d := maxf((p - driver).length() - shift.z, 0.35)
		var yaw := PI + side * 0.244 - atan2(shift.x, d)
		var pitch := -0.065 - atan2(shift.y, d)
		var basis := Basis.from_euler(Vector3(pitch, yaw, 0))
		cameras[i].global_transform = vehicle.global_transform * Transform3D(basis, p)
		view.render_target_update_mode = SubViewport.UPDATE_ONCE
		next_update[i] = now + interval
		if not enabled:
			next_update[i] += roundi(i * interval / 3.0)
	last_quality = quality
	enabled = true

func configure(spec: Dictionary, rig):
	refresh(false,0)
	driver = spec.get("eye",DRIVER)
	for i in 3:
		var panel := surfaces[i]
		var side := i-1
		if not rig:
			var quad := QuadMesh.new()
			quad.size = Vector2(.245,.075) if side==0 else Vector2(.168,.091)
			sizes[i] = quad.size
			panel.mesh = quad
			panel.position = Vector3(0,1.29,-.55) if side==0 else Vector3(.949*side,1.046,-.522)
			panel.rotation.y = -side*.292
			continue
		var face: Array = rig.faces[i]
		if face.is_empty():
			push_error("Missing mirror face "+str(i))
			panel.mesh = null
			continue
		var bounds := AABB(face[0],Vector3.ZERO)
		for point in face: bounds = bounds.expand(point)
		sizes[i] = Vector2(Vector2(bounds.size.x,bounds.size.z).length(),bounds.size.y)
		panel.rotation = Vector3.ZERO
		panel.position = bounds.get_center()+Vector3.BACK*.002
		var positions := PackedVector3Array()
		var uv := PackedVector2Array()
		for point in face:
			positions.append(point-bounds.get_center())
			uv.append(Vector2((point.x-bounds.position.x)/bounds.size.x,(bounds.end.y-point.y)/bounds.size.y))
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = positions
		arrays[Mesh.ARRAY_TEX_UV] = uv
		var reflector := ArrayMesh.new()
		reflector.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		panel.mesh = reflector
