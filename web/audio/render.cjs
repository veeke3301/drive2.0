// MIT Engine Sound Generator runs at build time only, at its design rate.
// Capture the three independent outlets. Stagger primary lengths in firing order.
const fs=require("node:fs"),vm=require("node:vm");
let seed=76471,Generator;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const sandbox={Math:math,sampleRate:44100,AudioWorkletProcessor:class{port={}},
 registerProcessor:(name,g)=>Generator=g};
const moduleText=fs.readFileSync(__dirname+'/vendor/engine_sound_generator_worklet.js','utf8');
// Use per-cylinder valve timing jitter rather than shifting the whole firing order.
vm.runInNewContext(moduleText.replace('0.25*Math.random()','0.005*(Math.random()-.5)').replace('this.straightPipe.add (straightPipeInput,','this.straightPipe.add (straightPipeInput*this.cylindersCountInverse,'),sandbox);
const layouts={
 e34:[44,51,[45,42,47,45,43,48],235,[31,39,67],29],
 chaser:[37,40,[33,31,34,32,31,34],201,[28,39,43],33],
 sti:[39,56,[114,47,103,54],164,[32,46,57],24],
 x5:[52,57,[75,42,69,76,45,70,44,41],261,[42,64,76,90],36]
};
const [id,rpm]=process.argv.slice(2);
const [i,e,primaries,pipe,box,tip]=layouts[id];
const model=new Generator({processorOptions:{cylinders:primaries.length,
 intakeWaveguideLength:i,exhaustWaveguideLength:e,extractorWaveguideLength:36,
 intakeOpenReflectionFactor:.08,intakeClosedReflectionFactor:.89,
 exhaustOpenReflectionFactor:.06,exhaustClosedReflectionFactor:.92,
 ignitionTime:.014,straightPipeWaveguideLength:pipe,straightPipeReflectionFactor:.07,
 mufflerElementsLength:box,action:.38,outletWaveguideLength:tip,outletReflectionFactor:.11}});
model.cylinders.forEach((v,k)=>{
 v.extractorWaveguide=new v.extractorWaveguide.constructor(primaries[k],.01,.01);
 v.ignitionTime*=1+.044*Math.sin(k*2.7);
});
const tracks=[0,1,2].map(()=>[new Float32Array(44100*2)]);
model.process([],tracks,{rpm:[+rpm],throttle:[1]});
for(const [w] of tracks)process.stdout.write(Buffer.from(w.buffer));
