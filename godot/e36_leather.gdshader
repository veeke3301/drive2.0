shader_type spatial;
render_mode cull_disabled;
uniform sampler2D hide_color : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D orm : filter_linear_mipmap_anisotropic, repeat_enable;

void fragment() {
	// Source LeatherGrainPBR uses different coordinates for grain and wear.
	ALBEDO = texture(hide_color, UV * 5.0).rgb * 0.5367652871;
	ROUGHNESS = texture(orm, UV2).g * 0.9;
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
