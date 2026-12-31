import {neAprons,sportsSurfaces} from "./neSportsCorner";
import {academicPlan} from "./academicInteriors";
import mapData from "../data/mapData.json";
import type {BuildingEntry} from "../types/mapData";
import {quadElevation,pondOpening} from "./northQuadrangles";
import {terraceElevation,eastGateElevation,eastHandrails} from "./northHeritageBlock";
import {libraryLawn,yardPaint} from "./libraryLawn";
import settings from "../data/landmarksConfig.json";
import {macadam} from "./landmarkMaterials";
import {entranceSurface,fencePath} from "./fieldBoundary";
import * as T from "three";
import source from "../data/siteData.json";
import {levels,type SiteData,type SiteFeature,type SitePoint} from "../types/siteData";
import {center,contains,offset,outline,releaseGeometry,slab} from "./siteGeometry";
import {siteMaterials} from "./siteMaterials";
import {playingField} from "./playingField";
import {measure} from "./calibrator";

const fountainLawnId="54d9ddf6-1dbe-4dd0-ac5c-fdcfc276e965";
const key="col3d.site.v1"; // Keep the storage key so version 1 edits are migrated.
const retired=new Set([
  "c6181cbd-8b17-4a1f-8892-f079b82cb278",
  "e9988e64-e3a2-4df8-9c8d-820bd2ae7daa","4a71e525-c331-4830-9d51-140768495925",
  "cad7e743-2406-4eea-855b-55d071f6ca31","5b6c3054-61d7-4b18-80ad-88807f94c50e",
  "78ccf300-8173-45a5-8b54-8a81267183f9"
]);
export function migrateSite(old:SiteFeature[],version=1){
  const revised=(source.features as unknown as SiteFeature[]).filter(f=>
    (version<12 && ["Road / Plaza 4","Road / Plaza 2","Footpath 5"].includes(f.name)) ||
    (version<10 && ["Lawn 16","Lawn 17"].includes(f.name)) ||
    (version<13 && f.id==="519fa67f-bcf0-4c99-b02a-3bc968c8a4b1" /* West court and van yard */) || (version<8 && ["Road / Plaza 4","Plinth 19"].includes(f.name)) ||
    (version<7 && ["Plinth 19","Road / Plaza 4","Footpath 11","Tower apron","Gate garden"].includes(f.name)) || (version<4 && ["Road / Plaza 1","Road / Plaza 2","Road / Plaza 3","Road / Plaza 4","Footpath 5"].includes(f.name)));
  const records=new Map<string,SiteFeature>();
  for(const f of old) if(!retired.has(f.id)){
    records.set(f.id,version===1 && f.kind==="footpath" ? {...f,elevationM:.52} : f);
  }
  for(const f of revised) records.set(f.id,{...f,name:records.get(f.id)?.name??f.name});
  return [...records.values()];
}
export function carStripes(edge:SitePoint[],four:SiteFeature,line:(a:SitePoint,b:SitePoint)=>void){
  const depth=4.4,along=depth/Math.tan(T.MathUtils.degToRad(51));
  let station=1.35;
  for(let i=4;i<6;i++){
    const [x,z]=edge[i],dx=edge[i+1][0]-x,dz=edge[i+1][1]-z;
    const length=Math.hypot(dx,dz),c=dx/length,s=dz/length;
    for(;station<length;station+=2.5){
      if(i===5 && station+along>length-1.2)break;
      const a:SitePoint=[x+c*station+s*.055,z+s*station-c*.055];
      const b:SitePoint=[a[0]+along*c+depth*s,a[1]+along*s-depth*c];
      if(contains(four.points,...b))line(a,b);
    }
    station-=length;
  }
}

// Join the surveyed outer chains at their shared end points. The inner
// chain follows the actual fence, including the planter returns.
function roadPaint(entries:Map<string,SiteFeature>){
  const positions:number[]=[];
  function strip(points:SitePoint[],height:number,loop=false,half=.06){
    if(points.length<2)return;
    const a=offset(points,half,loop),b=offset(points,-half,loop);
    for(let i=0;i<points.length-(loop?0:1);i++){
      const j=(i+1)%points.length;
      for(const [x,z] of [a[i],a[j],b[j],a[i],b[j],b[i]])positions.push(x,height,z);
    }
  }
  const roads=[...entries.values()].filter(f=>f.kind==="road");
  const pads=roads.filter(f=>f.shapeMode==="polygon");
  function dashed(points:SitePoint[],height=.309,exclude:SiteFeature[]=[]){
    let station=0;
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],len=Math.hypot(u-x,v-z);
      const point=(s:number):SitePoint=>[x+(u-x)*s/len,z+(v-z)*s/len];
      for(let start=Math.floor(station/4.4)*4.4;start<station+len;start+=4.4){
        const from=Math.max(0,start-station),to=Math.min(len,start+2.2-station);
        if(to-from<=.001)continue;
        // Skip a whole dash if either end or any intervening edge enters a pad.
        const a=point(from),b=point(to);
        const crosses=([x,z]:SitePoint,[u,v]:SitePoint)=>{
          if(Math.max(x,u)<Math.min(a[0],b[0]) || Math.min(x,u)>Math.max(a[0],b[0]) ||
             Math.max(z,v)<Math.min(a[1],b[1]) || Math.min(z,v)>Math.max(a[1],b[1]))return false;
          const side=([p,q]:SitePoint)=>(u-x)*(q-z)-(v-z)*(p-x);
          const axis=([p,q]:SitePoint)=>(b[0]-a[0])*(q-a[1])-(b[1]-a[1])*(p-a[0]);
          return side(a)*side(b)<=0 && axis([x,z])*axis([u,v])<=0;
        };
        if(!exclude.some(({points:p})=>contains(p,...a)||p.some((v,j)=>crosses(v,p[(j+1)%p.length]))))
          strip([a,b],height);
      }
      station+=len;
    }
  }
  const [one,two,three,four]=source.features.slice(0,4).map(f=>entries.get(f.id));
  const surveyed=[one,two,three,four].every((road,i)=>{
    const original=source.features[i];
    return road?.kind==="road" && road.shapeMode===original.shapeMode &&
      road.points.length===original.points.length &&
      road.points.every(([x,z],j)=>x===original.points[j][0] && z===original.points[j][1]);
  });
  if(surveyed && one && two && three && four){
    const west=offset(one.points,-(one.widthM??10.56)/2+.9,false);
    // Follow exposed curb faces where the road slab runs beneath Plinth 19,
    // Footpath 11 and the four-step heritage landing.
    const northCurb:SitePoint[]=[
      [-20.04,-33.66],[-12.9,-32.79],
      [-12.5,-35.67],[24.36,-29.85],[24.36,-29.2],[31.42,-28.09],
      [31.72,-28.81],[56.92,-24.55]
    ];
    const outer=[...four.points.slice(10,18),...northCurb,...four.points.slice(28,43),...two.points.slice(1,37),
      ...three.points.slice(8,21).reverse()];
    // Leave the open street mouth unpainted across its width.
    // The plaza and Library service lane share a surface seam, not a curb.
    const border=offset([...three.points.slice(1,8).reverse(),...west],.24,false);
    border[0]=[-72.36,99.97];
    strip(border,.308);
    strip(offset(outer,.24,false),.308);
    const inner=fencePath([...entries.values()].filter(f=>f.kind==="tree_box"))
      .map(({x,z}):SitePoint=>[x,z]);
    const edge=offset(inner,-.24,true);
    strip(edge,.308,true);
    // Start beyond the plaza bend and carry spacing through the shallow
    // fence joint. Leave the northeast turn clear.
    carStripes(edge,four,(a,b)=>strip([a,b],.308,false,.055));
    // The survey combines straight corridors and junctions in two outlines.
    // Mark only their straight interiors, never the throat or Library apron.
    dashed([[-62.2,78],[-55.2,18],[-54.3,2],[-52.8,-7]],.309,pads);
    // Local frontage coordinates parallel to the surveyed building line.
    const northPoint=(x:number,d:number):SitePoint=>[x-d*.16,-33.6+.16*x+d*.987];
    for(const [start,count] of [[-46.6,4],[-11.7,12]]){
      const end=start+count*2.57;
      const stall=(x:number,d:number):SitePoint=>start< -30?[x,-35.65+d]:northPoint(x,d);
      for(const d of [.44,5.24])strip([stall(start,d),stall(end,d)],.311,false,.076);
      for(let i=0;i<=count;i++){
        const x=start+i*2.57;
        strip([stall(x,.44),stall(x,5.24)],.311,false,.076);
      }
    }
    dashed([[-52.8,-7],[-51,-16],[-48,-23],[-44,-26],[-39,-28],[-35,-29.5],[-31,-29.8],northPoint(-22,7.6),northPoint(58,7.6)],.311);
    const outsideLoop=pads.filter(p=>p!==two);
    dashed([[76.6,26],[77.4,43],[78.5,69],[78.5,84]],.309,outsideLoop);
    dashed([[54,111],[34,109.6],[13,107.4]],.309,outsideLoop);
    dashed([[-5,104],[-20,100.2],[-40,94.7]],.309,outsideLoop);
  }else{
    // Edited/custom traces can have a different topology.
    for(const road of roads)if(road){
      const ring=outline(road);
      const clockwise=T.ShapeUtils.isClockWise(ring.map(([x,z])=>new T.Vector2(x,z)));
      strip(offset(ring,clockwise?-.24:.24,true),road.elevationM+.008,true);
      if(road.shapeMode==="ribbon")dashed(road.points,road.elevationM+.009,pads);
    }
  }
  yardPaint(strip);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  return geometry;
}

export function siteManager(scene:T.Scene,anisotropy:number,warn:(s:string)=>void){
  let onChange=()=>{};
  const palette=siteMaterials(anisotropy);
  const {materials}=palette;
  materials.road.map?.dispose();
  materials.road.dispose();
  materials.road=macadam(anisotropy);
  const paint=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    color:0xebeef2,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1,
    depthWrite:false,side:T.DoubleSide
  }));
  paint.name="Campus road paint";
  paint.renderOrder=3;
  const ground=playingField(materials,anisotropy);
  const {field,pitch,curb}=ground;
  function rebuildSteps(){
    ground.rebuild([...entries.values()].filter(f=>f.kind==="tree_box"));
  }
  const markers=new T.Group(), features=new T.Group();
  scene.add(field,features,markers);
  const garden=libraryLawn(materials,anisotropy);
  scene.add(garden.root,paint);
  const entries=new Map<string,SiteFeature>();
  function refreshPaint(){
    paint.geometry.dispose();
    paint.geometry=roadPaint(entries);
  }
  const meshes=new Map<string,T.Group>();
  const surfaces=new Map<string,ReturnType<typeof surface>>();
  function surface(f:SiteFeature){
    const points=f.id===settings.entranceRoadId && f.kind==="road" && f.shapeMode==="ribbon"
      ? entranceSurface(f,[...entries.values()].filter(e=>e.kind==="tree_box"))
      : outline(f);
    const xs=points.map(p=>p[0]), zs=points.map(p=>p[1]);
    const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
    return {points,includes:(x:number,z:number)=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ&&contains(points,x,z)};
  }
  const heritage=eastHandrails();
  scene.add(heritage);
  let aprons=neAprons(mapData.buildings as BuildingEntry[]);
  let sportsHeight=sportsSurfaces(mapData.buildings as BuildingEntry[]);
  let blocks=mapData.buildings.map(b=>academicPlan(b as BuildingEntry));
  function setAcademicBuildings(entries:BuildingEntry[]){
    aprons=neAprons(entries);
    sportsHeight=sportsSurfaces(entries);
    blocks=entries.map(academicPlan);
  }
  function getGroundElevationAt(x:number,z:number,currentFootY?:number){
    for(const block of blocks){
      const height=block?.elevation(x,z,currentFootY);
      if(height)return height;
    }
    const lawn=garden.elevation(x,z);
    if(lawn<0)return lawn;
    let y=Math.max(ground.ground(x,z),lawn);
    for(const [id,f] of entries){
      if(f.kind!=="tree_box" && f.elevationM>y && surfaces.get(id)!.includes(x,z)) y=f.elevationM;
    }
    if(x>73&&x<91&&z<0&&z>-13)y=Math.max(y,sportsHeight(x,z));
    if(x>57&&z<14&&aprons.some(p=>contains(p,x,z)))y=Math.max(y,.32);
    return heritage.visible?Math.max(y,quadElevation(x,z),terraceElevation(x,z),eastGateElevation(x,z)):y;
  }
  function removeMesh(id:string){
    const old=meshes.get(id), marker=markers.getObjectByName(id);
    if(old) releaseGeometry(old);
    if(marker) releaseGeometry(marker);
    meshes.delete(id);
  }
  function render(f:SiteFeature){
    removeMesh(f.id);
    const group=new T.Group();
    const area=surfaces.get(f.id)!;
    const points=f.kind==="tree_box"?ground.exposedSoil(f.id,area.points):area.points;
    const holes:SitePoint[][]=[];
    // A box enclosed by paving cuts a real opening down to its soil.
    if(f.kind!=="tree_box") for(const box of entries.values()){
      if(box.kind!=="tree_box" || box.elevationM>f.elevationM) continue;
      const ring=surfaces.get(box.id)!.points;
      if(ring.every(([x,z])=>area.includes(x,z))) holes.push(ring);
    }
    if(f.id===fountainLawnId&&heritage.visible&&
       pondOpening.every(([x,z])=>area.includes(x,z)))holes.push(pondOpening);
    const mesh=slab(points,f.elevationM,f.name==="Footpath 5"?materials.westBrick:materials[f.kind],holes);
    mesh.castShadow=f.kind==="plinth";
    group.add(mesh);
    if(f.kind==="tree_box"){
      const [x,z]=center(area.points);
      const dot=new T.Mesh(new T.CircleGeometry(.105,16),materials.marker);
      dot.rotation.x=-Math.PI/2;
      dot.position.set(x,f.elevationM+.025,z);
      dot.name=f.id;
      markers.add(dot);
    }
    for(const child of group.children) child.name=f.id;
    features.add(group);
    meshes.set(f.id,group);
  }
  function valid(f:SiteFeature){
    return f && f.id && Object.hasOwn(levels,f.kind) && Number.isFinite(f.elevationM) && f.elevationM>0 &&
      Array.isArray(f.points) && f.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)) &&
      (f.shapeMode==="polygon"?f.points.length>=3:f.shapeMode==="ribbon"&&f.points.length>=2&&
      (f.widthM===undefined || (Number.isFinite(f.widthM)&&f.widthM>0))) && measure(outline(f)).area>1e-6;
  }
  function load(list:SiteFeature[]){
    for(const id of meshes.keys()) removeMesh(id);
    entries.clear();
    surfaces.clear();
    for(const f of list){
      if(!valid(f)){warn("Skipped an invalid site feature.");continue}
      entries.set(f.id,f);
    }
    entries.forEach(f=>surfaces.set(f.id,surface(f)));
    rebuildSteps();
    entries.forEach(render);
    refreshPaint();
  }
  function data():SiteData{return {version:13,units:"meters",features:[...entries.values()]}}
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(data()))}
    catch{warn("Local save failed. Download siteData.json to keep changes.")}
  }
  function update(id:string,f?:SiteFeature){
    if(f && !valid(f)) return false;
    const previous=entries.get(id);
    if(f && previous && f.points===previous.points && f.kind===previous.kind &&
      f.shapeMode===previous.shapeMode && f.elevationM===previous.elevationM &&
      f.widthM===previous.widthM && f.curbHeightM===previous.curbHeightM){
      entries.set(id,f);
      persist();
      return true;
    }
    if(f){
      entries.set(id,f);
      surfaces.set(id,surface(f));
      if(f.kind!=="tree_box") render(f);
    }else{
      removeMesh(id);
      entries.delete(id);
      surfaces.delete(id);
    }
    if(previous?.kind==="tree_box" || f?.kind==="tree_box"){
      rebuildSteps();
      renderBoxes();
      const road=entries.get(settings.entranceRoadId);
      if(road && road.kind==="road"){
        surfaces.set(road.id,surface(road));
        render(road);
      }
      const boxes=[previous,f].filter((box):box is SiteFeature=>box?.kind==="tree_box").map(outline);
      for(const other of entries.values()){
        if(other.id===id || other.kind==="tree_box") continue;
        const area=surfaces.get(other.id)!;
        if(boxes.some(ring=>ring.every(([x,z])=>area.includes(x,z)))) render(other);
      }
    }
    if([previous?.kind,f?.kind].some(k=>k==='road'||k==='tree_box'))refreshPaint();
    persist();
    onChange();
    return true;
  }
  function renderBoxes(){
    for(const f of entries.values()) if(f.kind==="tree_box") render(f);
  }
  function showField(value:boolean){
    field.visible=value;
    renderBoxes();
  }
  function reset(){
    load(source.features as unknown as SiteFeature[]);
    onChange();
    try{localStorage.removeItem(key)}catch{warn("Local storage unavailable.")}
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key)??"null");
    if(saved && (saved.version??1)<source.version){
      // Retain a restore point before replacing the old entrance traces.
      localStorage.setItem(key+".before-layout-v13",JSON.stringify(saved));
      load(migrateSite(saved.features,saved.version));
      persist();
    }else load(saved?.features??source.features);
  }catch{
    load(source.features as unknown as SiteFeature[]);
    warn("Could not load local site changes.");
  }
  function pick(ray:T.Raycaster){return ray.intersectObjects(features.children,true)[0]?.object.name}
  function dispose(){
    for(const group of [field,features,markers]) releaseGeometry(group);
    heritage.removeFromParent();heritage.geometry.dispose();heritage.material.dispose();heritage.dispose();
    paint.removeFromParent();paint.geometry.dispose();paint.material.dispose();
    materials.road.roughnessMap?.dispose();
    garden.dispose();
    ground.dispose();
    palette.dispose();
  }
  function setHeritageVisible(value:boolean){
    heritage.visible=value;
    const lawn=entries.get(fountainLawnId);
    if(lawn)render(lawn);
  }
  return {setAcademicBuildings,heritage,setHeritageVisible,garden,subscribe(fn:()=>void){onChange=fn},entries,field,showField,pitch,curb,markers,getGroundElevationAt,update,reset,pick,data,dispose};
}
