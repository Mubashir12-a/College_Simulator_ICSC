import * as T from "three";
import { quadPoint } from "../scene/northQuadrangles";

// West grille of the three-way junction. Existing fixed stacks occupy .34 m
// on either side. Moving links extend only into the clear span.
const center=quadPoint(-8,1.75),front=quadPoint(-7,1.75);
const yaw=Math.atan2(front[0]-center[0],front[1]-center[1]);
export const gateView={spawn:quadPoint(-4.1,1.75),yaw};

export function department(parent:T.Group){
  const group=new T.Group();
  group.position.set(center[0],1.265,center[1]);group.rotation.y=yaw;parent.add(group);
  const bars=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    color:0x575c62,metalness:.4,roughness:.54}),160);
  bars.frustumCulled=false;bars.castShadow=true;
  group.add(bars);
  const temp=new T.Object3D();
  let count=0,clock=0,opening=0;
  function bar(x:number,y:number,z:number,w:number,h:number,roll=0){
    temp.position.set(x,y,z);temp.scale.set(w,h,.021);temp.rotation.z=roll;
    temp.updateMatrix();bars.setMatrixAt(count++,temp.matrix);
  }
  function lattice(gap:number){
    count=0;
    const pitch=(1.41-gap)/8;
    for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const x=s*(gap+i*pitch);
        bar(x,1.27,0,i?.016:.04,2.48);
        for(const y of [.44,1.26,2.08])for(const tilt of [-1,1])
          bar(x+s*pitch/2,y,.019*tilt,Math.hypot(pitch,.54),.017,Math.atan2(.54*tilt,s*pitch));
      }
    }
    bars.count=count;bars.instanceMatrix.needsUpdate=true;
  }
  lattice(0);
  const local=new T.Vector3();
  function update(dt:number,camera:T.Vector3){
    const distance=camera.distanceTo(group.position);
    group.visible=distance<32;
    if(!group.visible&&clock===0)return;
    if(distance<6||clock>0)clock+=dt;
    if(clock>11&&distance>16)clock=0;
    const gap=1.39*T.MathUtils.smoothstep(clock,.47,2.85);
    if(opening!==gap){opening=gap;lattice(gap);}
  }
  function blocks(x:number,z:number,y:number){
    if(y>3.8||Math.abs(x-center[0])>5||Math.abs(z-center[1])>5)return false;
    local.set(x,y,z).sub(group.position).applyAxisAngle(T.Object3D.DEFAULT_UP,-yaw);
    return Math.abs(local.z)<.39&&Math.abs(local.x)<1.41&&Math.abs(local.x)+.35>opening;
  }
  return {update,blocks,dispose(){
    bars.geometry.dispose();bars.material.dispose();bars.dispose();
  }};
}
