shader_type spatial;
render_mode cull_disabled;
uniform sampler2D finish_map : source_color, filter_linear_mipmap_anisotropic, hint_default_white;
uniform sampler2D finish_normal : hint_normal, filter_linear_mipmap_anisotropic;
uniform float relief = 0.0;
uniform vec4 pigment : source_color;
uniform bool graphite_atlas = false;
uniform bool factory = true;
varying vec3 local_point;
void vertex() {
	local_point = VERTEX;
}
void fragment() {
	vec3 base = texture(finish_map,UV).rgb;
	vec3 color = pigment.rgb * base;
	if (graphite_atlas) {
		// Recover shading from the very dark F90 baked paint atlas.
		float shade = dot(base,vec3(.21,.72,.07));
		color = factory ? base * .87 + (OUTPUT_IS_SRGB ? vec3(.40,.445,.495) : vec3(.133,.167,.210)) : pigment.rgb * clamp(shade * 13.0,.49,1.3);
	}
	float rim = 1.0 - clamp(abs(dot(NORMAL,VIEW)),0.,1.);
	// Fade the microflake pattern out before it aliases at driving distance.
	vec3 p = local_point * 880.;
	float weight = 1.0-smoothstep(.22,1.3,length(fwidth(p)));
	vec3 h = fract(floor(p)*vec3(.1031,.103,.0973));
	h += dot(h,h.yzx+33.33);
	float grain = weight*(fract((h.x+h.y)*h.z)-.5);
	ALBEDO = color*(1.0+.11*grain)*mix(vec3(1.),vec3(.64,.74,.85),rim*rim);
	METALLIC = .44;
	ROUGHNESS = .35+.075*grain;
	CLEARCOAT = .44;
	CLEARCOAT_ROUGHNESS = .36;
	NORMAL_MAP = texture(finish_normal,UV).rgb;
	NORMAL_MAP_DEPTH = relief;
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
