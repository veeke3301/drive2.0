shader_type spatial;
render_mode cull_disabled, depth_draw_never;
varying vec3 local_point;
varying flat float cabin;
void vertex() {
	local_point = VERTEX;
	vec3 eye = (inverse(MODELVIEW_MATRIX)*vec4(0.,0.,0.,1.)).xyz;
	cabin = float(abs(eye.x)<.84 && eye.z>-.92 && eye.z<1.6 && eye.y<1.5);
}
void fragment() {
	float edge = 1.-clamp(abs(dot(NORMAL,VIEW)),0.,1.);
	float rear = smoothstep(.34,.52,local_point.z);
	float brow = smoothstep(1.29,1.39,local_point.y)*(1.-step(-.2,local_point.z));
	float filament = 1.-smoothstep(.00045,.0009,abs(fract(local_point.y*38.)-.5)/38.);
	filament *= smoothstep(1.21,1.45,local_point.z)*(1.-smoothstep(.001,.006,fwidth(local_point.y)));
	ALBEDO = mix(vec3(.016,.033,.043),vec3(.11,.059,.034),filament);
	ROUGHNESS = .085;
	METALLIC = .13;
	SPECULAR = mix(.74,.08,cabin);
	ALPHA = clamp(mix(.32+.26*rear+.48*edge*edge,.065+.08*rear,cabin)+.23*brow+.34*filament,.05,.91);
}
