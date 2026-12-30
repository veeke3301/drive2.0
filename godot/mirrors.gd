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
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_texture = view.get_texture()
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
			var size: Vector2 = panel.mesh.size
			view.size = Vector2i(WIDTH[quality], roundi(WIDTH[quality] * size.y / size.x))
			panel.visible = true
			next_update[i] = now
		if now < next_update[i]:
			continue
		# Aim outwards on the flanks, leaving the rear quarter at the inner edge.
		# Eye movement changes the angle around the nominal driver's viewpoint.
		var p := panel.position
		if side != 0:
			p.x += .089 * side
			p.z += .042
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

func configure(spec: Dictionary):
	driver = spec.get("eye",DRIVER)
	var outer: Vector3 = spec.get("mirror",Vector3(.949,1.046,-.522))
	for side in [-1,1]:
		var surface = surfaces[side+1]
		surface.position = Vector3(outer.x*side,outer.y,outer.z)
		surface.mesh.size = Vector2(.14,.071) if spec.has("mirror") else Vector2(.168,.091)
	surfaces[1].position = spec.get("center",Vector3(0,1.29,-.55))
	surfaces[1].mesh.size = Vector2(.171,.05) if spec.has("mirror") else Vector2(.245,.075)
