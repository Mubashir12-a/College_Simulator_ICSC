import * as T from "three";
import type { BuildingEntry,Corner } from "../types/mapData";
import type { SiteFeature } from "../types/siteData";
import type { LandmarksConfig } from "../types/landmarks";
import type { collision } from "../scene/collision";
import { academicPlan } from "../scene/academicInteriors";
import { quadPoint,eastQuad,westQuad } from "../scene/northQuadrangles";
import { contacts } from "./shadows";
import { department,gateView } from "./gate";
import { traffic,type Ground } from "./traffic";
import type { Pose,Wardrobe } from "./people";

const {sin,cos,atan2,hypot,abs,PI}=Math;

type Move=ReturnType<typeof collision>;
type Room={seats:T.Vector3[],teacher:T.Vector3,door:T.Vector3};
function classrooms(entries:BuildingEntry[]){
  const blocks=[];
  for(const entry of entries){
    const plan=academicPlan(entry);
    if(!plan||plan.id===1)continue;
    const rooms:Room[]=[];
    plan.build(()=>{},()=>{},rooms);
    blocks.push({plan,rooms});
  }
  return blocks;
}
export function walkView(id:string,entries:BuildingEntry[]){
  if(id==="grille")return gateView;
  if(id==="parking")return {spawn:[-61.5,77] as Corner,yaw:-.08};
  if(id==="north")return {spawn:[-10,-34.43] as Corner,yaw:-2.02};
  if(id==="class"){
    const block=classrooms(entries)[0];
    if(block){
      const {rooms,plan}=block;
      const p=rooms[0].seats[0].clone().lerp(rooms[0].seats[1],.5);
      const q=plan.basis.world([0,0,1]).sub(plan.basis.world([0,0,0])).normalize();
      return {spawn:[p.x+q.x*5.23,p.z+q.z*5.23] as Corner,yaw:atan2(q.x,q.z)};
    }
  }
}

export function campusLife(scene:T.Scene,people:Wardrobe,buildings:BuildingEntry[],
  entries:Map<string,SiteFeature>,config:LandmarksConfig,ground:Ground,landmarks:boolean,field:boolean){
  const group=new T.Group();group.name="Campus life";scene.add(group);
  const low=matchMedia("(pointer: coarse)").matches;
  const shadows=contacts(group);
  const cars=landmarks?traffic(group,people,entries,config,ground,low,shadows.add):undefined;
  const grille=buildings.some(b=>b.facadePreset==="north_heritage_block")?department(group,people):undefined;
  const walkers:T.Vector3[]=[];
  const actors:{mesh:T.SkinnedMesh,update:(dt:number,camera:T.Vector3,move:Move)=>void}[]=[];
  const props:T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>[]=[];
  let time=0;
  function add(id:number,[x,z]:Corner,yaw:number,pose:Pose="idle",route:Corner[]=[],level=ground(x,z)){
    const {mesh,joints,pose:animate}=people.create(id);
    const seed=actors.length*5.374;
    const scale=pose==="write"?1:.963+.052*sin(seed);
    mesh.scale.set(scale*(1+.05*cos(seed)),scale,scale);
    mesh.rotation.y=yaw;mesh.position.set(x,level,z);group.add(mesh);
    const p=mesh.position;
    if(pose!=="write"){walkers.push(p);shadows.add(p,.97,.82)}
    function prop(parent:T.Object3D,color:number,w:number,h:number,d:number,y:number,z:number){
      const item=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
      item.position.set(0,y,z);parent.add(item);props.push(item);
      return item;
    }
    if(pose==="phone")prop(joints["Hand-1"],0x172337,.079,.014,.147,-.077,.012);
    if(pose==="carry")prop(mesh,0xfff7e6,.236,.007,.28,1.113,.36).rotation.x=.22;
    if(pose==="write"){
      prop(joints["Hand-1"],0x214077,.009,.135,.009,-.066,0).rotation.x=1.35;
      prop(mesh,0xf7f4e8,.256,.004,.273,.82,.481);
    }
    let target=1,direction=1,wait=0,stuck=0,elapsed=0,blend=0,travel=0;
    const pace=1.05+.34*(.5+.5*sin(seed));
    function update(dt:number,camera:T.Vector3,move:Move){
      const distance=p.distanceTo(camera);
      mesh.visible=distance<(low?51:90);
      mesh.castShadow=distance<26;
      if(!mesh.visible)return;
      elapsed+=dt;
      if(distance>21&&elapsed<(distance>42?.16:.067))return;
      const step=elapsed;elapsed=0;
      let delta=0;
      if(route.length&&wait<=0){
        const [u,v]=route[target],dx=u-p.x,dz=v-p.z;
        const angle=atan2(dx,dz),length=hypot(dx,dz);
        if(length<.22||stuck>2.5){
          if(stuck>2.5||target===0||target===route.length-1){
            direction*=-1;wait=1.1+abs(sin(seed+time))*3;
          }
          target=T.MathUtils.clamp(target+direction,0,route.length-1);
          stuck=0;
        }else{
          mesh.rotation.y+=atan2(sin(angle-mesh.rotation.y),cos(angle-mesh.rotation.y))*Math.min(1,step*5);
          const stride=Math.min(length,step*pace);
          for(const turn of [0,.83,-.83]){
            const [a,b]=move(p.x,p.z,sin(angle+turn)*stride,cos(angle+turn)*stride,p.y);
            if(cars?.blocks(a,b,p.y)||grille?.blocks(a,b,p.y))continue;
            if(abs(p.y+1.7-camera.y)<1.65&&hypot(a-camera.x,b-camera.z)<.79)continue;
            if(walkers.some(q=>q!==p&&abs(q.y-p.y)<1.6&&hypot(a-q.x,b-q.z)<.66))continue;
            const y=ground(a,b,p.y);
            if(abs(p.y-y)>.48)continue;
            delta=hypot(a-p.x,b-p.z);p.set(a,y,b);break;
          }
          stuck=delta<stride*.25?stuck+step:0;
        }
      }else wait-=step;
      blend=T.MathUtils.damp(blend,delta>0?1:0,11,step);
      travel+=delta/scale;
      animate(time+seed,travel,blend,wait>0?"idle":pose);travel=0;
    }
    const actor={mesh,update};actors.push(actor);
    return actor;
  }
  function path(id:number,points:Corner[],pose:Pose="idle"){
    const [[x,z],[u,v]]=points;
    add(id,points[0],atan2(u-x,v-z),pose,points);
  }
  function chat(x:number,z:number,a:number,b:number){
    add(a,[x-.54,z],1.41,"talk");add(b,[x+.54,z+.14],-1.83,"idle");
  }
  if(landmarks){
    const {x,z,yawDeg}=config.mainGate,angle=T.MathUtils.degToRad(yawDeg);
    const gate=(side:number,d:number):Corner=>[x+side*cos(angle)+d*sin(angle),z-side*sin(angle)+d*cos(angle)];
    add(0,gate(3.54,2.89),angle-.96,"carry");
    add(1,gate(2.45,3.96),angle+2.1,"talk");
    add(9,gate(-3.42,-5.14),angle+.69);
    add(9,[-61.91,44.72],1.77,"talk");
    path(2,[gate(2.49,.25),gate(2.48,-4.5),[-59.55,83],[-58.7,76],[-55,43]]);
    path(3,[gate(2.04,-1),gate(2,-4.1),[-60,82],[-59.4,76],[-55.65,43]]);
    path(4,[[-58,80],[-56.8,72],[-53.47,43],[-51.2,22]]);
    path(0,[[-56.05,67],[-53.07,41],[-50.03,14]]);
    path(6,[[-50.48,14],[-53.68,41],[-57.5,71]]);
    for(let i=0;i<(low?4:9);i++){
      if(i===3)continue; // Guard cabin interrupts the pavement.
      const z=74-i*9.3;
      path(i%6,[[-62.2+(79.6-z)*.109-6.24,z],[-68.44+(79.6-z+8)*.109,z-8]]);
    }
    chat(-59.4,86.3,5,4);chat(-48,-20,2,3);chat(-43,-25,8,6);
    add(1,[-57.32,75],.42,"phone");
    path(5,[[-45,-32],[-52,-24],[-55.7,-14]]);
    path(7,[[-15,-35.5],[4,-32.47],[21,-29.85]]);
  }
  if(field){
    for(let i=0;i<7;i++){
      const a=i*.61-.25;
      add([0,1,3,4,2,5,3][i],[-24+sin(a)*3,39+cos(a)*3],a+PI);
    }
    add(6,[-24,39],1.27,"teach");
    path(2,[[-28,43],[-15,48],[12,43]]);
    path(3,[[-28,44],[-15,49],[12,44]]);
    path(8,[[-19,32],[-28,31],[-32,37]]);
    chat(23,64,2,1);chat(-30,13,5,7);
  }
  if(grille){
    for(const q of [westQuad,eastQuad]){
      path(1,[quadPoint(q.x,q.z-6),quadPoint(q.x,q.n+1)]);
      path(4,[quadPoint(q.x,0),quadPoint(q.x,q.z+5)]);
      path(8,[quadPoint(q.x+1,1.73),quadPoint(q.r-1,1.73)]);
    }
  }
  for(const {plan,rooms} of classrooms(buildings)){
    const {world,length:L}=plan.basis;
    const local=(x:number,z:number):Corner=>{const p=world([x,0,z]);return [p.x,p.z]};
    const dir=world([0,0,1]).sub(world([0,0,0]));
    const yaw=atan2(dir.x,dir.z);
    for(const [i,room] of rooms.slice(0,low?1:2).entries()){
      const t=room.teacher;
      add(6+(plan.id+i)%3,[t.x,t.z],yaw-.32,"teach",[],t.y);
      for(const [j,p] of room.seats.entries())add((plan.id+j+i)%6,[p.x,p.z],yaw+PI,"write",[],p.y);
    }
    const {entryX,lip,start}=plan;
    path(1,[local(entryX,lip-3.85),local(entryX,start-1.3),local(L-3,start-1.3)]);
    const door=rooms[0].door;
    path(4,[local(entryX-1.16,start-.96),[door.x,door.z],local(
      plan.id===3||plan.id===4?5.72:1.8,start+(plan.id===5?.45:0)+2.17)]);
    const stair=plan.cores[0];
    path(2,[local(stair-.82,start-.78),local(stair-.82,plan.turn+.82),
      local(stair+.82,plan.turn+.82),local(stair+.82,start-.84)]);
  }
  const shade=shadows.batch();
  return {
    update(dt:number,camera:T.Vector3,move:Move){
      time+=dt;
      grille?.update(dt,camera);
      cars?.update(dt,time,camera,walkers);
      actors.forEach(a=>a.update(dt,camera,move));
      shade.update(camera);
    },
    blocks(x:number,z:number,y:number){
      return cars?.blocks(x,z,y)||grille?.blocks(x,z,y)||
        walkers.some(p=>abs(y-p.y)<1.65&&hypot(p.x-x,p.z-z)<.59);
    },
    dispose(){
      group.removeFromParent();
      actors.forEach(a=>a.mesh.skeleton.dispose());
      props.forEach(m=>{m.geometry.dispose();m.material.dispose()});
      shade.dispose();cars?.dispose();grille?.dispose();
    }
  };
}
export type CampusLife=ReturnType<typeof campusLife>;
