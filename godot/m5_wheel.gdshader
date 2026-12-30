shader_type spatial;
render_mode cull_disabled;
uniform sampler2D atlas : source_color, filter_linear_mipmap_anisotropic;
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
	// Lathed surface and radial cooling holes fade below pixel resolution.
	float angle = atan(axle_position.y,axle_position.z+.00001);
	float near = 1.-smoothstep(.0012,.004,fwidth(r));
	float spiral = fract(angle*(22./6.2831853)+r*7.);
	float holes = length(vec2((spiral-.5)*.045,mod(r,.019)-.0095));
	float mask = (1.-smoothstep(.002,.0035,holes))*smoothstep(.085,.116,r);
	steel *= 1.-near*disc*(.64*mask+.044*sin(r*1750.));
	float groove = abs(fract(axle_position.x*32.)-.5);
	float tread = (1.-smoothstep(.04,.12,groove))*smoothstep(.323,.331,r);
	float ribs = abs(fract(angle*12.7324+abs(axle_position.x)*13.)-.5);
	tread = max(tread,(1.-smoothstep(.035,.12,ribs))*smoothstep(.057,.104,abs(axle_position.x))*smoothstep(.314,.326,r));
	ALBEDO = mix(steel, vec3(0.009, 0.010, 0.012) + base * .27, rubber);
	ALBEDO *= 1.-.6*tread*near;
	METALLIC = mix(0.84, 0.0, rubber);
	ROUGHNESS = mix(mix(0.24, 0.45, disc), 0.79, rubber);
}
