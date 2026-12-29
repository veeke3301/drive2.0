shader_type spatial;
render_mode cull_disabled;
uniform sampler2D atlas : source_color, filter_linear_mipmap;
varying vec3 axle_position;
void vertex() {
	axle_position = VERTEX;
}

void fragment() {
	// Wheel, disc and tyre share a draw. Wheel-local X follows the axle.
	float r = length(axle_position.yz);
	float rubber = smoothstep(0.255, 0.266, r);
	float disc = (1.0 - smoothstep(0.185, 0.198, r)) *
			(1.0 - smoothstep(0.098, 0.115, abs(axle_position.x)));
	vec3 base = texture(atlas, UV).rgb;
	vec3 rim = base * 0.85 + vec3(0.052, 0.058, 0.066);
	vec3 steel = mix(rim, vec3(0.27, 0.275, 0.28), disc * 0.78);
	ALBEDO = mix(steel, vec3(0.009, 0.010, 0.012) + base * 0.40, rubber);
	METALLIC = mix(0.84, 0.0, rubber);
	ROUGHNESS = mix(mix(0.24, 0.45, disc), 0.79, rubber);
}
