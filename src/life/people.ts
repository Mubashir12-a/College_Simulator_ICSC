import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

export type Pose="idle"|"talk"|"teach"|"write"|"ride"|"passenger"|"drive"|"push"|"phone"|"carry";
const {sin,cos,acos,atan2,PI}=Math;
const clamp=T.MathUtils.clamp;

// Solve the arm in the chest frame. The palm extends the second link by
// 6 cm. A downward, outward elbow pole keeps the wrist on the grip.
function grip(hips:T.Bone,spine:T.Bone,arm:T.Bone,elbow:T.Bone,hand:T.Bone,
  side:number,target:T.Vector3,weight:number){
  const upper=.308,lower=.313;
  const axis=target.sub(hips.position).applyQuaternion(hips.quaternion.clone().invert())
    .sub(spine.position).applyQuaternion(spine.quaternion.clone().invert()).sub(arm.position);
  const distance=clamp(axis.length(),.02,upper+lower-.001);
  axis.normalize();
  const pole=new T.Vector3(side*.34,-1,-.25);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const a=acos(clamp((upper**2+distance**2-lower**2)/(2*upper*distance),-1,1));
  const bend=acos(clamp((distance**2-upper**2-lower**2)/(2*upper*lower),-1,1));
  const y=axis.clone().multiplyScalar(-cos(a)).addScaledVector(pole,-sin(a));
  const x=y.clone().cross(axis).normalize(),z=x.clone().cross(y);
  arm.quaternion.slerp(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)),weight);
  elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,-bend,weight);
  hand.rotation.set(0,0,0);
}

export async function loadPeople(data?:ArrayBuffer){
  const loader=new GLTFLoader();
  const {scene}=data?await loader.parseAsync(data,""):await loader.loadAsync("/models/campus.glb");
  const originals=scene.children as T.SkinnedMesh[];
  return {
    create(id:number){
      const mesh=clone(originals[id%originals.length]) as T.SkinnedMesh;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.35);
      const joints=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name.split('_')[0],b]));
      const hips=joints.Hips,spine=joints.Spine,head=joints.Head;
      let phase=0;
      const sides=[-1,1].map(s=>({s,arm:joints['Arm'+s],elbow:joints['Elbow'+s],
        hand:joints['Hand'+s],leg:joints['Hip'+s],knee:joints['Knee'+s],foot:joints['Foot'+s]}));
      function pose(t:number,travel:number,walk:number,action:Pose,reach=1,rail=0){
        const passenger=action==="passenger",ride=action==="ride"||passenger,drive=action==="drive",write=action==="write";
        const seated=drive||write||ride;
        phase+=travel*2*PI/1.32;
        const step=sin(phase),beat=sin(t*2.3),breath=sin(t*1.83);
        const gesture=action==="talk"||action==="teach";
        const blink=Math.abs((t+id*.15)%4.13-2);
        joints.Eyes.scale.y=.09+.91*T.MathUtils.smoothstep(blink,.018,.104);
        joints.Mouth.scale.y=gesture?1+.68*sin(t*12)+.36*sin(t*18):1;
        const push=action==="push"?reach:0;
        hips.position.y=seated?(ride?.858:drive?.61:.577):.925-walk*(.01+.052*step*step);
        hips.rotation.set(0,-.087*step*walk,.029*walk*cos(phase));
        spine.rotation.set((write?.24:ride?.12:push*.15)+.018*breath+.047*walk,
          .178*step*walk+(gesture?.16*sin(t):0),.013*beat);
        head.rotation.set(write?.35+.08*beat:action==="phone"?.45:gesture?.067*beat:-spine.rotation.x*.57,
          .198*sin(t*.95)+.058*sin(t*2.5)-spine.rotation.y*.57,.034*breath);
        if(joints.Tie)joints.Tie.rotation.set(-.05-.09*walk*(1+cos(phase*2)),0,.08*walk*step);
        for(const {s,arm,elbow,hand,leg,knee,foot} of sides){
          // Solve a two-link leg to a planted or swinging ankle. Advance by
          // actual displacement so pausing in a crowd also stops the stride.
          const cycle=(phase/(2*PI)+(s===1?.25:.75))%1;
          const swing=cycle>.5?sin((cycle-.5)*2*PI):0;
          const forward=cycle<.5?.33-1.32*cycle:-.33*cos((cycle-.5)*2*PI);
          const y=hips.position.y-.09-.125*swing*walk;
          const z=forward*walk;
          const bend=acos(clamp((y*y+z*z-.43**2-.41**2)/(2*.43*.41),-1,1));
          const thigh=-atan2(z,y)-atan2(.41*sin(bend),.43+.41*cos(bend));
          leg.rotation.set(seated?(passenger?-1.17:ride?-1.42:drive?-1.39:-1.57):thigh,0,s*(passenger?.36:ride?.23:.018));
          knee.rotation.x=seated?(ride?1.77:drive?.95:1.59):bend;
          foot.rotation.x=seated?0:-thigh-bend+.32*swing;
          let a=.045+.41*s*step*walk, e=-.14-.13*walk, spread=.092,twist=0;
          if(gesture&&s===-1){
            a=-.28-.24*beat-(action==="teach"?.47:0);
            e=-.87-.39*sin(t*3); spread=.24+.13*breath;twist=.37;
          }
          if(action==="carry"||action==="phone"&&s===-1){
            a=-.35;e=action==="phone"?-1.8:-1.03;twist=-s*.56;
          }

          a=T.MathUtils.lerp(a,-.93,push);
          e=T.MathUtils.lerp(e,-.47,push);
          arm.rotation.set(a,twist,s*spread,'YZX');
          elbow.rotation.x=e;
          hand.rotation.set(0,gesture?beat*.45:0,s*.07);
          const target=passenger?new T.Vector3(s*.21,.86,.041):ride?new T.Vector3(s*.283,1.048,.557):
            drive?new T.Vector3(s*.16,1.1,.48):
            write?new T.Vector3(s*.103+(s===-1?.033*sin(6*t):0),.871,.447):
            push?new T.Vector3(rail+s*.072,1.17+s*.068,.52):
            action==="carry"?new T.Vector3(s*.106,1.095,.366):undefined;
          if(target)grip(hips,spine,arm,elbow,hand,s,target,push||1);
        }
      }
      // Step through the low scooter frame. Transfer weight from one
      // planted foot to the seat before raising the trailing foot.
      function mount(time:number,progress:number){
        pose(time,0,0,"idle");
        const move=T.MathUtils.smoothstep(progress,.26,.81);
        mesh.position.x=-.58*(1-move);
        hips.position.y=.925+.046*sin(move*PI)-.067*move;
        for(const {s,arm,elbow,hand,leg,knee,foot} of sides){
          const lift=s===1?T.MathUtils.smoothstep(progress,.09,.61):
            T.MathUtils.smoothstep(progress,.53,1);
          const step=sin(PI*lift);
          leg.rotation.set(-1.42*lift-.51*step,0,s*(.23*lift+.41*step));
          knee.rotation.x=1.77*lift+.52*step;
          foot.rotation.x=0;
          const target=new T.Vector3(s*.283-mesh.position.x,1.048,.557);
          grip(hips,spine,arm,elbow,hand,s,target,T.MathUtils.smoothstep(progress,0,s===1?.77:.33));
        }
        spine.rotation.x=.12*move+.21*sin(PI*move);
      }
      return {mesh,pose,mount,joints};
    },
    dispose(){
      for(const m of originals){
        m.geometry.dispose();m.skeleton.dispose();
        (m.material as T.Material).dispose();
      }
    }
  };
}
export type Wardrobe=Awaited<ReturnType<typeof loadPeople>>;
