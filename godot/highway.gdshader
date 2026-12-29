shader_type spatial;
render_mode cull_disabled;

float hash(vec2 p) {
	vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
	q += dot(q,q.yzx+33.33);
	return fract((q.x+q.y)*q.z);
}

float noise2(vec2 p) {
	vec2 i=floor(p), f=fract(p);
	f=f*f*(3.0-2.0*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
		mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}

void fragment() {
	vec2 p=UV;
	float x=abs(p.x);
	float detail=1.-smoothstep(12.,75.,-VERTEX.z);
	float grit=(hash(floor(p*70.))-.5)*detail;
	float stain=noise2(p*vec2(2.,.09));
	float wear=noise2(p*14.);
	float edge=smoothstep(12.55,13.1,x+.22*grit+.18*stain);
	float tire=abs(abs(mod(x,3.6)-1.8)-.83);
	float groove=1.-smoothstep(.04,.40,tire);
	float patch=step(.94,hash(floor(p*vec2(.55,.21))));
	float crack=1.-smoothstep(.006,.035,abs(fract(x*.31+noise2(p*.51)*.65+wear*.04)-.5));
	vec3 asphalt=vec3(.092,.091,.094)*(.91+.3*stain+.56*grit-.12*groove-.19*patch-.35*crack*detail);
	float stripe=min(abs(x-10.8),abs(x-.12));
	if (mod(p.y,12.)<3.6) {
		stripe=min(stripe,min(abs(x-3.6),abs(x-7.2)));
	}
	float aa=clamp(fwidth(x)*.5,.008,.18);
	float paint=(1.-smoothstep(.072-aa,.072+aa,stripe))*clamp(.65+.6*wear+.6*grit,0.,1.);
	asphalt=mix(asphalt,x<.4 ? vec3(.87,.53,.065) : vec3(.73,.69,.59),paint);
	ALBEDO=mix(asphalt,vec3(.48,.32,.19)*(.85+.3*stain+grit*.7),edge);
	ROUGHNESS=.88-.14*groove-.14*patch;
}
