extends RefCounted
# Stable IDs for input/replay records. Camera and pivot positions are in metres,
# with -Z forward. Powertrain parameters are estimates for testing.
const IDS := ["m5_2020","f90","cs","e36","clk"]
const DATA := {
	"m5_2020": {"title":"BMW M5 Competition","year":"2020    /    F90","author":"mdobby26","spec":"V8   •   460 кВт   •   750 Н·м   •   AWD"},
	"f90": {
		"title":"BMW M5 F90","year":"2018    /    F90","author":"Res1n",
		"hash":"f2e9df9ead345e038a218e88ff67f20acc5aa8cde2c548cab4b7cd809691b8a8",
		"origin":Vector3(-.007,.021,.032),"scale":1.0,
		"eye":Vector3(-.398,1.165,.125),"hood":Vector3(0,1.09,-1.23),
		"axles":Vector2(-1.589,1.381),"track":.793,"radius":.353,
		"length":4.99,"width":1.91,"mass":1855.,"base":2.982,"kw":441.,"nm":750.,
		"spec":"V8   •   441 кВт   •   750 Н·м   •   AWD",
		"spin":[42,43,121,122,123,124,125,126,127],"fixed":[39],"tail":[14],"paint":[111],
		"mirror":Vector3(.961,1.025,-.405),"center":Vector3(0,1.22,-.5)},
	"cs": {
		"title":"BMW M5 CS","year":"F90    /    CS","author":"fvrenbld",
		"hash":"37e6fd985cde847c4a8c314eff6464de3f370eb513f92944fcb5753647be748d",
		"origin":Vector3(5.835,0,-49.595),"scale":.2593,
		"eye":Vector3(-.396,1.15,.095),"hood":Vector3(0,1.10,-1.21),
		"axles":Vector2(-1.596,1.383),"track":.80,"radius":.351,
		"length":4.994,"width":1.91,"mass":1825.,"base":2.982,"kw":467.,"nm":750.,
		"spec":"V8   •   467 кВт   •   750 Н·м   •   AWD",
		"spin":[18,27,64,70,71,72,73,74,75,76,77,78,81,82,83,84],"fixed":[65],"tail":[5],"paint":[52,53],
		"mirror":Vector3(.97,1.03,-.52),"center":Vector3(0,1.22,-.565)},
	"e36": {
		"title":"BMW 318ti Compact","year":"E36    /    318ti","author":"Nothing Software",
		"hash":"22f6650ae58a7888663505882069e0f4850f8f67a615289f3aa3bc6e1abadf69",
		"origin":Vector3(.19,-.012,0),"scale":1.,
		"eye":Vector3(-.40,1.045,.17),"hood":Vector3(0,.965,-1.05),
		"axles":Vector2(-1.392,1.325),"track":.715,"radius":.3045,
		"length":4.226,"width":1.70,"mass":1250.,"base":2.70,"kw":103.,"nm":180.,
		"gears":[4.23,2.52,1.66,1.22,1.],"final":3.45,"rwd":true,
		"spec":"I4   •   103 кВт   •   180 Н·м   •   RWD",
		"spin":[4,5,6,7,9,10,11,13,14,15,16,17,18,19,20],"fixed":[8,12,21],"tail":[24,158],
		"mirror":Vector3(.84,.861,-.455),"center":Vector3(0,1.133,-.20)},
	"clk": {
		"title":"Mercedes CLK DTM","year":"2002    /    DTM","author":"Dave Love SketchFab",
		"hash":"4f56c47dda68ff218b718348b13d1d750f968a21edc1c1176700766fcb8fa44a",
		"origin":Vector3(0,-.008,-.06),"scale":1.,
		"eye":Vector3(-.35,.992,.35),"hood":Vector3(0,.90,-1.09),
		"axles":Vector2(-1.427,1.249),"track":.78,"radius":.3365,
		"length":4.667,"width":1.946,"mass":1080.,"base":2.675,"kw":338.,"nm":470.,
		"gears":[3.1,2.25,1.72,1.38,1.15,.97],"final":3.38,"rwd":true,
		"spec":"V8   •   338 кВт   •   470 Н·м   •   RWD",
		"spin":[44,46,47,48],"fixed":[45],"tail":[41],
		"mirror":Vector3(.876,.88,-.485),"center":Vector3(0,1.04,-.48)}
}
