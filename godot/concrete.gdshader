shader_type spatial;
varying vec2 p;
float hash(vec2 v) {
	vec3 q = fract(vec3(v.xyx)*.1031);
	q += dot(q,q.yzx+33.33);
	return fract((q.x+q.y)*q.z);
}
float noise2(vec2 v) {
	vec2 f=fract(v), i=floor(v);
	f=f*f*(3.-2.*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void vertex() {p=VERTEX.xz;}
void fragment(){
	float stain=noise2(p*1.6)*.52+noise2(p*5.)*.26+noise2(p*19.)*.15+noise2(p*68.)*.07;
	float grit=hash(floor(p*320.));
	vec2 edge=abs(fract(p/3.+.5)-.5);
	float seam=smoothstep(.496,.5,max(edge.x,edge.y));
	float ao=smoothstep(.0,.68,length(max(abs(p)-vec2(.72,1.88),0.)));
	float tyre=length((abs(p)-vec2(.825,1.49))*vec2(1.3,1.));
	ao*=smoothstep(.085,.42,tyre);
	ALBEDO=vec3(.135,.142,.15)*(.62+stain*.65+grit*.12-seam*.35)*mix(.09,1.,ao);
	ROUGHNESS=.19+.18*stain+grit*.04;
	SPECULAR=.58*ao;
	AO=ao;
	NORMAL_MAP=vec3(.5+.012*(grit-.5),.5+.01*(stain-.5),1.);
}
