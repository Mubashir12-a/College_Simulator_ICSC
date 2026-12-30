import * as T from "three";
import type { SitePoint } from "../types/siteData";
import type { Campus,Bay } from "./campusAdapter";
import { spatialGrid,type Budget,type Crowd } from "./performance";
import type { Contact } from "./shadows";
import { fleet } from "./transport";
import type { Wardrobe } from "./people";

const V=T.Vector3;
const {sin,cos,atan2,abs,min,max}=Math;
export type Ground=(x:number,z:number,y?:number)=>number;
type Body={p:T.Vector3,yaw:number,width:number,length:number};

function overlaps(b:Body,x:number,z:number,pad:number,look=0){
  const dx=x-b.p.x,dz=z-b.p.z;
  if(abs(dx)>b.length+pad+look||abs(dz)>b.length+pad+look)return false;
  const lateral=dx*cos(b.yaw)-dz*sin(b.yaw),forward=dx*sin(b.yaw)+dz*cos(b.yaw);
  return abs(lateral)<b.width+pad&&forward> -b.length-pad&&forward<b.length+pad+look;
}
export function traffic(parent:T.Group,people:Wardrobe,map:Campus,ground:Ground,
  low:boolean,shadow:Contact,budget:Budget){
  const vehicles=fleet(parent);
  const {bikes,cars,lane,gate:arch,connected,road}=map;
  const parked=spatialGrid<T.Vector3>();
  const bodies=new Map<T.Vector3,Body>();
  function park({p,yaw}:Bay,i:number,two:boolean){
    p=p.clone();p.y=ground(p.x,p.z)+.012;
    const heading=yaw+.032*sin(i*53);
    vehicles.park(two,i,p,heading);
    shadow(p,two?1.26:3.4,two?2.64:5.8,()=>heading);
    parked.insert(p);
    bodies.set(p,{p,yaw:heading,width:two?.31:.88,length:two?.9:2});
  }
  bikes.forEach((b,i)=>{if(i%5<3&&(!low||i%2===0))park(b,i,true)});
  cars.forEach((b,i)=>{if(i>2&&i%3!==1&&(!low||i%2===0))park(b,i,false)});
  if(lane&&road&&road.width>9&&road.length>60){
    for(let i=0;i<(low?5:13);i++){
      const t=.18+i*1.24/road.length;
      const [x,z]=lane(t,5.03-.045*i);
      park({p:new V(x,0,z),yaw:road.yaw+2.44},i,true);
    }
  }
  vehicles.batch();
  const moving:Body[]=[];
  function route(two:boolean,id:number,points:SitePoint[],start:number,cruise:number,mountAt=0){
    const path=new T.CatmullRomCurve3(points.map(([x,z])=>new V(x,0,z)));
    path.arcLengthDivisions=600;
    const length=path.getLength(),{root,advance,detail}=vehicles.build(two,id);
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
    let distance=start*length,speed=0,wait=0,boarding=0;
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
    const samples=Array.from({length:4},()=>new V());
    const at=(d:number,slot=0)=>path.getPointAt(T.MathUtils.clamp(d/length,0,1),samples[slot]);
    const previous=new V();
    let elapsed=0;
    const parkedYaw=bay?bay.yaw-.78:0;
    function align(travel:number,acceleration=0){
      const p=at(distance),ahead=at(distance+1.25,1),behind=at(distance-.8,2);
      body.yaw=atan2(ahead.x-behind.x,ahead.z-behind.z);
      root.rotation.y=body.yaw;
      p.y=ground(p.x,p.z)+.013;root.position.copy(p);
      const next=at(distance+3,3).sub(ahead);
      const angle=atan2(next.x,next.z)-body.yaw;
      advance(travel,next.lengthSq()>.01?T.MathUtils.clamp(sin(angle),-.42,.42):0,speed,acceleration);
    }
    align(0);
    return {update(dt:number,time:number,player:T.Vector3,walkers:Crowd){
      const d=player.distanceTo(body.p);
      root.visible=d<budget.radius;
      detail(d/budget.detail);
      driver.detail(d/budget.detail);passenger?.detail(d/budget.detail);
      elapsed+=dt;
      const pose=root.visible&&elapsed>=(d<12?0:d<25?.05:.125);
      if(pose)elapsed=0;
      if(mountAt&&boarding<1){
        if(time>mountAt&&body.p.distanceToSquared(player)>4.8)boarding=min(1,boarding+dt/2.2);
        if(pose)driver.mount(time,boarding);
        if(boarding===1)body.width=.37;
        return;
      }
      const look=.55+speed*.7;
      const risk=(p:T.Vector3)=>abs(p.y-body.p.y)<2.1&&overlaps(body,p.x,p.z,p===player?.52:.36,look);
      const stop=risk(player)||walkers.near(body.p.x,body.p.z,body.length+look+1,risk)||moving.some(other=>
        other!==body&&overlaps(body,other.p.x,other.p.z,other.width,look+other.length));
      const wanted=stop?0:min(cruise,Math.sqrt(3*max(0,length-distance)));
      lights.visible=wanted<speed||stop||distance>length-3;
      const oldSpeed=speed;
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
          if(!blocked(player)&&!walkers.near(target.x,target.z,2.46,blocked))wait+=dt;
          previous.copy(body.p);
          target.y=ground(target.x,target.z)+.012;
          body.p.copy(target);
          root.rotation.y=body.yaw=T.MathUtils.lerp(parkedYaw,bay.yaw,Math.min(1,t*1.7));
          advance(-body.p.distanceTo(previous),-.33*(1-t));
        }else{
          wait+=dt;
          if(mountAt){
            body.width=.85;
            if(pose)driver.mount(time,1-T.MathUtils.smoothstep(wait,.4,2.7));
          }
        }
        if(wait<12||player.distanceTo(body.p)<35||player.distanceTo(at(0))<25)return;
        distance=wait=speed=0;
        if(mountAt){boarding=0;body.width=.85;driver.mount(time,0)}
      }
      align(travel,T.MathUtils.clamp((speed-oldSpeed)/Math.max(dt,.001),-5,2));
      if(!pose)return;
      passenger?.pose(time+3,0,0,"passenger");
      if(!mountAt||boarding===1)driver.pose(time,0,0,two?"ride":"drive");
    },dispose(){brake.dispose();lens.dispose();passenger?.mesh.skeleton.dispose();driver.mesh.skeleton.dispose()}};
  }
  const routes:ReturnType<typeof route>[]=[];
  if(connected&&lane&&road){
    if(cars.length>=2&&map.north){
      const bay=cars[1];
      // Approach the aisle along its painted direction, then reverse
      // along the diagonal of the reserved bay.
      const yaw=bay.yaw-.78;
      const aisle=(d:number):SitePoint=>[
        bay.p.x+sin(bay.yaw)*4.8+sin(yaw)*d,
        bay.p.z+cos(bay.yaw)*4.8+cos(yaw)*d
      ];
      const end=lane(1,0);
      const turn=(forward:number,right:number):SitePoint=>[
        end[0]-sin(road.yaw)*forward+cos(road.yaw)*right,
        end[1]-cos(road.yaw)*forward-sin(road.yaw)*right
      ];
      const join=turn(17,16),target=aisle(0);
      if(Math.hypot(target[0]-join[0],target[1]-join[1])<37)
        routes.push(route(false,1,[arch(-1.12,3.3),arch(-1.12,-2),lane(-.048,-1.3),
          lane(.015,-1.45),lane(.68,-1.4),lane(.96,-1.33),turn(7.6,2),turn(14.5,9.35),
          join,aisle(-10),aisle(-2.5),target],0,3.55));
    }
    routes.push(route(true,0,[lane(1.01,1.91),lane(.775,1.31),lane(.018,1.19),
      lane(-.087,1.12),arch(1.2,-2),arch(1.2,10),arch(4.4,14)],.519,3.12));
    if(road.width>9)routes.push(route(true,5,[lane(.151,3.69),lane(.124,1.7),lane(.071,1.28),
      lane(-.014,.46),arch(1.12,-2),arch(1.12,10)],0,2.78,13));
  }
  return {
    update(dt:number,time:number,player:T.Vector3,walkers:Crowd){
      vehicles.update(player,budget.detail,budget.radius);
      routes.forEach(r=>r.update(dt,time,player,walkers));
    },
    blocks(x:number,z:number,y:number){
      const test=(b:Body)=>abs(b.p.y-y)<1.8&&overlaps(b,x,z,.38);
      return parked.near(x,z,3,p=>test(bodies.get(p)!))||moving.some(test);
    },
    dispose(){routes.forEach(r=>r.dispose());vehicles.dispose()}
  };
}
