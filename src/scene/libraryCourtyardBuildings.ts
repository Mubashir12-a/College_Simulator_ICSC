import * as T from "three";
import type {BuildingEntry,Corner} from "../types/mapData";
import type {Finish} from "./buildingMaterials";
import {facadeFrames} from "./northHeritageBlock";

// Distance from the east return along the Management courtyard frontage.
export const managementCenter=2.43;
export function managementGateX([x,z]:Corner,[u,v]:Corner){
  return x+managementCenter*(u-x)/Math.hypot(u-x,v-z);
}

type P=[number,number,number];
type Face=(f:Finish,p:P[],uv?:number[][])=>void;
type Frame=ReturnType<ReturnType<typeof facadeFrames>["frame"]>;
const lift=([x,z]:Corner,y:number):P=>[x,y,z];
const mix=(a:Corner,b:Corner,t:number):Corner=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];

// Survey edges follow the facade from the viewer's left to right.
// Positive depth is inside. Heights include the courtyard datum.
export function libraryCourtyardBuildings(entry:BuildingEntry,face:Face){
  const p=entry.footprint,pg=entry.facadePreset==="library_mgmt_veranda";
  const frames=facadeFrames(face),{frame}=frames;
  const finish=pg?"taupe":"ivory",eaves=pg?7.4:7.2;
  const front=3;
  const edge=(i:number)=>frame(p[i],p[(i+1)%p.length]);
  const triangles=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,-z)),[]);
  for(const [a,b,c] of triangles){
    for(const h of [.34,3.94,eaves]){
      const top=[lift(p[a],h),lift(p[b],h),lift(p[c],h)];
      face("rcc",top);
      if(h>.34)face("shadow",top.map(([x,y,z]):P=>[x,y-.13,z]).reverse());
    }
  }
  function windowBay(f:Frame,mid:number,bottom:number,d:number,w:number,h:number,n:number,
                     trim:Finish="frame",door=false){
    const x=mid-w/2;
    f.panel("glass",x,bottom,d-.022,w,h);
    for(let j=0;j<=n;j++)f.box(trim,x+j*w/n-.032,bottom,d-.082,.064,h,.065);
    for(const y of [0,h*.76,h])f.box(trim,x-.04,bottom+y-.034,d-.09,w+.08,.068,.065);
    if(door)for(const sign of [-1,1])f.box("stone",mid+sign*.11,bottom+.86,d-.14,.035,.34,.05);
  }
  function plaque(f:Frame,mid:number,y:number,d:number,w:number,h:number,row:number){
    f.box("frame",mid-w/2-.035,y-.035,d,w+.07,h+.07,.085);
    const t=1-row/4;
    f.panel("departments",mid-w/2,y,d-.004,w,h,[[0,t-.25],[1,t-.25],[1,t],[0,t]]);
  }
  if(entry.facadePreset==="west_red_brick_two_story"){
    // Survey starts at the northwest corner. Each opening sits behind
    // the outer brick skin with a concrete head and projecting sill.
    for(let i=0;i<4;i++){
      const side=edge(i),{length:w,box}=side,n=i%2?2:3,bay=w/n;
      box("rcc",0,0,0,w,.34,.25);
      box("rcc",-.07,3.59,-.09,w+.14,.35,.34);
      for(const y of [.34,3.94]){
        for(let j=0;j<n;j++){
          const door=i===0&&y===.34&&j===1;
          const mid=bay*(j+.5),width=door?1.54:2.04,base=y+(door?.01:.81);
          const high=y+2.56,x=mid-width/2;
          const start=j*bay,end=start+bay;
          box("dado",start,y,0,x-start,3.25,.29);
          box("dado",x+width,y,0,end-x-width,3.25,.29);
          if(!door)box("dado",x,y,0,width,base-y,.29);
          box("dado",x,high,0,width,3.25+y-high,.29);
          box("shadow",x,base,.26,width,high-base,.06);
          windowBay(side,mid,base,.25,width,high-base,door?2:3,"frame",door);
          for(const h of [base,high])box("rcc",x-.09,h-.06,-.09,width+.18,.12,.37);
        }
      }
      box("fascia",-.29,7.12,-.31,w+.58,.14,.33);
      if(i%2)face("dado",[side.at(0,7.19,0),side.at(w,7.19,0),side.at(w/2,8.6,0)],
        [[0,0],[w/3.6,0],[w/7.2,1.41/3.6]]);
    }
    const {at,length:w}=edge(0),d=edge(1).length;
    for(const z of [-.32,d+.32]){
      face("silver",[at(-.32,7.2,z),at(w+.32,7.2,z),at(w+.32,8.6,d/2),at(-.32,8.6,d/2)]);
      for(const end of [edge(1),edge(3)]){
        const left=z<0;
        end.box("fascia",left?-.32:d/2,left?7.12:8.52,-.34,d/2+.32,.14,.16,left?1.4:-1.4);
      }
    }
    return frames.parts;
  }
  for(let i=0;i<p.length;i++){
    const f=edge(i),w=f.length;
    f.box("rcc",0,0,0,w,.34,.22);
    if(i===front||pg&&i===5)continue;
    if(pg&&i===0){
      f.box("rubble",0,.34,0,w,9.26,.24);
      continue;
    }
    f.box(finish,0,.34,0,w,eaves-.34,.22);
    if(w<4.6)continue;
    const n=Math.floor(w/3.8);
    for(let j=0;j<n;j++)for(const y of [1.27,4.83])
      windowBay(f,(j+.5)*w/n,y,0,2.24,1.7,3,pg?"fascia":"frame");
  }

  const f=edge(front),{at,box,length:L}=f;
  const bays=pg?5:7,span=L/bays,recess=pg?1.5:1.4;
  box("ivory",0,.34,recess,L,eaves-.34,.18);
  for(const x of [0,L-.16])box(finish,x,.34,.02,.16,eaves-.34,recess);
  box("fascia",-.15,eaves-.16,-.42,L+.3,.18,.58);
  if(pg)box("taupe",0,3.17,-.04,L,.85,1.54);
  else{
    box("peach",0,3.72,-.065,L,1.1,.25);
    box("fascia",0,4.82,-.09,L,.075,.29);
  }
  for(let j=0;j<=bays;j++){
    const x=.17+j*(L-.34)/bays;
    box(finish,x-.17,.34,-.02,.34,eaves-.5,.4);
  }
  for(let j=0;j<bays;j++){
    const x=j*span,mid=x+span/2;
    for(const level of [0,1]){
      const y=level?3.94:.36;
      const door=pg?(j===1||j===bays-1):j===2;
      if(!pg&&!level){
        if(door)box("ivory",x,2.92,0,span,.8,1.4);
        else box("ivory",x+.02,.34,0,span-.04,3.4,1.4);
      }
      const d=pg||level||door?recess:0;
      windowBay(f,mid,y+(door?.02:.76),d,door?1.76:span*.74,door?2.46:1.85,
        door?2:pg?4:3,pg?"fascia":"frame",door);
      if(!pg||door)continue;
      for(const h of [.14,.54,.99])box("frame",x,y+h,.11,span,.046,.055);
      for(let k=1;k<10;k++)box("frame",x+span*k/10,y,.12,.032,1,.032);
    }
  }

  // Ridge interpolated between surveyed end walls, including the short
  // return behind the Library. Close both triangular end walls.
  const rear=pg?mix(p[2],p[1],(p[4][0]-p[2][0])/(p[1][0]-p[2][0])):p[1];
  const backLeft=p[2],backRight=rear;
  const ridgeLeft=mix(p[front],backLeft,.5),ridgeRight=mix(p[(front+1)%p.length],backRight,.5);
  const ridge=9.4;
  face("silver",[at(-.42,eaves,-.48),at(L+.42,eaves,-.48),lift(ridgeRight,ridge),lift(ridgeLeft,ridge)]);
  const overLeft=mix(ridgeLeft,backLeft,1.075),overRight=mix(ridgeRight,backRight,1.075);
  face("silver",[lift(overRight,eaves-.15),lift(overLeft,eaves-.15),lift(ridgeLeft,ridge),lift(ridgeRight,ridge)]);
  const rearEdge=frame(overRight,overLeft);
  rearEdge.box("fascia",0,eaves-.29,0,rearEdge.length,.15,.16);
  face(finish,[lift(backLeft,eaves),at(0,eaves,0),lift(ridgeLeft,ridge)]);
  face(finish,[at(L,eaves,0),lift(backRight,eaves),lift(ridgeRight,ridge)]);
  if(!pg){
    plaque(f,span*2.5,4,-.17,2.26,.67,0);
    plaque(f,span*2.5,2.98,-.16,2.38,.52,1);
    box("rcc",span*2.5-1.22,.35,-.53,2.44,.16,1.92);
    box("frame",span*3.5-.94,3.87,-.16,1.88,.93,.12);
    f.panel("notice",span*3.5-.9,3.91,-.166,1.8,.85);
    for(const j of [4,5])plaque(f,span*(j+.5),4,-.16,span*.88,.66,j-2);
    for(const x of [span,6*span]){
      const half=1.96,peak=eaves+1.26;
      face("shadow",[at(x-half,eaves,-.68),at(x+half,eaves,-.68),at(x,peak,-.68)]);
      for(let j=1;j<=5;j++){
        const w=half*(1-j/6);
        box("frame",x-w,eaves+j*.2,-.71,w*2,.062,.08);
      }
      for(const sign of [-1,1]){
        const start=sign<0?x-half:x;
        box("fascia",start,sign<0?eaves:peak,-.84,half,.14,.22,-sign*1.26);
        face("silver",[at(x+sign*half,eaves+.1,-.84),at(x,peak+.1,-.84),
          at(x,peak+.1,3.9),at(x+sign*half,eaves+.1,0)]);
      }
    }
    return frames.parts;
  }

  const wing=edge(5),{length:W,box:block,at:q,panel}=wing;
  const mid=managementCenter,stone=mid*2,peak=W-2.46;
  // Continuous metre-scale UVs across the entire west gable, including
  // the triangular areas up to the roof. No underlying glazed facade.
  const heights=[[0,7.41],[stone,8.16],[peak,10.2],[W,9.6]];
  const back=(x:number,h:number)=>lift(mix(rear,p[1],x/W),h);
  for(let i=0;i<3;i++){
    const [x,y]=heights[i],[u,v]=heights[i+1];
    const base=i===0?7.26:.34;
    face(i===0?"taupe":"rubble",[q(x,base,0),q(u,base,0),q(u,v,0),q(x,y,0)],
      [[x,base],[u,base],[u,v],[x,y]].map(([a,b])=>[a/3.6,b/3.6]));
    face("taupe",[back(u,7.4),back(x,7.4),back(x,y),back(u,v)]);
    const start=i===0?x-.45:x,end=i===2?u+.42:u;
    face("silver",[q(start,y+.1,-.52),q(end,v+.1,-.52),back(end,v+.1),back(start,y+.1)]);
    block("fascia",x,y-.055,-.56,u-x,.17,.19,v-y);
  }

  // Recess the gallery behind a semicircular opening with a plaster soffit.
  const r=1.72,spring=5.43,head=7.26,depth=2.4,sill=4.35;
  block("shadow",0,3.94,depth,stone,head-3.94,.16);
  block("taupe",0,3.94,0,stone,sill-3.94,.24);
  for(const x of [0,mid+r])block("taupe",x,sill,0,mid-r,spring-sill,depth);
  const arc=(i:number,d:number)=>q(mid-r*Math.cos(Math.PI*i/28),spring+r*Math.sin(Math.PI*i/28),d);
  for(let i=0;i<28;i++){
    const a=arc(i,0),b=arc(i+1,0);
    face("taupe",[a,b,[b[0],head,b[2]],[a[0],head,a[2]]]);
    face("taupe",[a,arc(i,depth),arc(i+1,depth),b]);
  }
  for(const x of [0,mid+r])block("taupe",x,spring,0,mid-r,head-spring,depth);
  block("shadow",0,head,.01,stone,.01,depth);
  for(const h of [4.52,4.92])block("frame",mid-r,h,.16,2*r,.045,.05);
  for(let j=1;j<12;j++)block("frame",mid-r+j*r/6,sill,.17,.025,.58,.025);

  // Solid side piers frame a 2.2 m deep hall. The surveyed footprint
  // remains closed at the threshold for Walk collision.
  const width=2.6,left=mid-width/2,right=mid+width/2;
  for(const x of [0,right])block("taupe",x,.34,0,left,2.52,2.2);
  block("taupe",0,2.86,0,stone,1.08,2.2);
  block("shadow",left,.34,2.2,width,2.52,.12);
  block("rcc",left,.34,0,width,.025,2.2);
  windowBay(wing,mid,.37,2.2,1.69,2.22,2,"soffit",true);
  block("frame",mid-1.88,2.92,-.1,3.76,.94,.1);
  panel("pgSign",mid-1.84,2.96,-.105,3.68,.86);

  // All pickets, meeting stiles and three bands of scissor straps are
  // merged into one steel mesh. The open diamonds expose the actual hall.
  const pitch=width/20;
  for(let j=0;j<=20;j++){
    const w=j%10===0?.064:.023;
    block("channelSteel",left+j*pitch-w/2,.365,.035,w,2.495,j%10===0?.078:.032);
  }
  for(const y of [.365,2.805])block("channelSteel",left,y,.022,width,.055,.094);
  for(const y of [.82,1.61,2.4])for(let j=0;j<20;j++){
    const x=left+j*pitch;
    for(const sign of [-1,1]){
      const rise=sign*.218;
      for(const offset of [-.109,.109])
        block("channelSteel",x,y+offset-rise/2-.018,sign<0?.008:.022,pitch,.036,.012,rise);
    }
  }
  return frames.parts;
}
