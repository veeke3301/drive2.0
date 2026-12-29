shader_type spatial;
render_mode cull_disabled;
uniform sampler2D atlas : source_color, filter_linear_mipmap_anisotropic;
uniform vec4 tint : source_color;

void fragment() {
	vec3 base = texture(atlas, UV).rgb;
	// Neutral grey painted panels and near-black seals share this atlas.
	float chroma = max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b));
	float coat = smoothstep(0.045,0.15,base.g)*(1.0-smoothstep(0.08,0.17,chroma));
	// Keep the baked variation under the pigment. A slight grazing-angle
	// change in pigment models the flop of a metallic automotive finish.
	float edge = 1.0 - clamp(abs(dot(NORMAL, VIEW)), 0.0, 1.0);
	vec3 pigment = tint.rgb * clamp(base.g * 5.4,0.25,1.08);
	pigment = mix(pigment, pigment * vec3(0.54,0.63,0.72), edge * edge);
	ALBEDO = mix(base, pigment, coat);
	ROUGHNESS = mix(0.51,0.245,coat);
	METALLIC = mix(0.16,0.57,coat);
	CLEARCOAT = 0.85 * coat;
	CLEARCOAT_ROUGHNESS = 0.14;
}
