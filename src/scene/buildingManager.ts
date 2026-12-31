import {libraryCourtyardBuildings} from "./libraryCourtyardBuildings";
import {mainGate} from "../data/landmarksConfig.json";
import {neSportsCorner} from "./neSportsCorner";
import {northHeritageBlock} from "./northHeritageBlock";
import {libraryBuilding} from "./libraryBuilding";
import {buildingMaterials} from "./buildingMaterials";
import {eastSouthBuildings} from "./eastSouthBuildings";
import * as T from "three";
import source from "../data/mapData.json";
import {categories, type BuildingEntry, type MapData} from "../types/mapData";
import {disposeLayer} from "./gridFloor";

const key = "col3d.buildings.v1";
const colors = {
  academic:0xe8e3da, admin:0xdce3ea, landmark:0xe3d8cc,
  sports:0xc9cec8, facility:0xdfe4df, hostel:0xe6dfd9
};

export function greybox(entry: BuildingEntry) {
  const shape = new T.Shape(entry.footprint.map(([x,z])=>new T.Vector2(x,-z)));
  const geometry = new T.ExtrudeGeometry(shape,{depth:entry.heightM,bevelEnabled:false});
  const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({
    color:colors[entry.category],roughness:.88,metalness:.02,
    polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1
  }));
  mesh.rotation.x = -Math.PI/2;
  mesh.name = entry.id;
  mesh.castShadow = mesh.receiveShadow = true;
  const edges = new T.LineSegments(new T.EdgesGeometry(geometry,25),
    new T.LineBasicMaterial({color:0x414548,transparent:true,opacity:.48,depthWrite:false}));
  edges.renderOrder=7;
  mesh.add(edges);
  return mesh;
}

const finishRevision=14;
type Changes = {version?:number; entries:BuildingEntry[], removed:string[]};
export function buildingManager(scene:T.Scene, warn:(message:string)=>void, anisotropy:number){
  const palette=buildingMaterials(anisotropy);
  const finished=new T.Group();
  const outline=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    color:0x18cbb0,transparent:true,opacity:.95,depthTest:false,depthWrite:false,side:T.DoubleSide
  }));
  outline.renderOrder=12;
  outline.visible=false;
  finished.add(outline);
  scene.add(finished);
  const detailed=(entry:BuildingEntry)=>entry.renderMode==="pbr" && !!entry.facadePreset && entry.footprint.length===(entry.facadePreset==="north_heritage_block"?14:entry.facadePreset==="ne_sports_green_strip"?(entry.footprint.length===6?6:8):entry.facadePreset==="library_mgmt_veranda"?6:4);
  let model:ReturnType<typeof eastSouthBuildings>|undefined;
  let dirty=true;
  function rebuild(){
    if(!dirty) return;
    model?.dispose();
    model=eastSouthBuildings([...entries.values()].filter(detailed),palette.materials,libraryBuilding,northHeritageBlock,neSportsCorner,libraryCourtyardBuildings);
    finished.add(model.group);
    // The surveyed U-shaped draft is now represented by the rear wings.
    coveredRear=[...entries.values()].some(e=>detailed(e)&&e.facadePreset==="north_heritage_block");
    replaceDraft(replaced);
    dirty=false;
  }
  const drafts=new T.Group();
  scene.add(drafts);
  const entries = new Map<string,BuildingEntry>();
  const meshes = new Map<string,ReturnType<typeof greybox>>();
  const edits = new Map<string,BuildingEntry>();
  const removed = new Set<string>();
  let replaced="",coveredRear=false;
  const rearDraft="7ff98261-2c48-4222-b7d5-7750cb76dbe3";
  function replaceDraft(id:string){
    replaced=id;
    for(const mesh of meshes.values()) mesh.visible=mesh.name!==id&&!(coveredRear&&mesh.name===rearDraft);
  }
  let selected = "";

  function highlight(id:string){
    selected=id;
    const selectedEntry=entries.get(id);
    outline.visible=!!selectedEntry && detailed(selectedEntry);
    if(selectedEntry && outline.visible && outline.name!==id){
      const vertices:T.Vector3[]=[];
      selectedEntry.footprint.forEach(([x,z],i,points)=>{
        const [a,b]=points[(i+1)%points.length];
        const p=new T.Vector3(x,.34,z),q=new T.Vector3(a,.34,b);
        const n=new T.Vector3(z-b,0,a-x).normalize().multiplyScalar(.16);
        const A=p.clone().add(n),B=p.clone().sub(n),C=q.clone().sub(n),D=q.clone().add(n);
        vertices.push(A,B,C,A,C,D);
      });
      outline.geometry.dispose();
      outline.geometry=new T.BufferGeometry().setFromPoints(vertices);
      outline.name=id;
    }
    for(const [key,mesh] of meshes){
      mesh.material.emissive.setHex(key===id ? 0x22504a : 0);
      mesh.material.color.setHex(key===id ? 0xa6cfc3 : colors[entries.get(key)!.category]);
    }
  }
  function drop(id:string){
    const mesh=meshes.get(id);
    if(mesh) disposeLayer(mesh);
    meshes.delete(id);
    const old=entries.get(id);
    if(old && detailed(old)) dirty=true;
    entries.delete(id);
  }
  function render(entry:BuildingEntry){
    const old=entries.get(entry.id);
    if(detailed(entry)){
      if(!old || old.heightM!==entry.heightM || old.footprint!==entry.footprint ||
         old.facadePreset!==entry.facadePreset || old.renderMode!==entry.renderMode) dirty=true;
      const draft=meshes.get(entry.id);
      if(draft) disposeLayer(draft);
      meshes.delete(entry.id);
      entries.set(entry.id,entry);
      return;
    }
    if(old && detailed(old)) dirty=true;
    if(!old || !meshes.has(entry.id) || old.heightM!==entry.heightM || old.footprint!==entry.footprint){
      const mesh=greybox(entry);
      const previous=meshes.get(entry.id);
      if(previous) disposeLayer(previous);
      meshes.set(entry.id,mesh);
      mesh.visible=entry.id!==replaced&&!(coveredRear&&entry.id===rearDraft);
      drafts.add(mesh);
    }
    entries.set(entry.id,entry);
  }
  function load(list:BuildingEntry[]){
    for(const item of list){
      const entry={...item,heightM:item.heightM??10,floors:item.floors??3,renderMode:item.renderMode??"greybox"};
      if(!entry.id || !categories.includes(entry.category) || !(entry.heightM>0) ||
        !Array.isArray(entry.footprint) || entry.footprint.length<3 ||
        !entry.footprint.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))){
        warn("Skipped an invalid building entry.");
        continue;
      }
      render(entry);
    }
  }
  // Fit only the two stock drafts between the pier, the wall and the road.
  // Retain the source survey and any independently edited outlines.
  const survey=source.buildings as unknown as BuildingEntry[];
  const fitted=new Map<string,BuildingEntry["footprint"]>();
  const angle=T.MathUtils.degToRad(mainGate.yawDeg);
  const at=(u:number,d:number):[number,number]=>[
    mainGate.x+u*Math.cos(angle)+d*Math.sin(angle),
    mainGate.z-u*Math.sin(angle)+d*Math.cos(angle)];
  fitted.set("a54a1147-9151-479d-b761-f40efc6a5c9f",
    [at(7.38,-1.94),at(7.38,-.05),at(11.06,-.05),at(11.06,-3.79)]);
  fitted.set("3ded7d3e-2603-48d8-a1b1-d2c80bc1834d",
    [at(11.32,-4),at(11.32,-.05),at(16.62,-.05),at(16.62,-3.86)]);
  function fitDraft(item:BuildingEntry){
    const footprint=fitted.get(item.id);
    if(!footprint||item.renderMode!=="greybox")return item;
    const original=survey.find(b=>b.id===item.id);
    return JSON.stringify(item.footprint)===JSON.stringify(original?.footprint)?{...item,footprint}:item;
  }
  const base=survey.map(fitDraft);
  load(base);
  try{
    const changes:Changes=JSON.parse(localStorage.getItem(key)??"null");
    if(changes){
      for(const id of changes.removed){removed.add(id);drop(id)}
      // Upgrade only stale local greyboxes whose IDs now have a finished design.
      if((changes.version??0)<finishRevision){
        changes.entries=changes.entries.map(item=>{
          const target=base.find(f=>f.id===item.id);
          if((changes.version??0)>=13)return item;
          if(target?.facadePreset==="ne_sports_green_strip"||target?.facadePreset==="ne_white_garden_block")return {...item,...target,notes:item.notes??target.notes};
          if((changes.version??0)>=12)return item;
          if(target?.facadePreset==="library_mgmt_veranda"||target?.facadePreset==="library_itss_block")
            return {...item,...target,notes:item.notes??target.notes};
          if(((changes.version??0)<11&&target?.facadePreset==="north_quad_west")||
             ((changes.version??0)<10&&target?.facadePreset==="west_red_brick_two_story"))
            return {...item,...target,notes:item.notes??target.notes};
          if((changes.version??0)>=8)return item;
          if(target?.facadePreset==="south_cream_dormer" || target?.facadePreset==="south_west_h_roof" ||
            ((changes.version??0)<7 && target?.facadePreset==="north_heritage_block") || ((changes.version??0)<5 && target?.facadePreset==="library_memorial")) return {...item,...target,notes:item.notes??target.notes};
          if((changes.version??0)<4 && target?.id==="67047462-78e0-49a6-a6ba-3f06c1e03316" && item.facadePreset===target.facadePreset && item.renderMode==="pbr")
            return {...item,footprint:target.footprint};
          return target?.facadePreset && (item.renderMode==="greybox" || item.facadePreset!==target.facadePreset)
            ? {...item,...target,notes:item.notes??target.notes} : item;
        });
      }
      changes.entries=changes.entries.map(fitDraft);
      load(changes.entries);
      for(const item of changes.entries) if(entries.has(item.id)) edits.set(item.id,item);
      if((changes.version??0)<finishRevision) persist();
    }
  }catch{warn("Could not read local building edits.")}
  rebuild();
  function persist(){
    try{localStorage.setItem(key,JSON.stringify({version:finishRevision,entries:[...edits.values()],removed:[...removed]}))}
    catch{warn("Local save failed. Download mapData.json to keep edits.")}
  }
  function save(entry:BuildingEntry){
    render(entry);
    rebuild();
    highlight(selected);
    removed.delete(entry.id);
    edits.set(entry.id,entry);
    persist();
  }
  function remove(id:string){
    drop(id);
    rebuild();
    highlight("");
    edits.delete(id);
    removed.add(id);
    persist();
  }
  function reset(){
    try{localStorage.removeItem(key)}catch{warn("Could not reset local storage.");return}
    for(const id of entries.keys()) drop(id);
    removed.clear();
    edits.clear();
    load(base);
    rebuild();
    highlight("");
  }
  function pick(ray:T.Raycaster){
    const draft=drafts.visible?ray.intersectObjects([...meshes.values()].filter(m=>m.visible),false)[0]:undefined;
    const hit=finished.visible && model ? ray.intersectObjects(model.group.children,false)[0] : undefined;
    if(hit && (!draft || hit.distance<draft.distance)) return model?.identify(hit);
    return draft?.object.name;
  }
  function obstacles(){
    return [...entries.values()].filter(f=>detailed(f)?finished.visible:drafts.visible && !!meshes.get(f.id)?.visible);
  }
  function dispose(){
    model?.dispose();
    disposeLayer(outline);
    finished.removeFromParent();
    palette.dispose();
    disposeLayer(drafts);
  }
  function data():MapData{return {version:1,units:"meters",buildings:[...entries.values()]}}
  return {updatePassage:(open:boolean)=>model?.updatePassage(open),dispose,finished,obstacles,replaceDraft,drafts,entries,highlight,save,remove,reset,pick,data};
}
