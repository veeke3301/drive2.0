shader_type spatial;
render_mode cull_disabled;
uniform vec4 dye : source_color;
uniform mat4 to_car = mat4(1.);
varying vec3 position_car;

void vertex() {
	position_car = (to_car * vec4(VERTEX, 1.)).xyz;
}
void fragment() {
	// Project in vehicle metres so the pitch is stable across model scales.
	vec3 p = position_car * 195.;
	vec3 n = abs(cross(dFdx(p), dFdy(p)));
	vec2 uv = n.x > max(n.y,n.z) ? p.yz : (n.y > n.z ? p.xz : p.xy);
	float footprint = max(length(dFdx(p)),length(dFdy(p)));
	float fade = 1. - smoothstep(.3, .92, footprint);
	uv.x += .5 * mod(floor(uv.y),2.);
	float hole = length(fract(uv)-.5);
	float pore = (1.-smoothstep(.085,.14+.32*footprint,hole))*fade;
	float fold = (1.-abs(dot(NORMAL,VIEW)));
	ALBEDO = dye.rgb * (1.-.78*pore) * (1.+.14*fold*fold);
	ROUGHNESS = .59+.23*pore;
	SPECULAR = .32;
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
