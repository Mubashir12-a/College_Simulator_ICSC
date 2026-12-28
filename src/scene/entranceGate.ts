import * as T from "three";
import type {LandmarksConfig} from "../types/landmarks";
import {V,yaw,type Batch,type Vec} from "./landmarkBatch";

type Gate=LandmarksConfig["mainGate"];
const up=new V(0,1,0), normal=new V(0,0,1);
const roll=(a:number)=>new T.Quaternion().setFromAxisAngle(normal,a);
const unit=new V(1,1,1);

// One reusable radial stone per course. Small chamfers reveal the joints.
function wedge(inner:number,outer:number,depth:number,step:number){
  const a=step/2-.00055;
  const shape=new T.Shape();
  shape.absarc(0,0,outer,Math.PI/2-a,Math.PI/2+a,false);
  shape.absarc(0,0,inner,Math.PI/2+a,Math.PI/2-a,true);
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth,curveSegments:3,bevelEnabled:true,
    bevelSize:.001,bevelThickness:.006,bevelSegments:1});
  geo.translate(0,0,-depth/2);
  const uv=geo.getAttribute("uv"), pos=geo.getAttribute("position");
  for(let i=0;i<uv.count;i++){
    const u=.5+Math.atan2(pos.getX(i),pos.getY(i))/step;
    const v=(Math.hypot(pos.getX(i),pos.getY(i))-inner)/(outer-inner);
    uv.setXY(i,u,Math.abs(geo.getAttribute("normal").getZ(i))>.9?v:pos.getZ(i)/depth+.5);
  }
  return geo;
}

export function entranceGate(b:Batch,g:Gate){
  const angle=T.MathUtils.degToRad(g.yawDeg), q=yaw(angle);
  const at=(x:number,y:number,z=0)=>new V(x,y,z).applyQuaternion(q).add(new V(g.x,0,g.z));
  const r=g.spanM/2, thickness=.88, spring=.30+g.crownM-r-thickness;
  const count=33, step=Math.PI/count;
  for(let i=0;i<count;i++){
    const a=(i-(count-1)/2)*step;
    const rotation=q.clone().multiply(roll(a));
    const center=at(0,spring);
    b.add("arch stones",()=>wedge(r,r+thickness,1.09,step),"voussoir",center,unit,rotation);
    b.add("projecting hood",()=>wedge(r+thickness-.04,r+thickness+.085,1.24,step),"trim",center,unit,rotation);
    if(i%4===0){
      const local=(u:number,v:number,d:number)=>new V(u,r+v,d).applyQuaternion(rotation).add(center);
      b.boxRotated("recess",local(0,-.009,0),new V(.205,.022,.205),rotation);
      for(const sign of [-1,1]){
        b.boxRotated("trim",local(sign*.12,-.024,0),new V(.05,.05,.29),rotation);
        b.boxRotated("trim",local(0,-.024,sign*.12),new V(.19,.05,.05),rotation);
      }
    }
  }
  function ring(p:Vec,turn:number,radius:number){
    b.add("iron circles",()=>new T.TorusGeometry(1,.105,5,16),"ring",p,
      new V(radius,radius,radius),yaw(turn));
  }
  for(const sign of [-1,1]){
    const inner=sign*(r+thickness/2), wicket=sign*(r+thickness+g.wicketM/2);
    const outer=sign*(r+thickness+g.wicketM+.55);
    for(const [x,w,h] of [[inner,thickness,spring],[outer,1.1,4.62]]){
      b.box("stone",at(x,h/2),w,h,1.1,angle,true);
      b.box("trim",at(x,.47),w+.12,.34,1.22,angle);
      b.box("trim",at(x,.68),w+.07,.09,1.17,angle);
      b.box("trim",at(x,spring-.17),w+.10,.1,1.2,angle);
      b.box("trim",at(x,spring-.06),w+.2,.12,1.3,angle);
    }
    b.add("beveled caps",()=>{
      const outline=new T.Shape([[-.61,-.61],[.61,-.61],[.61,.61],[-.61,.61]].map(([x,y])=>new T.Vector2(x,y)));
      return new T.ExtrudeGeometry(outline,{depth:.08,bevelSize:.042,bevelThickness:.04,bevelSegments:1});
    },"trim",at(outer,4.64),unit,q.clone().multiply(new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2)));
    b.box("stone",at(wicket-sign*.15,3.51),g.wicketM+.3,1.06,1.04,angle);
    for(const [y,extra] of [[4.04,.05],[4.14,.14]]) b.box("trim",at(wicket-sign*.15,y),g.wicketM+.3+extra,.1,1.1+extra,angle);

    // Recessed wickets are hinged at the outer piers and open to the campus.
    const wp=at(wicket+sign*g.wicketM/2,0,-.57);
    const wy=angle-sign*T.MathUtils.degToRad(82);
    const wAt=(u:number,y:number)=>new V(-sign*u,y,0).applyQuaternion(yaw(wy)).add(wp);
    for(const y of [.39,.58,2.24,2.43]) b.box("iron",wAt(g.wicketM/2,y),g.wicketM,.04,.045,wy);
    for(let j=0;j<=12;j++) b.box("iron",wAt(g.wicketM*j/12,1.41),.033,1.66,.04,wy);
    for(let j=0;j<8;j++) for(const y of [.485,2.335]) ring(wAt(g.wicketM*(j+.5)/8,y),wy,.077);

    const hinge=at(sign*r,0,-.59), turn=angle-sign*T.MathUtils.degToRad(g.openDeg);
    const leaf=(u:number,y:number)=>new V(-sign*u,y,0).applyQuaternion(yaw(turn)).add(hinge);
    const top=(u:number)=>2.84+1.15*Math.sqrt(Math.max(0,1-(1-u/r)**2));
    for(const y of [.39,.58]) b.box("iron",leaf(r/2,y),r,.05,.06,turn);
    for(let j=0;j<20;j++){
      const u0=r*j/20,u1=r*(j+1)/20,u=(u0+u1)/2;
      ring(leaf(u,.485),turn,.072);
      for(const dy of [0,.18,.36]){
        const p=leaf(u0,top(u0)-dy),end=leaf(u1,top(u1)-dy);
        const axis=end.clone().sub(p);
        b.boxRotated("iron",p.lerp(end,.5),new V(.045,axis.length()+.018,.06),
          new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
      }
      for(const dy of [.09,.27]) ring(leaf(u,(top(u0)+top(u1))/2-dy),turn,.071);
    }
    for(let j=0;j<=26;j++){
      const u=.35+(r-.7)*j/26, end=top(u)-.36;
      b.box("iron",leaf(u,(end+.58)/2),.032,end-.58,.045,turn);
    }
    for(const side of [0,1]) for(let lane=0;lane<=2;lane++){
      const u=side?r-.17*lane:.17*lane, end=top(u)-.34;
      b.box("iron",leaf(u,(end+.4)/2),.044,end-.4,.055,turn);
      if(lane<2){
        const offset=side?u-.085:u+.085;
        for(let y=.68;y<top(offset)-.46;y+=.16) ring(leaf(offset,y),turn,.065);
      }
    }
  }
  const spawn=at(0,0,g.spawnDistanceM);
  return {angle,spawn:[spawn.x,spawn.z] as [number,number]};
}
