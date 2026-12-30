extends Node3D
# Bind only the four verified GLBs. Mesh order and pivots are specific to their hashes.
var profile: Dictionary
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
	var leather := ShaderMaterial.new()
	var nodes := model.find_children("*","MeshInstance3D",true,false)
	for i in nodes.size():
		var part: MeshInstance3D = nodes[i]
		var mat = part.mesh.surface_get_material(0)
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
			part.material_override = mat.duplicate()
			paints.append([part.material_override,mat.albedo_color])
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
			return
		var sub := ArrayMesh.new()
		arrays[Mesh.ARRAY_INDEX] = PackedInt32Array(groups[g])
		sub.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},part.mesh.surface_get_format(0) & (0xfff << Mesh.ARRAY_FORMAT_CUSTOM_BASE))
		sub.surface_set_material(0,part.mesh.surface_get_material(0))
		var piece := MeshInstance3D.new()
		piece.mesh = sub
		pivot.add_child(piece)
		piece.global_transform = part.global_transform
	part.queue_free()
	part.hide()

func set_paint(color: Color, original: bool):
	for entry in paints:
		entry[0].albedo_color = entry[1] if original else Color(color,entry[1].a)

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
