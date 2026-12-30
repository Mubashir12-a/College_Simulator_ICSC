import * as T from "three";
import type { SiteFeature, SitePoint } from "../types/siteData";
import type { LandmarksConfig } from "../types/landmarks";
import { bikeStripes } from "../scene/campusLandmarks";
import { carStripes } from "../scene/siteManager";
import { fencePath } from "../scene/fieldBoundary";
import { offset } from "../scene/siteGeometry";
import type { Contact } from "./shadows";
import { fleet } from "./transport";
import type { Wardrobe } from "./people";

const V=T.Vector3;
const {sin,cos,atan2,abs,min,max}=Math;
export type Ground=(x:number,z:number,y?:number)=>number;
type Body={p:T.Vector3,yaw:number,width:number,length:number};
type Bay={p:T.Vector3,yaw:number};
function overlaps(b:Body,x:number,z:number,pad:number,look=0){
  const dx=x-b.p.x,dz=z-b.p.z;
  if(abs(dx)>b.length+pad+look||abs(dz)>b.length+pad+look)return false;
  const lateral=dx*cos(b.yaw)-dz*sin(b.yaw),forward=dx*sin(b.yaw)+dz*cos(b.yaw);
  return abs(lateral)<b.width+pad&&forward> -b.length-pad&&forward<b.length+pad+look;
}
export function traffic(parent:T.Group,people:Wardrobe,entries:Map<string,SiteFeature>,
  config:LandmarksConfig,ground:Ground,low:boolean,shadow:Contact){
  const vehicles=fleet(parent);
  const parked:Body[]=[],bikes:Bay[]=[],cars:Bay[]=[];
  // Adjacent lines define an angled bay. Never bridge a gap in the markings.
  function bays(result:Bay[],spacing:number){
    let last:T.Vector3|undefined;
    return (a:T.Vector3,b:T.Vector3)=>{
      const mid=a.clone().lerp(b,.5);
      if(last&&last.distanceTo(mid)<spacing)
        result.push({p:mid.clone().lerp(last,.5),yaw:atan2(a.x-b.x,a.z-b.z)});
      last=mid;
    };
  }
  const road=entries.get(config.entranceRoadId);
  const bike=bays(bikes,1.2),car=bays(cars,2.65);
  if(road)bikeStripes(road,(a,b,divider)=>{if(divider)bike(a,b)});
  const features=[...entries.values()],north=features.find(f=>f.name==="Road / Plaza 4");
  if(north){
    const fence=fencePath(features.filter(f=>f.kind==="tree_box")).map(({x,z}):SitePoint=>[x,z]);
    carStripes(offset(fence,-.24,true),north,([x,z],[a,b])=>car(new V(x,.3,z),new V(a,.3,b)));
  }
  function park({p,yaw}:Bay,i:number,two:boolean){
    const {root,park}=vehicles.build(two,i,true);
    p.y=ground(p.x,p.z)+.012;
    root.position.copy(p);root.rotation.y=yaw+.032*sin(i*53);
    if(two)root.rotation.z=.081;
    park();
    shadow(p,two?1.26:3.4,two?2.64:5.8,()=>yaw);
    parked.push({p,yaw,width:two?.31:.88,length:two?.9:2});
  }
  bikes.forEach((b,i)=>{if(i%5<3&&(!low||i%2===0))park(b,i,true)});
  cars.forEach((b,i)=>{if(i>2&&i%3!==1&&(!low||i%2===0))park(b,i,false)});
  // A second cluster along the field fence, clear of the planter returns.
  for(let i=0;i<(low?5:13);i++){
    const z=63-i*1.24;
    park({p:new V(-49.45-(z-24)*.155,0,z),yaw:2.33},i,true);
  }
  vehicles.batch();
  const gate=config.mainGate,angle=T.MathUtils.degToRad(gate.yawDeg);
  function arch(across:number,along:number):SitePoint{
    return [gate.x+across*cos(angle)+along*sin(angle),gate.z-across*sin(angle)+along*cos(angle)];
  }
  const moving:Body[]=[];
  function route(two:boolean,id:number,points:SitePoint[],start:number,cruise:number,mountAt=0){
    const path=new T.CatmullRomCurve3(points.map(([x,z])=>new V(x,0,z)));
    path.arcLengthDivisions=600;
    const length=path.getLength(),{root,advance}=vehicles.build(two,id);
    root.name=two?"Moving scooter":"Arriving car";
    const driver=people.create(two?3:6);
    driver.mesh.position.set(two?0:.384,0,two?-.19:.207);
    driver.mesh.scale.setScalar(two?1:.903);
    driver.pose(0,0,0,two?"ride":"drive");
    root.add(driver.mesh);
    const passenger=two&&id===0?people.create(1):undefined;
    if(passenger){
      passenger.mesh.position.z=-.619;
      passenger.pose(0,0,0,"passenger");
      root.add(passenger.mesh);
    }
    const body={p:root.position,yaw:0,width:two?.37:.9,length:two?.94:2.01};
    moving.push(body);
    shadow(body.p,two?1.26:3.4,two?2.64:5.8,()=>body.yaw);
    let distance=start,speed=0,wait=0,boarding=0;
    if(mountAt){
      body.width=.85;
      driver.mount(0,0);
    }
    // Reverse from the north aisle into the first free marked space.
    const bay=two?undefined:cars[1];
    const brake=new T.MeshBasicMaterial({color:0xff2312});
    const lens=new T.BoxGeometry(.235,.071,.03);
    const lights=new T.Group();
    if(!two){
      for(const s of [-1,1]){
        const light=new T.Mesh(lens,brake);
        light.position.set(.63*s,.794,-1.977);lights.add(light);
      }
      root.add(lights);
    }
    const at=(d:number)=>path.getPointAt(T.MathUtils.clamp(d/length,0,1));
    function align(travel:number){
      const p=at(distance),ahead=at(distance+1.25),behind=at(distance-.8);
      body.yaw=atan2(ahead.x-behind.x,ahead.z-behind.z);
      root.rotation.y=body.yaw;
      p.y=ground(p.x,p.z)+.013;root.position.copy(p);
      const next=at(distance+3).sub(ahead);
      const angle=atan2(next.x,next.z)-body.yaw;
      advance(travel,next.lengthSq()>.01?T.MathUtils.clamp(sin(angle),-.42,.42):0);
    }
    align(0);
    return {update(dt:number,time:number,player:T.Vector3,walkers:T.Vector3[]){
      if(mountAt&&boarding<1){
        if(time>mountAt&&body.p.distanceToSquared(player)>4.8)boarding=min(1,boarding+dt/2.2);
        driver.mount(time,boarding);
        if(boarding===1)body.width=.37;
        return;
      }
      const look=.55+speed*.7;
      const risk=(p:T.Vector3)=>abs(p.y-body.p.y)<2.1&&overlaps(body,p.x,p.z,p===player?.52:.36,look);
      const stop=risk(player)||walkers.some(risk)||moving.some(other=>
        other!==body&&overlaps(body,other.p.x,other.p.z,other.width,look+other.length));
      const wanted=stop?0:min(cruise,Math.sqrt(3*max(0,length-distance)));
      lights.visible=wanted<speed||stop||distance>length-3;
      speed+=T.MathUtils.clamp(wanted-speed,-5*dt,1.6*dt);
      // A sprinting player can enter the stopping distance in one frame.
      // Keep a hard clearance in addition to the normal braking envelope.
      if(stop&&overlaps(body,player.x,player.z,.48,speed*dt))speed=0;
      const travel=min(length-distance,speed*dt);
      distance+=travel;
      if(distance>=length-.01){
        const t=T.MathUtils.smoothstep(wait,.7,5.4);
        if(bay){
          const target=at(length).lerp(bay.p,t);
          const blocked=(p:T.Vector3)=>Math.hypot(p.x-target.x,p.z-target.z)<2.46;
          if(!blocked(player)&&!walkers.some(blocked))wait+=dt;
          const previous=body.p.clone();
          target.y=ground(target.x,target.z)+.012;
          body.p.copy(target);
          root.rotation.y=body.yaw=T.MathUtils.lerp(1.52,bay.yaw,Math.min(1,t*1.7));
          advance(-body.p.distanceTo(previous),-.33*(1-t));
        }else{
          wait+=dt;
          if(mountAt){
            body.width=.85;
            driver.mount(time,1-T.MathUtils.smoothstep(wait,.4,2.7));
          }
        }
        if(wait<12||player.distanceTo(body.p)<35||player.distanceTo(at(0))<25)return;
        distance=wait=speed=0;
        if(mountAt){boarding=0;body.width=.85;driver.mount(time,0)}
      }
      align(travel);
      passenger?.pose(time+3,0,0,"passenger");
      if(!mountAt||boarding===1)driver.pose(time,0,0,two?"ride":"drive");
    },dispose(){brake.dispose();lens.dispose();passenger?.mesh.skeleton.dispose();driver.mesh.skeleton.dispose()}};
  }
  const routes=[
    route(false,1,[arch(-1.12,3.3),arch(-1.12,-2),[-64,84],[-63.5,78],[-56.6,15],
      [-53.6,-12],[-49,-23],[-41,-29],[-34,-31],[-23,-32.22],[-15,-32.73],[-12.53,-32.64]],0,3.55),
    route(true,0,[[-49.8,-17],[-52.9,6],[-60.84,78],[-62,88],arch(1.2,-2),arch(1.2,10),arch(4.4,14)],64,3.12),
    route(true,5,[[-56.98,65.6],[-59.24,68],[-60.21,73],[-61.9,81],arch(1.12,-2),arch(1.12,10)],0,2.78,13)
  ];
  return {
    update(dt:number,time:number,player:T.Vector3,walkers:T.Vector3[]){
      routes.forEach(r=>r.update(dt,time,player,walkers));
    },
    blocks(x:number,z:number,y:number){
      const test=(b:Body)=>abs(b.p.y-y)<1.8&&overlaps(b,x,z,.38);
      return parked.some(test)||moving.some(test);
    },
    dispose(){routes.forEach(r=>r.dispose());vehicles.dispose()}
  };
}
