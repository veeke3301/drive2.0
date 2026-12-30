extends Node
## Three rear-facing cameras share the vehicle's World3D. Mirror surfaces use
## their own visibility layer, so their render targets cannot feed each other.

const PLAYER_LAYER := 1 << 17
const MIRROR_LAYER := 1 << 18
const WIDTH := [128, 192, 256, 384, 512]
const HZ := [6, 10, 15, 20, 30]
const CENTER := Vector3(-.127,1.237,-.422)
const CENTER_YAW := -.295
const DRIVER := Vector3(-0.39, 1.22, 0.03)
var targets: Array[SubViewport] = []
var cameras: Array[Camera3D] = []
var surfaces: Array[MeshInstance3D] = []
var next_update: Array[int] = []
var last_environment: Environment
var sizes := [Vector2.ZERO,Vector2.ZERO,Vector2.ZERO]
var driver := DRIVER
var vehicle: Node3D
var last_quality := -1
var enabled := false

# Keep the driver's own cabin and mirror housings out of the three rear
# views and the garage probe. The traffic fleet stays on the world layer.
func mark_player(root: Node3D):
	for part in root.find_children("*","GeometryInstance3D",true,false):
		part.layers = PLAYER_LAYER

func setup(car: Node3D):
	mark_player(car)
	vehicle = car
	for side in [-1, 0, 1]:
		var center: bool = side == 0
		var point := CENTER if center else Vector3(0.949 * side, 1.046, -0.522)
		var view := SubViewport.new()
		view.world_3d = car.get_world_3d()
		view.render_target_update_mode = SubViewport.UPDATE_DISABLED
		view.gui_disable_input = true
		add_child(view)
		targets.append(view)
		next_update.append(0)
		var cam := Camera3D.new()
		cam.cull_mask &= ~(MIRROR_LAYER | PLAYER_LAYER)
		cam.keep_aspect = Camera3D.KEEP_WIDTH
		cam.fov = 54.0 if center else 46.0
		cam.near = 0.05
		cam.far = 700.0
		view.add_child(cam)
		cameras.append(cam)
		var panel := MeshInstance3D.new()
		panel.layers = MIRROR_LAYER
		panel.position = point
		panel.rotation.y = CENTER_YAW if center else -side * 0.292
		panel.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var quad := QuadMesh.new()
		quad.size = Vector2(.213,.068) if center else Vector2(0.168, 0.091)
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
	var environment: Environment = eye.environment if eye else null
	var changed := environment != last_environment
	last_environment = environment
	var now := Time.get_ticks_msec()
	var interval := roundi(1000.0 / HZ[quality])
	for i in targets.size():
		var panel := surfaces[i]
		var side := i - 1
		var view := targets[i]
		if not panel.mesh:
			view.render_target_update_mode = SubViewport.UPDATE_DISABLED
			panel.visible = false
			continue
		if quality != last_quality or not enabled or changed:
			var size: Vector2 = sizes[i]
			view.size = Vector2i(WIDTH[quality], clampi(roundi(WIDTH[quality] * size.y / size.x),32,WIDTH[quality]))
			panel.visible = true
			next_update[i] = now
		if now < next_update[i]:
			continue
		# Aim from the actual glass centre. The lateral mirror looks into
		# the adjacent lane, the interior one follows the road behind.
		var p := panel.position
		cameras[i].environment = environment
		var d := maxf((p - driver).length() - shift.z, 0.35)
		var yaw := PI + side * 0.244 - atan2(shift.x, d)
		var pitch := -0.045 - atan2(shift.y, d)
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
	if rig: mark_player(rig)
	for i in 3:
		var panel := surfaces[i]
		var side := i-1
		if not rig:
			var quad := QuadMesh.new()
			quad.size = Vector2(.213,.068) if side==0 else Vector2(.168,.091)
			sizes[i] = quad.size
			panel.mesh = quad
			panel.position = CENTER if side==0 else Vector3(.949*side,1.046,-.522)
			panel.rotation.y = CENTER_YAW if side==0 else -side*.292
			continue
		var face: Array = rig.faces[i]
		panel.mesh = null
		sizes[i] = Vector2.ZERO
		if face.is_empty(): continue
		# Project onto the mirror's own horizontal axis, not the car's X
		# axis. Angled glass would otherwise compress the outer edge.
		var normal := Vector3.ZERO
		for t in range(0,face.size(),3):
			var a: Vector3 = face[t+1]-face[t]
			var b: Vector3 = face[t+2]-face[t]
			var n := a.cross(b)
			normal += n if n.z >= 0. else -n
		if normal.length_squared()<1e-12: continue
		normal = normal.normalized()
		var right := Vector3.UP.cross(normal).normalized()
		var up := normal.cross(right)
		var bounds := AABB(face[0],Vector3.ZERO)
		var uv := PackedVector2Array()
		for point in face:
			bounds = bounds.expand(point)
			uv.append(Vector2(right.dot(point),-up.dot(point)))
		var rect := Rect2(uv[0],Vector2.ZERO)
		for point in uv: rect = rect.expand(point)
		if rect.size.x < .03 or rect.size.y < .01: continue
		sizes[i] = rect.size
		panel.rotation = Vector3.ZERO
		panel.position = bounds.get_center()+normal*.002
		var positions := PackedVector3Array()
		for j in face.size():
			positions.append(face[j]-bounds.get_center())
			uv[j] = (uv[j]-rect.position)/rect.size
		var arrays := []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = positions
		arrays[Mesh.ARRAY_TEX_UV] = uv
		var reflector := ArrayMesh.new()
		reflector.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		panel.mesh = reflector
