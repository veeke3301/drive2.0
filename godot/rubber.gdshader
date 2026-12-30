shader_type spatial;
render_mode cull_disabled;
uniform mat4 hub_space;
uniform float radius;
uniform float section;
varying vec3 hub;
void vertex() { hub = (hub_space * vec4(VERTEX,1.)).xyz; }
void fragment() {
	// Source tyres with no maps: four drainage grooves, staggered shoulder
	// cuts and fine raised sidewall bands, all in rotating hub coordinates.
	float x = hub.x / section;
	float r = length(hub.yz)/radius;
	float t = atan(hub.y,hub.z)*11.459156;
	float u = abs(x);
	float width = max(.01,fwidth(x));
	float groove = min(abs(u-.19),abs(u-.56));
	float tread = 1.-smoothstep(.025,.025+width,groove);
	float sipe = abs(fract(t-.72*u+step(0.,x)*.43)-.5);
	tread = max(tread,(1.-smoothstep(.045,.065+min(fwidth(t),.4),sipe))*smoothstep(.27,.75,u));
	float bands = min(abs(r-.80),abs(r-.926));
	float wall = 1.-smoothstep(.006,.007+fwidth(r),bands);
	float height = mix(.38*wall,-tread,smoothstep(.945,.992,r))*(1.-smoothstep(.07,.33,width));
	vec3 n = normalize(NORMAL);
	vec3 a = dFdx(VERTEX), b = dFdy(VERTEX);
	vec3 s = cross(b,n), v = cross(n,a);
	float det = dot(a,s);
	NORMAL = normalize(n-.0011*sign(det)*(dFdx(height)*s+dFdy(height)*v)/max(abs(det),.00000001));
	ALBEDO = (OUTPUT_IS_SRGB ? vec3(.151,.156,.16) : vec3(.020,.021,.022))*(1.+height*.64);
	ROUGHNESS = .73-.08*height;
	SPECULAR = .29;
}
