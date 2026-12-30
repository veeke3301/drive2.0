shader_type sky;

// Static noise keeps the reflection cubemap reusable between time-of-day changes.
uniform sampler2D clouds : repeat_enable, filter_linear_mipmap;
uniform vec3 zenith : source_color;
uniform vec3 horizon : source_color;
uniform vec3 ground : source_color;
uniform vec3 cloud_tint : source_color;

void sky() {
	vec3 d = EYEDIR;
	float h = max(0.0,d.y);
	float air = exp(-5.6*h);
	vec3 sky_color = mix(zenith, horizon, air);
	if (d.y < 0.0) {
		sky_color = mix(horizon,ground,smoothstep(0.0,0.22,-d.y));
	} else {
		vec2 uv = d.xz/(h+0.052)*vec2(.085,.12) + vec2(.37,.28);
		float broad = texture(clouds,uv).r;
		float detail = texture(clouds,uv*3.1+vec2(.5,.4)).r;
		float field = broad*.78 + detail*.22;
		float coverage = smoothstep(.582,.8,field)*smoothstep(.01,.12,h);
		sky_color = mix(sky_color,cloud_tint*(.72+.38*detail),coverage*.59);
		if (LIGHT0_ENABLED) {
			float dot_sun = clamp(dot(d,LIGHT0_DIRECTION),0.0,1.0);
			float glow = .38*pow(dot_sun,13.) + 1.4*pow(dot_sun,170.);
			float sun = smoothstep(.99994,.99998,dot_sun);
			sky_color += LIGHT0_COLOR*LIGHT0_ENERGY*(glow+sun*6.)*(1.-coverage*.78);
		}
	}
	// Distant ranges cover the gap beyond the streamed foothills. Sample a
	// closed circle in noise space so reflections and reverse views agree.
	if (d.y<.10 && d.y>-.11) {
		vec2 dir = normalize(d.xz);
		float broad = texture(clouds,dir*.54).r;
		float detail = texture(clouds,dir*2.35).r;
		float ridge = .013+.049*broad+.015*detail-.018*pow(abs(d.z),14.);
		float peak = 1.-smoothstep(ridge-.0016,ridge+.0016,d.y);
		float face = texture(clouds,dir*1.35+d.y*.6).r;
		vec3 rock = mix(horizon,ground,.45)*(.52+.38*face+.22*detail);
		sky_color = mix(sky_color,rock,peak*.81*smoothstep(-.105,-.012,d.y));
	}
	COLOR = sky_color*.51;
}
