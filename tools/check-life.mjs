// Run with node tools/check-life.mjs. Uses Vite's TypeScript loader without a server.
import { runnerImport } from 'vite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Scene,Vector3 } from 'three';

const load=async path=>(await runnerImport('./src/'+path+'.ts',{configFile:false})).module;
const data=async name=>JSON.parse(await readFile(new URL('../src/data/'+name+'.json',import.meta.url)));
const {budget,spatialGrid}=await load('life/performance');
const {readCampus}=await load('life/campusAdapter');
const {campusLife}=await load('life/campus');
const {loadPeople}=await load('life/people');
const {collision}=await load('scene/collision');
const {academicPlan}=await load('scene/academicInteriors');
const {quadPoint,quadElevation}=await load('scene/northQuadrangles');
const {fencePath}=await load('scene/fieldBoundary');
const {features}=await data('siteData');
const config=await data('landmarksConfig');
const buildings=(await data('mapData')).buildings.filter(b=>b.renderMode==='pbr');
const plans=buildings.map(academicPlan);
const ground=(x,z,y)=>plans.find(plan=>plan?.elevation(x,z,y))?.elevation(x,z,y)||quadElevation(x,z)||.3;
const fence=fencePath(features.filter(f=>f.kind==='tree_box')).map(v=>[v.x,v.z]);
const move=collision(buildings,325,369,{trunks:[],walls:[],fence:{points:fence,widthM:.3}});
const glb=await readFile(new URL('../public/models/campus.glb',import.meta.url));
const people=await loadPeople(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength));
const rider=people.create(3);
rider.pose(0,0,0,'ride');
for(const side of [-1,1]){
  const grip=rider.joints['Hand'+side].localToWorld(new Vector3(0,-.06,0));
  assert.ok(grip.distanceTo(new Vector3(side*.283,1.048,.557))<.015,'handlebar grip');
}
const counts=[];
for(const distance of [0,10,24,55]){
  rider.detail(distance);
  counts.push(rider.mesh.geometry.index.count/3);
}
assert.ok(counts.every((v,i)=>v>0&&(!i||v<counts[i-1])), 'progressive mesh detail');
rider.detail(0);
assert.equal(rider.mesh.geometry.index.count/3,counts[0]);
const walker=people.acquire(2);
walker.mesh.position.set(2,3,4);
people.release(2,walker);
const reused=people.acquire(2);
assert.equal(walker,reused);
assert.equal(reused.mesh.position.length(),0);
people.release(2,reused);

const grid=spatialGrid();
const p=new Vector3(-.2,0,-.1);
grid.insert(p);
assert.ok(grid.blocked(.1,.1,0,.6));
assert.ok(!grid.blocked(.1,.1,3.4,.6));
grid.move(p,5,0,5);
assert.ok(!grid.blocked(.1,.1,0,.6));
assert.ok(grid.blocked(5,5,0,.6));

let ratio=2;
const quality=budget(true,{getPixelRatio:()=>ratio,setPixelRatio:v=>{ratio=v}});
const initial=ratio;
quality.update(.1);
assert.equal(ratio,initial,'one hitch does not lower quality');
for(let i=0;i<240;i++)quality.update(1/30);
assert.ok(ratio<initial);
for(let i=0;i<2400;i++)quality.update(1/120);
assert.equal(ratio,initial,'restores quality with sustained headroom');
quality.dispose();
assert.equal(ratio,2,'restore editor resolution');
const empty=readCampus([],new Map(),config);
assert.equal(empty.view('class'),undefined);
assert.equal(empty.view('parking'),undefined);
assert.equal(empty.view('north'),undefined);
assert.equal(empty.view('grille'),undefined);
const copy=new Map(structuredClone(features).map(f=>[f.id,f]));
const shifted=copy.get(config.entranceRoadId);
const original=readCampus([],copy,config).view('parking').spawn;
for(const point of shifted.points)point[0]+=65;
const modified=readCampus([],copy,config);
assert.ok(Math.abs(modified.view('parking').spawn[0]-original[0]-65)<.001);
assert.ok(!modified.connected,'disconnected gate must not spawn traffic');
shifted.points.length=1;
assert.equal(readCampus([],copy,config).view('parking'),undefined);
rider.mesh.skeleton.dispose();
const scene=new Scene();
for(const mobile of [false,true]){
  globalThis.matchMedia=()=>({matches:mobile});
  const missing=campusLife(scene,people,empty,ground,true,false);
  missing.update(.016,new Vector3(),move);
  assert.equal(scene.getObjectByName('Arriving car'),undefined);
  missing.dispose();
  const map=readCampus(buildings,new Map(features.map(f=>[f.id,f])),config);
  const life=campusLife(scene,people,map,ground,true,true);
  for(const id of ['class','grille','parking','north']){
    const {spawn:[x,z]}=map.view(id);
    assert.deepEqual(move(x,z,0,0,ground(x,z)),[x,z],id+' has static clearance');
    assert.ok(!life.blocks(x,z,ground(x,z)),id+' has dynamic clearance');
  }
  const [x,z]=quadPoint(-8,1.75);
  assert.ok(life.blocks(x,z,1.265),'closed grille');
  const car=scene.getObjectByName('Arriving car');
  const scooters=scene.getObjectsByProperty('name','Moving scooter');
  const camera=new Vector3(x+3,2.965,z);
  for(let i=0;i<40;i++)life.update(.1,camera,move);
  assert.ok(!life.blocks(x,z,1.265),'open grille');
  camera.set(-70,2,85);
  for(let i=0;i<560;i++)life.update(.1,camera,move);
  const bay=map.cars[1].p;
  assert.ok(Math.hypot(car.position.x-bay.x,car.position.z-bay.z)<.1,'north bay reached');
  assert.ok(scooters.length===2&&scooters.every(s=>s.position.z>100),'scooters cleared arch');
  assert.ok(life.blocks(car.position.x,car.position.z,.3),'parked car collision');
  life.dispose();
  assert.equal(scene.children.length,0);
}
if(process.argv.includes('--bench'))for(const mobile of [false,true]){
  globalThis.matchMedia=()=>({matches:mobile});
  const t0=performance.now();
  const snapshot=readCampus(buildings,new Map(features.map(f=>[f.id,f])),config);
  const life=campusLife(scene,people,snapshot,ground,true,true);

  const setup=performance.now()-t0, times=[];
  const [x,z]=snapshot.view("parking").spawn;
  const camera=new Vector3(x,2,z);
  let meshes=0,unculledTriangles=0;
  for(let i=0;i<720;i++){
    const start=performance.now();
    life.update(1/60,camera,move);
    scene.updateMatrixWorld();
    if(i>=120)times.push(performance.now()-start);
  }
  scene.traverseVisible(m=>{
    if(!m.isMesh)return;
    meshes++;
    unculledTriangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1)
  });
  times.sort((a,b)=>a-b);
  console.log({mobile,setup,median:times[300],p95:times[570],meshes,unculledTriangles});
  life.dispose();
}
people.dispose();
console.log('Campus life checks passed for both population settings.');
