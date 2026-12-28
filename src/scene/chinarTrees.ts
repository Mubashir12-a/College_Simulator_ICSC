import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import type {LandmarksConfig} from "../types/landmarks";
import type {SiteFeature} from "../types/siteData";
import {center,outline} from "./siteGeometry";
import {randomSequence} from "./landmarkMaterials";
import {V,type Vec,type Batch} from "./landmarkBatch";

export function chinarTrees(batch:Batch,boxes:SiteFeature[],cfg:LandmarksConfig["chinarDefaults"]){
  const up=new V(0,1,0);
  function limb(a:Vec,b:Vec,r:number,main=false){
    const dir=b.clone().sub(a);
    batch.add(main?"fluted trunks":"boughs",()=>{
      const g=new T.CylinderGeometry(main ? .69 : .52,1,1,main?24:8,1,false);
      if(main){
        const p=g.getAttribute("position");
        for(let i=0;i<p.count;i++){
          const k=1+.085*Math.cos(8*Math.atan2(p.getX(i),p.getZ(i)));
          p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k);
        }
        g.computeVertexNormals();
      }
      return g;
    },"bark",a.clone().lerp(b,.5),new V(r,dir.length(),r),
    new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  boxes.forEach((box,i)=>{
    const [x,z]=center(outline(box));
    const base=new V(x,box.elevationM,z);
    const rnd=randomSequence(7081+i*199);
    const h=cfg.heightsM[i]??22, radius=cfg.canopyRadiusM[i]??8.5;
    const point=(a:number,r:number,y:number)=>new V(x+r*Math.cos(a),base.y+y,z+r*Math.sin(a));
    batch.colliders.trunks.push({x,z,radius:1.35});
    const fork=point(i,.12,3.25);
    limb(base,fork,cfg.trunkRadiusM,true);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4+i;
      limb(point(a,.79,1.55),point(a,1.23,.09),.36);
      const joint=point(a,2+1.4*rnd(),5.2+rnd());
      limb(fork.clone().setY(3+.48*rnd()),joint,.64);
      for(const sign of [-1,1]) limb(joint,point(a+sign*.43,4.7,9+rnd()*4),.33);
    }
    const bottom=3.25+i*.12;
    const lean=.44*rnd();
    // Broad skirt, rounded summit, and different lobes at each height.
    function crown(a:number,t:number,inset:number){
      const profile=Math.pow(Math.max(0,1-(2*t-1)**2),.32)*(1.1-.19*t);
      const lobe=.947+.045*Math.sin(5*a+i+4*t)+.035*Math.sin(9*a-6*t);
      const p=point(a,Math.max(0,(radius-.8)*profile*lobe-inset),bottom-base.y+(h-bottom)*t);
      p.x+=lean*t;
      return p;
    }
    batch.add("Chinar heart "+i,()=>{
      const g=new T.SphereGeometry(1,26,16), v=g.getAttribute("position");
      for(let k=0;k<v.count;k++){
        const a=Math.atan2(v.getZ(k),v.getX(k));
        const p=crown(a,(v.getY(k)+1)/2,1.6);
        v.setXYZ(k,p.x-x,bottom+.95+(p.y-bottom)*.88,p.z-z);
      }
      g.computeVertexNormals();
      return g;
    },"core",new V(x,0,z),new V(1,1,1));
    const shade=[0x1b3816,0x24471d,0x356125,0x46752d,0x5e8e37,0x72a142];
    for(let j=0;j<cfg.clusters;j++){
      const a=j*2.39996+rnd()*.24;
      const t=(j+rnd())/cfg.clusters;
      const depth=1.28+1.15*rnd();
      const pos=crown(a,t,depth);
      const size=2.7+rnd()*1.35;
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(rnd()-.5,a,(rnd()-.5)*1.35,"YXZ"));
      const axes=[new V(1,0,0),up,new V(0,0,1)].map(v=>Math.abs(v.clone().applyQuaternion(rotation).y));
      const reach=size*.5*(axes[1]+Math.max(axes[0],axes[2]));
      pos.y=T.MathUtils.clamp(pos.y+rnd()-.5,bottom+reach,h-reach);
      const sunlight=t*4.6+(2-depth)*.7+rnd()*1.3-.58;
      batch.add("Chinar sprigs",()=>mergeGeometries([
        new T.PlaneGeometry(),new T.PlaneGeometry().rotateY(Math.PI/2)
      ]),"canopy",pos,new V(size,size,size),
        rotation,false,shade[T.MathUtils.clamp(Math.floor(sunlight),0,5)]);
    }
  });
}
