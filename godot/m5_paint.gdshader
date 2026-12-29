shader_type spatial;
render_mode cull_disabled;
uniform sampler2D atlas : source_color, filter_linear_mipmap_anisotropic;
uniform vec4 tint : source_color;

void fragment() {
	vec3 base = texture(atlas, UV).rgb;
	// Preserve colored badges and dark trim in the original shared atlas.
	float chroma = max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b));
	float coat = smoothstep(0.045,0.15,base.g)*(1.0-smoothstep(0.08,0.17,chroma));
	ALBEDO = mix(base, tint.rgb * clamp(base.g * 2.8,0.25,1.0),coat);
	ROUGHNESS = mix(0.43,0.22,coat);
	METALLIC = mix(0.28,0.58,coat);
	CLEARCOAT = 0.72 * coat;
	CLEARCOAT_ROUGHNESS = 0.16;
}
