shader_type spatial;
render_mode cull_disabled;


uniform bool desert = false;
uniform sampler2D aggregate : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D grain_normal : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;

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
	vec2 uv = p/(desert ? 5. : 7.);
	vec3 tex = texture(aggregate,uv).rgb;
	NORMAL_MAP = texture(grain_normal,uv).xyz;
	NORMAL_MAP_DEPTH = desert ? .49 : .64;
	if (desert) {
		float stone = dot(tex,vec3(.32,.54,.14));
		float stratum = dot(texture(aggregate,p/vec2(65.,43.)).rgb,vec3(.32,.54,.14));
		ALBEDO = pow(COLOR.rgb,vec3(2.2))*vec3(.61,.55,.49)*(.58+2.6*stone+1.5*stratum);
		float cliffs = smoothstep(.08,.62,UV2.x);
		if (cliffs > .001) {
			vec2 strata = vec2(p.x+p.y*.41,UV2.y*2.3+p.x*.18);
			float folds = noise2(strata*.042);
			float ledge = noise2(strata*.19+folds*3.);
			float crags = abs(noise2(p*.21+UV2.y*.12)-.5);
			vec3 iron = mix(vec3(.64,.62,.62),vec3(1.42,1.26,1.12),smoothstep(.24,.69,folds));
			ALBEDO *= mix(vec3(1.),iron*(.48+.85*ledge+.72*crags),cliffs);
		}
		ROUGHNESS = .92;
	} else {
		float width = 10.8;
		float detail=1.-smoothstep(12.,75.,-VERTEX.z);
		float grit=(hash(floor(p*70.))-.5)*detail;
		float stain=noise2(p*vec2(2.,.09));
		float wear=noise2(p*14.);
		float edge=smoothstep(width+1.75,width+2.30,x+.22*grit+.18*stain);
		float tire=abs(abs(mod(x,3.6)-1.8)-.83);
		float groove=1.-smoothstep(.04,.40,tire);
		float patch=step(.94,hash(floor(p*vec2(.55,.21))));
		float crack=1.-smoothstep(.006,.035,abs(fract(x*.31+noise2(p*.51)*.65+wear*.04)-.5));
		vec3 asphalt=mix(vec3(.035,.037,.039),tex*.52,.68)*(.91+.3*stain+.22*grit-.12*groove-.19*patch-.35*crack*detail);
		float stripe=min(abs(x-width),abs(x-.12));
		if (mod(p.y,12.)<3.6) {
			stripe=min(stripe,min(abs(x-3.6),abs(x-7.2)));
		}
		float aa=clamp(fwidth(x)*.5,.008,.18);
		float paint=(1.-smoothstep(.072-aa,.072+aa,stripe))*clamp(.65+.6*wear+.6*grit,0.,1.);
		asphalt=mix(asphalt,x<.4 ? vec3(.87,.53,.065) : vec3(.73,.69,.59),paint);
		ALBEDO=mix(asphalt,vec3(.22,.14,.08)*(.85+.28*stain+grit*.16),edge);
		ROUGHNESS=.88-.14*groove-.14*patch;
	}
}
