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
const landing=2.25, tread=.42, rampLength=7.2;
export function terraceElevation(x:number,z:number){
  const dx=x-origin[0],dz=z-origin[1];
  const u=dx*cos+dz*sin,out=dz*cos-dx*sin;
  if(Math.abs(u)<=7.35 && out>=-1.45 && out<=landing+3*tread){
    if(out<=landing)return .9;
    if(out<=landing+tread)return .75;
    return out<=landing+2*tread ? .6 : .45;
  }
  if(u>7.35&&u<=7.35+rampLength&&out>=.15&&out<=1.55) return .9-.6*(u-7.35)/rampLength;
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
for(const sign of [-1,1])eastRailFootprints.push([gatePoint(sign*1.32,-1.48),gatePoint(sign*halfDeck,-1.48),
  gatePoint(sign*halfDeck,1.01),gatePoint(sign*1.32,1.01)]);
for(const sign of [-1,1]){
  const point=(u:number,d:number):Corner=>[origin[0]+cos*u+sin*d,origin[1]+sin*u-cos*d];
  eastRailFootprints.push([point(sign*.93,.35),point(sign*2.5,.35),point(sign*2.5,1.62),point(sign*.93,1.62)]);
}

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

export function northHeritageBlock(p:Corner[],face:Face,screen=(active:boolean)=>{void active}){
  const frames=facadeFrames(face);
  const {frame}=frames;
  const full=[[0,0],[1,0],[1,1],[0,1]];
  const {at,box,panel}=frame(origin,p[5]);
  // Four stone levels plus a separate east-west incline.
  box("rcc",-7.35,0,-landing,14.7,.9,landing+1.45);
  for(let i=0;i<3;i++) box("rcc",-7.35,0,-landing-(i+1)*tread,14.7,.75-i*.15,tread);
  // Stagger the joints across the four cut-stone treads.
  for(let i=0;i<4;i++){
    const y=.9-.15*i,d=-landing-i*tread;
    for(let x=-6.6+(i%2)*.55;x<7;x+=1.1){
      box("shadow",x,y-.15,d-.003,.009,.15,.006);
      box("shadow",x,y,d,.009,.002,i?tread:landing);
    }
  }
  // Keep the underside of the wedge on grade.
  const end=7.35+rampLength;
  for(const d of [-1.55,-.15]){
    const side=[at(7.35,0,d),at(end,0,d),at(end,.3,d),at(7.35,.9,d)];
    face("rcc",d===-1.55?side:side.reverse());
  }
  face("rcc",[at(7.35,.9,-1.55),at(end,.3,-1.55),at(end,.3,-.15),at(7.35,.9,-.15)]);
  face("rcc",[at(end,0,-1.55),at(end,0,-.15),at(end,.3,-.15),at(end,.3,-1.55)]);
  for(const d of [-1.52,-.18]){
    for(let i=0;i<=36;i++) box("stone",7.35+i*.2,.9-i/60,d,.029,.93,.029);
    for(const y of [1.04,1.81]) box("stone",7.35,y,d-.014,rampLength,.05,.055,-.6);
  }
  // Exact ground and roof deck over the concave surveyed polygon.
  // Return the back edge of the soffit around the taller entrance hall.
  const turn=Math.atan2(p[12][1]-p[11][1],p[12][0]-p[11][0]);
  const corner=(x:number,z:number):Corner=>[p[11][0]+x*Math.cos(turn)-z*Math.sin(turn),p[11][1]+x*Math.sin(turn)+z*Math.cos(turn)];
  // Keep the street soffit outside the entrance void and above the corridor lining.
  const deck=[p[1],p[2],p[3],p[4],corner(-.96,11.76),corner(-8.04,11.76),p[7],p[8],corner(-16,3.5),corner(64,3.5)];
  const outline=deck.map(([x,z])=>new T.Vector2(x,z));
  for(const tri of T.ShapeUtils.triangulateShape(outline,[])){
    face("grey",tri.map(i=>up(deck[i],4.71)).reverse());
  }
  function wing(a:Corner,b:Corner,style:"brick"|"light"|"rear"|"plain"){
    const {length,at,box,panel}=frame(a,b);
    const heritage=style==="brick",rear=style==="rear";
    const bays=Math.max(1,Math.round(length/(rear?4.2:3.26))),w=length/bays;
    // Keep the original bay in Orbit. Separate its infill from the fixed piers
    // so the passage can open locally in Walk without rebuilding geometry.
    const passage=a===p[4]&&heritage;
    function wall(start:number,end:number){
      panel(style==="light"?"fascia":"dado",start,0,0,end-start,.55,
        [[start/3.6,0],[end/3.6,0],[end/3.6,.15],[start/3.6,.15]]);
      face("grey",[at(start,.55,0),at(end,.55,0),at(end,4.6,0),at(start,4.6,0)]);
    }
    if(passage){
      wall(0,7*w+.26);wall(8*w,length);
      screen(true);wall(7*w+.26,8*w);screen(false);
    }else wall(0,length);
    if(style==="plain")return;
    box("grey",0,4.27,-.34,length,.33,.36);
    for(let i=0;i<bays;i++){
      const x=i*w,mid=x+w/2;
      box(style==="light"?"fascia":"slate",x,.54,-.33,style==="light" ? .19:.25,3.73,.36);
      if(passage&&i===7)screen(true);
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
      if(passage&&i===7)screen(false);
    }
  }
  const front=(x:number)=>lerp(p[4],p[3],(x-p[4][0])/(p[3][0]-p[4][0]));
  wing(p[8],p[7],"brick");wing(p[4],front(25),"brick");// The blue tower itself forms the wall across this opening.
  wing(front(30.6),p[3],"light");

  for(const i of [4,6]) wing(p[i+1],p[i],"plain");

  // Cross sections from the front cornice to the courtyard wall.
  function roof(a:Corner,b:Corner,c:Corner,d:Corner,f:Finish,over=.54){
    const l=lerp(a,b,.5),r=lerp(c,d,.5);
    const edge=(a:Corner,b:Corner)=>up(lerp(a,b,-over/dist(a,b)),4.52);
    // Keep the surveyed street eave and finish the projecting end with a
    // silver hip. The adjoining section shares the original ridge endpoint.
    if(c===p[3]){
      const hip=up(lerp(r,l,.43),6.76);
      const south=edge(c,d),north=edge(d,c);
      face(f,[edge(a,b),south,hip,up(l,6.76)],[[0,0],[5,0],[2.85,3],[0,3]]);
      face("silver",[edge(b,a),north,hip,up(l,6.76)],[[0,0],[5,0],[2.85,3],[0,3]]);
      face("silver",[south,north,hip],[[0,0],[5,0],[2.5,2.4]]);
      return;
    }
    for(const [A,B,C,E] of [[a,b,c,d],[b,a,d,c]]){
      const u=dist(A,C)/2.8;
      const left=edge(A,B),right=edge(C,E);
      // Lift only the concealed rear roof return over the clock hall.
      if(a===p[7]&&A===b){
        for(const [point,peak] of [[left,l],[right,r]] as [P,Corner][]){
          const raised:P=[point[0],5.88,point[2]];
          const closure=[point.slice() as P,raised,up(peak,6.76)];
          face("plaster",closure);face("plaster",[...closure].reverse());
          point[1]=raised[1];
        }
      }
      // Stop the hidden front roof slope inside the brick tower's rear wall.
      if(a===p[7]&&A===a){
        const stop=(e:P,peak:Corner):P=>{
          const d=(p:P)=>(p[0]-origin[0])*sin-(p[2]-origin[1])*cos;
          const high=up(peak,6.76),t=(7.85-d(e))/(d(high)-d(e));
          return e.map((v,i)=>v+t*(high[i]-v)) as P;
        };
        const L=stop(left,l),R=stop(right,r);
        face(f,[L,R,up(r,6.76),up(l,6.76)],[[0,1],[u,1],[u,3],[0,3]]);
        // Keep the narrow flashing where the wing meets the skewed east jamb.
        const inset=(p:P,q:P):P=>p.map((v,i)=>v+.06*(q[i]-v)) as P;
        face(f,[inset(right,left),right,R,inset(R,L)]);
        continue;
      }
      face(f,[left,right,up(r,6.76),up(l,6.76)],[[0,0],[u,0],[u,3],[0,3]]);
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
  roof(p[8],join,p[7],lerp(join,p[11],.5),"oxideRedRoofMat");
  roof(p[7],lerp(join,p[11],.5),p[4],p[11],"silver");
  const transition=lerp(p[11],p[12],.73);
  roof(p[4],p[11],front(12.36),transition,"silver");
  roof(front(12.36),transition,front(25),p[12],"silver");
  roof(front(25),p[12],front(30.6),lerp(p[12],p[1],.34),"silver");
  roof(front(30.6),lerp(p[12],p[1],.34),front(43),p[1],"silver");
  roof(front(43),p[1],p[3],p[2],"silver");

  function gables(a:Corner,b:Corner,f:Finish,centers:number[]){
    const {length,box,at}=frame(a,b);
    for(const [i,t] of centers.entries()){
      const center=length*t;
      for(const cx of i?[center]:[center-Math.min(1.42,length*.136),center+Math.min(1.42,length*.136)]){
        const half=(i?2.15:1.42)*Math.min(1,length/10.4);
        face("shadow",[at(cx-half,4.5,-.74),at(cx+half,4.5,-.74),at(cx,5.31,-.74)]);
        for(let j=-3;j<=3;j++) box("frame",cx+j*.31,4.51,-.78,.04,.74-.17*Math.abs(j),.05);
        for(const sign of [-1,1]){
          const x=sign<0?cx-half:cx,y=sign<0?4.5:5.31;
          box("fascia",x,y-.08,-.92,half,.14,.29,-sign*.81);
          const lip=at(cx+half*sign,4.56,-.92),peak=at(cx,5.37,-.92);
          face(f,[lip,peak,at(cx,5.37,2.78),at(cx+half*sign,4.56,-.37)],
            [[0,0],[0,.6],[1.3,.6],[.19,0]]);
        }
      }
    }
  }
  gables(p[8],p[7],"oxideRedRoofMat",[.71,.22]);
  gables(p[4],front(25),"silver",[.18,.49]);

  // Secondary tower at the eastern plinth jog.
  const east=frame(front(25),front(30.6));
  const ew=east.length;
  eastDeck(face);
  const jamb=ew/2-1.46;
  east.box("powder",0,3.24,-.93,ew,6.16,5.6);
  for(const start of [0,ew-jamb])east.box("powder",start,.24,-.93,jamb,3,5.6);
  east.panel("powder",jamb,3.06,-.93,2.92,.18);
  east.box("soffit",-.08,9.4,-1.01,ew+.16,.41,5.76);
  for(let i=0;i<5;i++) east.box("shadow",-.12,9.42+i*.079,-1.05,ew+.24,.032,5.84);
  east.box("soffit",-.49,9.8,-1.42,ew+.98,.13,6.58);
  const rim=[east.at(-.49,9.93,-1.42),east.at(ew+.49,9.93,-1.42),
    east.at(ew+.49,9.93,5.16),east.at(-.49,9.93,5.16)];
  for(let i=0;i<4;i++) face("capTin",[rim[i],rim[(i+1)%4],east.at(ew/2,10.49,1.87)],
    [[0,0],[2.2,0],[1.1,1.1]]);
  const peak=8.61;
  const archY=(x:number)=>peak-.71*Math.abs(x)-.46*x*x;
  east.panel("glass",ew/2-1.46,3.06,-.95,2.92,archY(1.46)-3.06);
  for(const sign of [-1,1]){
    const X=ew/2+sign*1.44;
    const leaf=frame(gatePoint(X-ew/2,.92),gatePoint(X-ew/2-sign*.12,-.49));
    leaf.box("soffit",0,.76,-.035,1.4,2.29,.07);
    for(let j=0;j<4;j++)for(const d of [-.052,.035])leaf.box("frame",.08,.84+j*.54,d,1.24,.45,.017);
    leaf.box("stone",1.23,1.72,-.095,.045,.29,.19);
  }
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
  for(let i=-7;i<=7;i++) east.box("frame",ew/2+i*.19,3.06,-1.03,.052,archY(i*.19)-3.06,.075);
  for(let i=0;i<24;i++){
    const y=2.55+i*.25;if(y<3.06)continue;
    const w=Math.min(1.46,(Math.sqrt(.71**2+1.84*(peak-y))-.71)/.92);
    east.box("frame",ew/2-w,y,-1.04,2*w,.05,.07);
  }

  // Portal sides and a deep return following the same quadratic as the lettering.
  const width=dist(p[6],p[5]),half=width/2;
  const unit=6.8/1024, spring=4.45+208*unit, leg=427*unit;
  box("thinBrick",-half,7.68,.72,width,1.92,7.25);
  box("thinBrick",-half,4.71,7.97,width,4.89,.11);
  for(const x of [-half,3.86])box("thinBrick",x,0,.72,half-3.86,7.68,7.25);
  for(const s of [-1,1]){
    box("thinBrick",s<0?-half:2.5,0,0,half-2.5,spring,.75);
    box("fascia",s<0?-half-.014:half,4.6,.72,.014,4.99,7.25);
    box("granite",s*leg-39*unit,.9,-.04,78*unit,spring-.9,.06);
    // Offset along the curve normal to keep a constant stone width at the crown.
    const arch=(i:number,offset:number,d:number)=>{
      const t=i/48,dx=854*(1-t),dy=145+586*t,k=offset/Math.hypot(dx,dy);
      return at(s*(leg*(2*t-t*t)+dy*k),4.45+(646-145*t-293*t*t)*unit+dx*k,d);
    };
    for(let i=0;i<48;i++){
      const a=arch(i,-39*unit,-.04),b=arch(i+1,-39*unit,-.04);
      const c=arch(i+1,39*unit,-.04),e=arch(i,39*unit,-.04);
      const points=[a,b,c,e];face("granite",s>0?points:points.reverse());
      for(const offset of [-39*unit,39*unit]){
        const rim=[arch(i,offset,0),arch(i+1,offset,0),arch(i+1,offset,-.04),arch(i,offset,-.04)];
        face("granite",s*offset>0?rim:rim.reverse());
      }
    }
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
  panel("portal",-3.4,4.45,-.044,6.8,704*unit,atlas(0,704));
  panel("jaali",-2.49,3.3,.68,4.98,5.48,[[0,1.52],[3,1.52],[3,5],[0,5]]);
  for(const x of [-2.49,1.13])panel("jaali",x,.9,.68,1.36,2.4,[[0,0],[.82,0],[.82,1.52],[0,1.52]]);
  panel("glass",-1.13,4.15,.61,2.26,1.8);

  for(const s of [-1,1]){
    box("timber",s*1.13-.044,.9,.49,.088,5.06,.16);
    const point=(i:number)=>{
      const t=i/16;
      return {x:s*1.13*(1-t*t),y:5.95+1.45*t};
    };
    for(let i=0;i<16;i++){
      const a=point(i),b=point(i+1);
      const pane=[at(0,5.95,.61),at(a.x,a.y,.61),at(b.x,b.y,.61)];
      face("glass",s>0?pane:pane.reverse());
      box("timber",Math.min(a.x,b.x),s>0?b.y:a.y,.5,Math.abs(b.x-a.x),.092,.16,-s*(b.y-a.y));
    }
    box("timber",s<0?-1.94:1.13,s<0?6.91:5.95,.5,.81,.08,.13,s*.96);
    const hinge=(d:number):Corner=>{
      const [x,,z]=at(s*(1.096-.035*d),0,.43+d);
      return [x,z];
    };
    const leaf=frame(hinge(0),hinge(1));
    leaf.box("cedar",0,.91,-.055,1.07,2.38,.11,0,0,full);
    for(const y of [1.03,2.17])for(const side of [-1,1]){
      leaf.box("timber",.105,y,side<0?-.09:.055,.86,1.02,.035);
      leaf.box("cedar",.15,y+.046,side<0?-.106:.09,.77,.93,.016,0,0,full);
    }
    for(const side of [-1,1]){
      leaf.box("doorBrass",.948,1.9,side<0?-.19:.16,.042,.31,.03);
      for(const y of [1.9,2.17])leaf.box("doorBrass",.938,y,side<0?-.17:.05,.065,.047,.12);
    }
    for(const y of [.92,1.7,2.5,3.26])box("timber",s<0?-2.27:1.13,y,.51,1.14,.08,.13);
  }
  for(const y of [4.21,5.92])box("timber",-2.27,y,.51,4.54,.08,.13);
  box("timber",-.043,7.4,.55,.086,.79,.1);
  box("granite",-2.24,3.3,.24,4.48,.91,.38);
  panel("lintel",-2.18,3.36,.23,4.36,.79);
  panel("portal",-.49,4.59,.45,.98,.98,atlas(848,1024,424,600));
  panel("portal",-leg-.195,3.26,-.054,.39,1.44,atlas(727,1017,151,249));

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
    const count=Math.round(10*w);
    for(let i=0;i<count;i++)for(let k=0;k<6;k++){
      const x=(j:number)=>-w+(i+j/6)*2*w/count;
      const scallop=(j:number)=>at(x(j),y-.21-.09*Math.sin(Math.PI*j/6),4-w);
      face("soffit",[scallop(k),scallop(k+1),at(x(k+1),y-.13,4-w),at(x(k),y-.13,4-w)]);
    }
  }
  hip(half+.85,2.3,9.74, .83);
  box("soffit",-2.3,10.56,1.7,4.6,1.35,4.6);
  for(let i=0;i<10;i++) box("shadow",-2.33,10.62+.12*i,1.67,4.66,.047,4.66);
  hip(2.8,0,11.99,.71);
  for(const x of [-3.4,0,3.4]) for(let i=0;i<12;i++){
    const q=(j:number)=>at(x+.116*Math.cos(j*Math.PI/6),9.532,-.65+.116*Math.sin(j*Math.PI/6));
    face("soffitLamp",[at(x,9.532,-.65),q(i),q(i+1)]);
  }
  return frames.parts;
}