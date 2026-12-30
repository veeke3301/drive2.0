extends Node3D
# Bind only the four verified GLBs. Mesh order and pivots are specific to their hashes.
var profile: Dictionary
var faces := [[],[],[]]
var hubs := []
var wheels := []
var paints := []
var tails := []
var lenses := []
var readouts: Array[Label3D] = []
var lights := []
var glazing := {}
var roof_backings := {}
var cabin_view := false
var bounce := OmniLight3D.new()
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
	bounce.position = Vector3(0,profile.eye.y+.04,profile.eye.z-.08)
	bounce.light_color = Color("e6eeff")
	bounce.light_specular = .06
	bounce.light_energy = .09
	bounce.light_cull_mask = preload("mirrors.gd").PLAYER_LAYER
	bounce.omni_range = 1.16
	add_child(bounce)
	var leather := ShaderMaterial.new()
	var nodes := model.find_children("*","MeshInstance3D",true,false)
	for i in nodes.size():
		var part: MeshInstance3D = nodes[i]
		var mat = part.mesh.surface_get_material(0)
		# CLK 42 is an untextured duplicate at alpha zero in the GLB.
		# Godot can import it as a solid white sheet behind every window.
		if id=="clk" and mat.resource_name=="glass.int.005":
			part.hide()
			continue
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
		var key: String = mat.resource_name.to_lower()
		if id=="cs" and (key.begins_with("seats") or key.begins_with("steeringwheel")) and not mat.albedo_texture and not mat.normal_texture and mat.metallic<.25:
			var upholstery := ShaderMaterial.new()
			upholstery.shader = preload("upholstery.gdshader")
			upholstery.set_shader_parameter("dye",mat.albedo_color)
			upholstery.set_shader_parameter("to_car",global_transform.affine_inverse()*part.global_transform)
			part.material_override = upholstery
		if id=="clk" and key=="digital_gauges.003":
			bind_display(part)
		if id=="clk" and key=="frontlight.005":
			var lens := mat.duplicate() as StandardMaterial3D
			lens.emission_texture = mat.albedo_texture
			lens.emission = Color("def2ff")
			lens.emission_energy_multiplier = 1.45
			lens.emission_enabled = false
			part.material_override = lens
			lenses.append(lens)
		if mat.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		elif part.visible and not (i in profile.spin or i in profile.fixed):
			bind_roof(part,mat,id)
	for side in [-1,1]:
		var lamp := SpotLight3D.new()
		lamp.position = Vector3(side*.58,.64,-profile.length*.5-.02)
		lamp.rotation = Vector3(-.052,-side*.045,0)
		lamp.light_color = Color("edf4ff")
		lamp.spot_range = 85.
		lamp.spot_angle = 20.
		lamp.light_energy = 10.
		lamp.visible = false
		add_child(lamp)
		lights.append(lamp)

# The CLK has five blank LCD fields. Place glyphs on the original glass,
# using the centres of the quads in digital_gauges.003.
func bind_display(part: MeshInstance3D):
	var display := StandardMaterial3D.new()
	display.albedo_color = Color("10181e")
	display.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	display.cull_mode = BaseMaterial3D.CULL_DISABLED
	part.material_override = display
	var points: PackedVector3Array = part.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	var local := global_transform.affine_inverse()*part.global_transform
	for field in 5:
		var center := Vector3.ZERO
		for i in 4: center += local*points[field*4+i]
		var label := Label3D.new()
		label.position = center*.25+Vector3.BACK*.002
		label.rotation.x = -.105
		label.modulate = Color("ffa959") if field==1 else Color("def8ff")
		label.font_size = 48
		label.pixel_size = [.016,.023,.009,.019,.012][field]/48.
		label.outline_size = 0
		add_child(label)
		readouts.append(label)
	readouts[2].text = "RPM"
	readouts[4].text = "km/h"

func update_display(motion):
	if readouts.is_empty(): return
	readouts[0].text = str(roundi(motion.rpm/10.)*10)
	readouts[1].text = str(motion.gear)
	readouts[3].text = str(roundi(motion.speed*3.6))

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
		bounce.light_energy = .024 if night else .09
		stopping = brake
		for lamp in lights: lamp.visible = night
		for lens in lenses: lens.emission_enabled = night
		for mat in tails:
			mat.emission_enabled = night or brake
			mat.emission = Color(1,.018,.006)
			mat.emission_energy_multiplier = 2.4 if brake else .45

# Transparent GLB surfaces may be marked OPAQUE. Tint alone does not
# change their depth pass. Keep the decal texture and its original UVs.
func window(mat: StandardMaterial3D, opacity: float):
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.metallic = 0.
	mat.roughness = .085
	mat.metallic_specular = .56
	mat.render_priority = 1
	mat.albedo_color.a = opacity
	glazing[mat] = Vector2(opacity,mat.metallic_specular)

# Materials hit by upward rays from each driver's eye. These surfaces also
# contain trim outside the roof, so restrict the fabric pass in car space.
const LINERS := {"f90":"int_alc","e36":"black_trim","cs":"interior0011mtl","clk":"merrbokgor.005"}

func bind_roof(part: MeshInstance3D, mat: StandardMaterial3D, id: String):
	if mat.resource_name.to_lower()!=LINERS[id]: return
	var to_car := global_transform.affine_inverse()*part.global_transform
	var bounds := to_car*part.get_aabb()
	var roof_y: float = profile.eye.y+.095
	if not bounds.intersects(AABB(Vector3(-.48,roof_y,-.18),Vector3(.96,.43,1.24))): return
	var fabric := ShaderMaterial.new()
	fabric.shader = preload("headlining.gdshader")
	fabric.set_shader_parameter("to_car",to_car)
	fabric.set_shader_parameter("minimum_y",roof_y)
	roof_backings[part] = fabric

func set_cabin_view(inside: bool):
	if cabin_view == inside: return
	cabin_view = inside
	for part in roof_backings:
		part.material_overlay = roof_backings[part] if inside else null
	for mat in glazing:
		var outer: Vector2 = glazing[mat]
		mat.albedo_color.a = outer.x*.21 if inside else outer.x
		mat.metallic_specular = outer.y*.16 if inside else outer.y

# Only runtime materials on this GLB instance are adjusted. Original maps remain bound.
func detail(mat: StandardMaterial3D, id: String, i: int):
	var key: String = mat.resource_name.to_lower()
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if id=="clk" and key=="merrbokgor.005":
		# This is the inside of the roof, not the windscreen.
		mat.metallic = 0.
		mat.roughness = .92
		return
	if id=="cs" and key.begins_with("vehiclemobilephoneholder"):
		mat.albedo_color = Color("292b30")
		mat.roughness = .4
		mat.metallic = .16
	elif id=="cs" and key=="starroof1mtl":
		mat.emission_enabled = true
		mat.emission = Color("97baff")
		mat.emission_energy_multiplier = .32
	elif key in ["ext_glass","windowrf1mtl","doordsidef0021mtl","doordsider0021mtl","glass","rearwindow","windshield","glass_broken.003"]:
		mat.albedo_color = Color(.34,.44,.51)
		window(mat,.11 if key=="windshield" else (.26 if key=="rearwindow" else .18))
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
	# Retain the manufacturer's sidewall logos and normal maps when present.
	var source = piece.mesh.surface_get_material(0)
	if source.albedo_texture or source.normal_texture: return
	if name_key!="tire_tread" and not name_key.begins_with("meshestires"): return
	var mat := ShaderMaterial.new()
	mat.shader = preload("rubber.gdshader")
	mat.set_shader_parameter("hub_space",piece.transform)
	mat.set_shader_parameter("radius",profile.radius)
	mat.set_shader_parameter("section",.119 if name_key=="tire_tread" else .139)
	piece.material_override = mat
