shader_type spatial;
render_mode cull_disabled;
uniform bool wet = false;

float grain(vec2 p) {
	vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
	q += dot(q,q.yzx+33.33);
	return fract((q.x+q.y)*q.z);
}

void fragment() {
	float x = abs(UV.x);
	float detail = (grain(floor(UV*65.))-.5)*(1.-smoothstep(6.,38.,-VERTEX.z));
	float track = 1.-smoothstep(.06,.38,abs(abs(x-2.23)-.75));
	float aa = clamp(fwidth(x)*.5,.008,.18);
	float dist = abs(x-4.28);
	if (mod(UV.y,9.)<3.) dist = min(dist,x);
	float mark = 1.-smoothstep(.078-aa,.078+aa,dist);
	vec3 asphalt = vec3(.083,.084,.085)*(.95+.69*detail-.18*track);
	vec3 field = mix(vec3(.23,.16,.09),vec3(.078,.10,.032),smoothstep(4.7,6.,x))*(1.+detail);
	ALBEDO = mix(asphalt,field,smoothstep(4.48,4.60,x+.16*detail));
	ALBEDO = mix(ALBEDO,vec3(.67,.64,.56),mark*(.83+.24*detail));
	ROUGHNESS = wet && x<4.6 ? .19+.11*track+.13*detail : .84;
	if (wet) ALBEDO *= .59;
}
