import * as T from "three";
import map from "../data/mapData.json";
import type {Corner} from "../types/mapData";
import type {Finish} from "./buildingMaterials";

type P=[number,number,number];
type Face=(f:Finish,p:P[],uv?:number[][])=>void;
const lerp=(a:Corner,b:Corner,t:number):Corner=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const dist=(a:Corner,b:Corner)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const up=([x,z]:Corner,y:number):P=>[x,y,z];
const footprint=map.buildings.find(b=>b.facadePreset==="north_heritage_block")!.footprint as Corner[];
const origin=lerp(footprint[6],footprint[5],.5);
const yaw=Math.atan2(footprint[5][1]-footprint[6][1],footprint[5][0]-footprint[6][0]);
const cos=Math.cos(yaw),sin=Math.sin(yaw);
const landing=1.94, tread=.42, rampLength=7.2;
export function terraceElevation(x:number,z:number){
  const dx=x-origin[0],dz=z-origin[1];
  const u=dx*cos+dz*sin,out=dz*cos-dx*sin;
  if(Math.abs(u)<=7 && out>=-1.45 && out<=landing+3*tread){
    if(out<=landing)return .9;
    if(out<=landing+tread)return .75;
    return out<=landing+2*tread ? .6 : .45;
  }
  if(u>7&&u<=7+rampLength&&out>=.15&&out<=1.55) return .9-.6*(u-7)/rampLength;
  return 0;
}

// Tower coordinates: u runs east along the facade and d points toward the road.
const axis=dist(footprint[4],footprint[3]);
const cx=(footprint[3][0]-footprint[4][0])/axis,sz=(footprint[3][1]-footprint[4][1])/axis;
const gate=lerp(footprint[4],footprint[3],(27.8-footprint[4][0])/(footprint[3][0]-footprint[4][0]));
const halfDeck=2.9,run=4,endU=halfDeck+run,door=.93,outer=door+2.2,inner=outer-1.5;
const level=(u:number)=>.75-.45*Math.max(0,Math.abs(u)-halfDeck)/run;
function gatePoint(u:number,d:number):Corner{
  return [gate[0]+cx*u-sz*d,gate[1]+sz*u+cx*d];
}
export function eastGateElevation(x:number,z:number){
  const dx=x-gate[0],dz=z-gate[1],u=Math.abs(dx*cx+dz*sz),d=dz*cx-dx*sz;
  if(u>endU||d>outer||d<(u<=halfDeck?door:inner))return 0;
  return level(u);
}

function eastDeck(face:Face){
  const pt=(u:number,d:number,h=level(u))=>up(gatePoint(u,d),h);
  // Shared edges keep the ramp joints flush, with no interior end faces.
  for(const [a,b] of [[-endU,-halfDeck],[-halfDeck,halfDeck],[halfDeck,endU]]){
    const back=a===-halfDeck?door:inner;
    face("rcc",[pt(a,outer),pt(b,outer),pt(b,back),pt(a,back)]);
    face("rcc",[pt(a,outer,.25),pt(b,outer,.25),pt(b,outer),pt(a,outer)]);
    face("rcc",[pt(b,back,.25),pt(a,back,.25),pt(a,back),pt(b,back)]);
  }
  for(const sign of [-1,1]){
    for(const [u,a,b] of [[sign*endU,outer,inner],[sign*halfDeck,inner,door]]){
      const side=[pt(u,a,.25),pt(u,b,.25),pt(u,b),pt(u,a)];
      face("rcc",sign>0?side:side.reverse());
    }
  }
}

const frontRail=outer-.035,rearRail=inner+.035;
const railRuns=[[-endU,endU,frontRail],[-endU,-halfDeck,rearRail],[halfDeck,endU,rearRail]];
export const eastRailFootprints=railRuns.map(([a,b,d])=>[
  gatePoint(a-.02,d-.028),gatePoint(b+.02,d-.028),
  gatePoint(b+.02,d+.028),gatePoint(a-.02,d+.028)
]);
// The tower projects beyond Building 18's surveyed wall. Stop at the sill.
eastRailFootprints.push([gatePoint(-halfDeck,0),gatePoint(halfDeck,0),
  gatePoint(halfDeck,1.01),gatePoint(-halfDeck,1.01)]);

export function eastHandrails(){
  const matrices:T.Matrix4[]=[];
  const vertical=new T.Vector3(0,1,0);
  function tube(a:T.Vector3,b:T.Vector3,r:number){
    const v=b.clone().sub(a),scale=new T.Vector3(r,v.length(),r);
    matrices.push(new T.Matrix4().compose(a.clone().lerp(b,.5),
      new T.Quaternion().setFromUnitVectors(vertical,v.normalize()),scale));
  }
  for(const [a,b,d] of railRuns){
    const point=(u:number,h:number)=>new T.Vector3(...up(gatePoint(u,d),level(u)+h));
    const n=Math.round((b-a)/.2);
    for(let i=0;i<=n;i++){
      const u=a+(b-a)*i/n;
      tube(point(u,0),point(u,.93),i===0||i===n ? .024:.015);
    }
    const stations=d===frontRail?[a,-halfDeck,halfDeck,b]:[a,b];
    for(let i=1;i<stations.length;i++)for(const h of [.15,.93])
      tube(point(stations[i-1],h),point(stations[i],h),.027);
  }
  // Return the rear rails to the tower at the two short landing shoulders.
  for(const u of [-halfDeck,halfDeck]){
    const point=(d:number,h:number)=>new T.Vector3(...up(gatePoint(u,d),level(u)+h));
    for(let i=1;i<=4;i++){
      const d=rearRail+(door-rearRail)*i/4;
      tube(point(d,0),point(d,.93),i===4 ? .024:.015);
    }
    for(const h of [.15,.93])tube(point(rearRail,h),point(door,h),.027);
  }
  const mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),
    new T.MeshStandardMaterial({color:0xc2a378,roughness:.67,metalness:.18}),matrices.length);
  matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
  mesh.name="East tower handrails";
  mesh.receiveShadow=mesh.castShadow=true;
  return mesh;
}

export function facadeFrames(face:Face){
  let parts=0;
  // u is viewer-right, depth is positive into the wall.
  function frame(a:Corner,b:Corner){
    const length=dist(a,b),c=(b[0]-a[0])/length,s=(b[1]-a[1])/length;
    const at=(u:number,y:number,d:number):P=>[a[0]+u*c+d*s,y,a[1]+u*s-d*c];
    function box(f:Finish,x:number,y:number,z:number,w:number,h:number,d:number,rise=0,back=0,uv?:number[][]){
      parts++;
      const A=at(x,y,z),B=at(x+w,y+rise,z),C=at(x+w,y+rise+back,z+d),E=at(x,y+back,z+d);
      const lift=([x,y,z]:P):P=>[x,y+h,z];
      const [a,b,c,e]=[A,B,C,E].map(lift);
      face(f,[A,B,b,a],uv);face(f,[B,C,c,b]);face(f,[C,E,e,c]);face(f,[E,A,a,e]);
      face(f,[a,b,c,e]);face(f,[E,C,B,A]);
    }
    function panel(f:Finish,x:number,y:number,d:number,w:number,h:number,uv=[[0,0],[1,0],[1,1],[0,1]]){
      face(f,[at(x,y,d),at(x+w,y,d),at(x+w,y+h,d),at(x,y+h,d)],uv);
    }
    return {length,at,box,panel};
  }
  return {frame,get parts(){return parts}};
}

export function northHeritageBlock(p:Corner[],face:Face){
  const frames=facadeFrames(face);
  const {frame}=frames;
  const full=[[0,0],[1,0],[1,1],[0,1]];
  const {at,box,panel}=frame(origin,p[5]);
  // Four stone levels plus a separate east-west incline.
  box("rcc",-7,0,-landing,14,.9,landing+1.45);
  for(let i=0;i<3;i++) box("rcc",-7,0,-landing-(i+1)*tread,14,.75-i*.15,tread);
  // Keep the underside of the wedge on grade.
  const end=7+rampLength;
  for(const d of [-1.55,-.15]){
    const side=[at(7,0,d),at(end,0,d),at(end,.3,d),at(7,.9,d)];
    face("rcc",d===-1.55?side:side.reverse());
  }
  face("rcc",[at(7,.9,-1.55),at(end,.3,-1.55),at(end,.3,-.15),at(7,.9,-.15)]);
  face("rcc",[at(end,0,-1.55),at(end,0,-.15),at(end,.3,-.15),at(end,.3,-1.55)]);
  for(const d of [-1.52,-.18]){
    for(let i=0;i<=36;i++) box("stone",7+i*.2,.9-i/60,d,.029,.93,.029);
    for(const y of [1.04,1.81]) box("stone",7,y,d-.014,rampLength,.05,.055,-.6);
  }
  // Exact ground and roof deck over the concave surveyed polygon.
  const deck=p.filter((_,i)=>i!==5&&i!==6);
  const outline=deck.map(([x,z])=>new T.Vector2(x,z));
  for(const tri of T.ShapeUtils.triangulateShape(outline,[])){
    face("grey",tri.map(i=>up(deck[i],4.6)).reverse());
  }
  function wing(a:Corner,b:Corner,style:"brick"|"light"|"rear"|"plain"){
    const {length,at,box,panel}=frame(a,b);
    const heritage=style==="brick",rear=style==="rear";
    const bays=Math.max(1,Math.round(length/(rear?4.2:3.26))),w=length/bays;
    panel(style==="light"?"fascia":"dado",0,0,0,length,.55,[[0,0],[length/3.6,0],[length/3.6,.15],[0,.15]]);
    face("grey",[at(0,.55,0),at(length,.55,0),at(length,4.6,0),at(0,4.6,0)]);
    if(style==="plain")return;
    box("grey",0,4.27,-.34,length,.33,.36);
    for(let i=0;i<bays;i++){
      const x=i*w,mid=x+w/2;
      box(style==="light"?"fascia":"slate",x,.54,-.33,style==="light" ? .19:.25,3.73,.36);
      const left=x+.28,width=w-.32,base=rear?1.49:heritage?1.18:2.49;
      panel("glass",left,base,-.034,width,4.21-base);
      for(let j=0;j<=4;j++) box("frame",left+(width-.055)*j/4,base,-.11,.055,4.23-base,.083);
      for(let j=0;j<=5;j++) box("frame",left,base+(4.17-base)*j/5,-.12,width,.046,.075);
      if(heritage) for(let j=1;j<23;j++) panel("shadow",left+j*width/23,base,-.13,.017,4.2-base);
      box(heritage?"dado":rear?"grey":"fascia",x+.25,.54,-.23,w-.25,base-.53,.23);
      if(heritage){
        const half=w*.235;
        box("dado",mid-half,base,-.24,2*half,.55,.25);
        for(const sign of [-1,1]){
          const start=sign<0?mid-half:mid,y=sign<0?base+.55:base+1.04;
          const A=at(start,y,-.24),B=at(start+half,y-sign*.49,-.24);
          if(sign<0) face("dado",[at(mid-half,base+.55,-.24),at(mid+half,base+.55,-.24),at(mid,base+1.04,-.24)],
            [[0,0],[2*half/3.6,0],[half/3.6,.49/3.6]]);
          box("grey",start,y,-.266,half,.06,.27,-sign*.49);
          face("grey",[B,A,at(start,y,0),at(start+half,y-sign*.49,0)]);
        }
      }
    }
  }
  const front=(x:number)=>lerp(p[4],p[3],(x-p[4][0])/(p[3][0]-p[4][0]));
  wing(p[8],p[7],"brick");wing(p[4],front(25),"brick");wing(front(25),front(30.6),"plain");
  wing(front(30.6),p[3],"light");
  for(const i of [0,1,2,8,9,10,11,12,13]) wing(p[(i+1)%14],p[i],"rear");
  for(const i of [4,6]) wing(p[i+1],p[i],"plain");

  // Cross sections from the front cornice to the courtyard wall.
  function roof(a:Corner,b:Corner,c:Corner,d:Corner,f:Finish,over=.54){
    const l=lerp(a,b,.5),r=lerp(c,d,.5);
    const edge=(a:Corner,b:Corner)=>up(lerp(a,b,-over/dist(a,b)),4.52);
    for(const [A,B,C,E] of [[a,b,c,d],[b,a,d,c]]){
      const u=dist(A,C)/2.8;
      face(f,[edge(A,B),edge(C,E),up(r,6.76),up(l,6.76)],[[0,0],[u,0],[u,3],[0,3]]);
    }
    for(const [A,B] of [[a,b],[c,d]]){
      const pts=[up(A,4.59),up(B,4.59),up(lerp(A,B,.5),6.76)];
      // Only close exposed ends. Internal sections share the same ridge.
      if(A===p[9] || A===p[13] || A===p[8] || A===p[3]){
        face("grey",pts);face("grey",[...pts].reverse());
      }
    }
  }
  const join=lerp(p[8],p[9],.36);
  roof(join,p[11],p[9],p[10],"silver");
  roof(p[12],p[1],p[13],p[0],"silver");
  roof(p[8],join,p[7],lerp(join,p[11],.5),"rust");
  roof(p[7],lerp(join,p[11],.5),p[4],p[11],"silver");
  const transition=lerp(p[11],p[12],.73);
  roof(p[4],p[11],front(12.36),transition,"silver");
  roof(front(12.36),transition,front(25),p[12],"rust");
  roof(front(25),p[12],front(30.6),lerp(p[12],p[1],.34),"rust");
  roof(front(30.6),lerp(p[12],p[1],.34),front(43),p[1],"rust");
  roof(front(43),p[1],p[3],p[2],"rust");

  function twins(a:Corner,b:Corner,count:number,f:Finish){
    const {length,box,at}=frame(a,b);
    for(let i=0;i<count;i++){
      const center=length*(i+.5)/count;
      for(const cx of [center-1.42,center+1.42]){
        const half=1.42;
        face("shadow",[at(cx-half,4.5,-.74),at(cx+half,4.5,-.74),at(cx,5.31,-.74)]);
        for(let j=-3;j<=3;j++) box("frame",cx+j*.31,4.51,-.78,.04,.74-.17*Math.abs(j),.05);
        for(const sign of [-1,1]){
          const x=sign<0?cx-half:cx,y=sign<0?4.5:5.31;
          box("fascia",x,y-.08,-.92,half,.14,.29,-sign*.81);
          const lip=at(cx+half*sign,4.56,-.92),peak=at(cx,5.37,-.92);
          face(count===3&&i===2?"rust":f,[lip,peak,at(cx,5.37,2.78),at(cx+half*sign,4.56,-.37)],
            [[0,0],[0,.6],[1.3,.6],[.19,0]]);
        }
      }
    }
  }
  twins(p[8],p[7],1,"rust");twins(p[4],front(25),3,"silver");

  // Secondary tower at the eastern plinth jog.
  const east=frame(front(25),front(30.6));
  const ew=east.length;
  eastDeck(face);
  east.box("powder",0,.24,-.93,ew,9.16,5.6);
  east.box("soffit",-.08,9.4,-1.01,ew+.16,.41,5.76);
  for(let i=0;i<5;i++) east.box("shadow",-.12,9.42+i*.079,-1.05,ew+.24,.032,5.84);
  east.box("soffit",-.49,9.8,-1.42,ew+.98,.13,6.58);
  const rim=[east.at(-.49,9.93,-1.42),east.at(ew+.49,9.93,-1.42),
    east.at(ew+.49,9.93,5.16),east.at(-.49,9.93,5.16)];
  for(let i=0;i<4;i++) face("capTin",[rim[i],rim[(i+1)%4],east.at(ew/2,10.49,1.87)],
    [[0,0],[2.2,0],[1.1,1.1]]);
  const peak=8.61;
  const archY=(x:number)=>peak-.71*Math.abs(x)-.46*x*x;
  east.panel("glass",ew/2-1.46,2.53,-.95,2.92,archY(1.46)-2.53);
  east.panel("frame",ew/2-1.46,.75,-.96,2.92,1.78);
  for(const x of [ew/2-1.42,ew/2+.03]){
    east.box("soffit",x,.75,-1,1.39,1.75,.053);
    for(let j=0;j<4;j++) east.panel("frame",x+.08,.84+j*.415,-1.012,1.23,.35);
  }
  for(const sign of [-1,1]) east.box("stone",ew/2+sign*.12,1.3,-1.09,.045,.29,.11);
  for(const s of [-1,1]){
    const x=ew/2+s*1.46;
    east.box("powder",x-.09,1,-1.18,.18,archY(1.46)-1,.25);
    for(let i=0;i<16;i++){
      const a=1.46*i/16,b=1.46*(i+1)/16;
      const u=ew/2+s*a,v=ew/2+s*b;
      const glass=[east.at(u,archY(1.46),-.95),east.at(v,archY(1.46),-.95),
        east.at(v,archY(b),-.95),east.at(u,archY(a),-.95)];
      face("glass",s>0?glass:glass.reverse());
      east.box("powder",Math.min(u,v),archY(s>0?a:b),-1.18,b-a,.22,.25,s*(archY(b)-archY(a)));
    }
  }
  for(let i=-7;i<=7;i++) east.box("frame",ew/2+i*.19,2.53,-1.03,.052,archY(i*.19)-2.53,.075);
  for(let i=0;i<24;i++){
    const y=2.55+i*.25;
    const w=Math.min(1.46,(Math.sqrt(.71**2+1.84*(peak-y))-.71)/.92);
    east.box("frame",ew/2-w,y,-1.04,2*w,.05,.07);
  }

  // Portal sides and a deep return following the same quadratic as the lettering.
  const width=dist(p[6],p[5]),half=width/2;
  const unit=6.8/1024, spring=4.45+208*unit, leg=427*unit;
  box("thinBrick",-half,0,.72,width,9.6,7.25);
  for(const s of [-1,1]){
    box("thinBrick",s<0?-half:2.5,0,0,half-2.5,spring,.75);
    box("fascia",s<0?-half-.014:half,6.52,1.76,.014,3.07,6.21);
    box("frame",s*leg-39*unit,.9,-.083,78*unit,3.55,.105);
    for(let i=0;i<24;i++){
      const xy=(t:number,r:number)=>[s*r*(2*t-t*t),4.45+(646-145*t-293*t*t)*unit];
      const [x,y]=xy(i/24,2.5),[u,v]=xy((i+1)/24,2.5);
      const wall=[at(x,y,0),at(u,v,0),at(u,9.6,0),at(x,9.6,0)];
      const reveal=[at(x,y,0),at(x,y,.72),at(u,v,.72),at(u,v,0)];
      face("thinBrick",s>0?wall:wall.reverse(),wall.map(([x,y,z])=>[
        ((x-origin[0])*cos+(z-origin[1])*sin)/3.6,y/3.6]));
      face("thinBrick",s>0?reveal:reveal.reverse());
      if(i===0) box("thinBrick",s<0?-half:2.5,spring,0,half-2.5,9.6-spring,.72);
      for(const depth of [.12,.31,.50]){
        const r=2.5-depth*.48;
        const [a,b]=xy(i/24,r),[c,d]=xy((i+1)/24,r);
        const trim=[at(a,b-depth,depth),at(c,d-depth,depth),at(c,d-depth+.17,depth),at(a,b-depth+.17,depth)];
        face("thinBrick",s>0?trim:trim.reverse());
      }
    }
    for(const d of [.12,.31,.50]) box("thinBrick",s*(2.5-d*.48)-.085,.9,d,.17,spring-.9-d,.22);
  }
  const atlas=(a:number,b:number,l=0,r=1024)=>[[l/1024,1-b/1024],[r/1024,1-b/1024],[r/1024,1-a/1024],[l/1024,1-a/1024]];
  panel("portal",-3.4,4.45,-.084,6.8,704*unit,atlas(0,704));
  panel("jaali",-2.49,.9,.68,4.98,7.88,[[0,0],[3,0],[3,5],[0,5]]);
  panel("glass",-1.13,4.15,.61,2.26,1.8);
  face("glass",[at(-1.13,5.95,.61),at(1.13,5.95,.61),at(0,7.4,.61)]);
  for(const s of [-1,1]){
    box("timber",s*1.13-.044,.9,.49,.088,5.06,.16);
    box("timber",s<0?-1.13:0,s<0?5.95:7.4,.5,1.13,.092,.16,-s*1.45);
    box("timber",s<0?-1.94:1.13,s<0?6.91:5.95,.5,.81,.08,.13,s*.96);
    const x=s<0?-1.08:.01;
    box("cedar",x,.9,.43,1.07,2.41,.16,0,0,full);
    for(const y of [1.03,2.17]){
      box("timber",x+.105,y,.39,.86,1.02,.05);
      box("cedar",x+.15,y+.046,.35,.77,.93,.06,0,0,full);
    }
    box("stone",s*.1-.023,1.91,.28,.046,.32,.11);
  }
  for(const y of [1.62,2.55,4.21,5.92]) box("timber",-2.27,y,.51,4.54,.08,.13);
  box("timber",-.043,7.4,.55,.086,.79,.1);
  box("frame",-2.24,3.3,.24,4.48,.91,.38);
  panel("portal",-2.18,3.36,.23,4.36,.79,atlas(704,848));
  panel("portal",-.49,4.59,.45,.98,.98,atlas(848,1024,424,600));
  panel("stone",-leg-.183,3.34,-.091,.366,1.37);
  for(let i=0;i<6;i++) panel(i%2?"emerald":"cream",-leg-.15,3.42+i*.21,-.095,.3,.085);

  function hip(w:number,inner:number,y:number,h:number){
    const ring=(r:number,y:number)=>[at(-r,y,4-r),at(r,y,4-r),at(r,y,4+r),at(-r,y,4+r)];
    const low=ring(w,y),high=ring(inner,y+h);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const points=[low[i],low[j],high[j]];
      if(inner)points.push(high[i]);
      face("emerald",points,[[0,0],[w/2,0],[(w+inner)/4,1],[(w-inner)/4,1]]);
    }
    box("soffit",-w,y-.2,4-w,2*w,.2,2*w);
    for(let i=0;i<Math.round(10*w);i++){
      const x=-w+i*.2;
      face("soffit",[at(x,y-.19,4-w),at(x+.1,y-.29,4-w),at(x+.2,y-.19,4-w)]);
    }
  }
  hip(half+.85,2.3,9.74, .83);
  box("soffit",-2.3,10.56,1.7,4.6,1.35,4.6);
  for(let i=0;i<10;i++) box("shadow",-2.33,10.62+.12*i,1.67,4.66,.047,4.66);
  hip(2.8,0,11.99,.71);
  for(const x of [-3.4,0,3.4]) for(let i=0;i<12;i++){
    const q=(j:number)=>at(x+.116*Math.cos(j*Math.PI/6),9.532,-.65+.116*Math.sin(j*Math.PI/6));
    face("fascia",[at(x,9.532,-.65),q(i+1),q(i)]);
  }
  return frames.parts;
}
