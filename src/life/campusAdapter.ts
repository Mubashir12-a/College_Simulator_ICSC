import * as T from "three";
import type { BuildingEntry,Corner } from "../types/mapData";
import type { SiteFeature } from "../types/siteData";
import type { LandmarksConfig } from "../types/landmarks";
import { academicPlan } from "../scene/academicInteriors";
import { bikeStripes } from "../scene/campusLandmarks";
import { carStripes } from "../scene/siteManager";
import { fencePath } from "../scene/fieldBoundary";
import { contains,offset } from "../scene/siteGeometry";
import { gateView } from "./gate";
import layout from "../data/layoutConfig.json";
import survey from "../data/siteData.json";

type Room={seats:T.Vector3[],teacher:T.Vector3,door:T.Vector3};
export type Bay={p:T.Vector3,yaw:number};
export type Campus=ReturnType<typeof readCampus>;

// Map a fractional distance along a surveyed centreline and a signed
// perpendicular offset in metres. Extend the end tangents into junctions.
function ribbon(feature?:SiteFeature){
  if(!feature||feature.shapeMode!=="ribbon")return;
  const segments:{x:number,z:number,dx:number,dz:number,start:number,end:number}[]=[];
  let length=0;
  for(let i=1;i<feature.points.length;i++){
    const [x,z]=feature.points[i-1],[u,v]=feature.points[i];
    const size=Math.hypot(u-x,v-z);
    if(size<.01)continue;
    segments.push({x,z,dx:(u-x)/size,dz:(v-z)/size,start:length,end:length+size});
    length+=size;
  }
  if(!segments.length)return;
  const at=(fraction:number,side=0):Corner=>{
    const s=fraction*length;
    const {x,z,dx,dz,start}=segments.find(e=>e.end>=s)??segments[segments.length-1];
    return [x+dx*(s-start)-dz*side,z+dz*(s-start)+dx*side];
  };
  return {at,length,width:feature.widthM??6,yaw:Math.atan2(-segments[0].dx,-segments[0].dz)};
}

function classroomView(entries:BuildingEntry[]){
  for(const entry of entries){
    const plan=academicPlan(entry);
    if(!plan||plan.id===1)continue;
    const rooms:Room[]=[];
    plan.build(()=>{},()=>{},rooms);
    if(!rooms.length||rooms[0].seats.length<2)continue;
    const p=rooms[0].seats[0].clone().lerp(rooms[0].seats[1],.5);
    const q=plan.basis.world([0,0,1]).sub(plan.basis.world([0,0,0])).normalize();
    return {spawn:[p.x+q.x*5.23,p.z+q.z*5.23] as Corner,yaw:Math.atan2(q.x,q.z)};
  }
}

// Doorways are open to players. Pedestrians keep a shoulder's clearance
// from every live building outline, including entrances and open passages.
function outdoorSpace(entries:BuildingEntry[]){
  const buildings=entries.map(({footprint})=>{
    const xs=footprint.map(p=>p[0]),zs=footprint.map(p=>p[1]);
    return {footprint,left:Math.min(...xs)-.34,right:Math.max(...xs)+.34,
      top:Math.min(...zs)-.34,bottom:Math.max(...zs)+.34};
  });
  return (x:number,z:number)=>{
    for(const {footprint,left,right,top,bottom} of buildings){
      if(x<left||x>right||z<top||z>bottom)continue;
      if(contains(footprint,x,z))return false;
      let [a,b]=footprint[footprint.length-1];
      for(const [u,v] of footprint){
        const dx=u-a,dz=v-b;
        const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);
        if((x-a-dx*t)**2+(z-b-dz*t)**2<.34**2)return false;
        a=u;b=v;
      }
    }
    return true;
  };
}

function bayCollector(result:Bay[],spacing:number){
  let last:T.Vector3|undefined;
  return (a:T.Vector3,b:T.Vector3)=>{
    const mid=a.clone().lerp(b,.5);
    if(last&&last.distanceTo(mid)<spacing)
      result.push({p:mid.clone().lerp(last,.5),yaw:Math.atan2(b.x-a.x,b.z-a.z)});
    last=mid;
  };
}

// Re-read the editor's live entries on every walk. Never mutate or persist map data.
export function readCampus(buildings:BuildingEntry[],entries:Map<string,SiteFeature>,config:LandmarksConfig){
  const features=[...entries.values()];
  function feature(name:string,id=survey.features.find(f=>f.name===name)?.id){
    return (id&&entries.get(id))||features.find(f=>f.name===name);
  }
  const entrance=feature("Road / Plaza 1",config.entranceRoadId);
  const road=ribbon(entrance?.kind==="road"?entrance:undefined);
  const west=ribbon(feature("Footpath 5",config.westPathId));
  const footpath=ribbon(feature("Footpath 11"));
  const north=feature("Road / Plaza 4");
  const bikes:Bay[]=[],cars:Bay[]=[];
  if(entrance&&road&&road.width>=7&&road.length>12&&entrance.points.length===2){
    const collect=bayCollector(bikes,1.2);
    bikeStripes(entrance,(a,b,divider)=>{if(divider)collect(a,b)});
  }
  const field=layout.fieldVertices as Corner[];
  if(north?.kind==="road"&&north.shapeMode==="polygon"&&field.length>=7){
    const collect=bayCollector(cars,2.65);
    const fence=fencePath(features.filter(f=>f.kind==="tree_box")).map(({x,z}):Corner=>[x,z]);
    carStripes(offset(fence,-.24,true),north,([x,z],[a,b])=>
      collect(new T.Vector3(x,0,z),new T.Vector3(a,0,b)));
  }
  const {x,z,yawDeg}=config.mainGate,angle=T.MathUtils.degToRad(yawDeg);
  const gate=(side:number,d:number):Corner=>[x+side*Math.cos(angle)+d*Math.sin(angle),z-side*Math.sin(angle)+d*Math.cos(angle)];
  const usable=road&&road.width>=7&&road.length>25?road:undefined;
  const connected=usable&&Math.hypot(usable.at(0)[0]-x,usable.at(0)[1]-z)<30;
  const lane=usable?(station:number,side:number)=>usable.at(station,side*usable.width/10.56):undefined;
  const xs=field.map(p=>p[0]),zs=field.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...zs);
  const width=Math.max(...xs)-left,height=Math.max(...zs)-top;
  const turf=(u:number,v:number):Corner=>[left+u*width,top+v*height];
  const outside=outdoorSpace(buildings);
  const heritage=buildings.some(b=>b.facadePreset==="north_heritage_block"&&b.renderMode==="pbr");
  const library=buildings.find(b=>b.facadePreset==="library_memorial");
  function view(id:string){
    if(id==="grille"&&heritage)return gateView;
    if(id==="parking"&&usable)return {spawn:usable.at(.028,.43),yaw:usable.yaw};
    if(id==="north"&&cars.length>=4){
      const a=cars[1].p,b=cars[3].p;
      const yaw=Math.atan2(b.x-a.x,b.z-a.z),c=Math.cos(yaw),s=Math.sin(yaw);
      const spawn:Corner=[b.x,b.z];
      if(north)for(const depth of [5.65,5,4.5,4]){
        spawn[0]=b.x+c*depth;spawn[1]=b.z-s*depth;
        if(contains(north.points,...spawn))return {spawn,yaw:yaw-Math.PI-.3};
      }
    }
    if(id==="class")return classroomView(buildings);
    if(id==="field"&&contains(field,...turf(.2,.5)))return {spawn:turf(.2,.5),yaw:-Math.PI/2};
  }
  return {view,outside,heritage,library,road:usable,lane,west,footpath,gate,angle,connected,
    config,bikes,cars,north,turf,field};
}
