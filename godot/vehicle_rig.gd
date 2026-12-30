extends Node3D
# Bind only the four verified GLBs. Mesh order and pivots are specific to their hashes.
var profile: Dictionary
var faces := [[],[],[]]
var hubs := []
var wheels := []
var paints := []
var tails := []
var lights := []
var phase := 0.
var night := false
var stopping := false
var steering_column: Node3D

func bind(model: Node3D, id: String):
	profile = preload("vehicle_profiles.gd").DATA[id]
	var basis := Basis(Vector3.UP, PI if id=="clk" else PI*.5).scaled(Vector3.ONE*profile.scale)
	model.transform = Transform3D(basis,-(basis*profile.origin))*model.transform
	add_child(model)
	for z in [profile.axles.x,profile.axles.y]:
		for side in [-1,1]:
			var hub := Node3D.new()
			hub.position = Vector3(profile.track*side,profile.radius,z)
			if id=="cs" and z>0: hub.position.y += .015
			add_child(hub)
			hubs.append(hub)
			var wheel := Node3D.new()
			hub.add_child(wheel)
			wheels.append(wheel)
	var bounce := OmniLight3D.new()
	bounce.position = Vector3(0,profile.eye.y+.04,profile.eye.z-.08)
	bounce.light_color = Color("e6eeff")
	bounce.light_specular = .06
	bounce.light_energy = .12
	bounce.omni_range = 1.16
	add_child(bounce)
	var leather := ShaderMaterial.new()
	var nodes := model.find_children("*","MeshInstance3D",true,false)
	for i in nodes.size():
		var part: MeshInstance3D = nodes[i]
		var mat = part.mesh.surface_get_material(0)
		detail(mat,id,i)
		if i in {"f90":[33],"cs":[11,60],"e36":[74,107],"clk":[31]}[id]:
			capture_face(part,id=="cs",i==11)
		if id=="f90" and i==95:
			# Stray sub-millimetre gauge strip extending 8.3 m behind the origin.
			part.hide()
		elif i in profile.spin or i in profile.fixed:
			split_wheels(part,i in profile.fixed,id=="cs" and i>=81)
		elif id=="e36" and i in [125,126]:
			if not steering_column:
				steering_column = Node3D.new()
				add_child(steering_column)
				steering_column.position = Vector3(-.401,.777,-.313)
			part.reparent(steering_column)
		elif i in profile.tail:
			part.material_override = mat.duplicate()
			tails.append(part.material_override)
		elif i in profile.get("paint",[]) or (id=="e36" and mat.resource_name=="car_paint"):
			var paint := ShaderMaterial.new()
			paint.shader = preload("coachwork.gdshader")
			paint.set_shader_parameter("graphite_atlas",id=="f90")
			if mat.albedo_texture: paint.set_shader_parameter("finish_map",mat.albedo_texture)
			if mat.normal_texture:
				paint.set_shader_parameter("finish_normal",mat.normal_texture)
				paint.set_shader_parameter("relief",mat.normal_scale)
			part.material_override = paint
			paints.append([paint,mat.albedo_color])
		if id=="e36" and mat.resource_name=="LeatherGrainPBR" and mat.roughness_texture and mat.albedo_texture:
			if not leather.shader:
				leather.shader = preload("e36_leather.gdshader")
				leather.set_shader_parameter("hide_color",mat.albedo_texture)
				leather.set_shader_parameter("orm",mat.roughness_texture)
			part.material_override = leather
		if mat.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for side in [-1,1]:
		var lamp := SpotLight3D.new()
		lamp.position = Vector3(side*.58,.64,-profile.length*.5-.02)
		lamp.rotation.x = -.07
		lamp.spot_range = 85.
		lamp.spot_angle = 19.
		lamp.light_energy = 11.
		lamp.visible = false
		add_child(lamp)
		lights.append(lamp)

func split_wheels(part: MeshInstance3D, fixed: bool, mixed: bool):
	# A single source surface can contain four wheels and unrelated bodywork.
	# Keep every triangle, UV, tangent, normal and original material.
	var arrays := part.mesh.surface_get_arrays(0)
	var points: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
	var groups := [[],[],[],[],[]]
	var local := global_transform.affine_inverse()*part.global_transform
	for t in range(0,indices.size(),3):
		var p := local*((points[indices[t]]+points[indices[t+1]]+points[indices[t+2]])/3.)
		var g := int(p.x>0)+2*int(p.z>0)
		if mixed and (absf(p.x)<.65 or Vector2(p.y-hubs[g].position.y,p.z-hubs[g].position.z).length()>.292):
			g = 4
		groups[g].append(indices[t])
		groups[g].append(indices[t+1])
		groups[g].append(indices[t+2])
	for g in 5:
		if groups[g].is_empty(): continue
		var pivot: Node3D = self if g==4 else (hubs[g] if fixed else wheels[g])
		if groups[g].size()==indices.size():
			part.reparent(pivot)
			tread(part)
			return
		var sub := ArrayMesh.new()
		arrays[Mesh.ARRAY_INDEX] = PackedInt32Array(groups[g])
		sub.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},part.mesh.surface_get_format(0) & (0xfff << Mesh.ARRAY_FORMAT_CUSTOM_BASE))
		sub.surface_set_material(0,part.mesh.surface_get_material(0))
		var piece := MeshInstance3D.new()
		piece.mesh = sub
		pivot.add_child(piece)
		piece.global_transform = part.global_transform
		tread(piece)
	part.queue_free()
	part.hide()

func set_paint(color: Color, original: bool):
	for entry in paints:
		entry[0].set_shader_parameter("pigment",entry[1] if original else color)
		entry[0].set_shader_parameter("factory",original)

func drive(speed: float, angle: float, brake: bool, dt: float, dark: bool):
	phase = fposmod(phase-speed*dt/profile.radius,TAU)
	for i in 4:
		wheels[i].rotation.x = phase
		if i<2: hubs[i].rotation.y = -angle
	if steering_column: steering_column.rotation.z = -angle*7.
	if night!=dark or stopping!=brake:
		night = dark
		stopping = brake
		for lamp in lights: lamp.visible = night
		for mat in tails:
			mat.emission_enabled = night or brake
			mat.emission = Color(1,.018,.006)
			mat.emission_energy_multiplier = 2.4 if brake else .45

# Only runtime materials on this GLB instance are adjusted. Original maps remain bound.
func detail(mat: StandardMaterial3D, id: String, i: int):
	var key := mat.resource_name.to_lower()
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if id=="clk" and key=="merrbokgor.005":
		# The window sponsor decal sheet is marked opaque in the source GLB.
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color.a = .15
		mat.metallic = 0.
		mat.roughness = .12
	if key in ["ext_glass","windowrf1mtl","doordsidef0021mtl","doordsider0021mtl","glass","rearwindow","windshield","glass_broken.003"]:
		mat.albedo_color = Color(.46,.55,.61,.16 if key!="windshield" else .09)
		mat.roughness = .085
		mat.metallic = 0.
		mat.metallic_specular = .68
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	elif key in ["body.007","frontlight.005","headlight_cover","infraglass.005","infraglass2.005"]:
		mat.metallic = .32 if key=="body.007" else .12
		mat.roughness = .24 if key=="body.007" else .115
		mat.clearcoat_enabled = true
		mat.clearcoat = .78
		mat.clearcoat_roughness = .14
	elif key in ["ext_tyre","tire.005","tire_tread"] or key.begins_with("meshestires"):
		mat.metallic = 0.
		mat.roughness = .76
		mat.metallic_specular = .28
		if not mat.albedo_texture: mat.albedo_color = Color("252627")
	elif key in ["rim.005","rims","m_rim_main_max","m_rim_main_max_0"] or key.begins_with("meshesrotor"):
		mat.metallic = .82
		mat.roughness = .25
		if key.begins_with("meshesrotor"): mat.albedo_color = Color("8c8981")
	elif key.begins_with("brake_disk") or key in ["disc.003","anistropic_rotors"]:
		mat.metallic = .86
		mat.roughness = .38
	elif key.begins_with("int_leather") or key=="int_seat":
		mat.metallic = 0.
		mat.roughness = .57
	elif id=="cs" and key.begins_with("miscdoorr"):
		mat.albedo_color = Color("645f56")
		mat.roughness = .30
		mat.metallic = .72
	elif id=="cs" and (key.begins_with("interior") or key.begins_with("seats") or key.begins_with("steeringwheel")):
		if mat.albedo_color.v<.09: mat.albedo_color = Color("26272b")
		mat.roughness = .6
	elif (id=="f90" and i==128) or (id=="e36" and i==69):
		mat.emission_enabled = true
		mat.emission_texture = mat.albedo_texture
		mat.emission = Color(.68,.81,1)
		mat.emission_energy_multiplier = .6
# Use the actual reflected surface outline, including curved edges. Keep the
# original mesh for exterior views. No rectangular overlay on imported cars.
func capture_face(part: MeshInstance3D, cs: bool, center: bool):
	var a := part.mesh.surface_get_arrays(0)
	var vertices: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var indices: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	var to_car := global_transform.affine_inverse()*part.global_transform
	for t in range(0,indices.size(),3):
		var p := to_car*vertices[indices[t]]
		var q := to_car*vertices[indices[t+1]]
		var r := to_car*vertices[indices[t+2]]
		var mid := (p+q+r)/3.
		var side := 0 if absf(mid.x)<.5 else int(signf(mid.x))
		if cs:
			if center:
				if absf(mid.x)>.132 or absf(mid.y-1.185)>.038 or absf(mid.z+.374)>.011: continue
			else:
				if absf(mid.x)<.869 or absf(mid.y-.993)>.066 or absf(mid.z+.531)>.053: continue
				# Isolate the glass plane from the right housing in shared surface 60.
				if absf(.34*absf(mid.x)-mid.z-.856)>.0027: continue
				if absf((q-p).cross(r-p).normalized().z)<.9: continue
		var face: Array = faces[side+1]
		face.append_array([p,q,r])

func tread(piece: MeshInstance3D):
	var name_key = piece.mesh.surface_get_material(0).resource_name.to_lower()
	if name_key!="tire_tread" and not name_key.begins_with("meshestires"): return
	var mat := ShaderMaterial.new()
	mat.shader = preload("rubber.gdshader")
	mat.set_shader_parameter("hub_space",piece.transform)
	mat.set_shader_parameter("radius",profile.radius)
	mat.set_shader_parameter("section",.119 if name_key=="tire_tread" else .139)
	piece.material_override = mat
