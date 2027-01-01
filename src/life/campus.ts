import * as T from "three";
import type { Corner } from "../types/mapData";
import type { collision } from "../scene/collision";
import { contains } from "../scene/siteGeometry";
import { contacts } from "./shadows";
import { department } from "./gate";
import { traffic,type Ground } from "./traffic";
import type { Pose,Wardrobe } from "./people";
import type { Campus } from "./campusAdapter";
import { budget,spatialGrid } from "./performance";

const {sin,cos,atan2,hypot,abs,PI}=Math;
type Move=ReturnType<typeof collision>;
type Rig=ReturnType<Wardrobe["acquire"]>;
// The college directory supplies the names and disciplines. These are
// original character designs, with fictional blocking for the field scene.
const commerce="Dr. Seema Bashir · Commerce";
const computing="Mr. Qayoom Ahmad Wadoo · Computer Applications";

// Brief gaps between speakers give listeners time to change focus.
function fieldSpeaker(time:number){
  const beat=time%26;
  if(beat<9||beat>=14&&beat<20)return 10;
  if(beat>9.5&&beat<13.5)return 7;
  if(beat>20.5&&beat<25.5)return 6;
  return 0;
}

export function campusLife(scene:T.Scene,people:Wardrobe,map:Campus,ground:Ground,
  landmarks:boolean,field:boolean,renderer?:T.WebGLRenderer,view?:T.PerspectiveCamera,meter?:{sample(ms:number):void}){
  const group=new T.Group();group.name="Campus life";scene.add(group);
  const low=matchMedia("(pointer: coarse)").matches;
  const quality=budget(low,renderer);
  const shadows=contacts(group);
  const cars=landmarks?traffic(group,people,map,ground,low,shadows.add,quality):undefined;
  const grille=map.heritage?department(group):undefined;
  const walkers=spatialGrid<T.Vector3>();
  const gaze=new T.Vector3();
  const staff=new Map<number,T.Vector3>();
  let faculty="",best=0;
  const actors:{release:()=>void,update:(dt:number,camera:T.Vector3,move:Move)=>void}[]=[];
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1.54);
  const props=new Map<string,T.Mesh<T.BoxGeometry,T.MeshStandardMaterial>>();
  let time=0;
  function add(id:number,[x,z]:Corner,yaw:number,pose:Pose="idle",route:Corner[]=[],label="",turn?:number){
    if(!map.outside(x,z))return;
    const seed=actors.length*5.374;
    const scale=id===10?1.035:.977+.041*sin(seed);
    const p=new T.Vector3(x,ground(x,z),z);
    let rig:Rig|undefined;
    const attachments:T.Mesh[]=[];
    if(label)staff.set(id,p);
    walkers.insert(p);shadows.add(p,.97,.82);
    function prop(parent:T.Object3D,color:number,w:number,h:number,d:number,y:number,z:number){
      const key=[color,w,h,d].join("/");
      if(!props.has(key))props.set(key,new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color})));
      const item=props.get(key)!.clone();
      item.position.set(0,y,z);parent.add(item);attachments.push(item);
      return item;
    }
    function activate(){
      rig=people.acquire(id);
      const {mesh,joints}=rig;
      mesh.scale.set(scale*(1+.05*cos(seed)),scale,scale);
      mesh.rotation.y=yaw;mesh.position.copy(p);group.add(mesh);
      if(pose==="phone")prop(joints["Hand-1"],0x172337,.079,.014,.147,-.077,.012);
      if(pose==="carry")prop(mesh,0xfff7e6,.236,.007,.28,1.113,.36).rotation.x=.22;
      mesh.userData.faculty=label;
      return rig;
    }
    function release(){
      if(!rig)return;
      attachments.forEach(m=>m.removeFromParent());attachments.length=0;
      people.release(id,rig);rig=undefined;
    }
    let target=1,direction=1,wait=0,stuck=0,elapsed=(seed%1)*.05,blend=0,travel=0;
    let poseTime=0,invisible=0,speed=0,velocity=0,glance=0;
    const pace=(id>=6?.98:1.15)+.16*(1+sin(seed));
    const feet=[0,0,0];
    function update(dt:number,camera:T.Vector3,move:Move){
      const distance=p.distanceTo(camera);
      const radius=quality.radius;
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
            // Slow into stops, pivot before setting off and yield to an
            // approaching player. The animation follows actual travel.
            const turn=atan2(sin(angle-yaw),cos(angle-yaw));
            yaw+=T.MathUtils.clamp(turn,-3.6*step,3.6*step);
            const end=target===0||target===route.length-1;
            const stop=end?T.MathUtils.smoothstep(length,.03,1.18):1;
            const near=hypot(camera.x-p.x,camera.z-p.z);
            const ahead=dx*(camera.x-p.x)+dz*(camera.z-p.z);
            const yieldToPlayer=abs(p.y+1.7-camera.y)<1.65&&ahead>0
              ?T.MathUtils.smoothstep(near,.76,1.94):1;
            const desired=pace*(1+.044*sin(time*1.1+seed))*Math.max(.24,stop)
              *Math.max(.17,yieldToPlayer)*Math.max(0,cos(turn));
            velocity=T.MathUtils.damp(velocity,desired,5,step);
            const stride=Math.min(length,step*velocity);
            for(const sidestep of [0,.83,-.83]){
              const [a,b]=move(p.x,p.z,sin(angle+sidestep)*stride,cos(angle+sidestep)*stride,p.y);
              if(!map.outside(a,b)||cars?.blocks(a,b,p.y)||grille?.blocks(a,b,p.y))continue;
              if(abs(p.y+1.7-camera.y)<1.65&&hypot(a-camera.x,b-camera.z)<.79)continue;
              if(walkers.blocked(a,b,p.y,.66,p))continue;
              const y=ground(a,b,p.y);
              if(abs(p.y-y)>.48)continue;
              delta=hypot(a-p.x,b-p.z);
              if(delta<.001)continue;
              if(sidestep)yaw+=sidestep*Math.min(1,step*3);
              walkers.move(p,a,y,b);break;
            }
            stuck=delta<stride*.25?stuck+step:0;
          }
        }else{wait-=step;velocity=0}
        speed=delta/step;
      }
      if(!visible)return;
      if(label&&distance<5.9&&view){
        const dx=p.x-camera.x,dz=p.z-camera.z;
        const dy=p.y+1.45*scale-camera.y;
        const alignment=(dx*gaze.x+dy*gaze.y+dz*gaze.z)/Math.max(.01,hypot(dx,dy,dz));
        if(alignment>best){best=alignment;faculty=label}
      }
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
      blend=T.MathUtils.damp(blend,T.MathUtils.smoothstep(speed,.02,pace*.69),11,dt);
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
      const localTime=time+(id===10?.18:seed);
      let action=pose;
      if(turn!==undefined){
        const cycle=(time+turn)%10;
        action=cycle<4.45?"talk":"listen";
      }else if(pose==="talk"&&localTime%12>7)action="idle";
      const speaker=pose==="listen"||pose==="teach"?staff.get(fieldSpeaker(time)):undefined;
      if(label)action=speaker===p?(pose==="teach"?"teach":"talk"):"listen";
      actor.pose(localTime,travel,blend,action,1,0,feet);
      let lookTarget=0;
      if(speaker&&speaker!==p){
        const look=atan2(speaker.x-p.x,speaker.z-p.z)-yaw;
        lookTarget=T.MathUtils.clamp(atan2(sin(look),cos(look)),-.54,.54);
      }else if(distance<4.5&&action==="idle"){
        const look=atan2(camera.x-p.x,camera.z-p.z)-mesh.rotation.y;
        const relative=atan2(sin(look),cos(look));
        const weight=(1-T.MathUtils.smoothstep(distance,2,4.5))*
          (1-T.MathUtils.smoothstep(abs(relative),.65,1.4));
        lookTarget=relative*(.72-.4*blend)*weight;
      }
      glance=T.MathUtils.damp(glance,lookTarget,6,poseTime);
      actor.joints.Head.rotation.y+=glance;
      poseTime=travel=0;
    }
    actors.push({release,update});
  }
  function path(id:number,points:Corner[],pose:Pose="idle"){
    const [[x,z],[u,v]]=points;
    add(id,points[0],atan2(u-x,v-z),pose,points);
  }
  function chat(x:number,z:number,a:number,b:number){
    const offset=actors.length%10;
    add(a,[x-.54,z],1.41,"talk",[],"",offset);
    add(b,[x+.54,z+.14],-1.83,"talk",[],"",offset+5);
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
    const [x,z]=turf(.237,.5);
    if(contains(map.field,x,z)){
      // Leave the near side of the huddle open to the Playing Field start.
      // Staff stand together at the back with students along both sides.
      add(10,[x,z],-PI/2,"teach",[],"Physical Education & Sports");
      add(7,[x+.32,z-.91],-1.08,"listen",[],commerce);
      add(6,[x+.28,z+.89],-2.04,"listen",[],computing);
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){
          const a=x+.04-i*.82+.11*sin(side+i),b=z+side*(1.69+.24*sin(i*1.6+side));
          const student=(side===1?[0,3,1,2]:[3,5,4,0])[i];
          add(student,[a,b],atan2(x-a,z-b),"listen");
        }
      }
      path(2,[turf(.216,.538),turf(.315,.57),turf(.52,.542)]);
      path(3,[turf(.216,.546),turf(.315,.578),turf(.52,.55)]);
      path(8,[turf(.28,.44),turf(.22,.433),turf(.185,.48)]);
      chat(...turf(.60,.68),2,1);chat(...turf(.2,.30),5,7);
      chat(...turf(.336,.465),6,0);
      path(7,[turf(.37,.62),turf(.36,.51),turf(.33,.35)],"carry");
    }
  }
  const shade=shadows.batch();

  return {
    get faculty(){return faculty},
    update(dt:number,camera:T.Vector3,move:Move){
      const start=meter?performance.now():0;
      time+=dt;quality.update(dt);
      if(view){
        view.updateMatrixWorld();
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      }
      faculty="";best=.965;
      view?.getWorldDirection(gaze);
      grille?.update(dt,camera);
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
