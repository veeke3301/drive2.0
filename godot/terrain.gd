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
	return 5.*sin(distance/295.) + 1.7*sin(distance/113.) + 11.*sin(distance/913.)

func terrain_y(x: float, s: float) -> float:
	var a := absf(x)-shoulder
	var terrain := height(s) + smoothstep(0.,18.,a)*(.9*relief.get_noise_2d(x*6,s*6)-.4)
	if a<=18.:
		return terrain
	var ridge := absf(relief.get_noise_2d(x,s))
	var rock := absf(relief.get_noise_2d(x*3.6,s*3.1))
	var rubble := relief.get_noise_2d(x*9.,s*7.)
	var relief_scale := minf(a,580.)*smoothstep(18.,380.,a)
	return terrain + relief_scale*(.048+.34*ridge+.108*rock+.028*rubble)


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
			var x: float = side*(offsets[col]-14.+shoulder) if side else (2.*col-1.)*shoulder
			var y := base
			if side:
				y = terrain_y(x,d)
				var tint := smoothstep(7.,58.,y-base)
				var c := Color("bd9f7b").lerp(Color("594e4a"),tint)
				surface.set_color(c.darkened(.24*absf(relief.get_noise_2d(x*2.,d*2.))))
				surface.set_uv2(Vector2(tint,y))
			surface.set_uv(Vector2(x,d))
			surface.add_vertex(Vector3(x,y,-d))
			if col and row:
				var k := row*width+col
				for idx in corners:
					surface.add_index(k+idx)
	surface.generate_normals()
	return surface.commit_to_arrays()
