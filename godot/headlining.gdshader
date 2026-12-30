shader_type spatial;
render_mode cull_disabled;

// Warp and weft in metres, independent of atlas UVs. Fade below one pixel.
uniform mat4 to_car = mat4(1.);
uniform float minimum_y = 0.;
uniform bool backing_only = false;
varying vec3 local_point;
void vertex() {
	local_point = (to_car * vec4(VERTEX, 1.)).xyz;
}
void fragment() {
	vec2 thread = local_point.xz * vec2(380., 460.);
	vec2 coverage = 1. - smoothstep(vec2(.15), vec2(.65), fwidth(thread));
	vec2 weave = sin(thread * 6.2831853) * coverage;
	float grain = dot(weave, vec2(.065, .04)) + .07 * weave.x * weave.y;
	if (backing_only && (FRONT_FACING || local_point.y < minimum_y ||
			abs(local_point.x) > .71 || local_point.z < -.48 || local_point.z > 1.36)) discard;
	if (!FRONT_FACING) NORMAL = -NORMAL;
	// A pressed edge above the windscreen and a soft strip of bounced light.
	float edge = 1. - smoothstep(.001,.0035,abs(local_point.z+.156));
	float fill = 1. - smoothstep(-.25,.68,local_point.z);
	float value = (1. + grain) * (1. - .36*edge);
	ALBEDO = (OUTPUT_IS_SRGB ? vec3(.30,.32,.35) : vec3(.073,.084,.10)) * value;
	EMISSION = (OUTPUT_IS_SRGB ? vec3(.073,.079,.09) : vec3(.006,.007,.009))
		* (.62+.58*fill)*value;
	ROUGHNESS = .91 - .05 * grain;
	SPECULAR = .18;
}
