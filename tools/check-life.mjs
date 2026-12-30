// Run with node tools/check-life.mjs. Uses Vite's TypeScript loader without a server.
import { runnerImport } from 'vite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Scene,Vector3 } from 'three';

const load=async path=>(await runnerImport('./src/'+path+'.ts',{configFile:false})).module;
const data=async name=>JSON.parse(await readFile(new URL('../src/data/'+name+'.json',import.meta.url)));
const {campusLife,walkView}=await load('life/campus');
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
rider.mesh.skeleton.dispose();
const scene=new Scene();
for(const mobile of [false,true]){
  globalThis.matchMedia=()=>({matches:mobile});
  const life=campusLife(scene,people,buildings,new Map(features.map(f=>[f.id,f])),config,ground,true,true);
  for(const id of ['class','grille','parking','north']){
    const {spawn:[x,z]}=walkView(id,buildings);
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
  assert.ok(car.position.distanceTo(new Vector3(-16.01,.312,-29.31))<.1,'north bay reached');
  assert.ok(scooters.length===2&&scooters.every(s=>s.position.z>100),'scooters cleared arch');
  assert.ok(life.blocks(car.position.x,car.position.z,.3),'parked car collision');
  life.dispose();
  assert.equal(scene.children.length,0);
}
people.dispose();
console.log('Campus life checks passed for both population settings.');
