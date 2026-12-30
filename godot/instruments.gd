extends Node3D
## Original interior study. All coordinates in the adapted M5's metre space.
## Batch fixed surfaces by finish, separately for the wheel and the cabin.
var shell_mesh: ArrayMesh
var steering := Node3D.new()
var readout: Label3D
var revs: Label3D
var gear: Label3D
var needles: Array[Node3D] = []
var batches := {}
var rubber := finish("191a1d", 0.02, 0.76)
var leather := ShaderMaterial.new()
var piping := finish("bb7855", 0.02, 0.56)
var alloy := finish("acb4bc", 0.76, 0.29)
var dark := finish("242930", 0.48, 0.32)
var glass := finish("080c14", 0.12, 0.26)
var ice := finish("bcefff", 0.0, 0.35, 1.65)
var strip := finish("408dff", 0.03, 0.34, 1.2)
var red := finish("ff3526", 0.0, 0.35, 1.1)

func finish(hex: String, metal: float, rough: float, glow := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.metallic = metal
	m.roughness = rough
	m.emission_enabled = glow > 0
	m.emission = m.albedo_color
	m.emission_energy_multiplier = glow
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

func surface(mat: Material) -> SurfaceTool:
	if not batches.has(mat):
		var tool := SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		tool.set_material(mat)
		batches[mat] = tool
	return batches[mat]

func flush(parent: Node3D):
	var mesh := ArrayMesh.new()
	for tool in batches.values():
		tool.index()
		tool.generate_normals()
		tool.commit(mesh)
	var shell := MeshInstance3D.new()
	if not shell_mesh and parent == self:
		shell_mesh = mesh
	shell.mesh = mesh
	shell.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(shell)
	batches.clear()

func join_rings(tool: SurfaceTool, first: PackedVector3Array, second: PackedVector3Array):
	for i in first.size():
		var j := (i+1) % first.size()
		for p in [first[i],second[i],second[j],first[i],second[j],first[j]]:
			tool.add_vertex(p)

func curve(value: float, exponent: float) -> float:
	return signf(value) * pow(absf(value), exponent)

# Rounded upholstered volumes and shaped metal fascias.
func pad(p: Vector3, size: Vector3, mat: Material, angles := Vector3.ZERO, exponent := 0.31):
	var tool := surface(mat)
	var basis := Basis.from_euler(angles).scaled_local(size * 0.5)
	var prev := PackedVector3Array()
	for i in 9:
		var lat := PI * (i / 8.0 - 0.5)
		var radius := curve(cos(lat),exponent)
		var ring := PackedVector3Array()
		for j in 16:
			var a := j * TAU / 16
			var offset := Vector3(curve(cos(a),exponent)*radius,curve(sin(lat),exponent),curve(sin(a),exponent)*radius)
			ring.append(p + basis * offset)
		if i > 0:
			join_rings(tool,ring,prev)
		prev = ring

func pipe(path: PackedVector3Array, radius: float, mat: Material, sides := 7):
	var tool := surface(mat)
	var prev := PackedVector3Array()
	var axis := Vector3.BACK
	for i in path.size():
		var tangent := (path[mini(i+1,path.size()-1)] - path[maxi(i-1,0)]).normalized()
		if absf(tangent.dot(axis)) > 0.99:
			axis = Vector3.UP
		var cross := tangent.cross(axis).normalized()
		axis = cross.cross(tangent).normalized()
		var ring := PackedVector3Array()
		for j in sides:
			var a := TAU*j/sides
			ring.append(path[i] + radius*(cos(a)*axis + sin(a)*cross))
		if i > 0:
			join_rings(tool,prev,ring)
		prev = ring

func arc(center: Vector3, radius: float, a: float, b: float, thickness: float, mat: Material, segments := 32):
	var path := PackedVector3Array()
	for i in segments+1:
		var theta := lerpf(a,b,float(i)/segments)
		path.append(center + Vector3(cos(theta),sin(theta),0)*radius)
	pipe(path,thickness,mat,12 if thickness > 0.01 else 6)

func label(parent: Node3D, p: Vector3, height: float, text: String, color := Color.WHITE) -> Label3D:
	var display := Label3D.new()
	display.position = p
	display.font_size = 56
	display.pixel_size = height / 56
	display.outline_size = 0
	display.text = text
	display.modulate = color
	display.double_sided = false
	parent.add_child(display)
	return display

func seat(side: int, z: float, rear: bool):
	var x := 0.39*side
	var h := 0.04 if rear else 0.0
	pad(Vector3(x,.52,z-.24),Vector3(.51,.155,.51),leather,Vector3(.08,0,0),.48)
	pad(Vector3(x,.829-h,z),Vector3(.505,.65,.16),rubber,Vector3(.18,0,0))
	pad(Vector3(x,.85-h,z-.065),Vector3(.358,.56,.11),leather,Vector3(.18,0,0))
	for sign_x in [-1,1]:
		var edge: float = x+.21*sign_x
		pad(Vector3(edge,.82-h,z-.127),Vector3(.12,.58,.21),leather,Vector3(.24,-sign_x*.28,0),.57)
		pad(Vector3(edge,.577,z-.255),Vector3(.11,.114,.49),leather,Vector3(.05,0,0),.58)
		pipe([Vector3(edge,.601,z-.26),Vector3(edge,.92-h,z-.218),Vector3(edge,1.08-h,z-.14)],.002,piping)
		pipe([Vector3(x+.059*sign_x,1.08-h,z+.052),Vector3(x+.059*sign_x,1.23-h,z+.086)],.009,alloy)
	for i in 6:
		var y := .66+i*.064
		pipe([Vector3(x-.13,y-h,z-.123+(y-.85)*.18),Vector3(x+.13,y-h,z-.123+(y-.85)*.18)],.002,rubber,4)
	pad(Vector3(x,1.223-h,z+.077),Vector3(.266,.18,.156),leather,Vector3(.12,0,0),.55)

func cabin():
	for side in [-1,1]:
		seat(side,.31,false)
		seat(side,1.14,true)
		var s := float(side)
		for z in [-.161,.766]:
			pad(Vector3(.794*s,.695,z),Vector3(.103,.55,.954),rubber)
			pad(Vector3(.747*s,.757,z),Vector3(.064,.258,.812),leather,Vector3(.05,0,0),.49)
			pad(Vector3(.706*s,.675,z),Vector3(.124,.069,.666),rubber)
			pipe([Vector3(.706*s,.79,z-.29),Vector3(.681*s,.748,z-.183),Vector3(.684*s,.701,z+.06)],.013,alloy)
			pipe([Vector3(.733*s,.884,z-.45),Vector3(.727*s,.923,z+.41)],.003,strip)
			pipe([Vector3(.728*s,.899,z-.45),Vector3(.724*s,.94,z+.41)],.006,alloy)
		pipe([Vector3(.769*s,.947,-.746),Vector3(.69*s,1.171,-.488),Vector3(.592*s,1.359,-.193),Vector3(.55*s,1.395,.35),Vector3(.575*s,1.33,1.136),Vector3(.71*s,.993,1.406)],.039,rubber,12)
		pipe([Vector3(.765*s,.91,.32),Vector3(.564*s,1.375,.32)],.043,rubber)
	# Domed headlining follows the roof, with slim rails around the side glass.
	var headlining := ShaderMaterial.new()
	headlining.shader = preload("headlining.gdshader")
	pad(Vector3(0,1.389,.466),Vector3(1.151,.074,1.353),headlining,Vector3.ZERO,.40)
	pad(Vector3(0,1.363,-.075),Vector3(.24,.062,.214),dark)
	# Support and housing follow the centre reflector inside the windscreen.
	const Mirrors = preload("mirrors.gd")
	var mount := Mirrors.CENTER
	var facing := Vector3(0,Mirrors.CENTER_YAW,0)
	var back := Basis.from_euler(facing)*Vector3.FORWARD
	pad(mount+back*.016,Vector3(.235,.088,.03),rubber,facing,.19)
	pipe([mount+back*.022,mount+back*.027+Vector3.UP*.064,Vector3(-.124,1.349,-.298),Vector3(0,1.355,-.16)],.012,dark,10)
	for side in [-1,1]:
		var x: float = side*.068
		pad(Vector3(x,1.331,-.104),Vector3(.056,.008,.075),alloy)
		pad(Vector3(x,1.326,-.104),Vector3(.047,.006,.066),glass)
	pad(Vector3(0,.387,.33),Vector3(1.51,.086,2.095),rubber)
	pad(Vector3(0,.962,1.43),Vector3(1.31,.123,.52),dark)
	pad(Vector3(0,.535,-.04),Vector3(.266,.265,1.06),rubber)
	pad(Vector3(0,.646,-.228),Vector3(.243,.06,.432),alloy)
	pad(Vector3(0,.668,-.228),Vector3(.228,.047,.415),glass)
	pad(Vector3(0,.672,.175),Vector3(.251,.145,.384),leather)
	pad(Vector3(-.052,.74,-.182),Vector3(.062,.131,.094),dark,Vector3(-.22,0,0),.62)
	pad(Vector3(-.052,.797,-.195),Vector3(.054,.027,.088),alloy)
	pad(Vector3(.054,.698,-.17),Vector3(.09,.03,.09),alloy,Vector3.ZERO,.85)
	pad(Vector3(.054,.7,-.17),Vector3(.081,.037,.081),dark,Vector3.ZERO,.8)

func wheel():
	var tilt := Node3D.new()
	add_child(tilt)
	tilt.position = Vector3(-.39,.963,-.37)
	tilt.rotation.x = -.26
	tilt.add_child(steering)
	arc(Vector3.ZERO,.166,0,TAU,.018,rubber,80)
	arc(Vector3(0,0,.009),.153,0,TAU,.0014,piping,80)
	arc(Vector3.ZERO,.166,PI*.49,PI*.51,.0188,red,4)
	for side in [-1,1]:
		var s := float(side)
		pad(Vector3(s*.142,.039,0),Vector3(.037,.099,.034),rubber,Vector3(0,0,s*.23),.63)
		pad(Vector3(s*.107,-.003,-.002),Vector3(.102,.063,.029),alloy,Vector3(0,0,s*.1))
		pad(Vector3(s*.105,-.002,.01),Vector3(.086,.048,.019),dark,Vector3(0,0,s*.1))
		pad(Vector3(s*.099,.035,-.005),Vector3(.031,.022,.028),red)
		pad(Vector3(s*.119,.042,-.031),Vector3(.027,.104,.012),alloy,Vector3(0,0,s*.25))
		for i in 3:
			pipe([Vector3(s*.084,.012-i*.012,.021),Vector3(s*.104,.012-i*.012,.021)],.0011,ice,5)
		pad(Vector3(s*.122,0,.021),Vector3(.012,.024,.011),alloy)
		pipe([Vector3(s*.052,-.026,0),Vector3(s*.022,-.081,0),Vector3(s*.012,-.155,0)],.008,alloy)
	pad(Vector3(0,-.099,-.005),Vector3(.034,.12,.021),dark)
	pad(Vector3.ZERO,Vector3(.146,.136,.049),rubber,Vector3.ZERO,.81)
	arc(Vector3(0,0,.026),.025,0,TAU,.002,alloy)
	pad(Vector3(0,0,.026),Vector3(.048,.048,.005),glass,Vector3.ZERO,.93)
	emblem(steering,Vector3(0,0,.03),.024,preload("brand/mark.svg"))
	flush(steering)

func dial(x: float, tach: bool):
	var center := Vector3(x,1.003,-.562)
	arc(center,.059,-.67,3.81,.0016,dark)
	arc(center,.057,-.67,3.81,.001,strip)
	arc(center,.058,-.67,.08,.002,red)
	for j in 33:
		var theta := 3.81 - 4.48*j/32
		var axis := Vector3(cos(theta),sin(theta),0)
		pipe([center + axis*.056, center + axis*(.047 if j%4 == 0 else .052)],.001,ice if j<28 else red,4)
	# Keep tick labels between the needle sweep and the digital readouts.
	for j in [1,2,3]:
		var theta: float = 3.81 - 1.12*j
		var point := center+Vector3(.041*cos(theta),.041*sin(theta),.002)
		label(self,point,.009,str(j*(2 if tach else 80)),Color("b8d5ee"))
	flush(self)
	var needle := Node3D.new()
	needle.position = center + Vector3(0,0,.002)
	add_child(needle)
	needles.append(needle)
	# Flush each pointer independently so its rotation never changes the dash.
	pipe([Vector3(.039,0,0),Vector3(.059,0,0)],.0025,red)
	flush(needle)
	label(self,center+Vector3(0,-.021,.001),.012,"RPM" if tach else "km/h",Color("a7c7ec"))

func dash():
	pad(Vector3(0,.808,-.728),Vector3(1.539,.314,.365),rubber)
	pad(Vector3(0,.929,-.773),Vector3(1.543,.123,.446),rubber,Vector3(.08,0,0))
	pad(Vector3(0,.854,-.557),Vector3(1.503,.127,.063),leather)
	pipe([Vector3(-.75,.932,-.527),Vector3(-.256,.932,-.524),Vector3(.12,.919,-.524),Vector3(.733,.935,-.531)],.006,alloy)
	pipe([Vector3(-.747,.919,-.526),Vector3(-.256,.919,-.523),Vector3(.12,.906,-.523),Vector3(.733,.922,-.53)],.003,strip)
	# Twin-needle seam follows the top edge of the stitched fascia.
	for row in [0.,.004]:
		for j in 72:
			var x := -.61+.017*j
			pipe([Vector3(x,.895+row,-.525),Vector3(x+.011,.895+row,-.525)],.00085,piping,4)
	for x in [-.655,-.078,.078,.655]:
		pad(Vector3(x,.865,-.516),Vector3(.141,.069,.025),alloy)
		pad(Vector3(x,.865,-.508),Vector3(.136,.062,.025),glass)
		for j in 5:
			pipe([Vector3(x-.061,.842+j*.011,-.494),Vector3(x+.061,.842+j*.011,-.494)],.0027,dark,5)
		pad(Vector3(x,.867,-.491),Vector3(.024,.012,.009),alloy)
	pad(Vector3(0,.753,-.49),Vector3(.291,.153,.102),dark,Vector3(-.42,0,0))
	for x in [-.099,.099]:
		arc(Vector3(x,.773,-.433),.026,0,TAU,.004,alloy)
		label(self,Vector3(x,.773,-.429),.016,"21°")
	# Recessed climate controls and the hazard switch between the vents.
	for j in 5:
		var x := (j-2)*.024
		pad(Vector3(x,.767,-.425),Vector3(.022,.021,.01),rubber)
		pipe([Vector3(x-.005,.768,-.419),Vector3(x+.005,.768,-.419)],.001,ice)
	pipe([Vector3(-.009,.852,-.487),Vector3(0,.869,-.487),Vector3(.009,.852,-.487),Vector3(-.009,.852,-.487)],.0016,red)
	pad(Vector3(-.39,.99,-.672),Vector3(.409,.199,.208),rubber,Vector3.ZERO,.45)
	pad(Vector3(-.39,1.002,-.582),Vector3(.359,.142,.03),glass)
	pad(Vector3(0,1.018,-.654),Vector3(.306,.14,.037),dark)
	pad(Vector3(0,1.018,-.636),Vector3(.289,.126,.024),glass)
	emblem(self,Vector3(-.039,1.046,-.621),.162,preload("brand/vektra.svg"))
	label(self,Vector3(-.047,.992,-.621),.018,"SPORT     •     AWD",Color("88baff"))
	pipe([Vector3(-.126,1.02,-.621),Vector3(.126,1.02,-.621)],.001,strip)
	for j in 7:
		var x := .054+j*.009
		pipe([Vector3(x,.983,-.621),Vector3(x+.007,.983+.004*j,-.621)],.002,strip if j < 5 else red)
	readout = label(self,Vector3(-.49,1.009,-.559),.04,"0")
	revs = label(self,Vector3(-.29,1.009,-.559),.025,"800")
	gear = label(self,Vector3(-.39,1.006,-.556),.034,"D1",Color("efefef"))
	label(self,Vector3(-.39,.976,-.556),.014,"SPORT",Color("ff5740"))

func _ready():
	leather.shader = preload("upholstery.gdshader")
	leather.set_shader_parameter("dye",Color("683528"))
	cabin()
	dash()
	flush(self)
	wheel()
	dial(-.49,false)
	dial(-.29,true)

func update_dash(motion, steer: float):
	steering.rotation.z = -steer*2.85
	readout.text = str(roundi(motion.speed*3.6))
	revs.text = str(roundi(motion.rpm/10.0)*10)
	gear.text = "D%d" % motion.gear
	needles[0].rotation.z = 3.81 - 4.48*clampf(motion.speed*3.6/320,0,1)
	needles[1].rotation.z = 3.81 - 4.48*clampf(motion.rpm/8000,0,1)

func emblem(parent: Node3D, at: Vector3, width: float, texture: Texture2D):
	var badge := Sprite3D.new()
	badge.texture = texture
	badge.pixel_size = width/texture.get_width()
	badge.position = at
	badge.shaded = false
	badge.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	parent.add_child(badge)
