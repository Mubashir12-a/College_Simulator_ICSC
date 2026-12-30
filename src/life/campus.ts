import * as T from "three";
import type { Corner } from "../types/mapData";
import type { collision } from "../scene/collision";
import { contains } from "../scene/siteGeometry";
import { quadPoint,eastQuad,westQuad } from "../scene/northQuadrangles";
import { contacts } from "./shadows";
import { department } from "./gate";
import { traffic,type Ground } from "./traffic";
import type { Pose,Wardrobe } from "./people";
import type { Campus } from "./campusAdapter";
import { budget,spatialGrid } from "./performance";

const {sin,cos,atan2,hypot,abs,PI}=Math;
type Move=ReturnType<typeof collision>;
type Rig=ReturnType<Wardrobe["acquire"]>;
type Lesson={period:number,center:T.Vector3,active:boolean};

export function campusLife(scene:T.Scene,people:Wardrobe,map:Campus,ground:Ground,
  landmarks:boolean,field:boolean,renderer?:T.WebGLRenderer,view?:T.PerspectiveCamera,meter?:{sample(ms:number):void}){
  const group=new T.Group();group.name="Campus life";scene.add(group);
  const low=matchMedia("(pointer: coarse)").matches;
  const quality=budget(low,renderer);
  const shadows=contacts(group);
  const cars=landmarks?traffic(group,people,map,ground,low,shadows.add,quality):undefined;
  const grille=map.heritage?department(group,people):undefined;
  const walkers=spatialGrid<T.Vector3>();
  const lessons:Lesson[]=[];
  const actors:{release:()=>void,update:(dt:number,camera:T.Vector3,move:Move)=>void}[]=[];
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1.54);
  const props=new Map<string,T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>>();
  let time=0;
  function add(id:number,[x,z]:Corner,yaw:number,pose:Pose="idle",route:Corner[]=[],level=ground(x,z),lesson?:Lesson){
    const seed=actors.length*5.374;
    const scale=pose==="write"?1:.963+.052*sin(seed);
    const p=new T.Vector3(x,level,z);
    // Three successive classes share the same chairs and teacher positions.
    // Only the current class borrows skeletons from the pool.
    const roster=lesson?[id,(id+1)%6,(id+4)%6]:undefined;
    let rig:Rig|undefined;
    const attachments:T.Mesh[]=[];
    if(pose!=="write"){walkers.insert(p);shadows.add(p,.97,.82,undefined,lesson)}
    function prop(parent:T.Object3D,color:number,w:number,h:number,d:number,y:number,z:number){
      const key=[color,w,h,d].join("/");
      if(!props.has(key))props.set(key,new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color})));
      const item=props.get(key)!.clone();
      item.position.set(0,y,z);parent.add(item);attachments.push(item);
      return item;
    }
    function activate(){
      if(lesson&&roster&&pose==="write")id=roster[lesson.period];
      rig=people.acquire(id);
      const {mesh,joints}=rig;
      mesh.scale.set(scale*(1+.05*cos(seed)),scale,scale);
      mesh.rotation.y=yaw;mesh.position.copy(p);group.add(mesh);
      if(pose==="phone")prop(joints["Hand-1"],0x172337,.079,.014,.147,-.077,.012);
      if(pose==="carry")prop(mesh,0xfff7e6,.236,.007,.28,1.113,.36).rotation.x=.22;
      if(pose==="write"){
        prop(joints["Hand-1"],0x214077,.009,.135,.009,-.066,0).rotation.x=1.35;
        prop(mesh,0xf7f4e8,.256,.004,.273,.82,.481);
      }
      return rig;
    }
    function release(){
      if(!rig)return;
      attachments.forEach(m=>m.removeFromParent());attachments.length=0;
      people.release(id,rig);rig=undefined;
    }
    let target=1,direction=1,wait=0,stuck=0,elapsed=(seed%1)*.05,blend=0,travel=0;
    let poseTime=0,invisible=0,speed=0;
    const pace=1.05+.34*(.5+.5*sin(seed));
    const feet=[0,0,0];
    function update(dt:number,camera:T.Vector3,move:Move){
      if(lesson&&!lesson.active){if(rig)release();return}
      const distance=p.distanceTo(camera);
      const radius=pose==="write"||pose==="teach"?Math.min(quality.radius,28):quality.radius;
      if(distance>radius+4){release();return}
      sphere.center.copy(p);sphere.center.y+=.88;
      const visible=distance<radius&&(!view||frustum.intersectsSphere(sphere));
      if(!visible){
        invisible+=dt;
        if(rig)rig.mesh.visible=false;
        if(invisible>.6)release();
        if(!route.length||distance>radius)return;
      }else invisible=0;
      const d=distance/quality.detail;
      const interval=d<9?1/30:d<23?1/15:d<42?.125:.19;
      elapsed+=dt;
      if(route.length&&elapsed>=interval-.0001){
        const step=elapsed;elapsed=0;
        let delta=0;
        if(wait<=0){
          const [u,v]=route[target],dx=u-p.x,dz=v-p.z;
          const angle=atan2(dx,dz),length=hypot(dx,dz);
          if(length<.22||stuck>2.5){
            if(stuck>2.5||target===0||target===route.length-1){
              direction*=-1;wait=1.1+abs(sin(seed+time))*3;
            }
            target=T.MathUtils.clamp(target+direction,0,route.length-1);
            stuck=0;
          }else{
            yaw+=atan2(sin(angle-yaw),cos(angle-yaw))*Math.min(1,step*5);
            const stride=Math.min(length,step*pace);
            for(const turn of [0,.83,-.83]){
              const [a,b]=move(p.x,p.z,sin(angle+turn)*stride,cos(angle+turn)*stride,p.y);
              if(cars?.blocks(a,b,p.y)||grille?.blocks(a,b,p.y))continue;
              if(abs(p.y+1.7-camera.y)<1.65&&hypot(a-camera.x,b-camera.z)<.79)continue;
              if(walkers.blocked(a,b,p.y,.66,p))continue;
              const y=ground(a,b,p.y);
              if(abs(p.y-y)>.48)continue;
              delta=hypot(a-p.x,b-p.z);walkers.move(p,a,y,b);break;
            }
            stuck=delta<stride*.25?stuck+step:0;
          }
        }else wait-=step;
        speed=delta/step;
      }
      if(!visible)return;
      const fresh=!rig||!rig.mesh.visible;
      const actor=rig??activate(),mesh=actor.mesh;
      mesh.visible=true;
      actor.detail(d);
      if(fresh){mesh.position.copy(p);mesh.rotation.y=yaw}
      const previousX=mesh.position.x,previousZ=mesh.position.z;
      const smooth=1-Math.exp(-dt*1.8/interval);
      mesh.position.lerp(p,smooth);
      mesh.rotation.y+=atan2(sin(yaw-mesh.rotation.y),cos(yaw-mesh.rotation.y))*smooth;
      travel+=hypot(mesh.position.x-previousX,mesh.position.z-previousZ)/scale;
      blend=T.MathUtils.damp(blend,speed>.1?1:0,11,dt);
      poseTime+=dt;
      const hz=d<5?60:d<15?30:d<30?16:8;
      if(!fresh&&poseTime<1/hz-.0001)return;
      // Terrain samples are local to near walkers. Use the current floor as
      // the elevation hint so a balcony cannot attract a foot from below.
      if(d<6&&blend>.1){
        const c=cos(yaw),s=sin(yaw);
        for(let i=0;i<2;i++){
          const side=i?.1:-.1;
          const reach=actor.stride(i,travel)*scale;
          const y=ground(p.x+c*side+s*reach,p.z-s*side+c*reach,p.y);
          feet[i]=T.MathUtils.damp(feet[i],T.MathUtils.clamp(y-mesh.position.y,-.19,.22),28,poseTime);
        }
        const front=ground(p.x+s*.19,p.z+c*.19,p.y);
        feet[2]=abs(front-p.y)<.09?-Math.atan2(front-p.y,.19):0;
      }else feet.fill(0);
      const localTime=time+seed+(lesson?.period??0)*3.72;
      const cycle=localTime%12;
      let action=pose;
      if((pose==="talk"&&cycle>7)||(pose==="teach"&&cycle>9))action="idle";
      if(route.length&&wait>0)action=cycle<4?"talk":"idle";
      actor.pose(localTime,travel,blend,action,1,0,feet);
      if(distance<4.5&&action==="idle"&&blend<.2){
        const look=atan2(camera.x-p.x,camera.z-p.z)-mesh.rotation.y;
        const relative=atan2(sin(look),cos(look));
        const weight=(1-T.MathUtils.smoothstep(distance,2,4.5))*
          (1-T.MathUtils.smoothstep(abs(relative),.65,1.4));
        actor.joints.Head.rotation.y+=relative*.72*weight;
      }
      poseTime=travel=0;
    }
    actors.push({release,update});
  }
  function path(id:number,points:Corner[],pose:Pose="idle"){
    const [[x,z],[u,v]]=points;
    add(id,points[0],atan2(u-x,v-z),pose,points);
  }
  function chat(x:number,z:number,a:number,b:number){
    add(a,[x-.54,z],1.41,"talk");add(b,[x+.54,z+.14],-1.83,"idle");
  }
  if(landmarks){
    const {gate,angle,lane,road,connected,west,footpath,config}=map;
    add(0,gate(3.54,2.89),angle-.96,"carry");
    add(1,gate(2.45,3.96),angle+2.1,"talk");
    add(9,gate(-3.42,-5.14),angle+.69);
    if(lane&&road){
      if(connected){
        path(2,[gate(2.49,.25),gate(2.48,-4.5),lane(-.032,3),lane(.04,3.1),lane(.39,3.22)]);
        path(3,[gate(2.04,-1),gate(2,-4.1),lane(-.022,2.46),lane(.04,2.41),lane(.39,2.57)]);
        chat(...lane(-.066,3.53),5,4);
      }
      const hut=config.guardCabin;
      add(9,[hut.x+Math.cos(road.yaw)*2.64,hut.z-Math.sin(road.yaw)*2.64],road.yaw+1.88,"talk");
      path(4,[lane(0,4.23),lane(.085,4.56),lane(.39,4.74),lane(.61,4.73)]);
      path(0,[lane(.138,4.77),lane(.41,4.92),lane(.694,5)]);
      path(6,[lane(.694,4.58),lane(.41,4.31),lane(.095,3.76)]);
      add(1,lane(.053,4.37),.42,"phone");
      if(west)for(let i=0;i<(low?5:9);i++){
        const a=west.at(.13+i*.092),b=west.at(.205+i*.092);
        if([a,b].some(([x,z])=>hypot(x-hut.x,z-hut.z)<6))continue;
        path(i%6,[a,b]);
      }
      if(map.north&&map.library){
        chat(...road.at(1+4.8/road.length,3.3),2,3);
        path(5,[road.at(1+17/road.length,5),road.at(1+8/road.length,-1),road.at(.98,-3.63)]);
      }
    }
    if(footpath)path(7,[footpath.at(.08),footpath.at(.32),footpath.at(.54)]);
  }
  if(field){
    const {turf}=map;
    const [x,z]=turf(.246,.494);
    if(contains(map.field,x,z)){
      for(let i=0;i<7;i++){
        const a=i*.61-.25;
        add([0,1,3,4,2,5,3][i],[x+sin(a)*3,z+cos(a)*3],a+PI);
      }
      add(6,[x,z],1.27,"teach");
      path(2,[turf(.216,.522),turf(.315,.56),turf(.52,.522)]);
      path(3,[turf(.216,.53),turf(.315,.568),turf(.52,.53)]);
      path(8,[turf(.28,.44),turf(.22,.433),turf(.185,.48)]);
      chat(...turf(.60,.68),2,1);chat(...turf(.2,.30),5,7);
    }
  }
  for(const q of [westQuad,eastQuad]){
    if(q===westQuad?map.westQuad:map.heritage){
      path(1,[quadPoint(q.x,q.z-6),quadPoint(q.x,q.n+1)]);
      path(4,[quadPoint(q.x,0),quadPoint(q.x,q.z+5)]);
      path(8,[quadPoint(q.x+1,1.73),quadPoint(q.r-1,1.73)]);
    }
  }
  for(const {plan,rooms} of map.blocks){
    const {world,length:L}=plan.basis;
    const local=(x:number,z:number):Corner=>{const p=world([x,0,z]);return [p.x,p.z]};
    const dir=world([0,0,1]).sub(world([0,0,0]));
    const yaw=atan2(dir.x,dir.z);
    for(const [i,room] of rooms.entries()){
      const t=room.teacher;
      const lesson={center:t.clone().lerp(room.seats.at(-1)!, .5),period:0,active:false};
      lessons.push(lesson);
      add(6+(plan.id+i)%3,[t.x,t.z],yaw-.32,"teach",[],t.y,lesson);
      for(const [j,p] of room.seats.entries())add((plan.id+j+i)%6,[p.x,p.z],yaw+PI,"write",[],p.y,lesson);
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
  let checkRooms=0;
  return {
    update(dt:number,camera:T.Vector3,move:Move){
      const start=meter?performance.now():0;
      time+=dt;quality.update(dt);
      if(view){
        view.updateMatrixWorld();
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      }
      checkRooms-=dt;
      if(checkRooms<=0){
        checkRooms=.22;
        for(const room of lessons){
          const d=room.center.distanceToSquared(camera);
          if(!room.active)room.period=Math.floor(time/180)%3;
          // Avoid rendering a whole block of desks through the corridor walls.
          const limit=(low?11:15)+(room.active?2:0);
          room.active=d<limit*limit&&Math.abs(camera.y-room.center.y)<3.3;
        }
      }
      grille?.update(dt,camera,quality.detail);
      cars?.update(dt,time,camera,walkers);
      actors.forEach(a=>a.update(dt,camera,move));
      shade.update(camera,quality.radius);
      meter?.sample(performance.now()-start);
    },
    blocks(x:number,z:number,y:number){
      return cars?.blocks(x,z,y)||grille?.blocks(x,z,y)||
        walkers.blocked(x,z,y,.59);
    },
    dispose(){
      group.removeFromParent();
      actors.forEach(a=>a.release());quality.dispose();
      props.forEach(m=>{m.geometry.dispose();m.material.dispose()});
      shade.dispose();cars?.dispose();grille?.dispose();
    }
  };
}
export type CampusLife=ReturnType<typeof campusLife>;
