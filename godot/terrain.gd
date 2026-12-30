extends RefCounted
## Pure geometry generation. Worker never touches the scene tree or GPU objects.
var relief: FastNoiseLite
var offsets: PackedFloat32Array
var shoulder: float

func _init(noise: FastNoiseLite, columns: PackedFloat32Array, edge: float):
	relief = noise
	offsets = columns
	shoulder = edge

func section(s: int) -> Array:
	return [strip(s,0),strip(s,-1),strip(s,1)]

func height(distance: float) -> float:
	# Long undulations with occasional short crests, maximum grade below 6%.
	return 10.*sin(distance/815.) + 5.7*sin((distance-182.)/264.) + 2.05*sin((distance-100.)/125.) + .42*sin(distance/54.)

func terrain_y(x: float, s: float) -> float:
	var a := absf(x)-shoulder
	# Wind-shaped foothills lead into broad, intermittent ridges. Keep the
	# shoulder level, and attenuate high frequencies on distant slopes.
	var base := height(s)
	var bank := smoothstep(0.,11.,a)
	var sand := relief.get_noise_2d(x*4.2,s*3.1)
	var dunes := relief.get_noise_2d(x*1.35,s*.91)
	var near := bank*(.88*sand-.29)+smoothstep(5.,114.,a)*(3.1+6.*dunes)
	if a<69.:
		return base+near
	var basin := relief.get_noise_2d(x*.37+350.,s*.29)
	var ridge := relief.get_noise_2d(x*.61,s*.54+120.)
	var shoulder_height := smoothstep(69.,530.,a)
	var folds := 1.-absf(dunes)
	var rock := sin(folds*6.+ridge*7.)*.9+2.6*sand
	var massif := 16.+69.*smoothstep(-.45,.58,basin+.72*ridge)+14.*dunes+1.55*rock
	return base+near+massif*shoulder_height

func strip(s: int, side: int) -> Array:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var width := offsets.size() if side else 2
	var corners := PackedInt32Array([-width-1,-1,0,-width-1,0,-width])
	if side < 0:
		corners.reverse()
	# UV.x is world X, UV.y follows -Z. Reuse this basis for rock grain.
	surface.set_tangent(Plane(1,0,0,1))
	for row in range(21):
		var d := s+row*8
		var base := height(d)
		for col in range(width):
			var x: float = side*(offsets[col]) if side else (2.*col-1.)*shoulder
			var y := base
			if side:
				y = terrain_y(x,d)
				var tint := smoothstep(7.,54.,y-base)
				var c := Color("dcc6a2").lerp(Color("726866"),tint)
				surface.set_color(c.darkened(.085*absf(relief.get_noise_2d(x*1.3,d*1.1))))
				surface.set_uv2(Vector2(tint,y))
			surface.set_uv(Vector2(x,d))
			surface.add_vertex(Vector3(x,y,-d))
			if col and row:
				var k := row*width+col
				for idx in corners:
					surface.add_index(k+idx)
	surface.generate_normals()
	return surface.commit_to_arrays()
