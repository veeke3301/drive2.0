shader_type spatial;
render_mode cull_disabled;
uniform bool tail = false;
uniform float indicator = 0.;
uniform float power = 0.0;
varying vec3 local_point;

void vertex() {
	local_point = VERTEX;
}

float line(float d, float half_width, float aa) {
	return 1.0 - smoothstep(half_width-aa,half_width+aa,abs(d));
}

void fragment() {
	float x = abs(local_point.x);
	float y = local_point.y;
	float aa = clamp(fwidth(y)+fwidth(x)*0.45,0.0007,0.012);
	ROUGHNESS = 0.16;
	METALLIC = 0.33;
	CLEARCOAT = 0.9;
	CLEARCOAT_ROUGHNESS = 0.095;
	if (tail) {
		float h = y-0.785-0.10*(x-0.43)-0.07*smoothstep(0.65,0.85,x);
		float strip = line(h,0.012,aa);
		float eyebrow = line(h-0.059,0.008,aa)*smoothstep(0.43,0.53,x);
		float ribs = (0.74+0.26*cos(x*650.0)) * line(h-0.027,0.012,aa);
		ALBEDO = vec3(0.102,0.002,0.004) + ribs*vec3(0.14,0.012,0.008);
		EMISSION = vec3(1.0,0.008,0.002)*(strip+eyebrow+ribs*0.4)*power;
	} else {
		// Coordinates in metres across each curved lens. Two projector barrels
		// and light guides follow the rising lower edge of the housing.
		float h = y - 0.684 - (x-0.555)*0.145;
		float dx = abs(x-0.639)-0.081;
		vec2 p = vec2(dx*0.81,h);
		float r = length(p);
		float bowl = 1.0-smoothstep(0.034-aa,0.037+aa,r);
		float iris = 1.0-smoothstep(0.023-aa,0.026+aa,r);
		float chrome = line(r-0.032,0.003,aa);
		float reflected = 1.0-smoothstep(0.002,0.014+aa,length(p-vec2(-0.006,0.010)));
		float prism = .055+.025*cos(x*640.)*(1.-smoothstep(.002,.006,aa));
		float ring = line(r-.021,.0015,aa)*(.6+.4*sin(r*900.));
		float guide = line(max(abs(p.x)-0.054,-h-0.036),0.005,aa)
			*(1.0-smoothstep(0.003,0.009+aa,h));
		float stripe = line(h-0.047,0.0025,aa);
		ALBEDO = vec3(0.014,0.021,0.029) + vec3(0.65,0.78,1.0)*(
			.16*ring+0.19*bowl-0.17*iris+0.40*chrome+0.24*reflected+prism*smoothstep(0.81,0.84,x));
		EMISSION = vec3(0.70,0.85,1.0)*(guide*1.95+stripe*0.25+reflected*0.46+power*iris);
	}
	if (local_point.x*indicator > 0.) {
		float led = smoothstep(.55,.65,x)*line(y-(tail ? .882 : .727)-.13*(x-.65),.012,aa);
		EMISSION = mix(EMISSION,vec3(3.2,.71,.025),led);
	}
}
