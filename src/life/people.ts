import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

export type Pose="idle"|"listen"|"talk"|"teach"|"write"|"ride"|"passenger"|"drive"|"push"|"phone"|"carry";
const {sin,cos,acos,atan2,PI}=Math;
const clamp=T.MathUtils.clamp;

// Solve the arm in the chest frame. The palm extends the second link by
// 6 cm. A downward, outward elbow pole keeps the wrist on the grip.
// The solver runs synchronously. Reuse scratch storage across the crowd.
const axis=new T.Vector3(),pole=new T.Vector3(),inverse=new T.Quaternion();
const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4();
const palm=new T.Vector3();
function grip(hips:T.Bone,spine:T.Bone,arm:T.Bone,elbow:T.Bone,hand:T.Bone,
  side:number,target:T.Vector3,weight:number){
  const upper=.308,lower=.313;
  axis.copy(target).sub(hips.position).applyQuaternion(inverse.copy(hips.quaternion).invert())
    .sub(spine.position).applyQuaternion(inverse.copy(spine.quaternion).invert()).sub(arm.position);
  const distance=clamp(axis.length(),.02,upper+lower-.001);
  axis.normalize();
  pole.set(side*.34,-1,-.25);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const a=acos(clamp((upper**2+distance**2-lower**2)/(2*upper*distance),-1,1));
  const bend=acos(clamp((distance**2-upper**2-lower**2)/(2*upper*lower),-1,1));
  y.copy(axis).multiplyScalar(-cos(a)).addScaledVector(pole,-sin(a));
  x.crossVectors(y,axis).normalize();z.crossVectors(x,y);
  arm.quaternion.slerp(inverse.setFromRotationMatrix(basis.makeBasis(x,y,z)),weight);
  elbow.rotation.x=T.MathUtils.lerp(elbow.rotation.x,-bend,weight);
  hand.rotation.set(0,0,0);
}

export async function loadPeople(data?:ArrayBuffer){
  const loader=new GLTFLoader();
  const {scene}=data?await loader.parseAsync(data,""):await loader.loadAsync("/models/campus.glb");
  const originals=scene.children as T.SkinnedMesh[];
  const levels=originals.map(m=>{
    const lod:string[]=m.userData.lod??[];
    delete m.userData.lod;
    return [m.geometry,...lod.map(encoded=>{
      const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
      const geometry=new T.BufferGeometry();
      for(const [name,attribute] of Object.entries(m.geometry.attributes))
        geometry.setAttribute(name,attribute);
      geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer),1));
      return geometry;
    })];
  });
  const pool=originals.map(()=>new Array<ReturnType<typeof make>>());
  function make(id:number){
    const mesh=clone(originals[id]) as T.SkinnedMesh;
    mesh.castShadow=false;mesh.receiveShadow=true;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.35);
    const joints=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name.split('_')[0],b]));
    const hips=joints.Hips,spine=joints.Spine,head=joints.Head;
    let phase=0,lod=0,gestureWeight=0,fold=0,previousTime=0;
    const variants=levels[id];
    const cuts=[6,15,31];
    function detail(distance:number){
      while(lod<variants.length-1&&distance>cuts[lod]*1.09)lod++;
      while(lod&&distance<cuts[lod-1]*.91)lod--;
      mesh.geometry=variants[lod];
    }
    const sides=[-1,1].map(s=>({s,arm:joints['Arm'+s],elbow:joints['Elbow'+s],
      hand:joints['Hand'+s],leg:joints['Hip'+s],knee:joints['Knee'+s],foot:joints['Foot'+s]}));
    function pose(t:number,travel:number,walk:number,action:Pose,reach=1,rail=0,support?:readonly number[]){
      const passenger=action==="passenger",ride=action==="ride"||passenger,drive=action==="drive",write=action==="write";
      const seated=drive||write||ride;
      phase+=travel*2*PI/1.32;
      const step=sin(phase),beat=sin(t*2.3),breath=sin(t*1.83);
      const gesture=action==="talk"||action==="teach";
      const dt=clamp(t-previousTime,0,.25);
      previousTime=t;
      const listening=action==="listen";
      const standing=!seated&&action!=="push";
      const rest=standing?1-walk:0;
      const weight=rest*.022*sin(.83*t+.34*sin(1.6*t));
      const emphasis=T.MathUtils.smoothstep(sin(t*2.1+.85*sin(t*.81)),-.66,.86);
      gestureWeight=T.MathUtils.damp(gestureWeight,gesture?1:0,8,dt);
      const clasp=listening&&(id===6||id===7||id===3);
      fold=T.MathUtils.damp(fold,clasp?1:0,6,dt);
      const nod=listening?.1*T.MathUtils.smoothstep(sin(.97*t),.64,.9)*sin(t*8):0;
      // Periodic glances at the board without snapping the hands off the desk.
      const listen=write?T.MathUtils.smoothstep(sin(t*.64),.56,.94):0;
      const blink=Math.abs((t+id*.15)%4.13-2);
      joints.Eyes.scale.y=.09+.91*T.MathUtils.smoothstep(blink,.018,.104);
      joints.Mouth.scale.y=1+gestureWeight*emphasis*(.55+.42*sin(t*15)+.29*sin(t*23));
      hips.position.x=weight;
      const push=action==="push"?reach:0;
      hips.position.y=seated?(ride?.858:drive?.61:.577):.925-walk*(.01+.052*step*step);
      hips.rotation.set(0,-.087*step*walk,.029*walk*cos(phase)+weight);
      spine.rotation.set((write?.24-.09*listen:ride?.12:push*.15)+.018*breath+.047*walk,
        .178*step*walk+(gestureWeight*.16*sin(t)),.013*beat-weight*1.65);
      head.rotation.set(write?.35+.08*beat-.47*listen:action==="phone"?.45:nod+.067*gestureWeight*beat-spine.rotation.x*.57,
        (listening?.075:id===10?.44:.198)*sin(t*.95)+.058*sin(t*2.5)-spine.rotation.y*.57,.034*breath);
      if(joints.Tie)joints.Tie.rotation.set(-.05-.09*walk*(1+cos(phase*2)),0,.08*walk*step);
      for(const {s,arm,elbow,hand,leg,knee,foot} of sides){
        // Solve a two-link leg to a planted or swinging ankle. Advance by
        // actual displacement so pausing in a crowd also stops the stride.
        const cycle=(phase/(2*PI)+(s===1?.25:.75))%1;
        const swing=cycle>.5?sin((cycle-.5)*2*PI):0;
        const forward=cycle<.5?.33-1.32*cycle:-.33*cos((cycle-.5)*2*PI);
        const rise=support?.[s===-1?0:1]??0;
        const y=hips.position.y-.09-.125*swing*walk-rise;
        const z=forward*walk;
        const bend=acos(clamp((y*y+z*z-.43**2-.41**2)/(2*.43*.41),-1,1));
        const thigh=-atan2(z,y)-atan2(.41*sin(bend),.43+.41*cos(bend));
        leg.rotation.set(seated?(passenger?-1.17:ride?-1.42:drive?-1.39:-1.57):thigh,0,s*(passenger?.36:ride?.23:.018)-weight*2.2);
        knee.rotation.x=seated?(ride?1.77:drive?.95:1.59):bend;
        foot.rotation.x=seated?0:-thigh-bend+.32*swing*walk+(support?.[2]??0)*(1-swing);
        let a=.06-.39*s*step*walk+.026*breath*rest;
        let e=-.17-.19*walk-.061*rest*sin(t*1.3+s),spread=.098+.018*rest*beat,twist=0;
        if(gestureWeight>.001&&s===-1){
          a=T.MathUtils.lerp(a,-.28-.12*beat-(id===10?.73:.39)*emphasis,gestureWeight);
          e=T.MathUtils.lerp(e,-.62-.54*emphasis-.18*sin(t*3),gestureWeight);
          spread=T.MathUtils.lerp(spread,.22+.19*emphasis,gestureWeight);
          twist=.37*gestureWeight;
        }
        if(id===10&&s===1){
          a=-.17-.13*gestureWeight;
          e=-.78-.55*gestureWeight-.12*breath;
          twist=-.32;
        }
        if(action==="carry"||action==="phone"&&s===-1){
          a=-.35;e=action==="phone"?-1.8:-1.03;twist=-s*.56;
        }

        a=T.MathUtils.lerp(a,-.93,push);
        e=T.MathUtils.lerp(e,-.47,push);
        arm.rotation.set(a,twist,s*spread,'YZX');
        elbow.rotation.x=e;
        hand.rotation.set(0,gestureWeight*beat*.38,s*.07);
        const target=lod>=2?null:passenger?palm.set(s*.21,.86,.041):ride?palm.set(s*.283,1.048,.557):
          drive?palm.set(s*.16,1.1,.48):
          write?palm.set(s*.103+(s===-1?.033*sin(6*t):0),.871,.447):
          push?palm.set(rail+s*.072,1.17+s*.068,.52):
          action==="carry"?palm.set(s*.106,1.095,.366):
          fold>.001?palm.set(s*.027,(id===7?1.096:.98)+s*.028,.225):undefined;
        if(lod>=2&&seated){
          arm.rotation.x=write?-.61:-.82;
          elbow.rotation.x=write?-1.2:-.74;
        }
        if(target)grip(hips,spine,arm,elbow,hand,s,target,fold>.001?fold:push||1);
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
        const target=palm.set(s*.283-mesh.position.x,1.048,.557);
        grip(hips,spine,arm,elbow,hand,s,target,T.MathUtils.smoothstep(progress,0,s===1?.77:.33));
      }
      spine.rotation.x=.12*move+.21*sin(PI*move);
    }
    return {mesh,pose,mount,joints,detail,stride(i:number,travel:number){
      const t=(phase/(2*PI)+travel/1.32+(i?.25:.75))%1;
      return t<.5?.33-1.32*t:-.33*cos((t-.5)*2*PI);
    },reset(){
      mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);mesh.scale.setScalar(1);
      mesh.visible=true;phase=gestureWeight=fold=previousTime=0;detail(0);
    }};
  }
  return {
    create:make,
    acquire(id:number){return pool[id].pop()??make(id)},
    release(id:number,actor:ReturnType<typeof make>){
      actor.mesh.removeFromParent();
      if(pool[id].length>=10){actor.mesh.skeleton.dispose();return}
      actor.reset();pool[id].push(actor);
    },
    dispose(){
      pool.forEach(items=>items.forEach(item=>item.mesh.skeleton.dispose()));
      levels.forEach(items=>items.slice(1).forEach(g=>g.dispose()));
      for(const m of originals){
        m.geometry.dispose();m.skeleton.dispose();
        (m.material as T.Material).dispose();
      }
    }
  };
}
export type Wardrobe=Awaited<ReturnType<typeof loadPeople>>;
