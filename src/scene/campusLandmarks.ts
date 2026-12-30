import {seatBackHeight} from "./playingField";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type {SitePoint} from "../types/siteData";
import * as T from "three";
import {fencePath} from "./fieldBoundary";
import settings from "../data/landmarksConfig.json";
import type {LandmarksConfig} from "../types/landmarks";
import type {SiteFeature} from "../types/siteData";
import {batches,V,yaw,type Batch,type Vec} from "./landmarkBatch";
import {landmarkMaterials,randomSequence} from "./landmarkMaterials";
import {entranceGate} from "./entranceGate";
import {rimGeometry,offset} from "./siteGeometry";
import {chinarTrees} from "./chinarTrees";
import {courtyardTrees,noticeKiosk} from "./libraryLawn";

const cfg:LandmarksConfig=structuredClone(settings);
cfg.fieldFence.baseHeightM=seatBackHeight;
const north=(p:number[])=>new V(p[0],0,p[1]);
const deg=T.MathUtils.degToRad;
const bearing=(a:Vec,b:Vec)=>-Math.atan2(b.z-a.z,b.x-a.x);
function frame(x:number,z:number,angle:number){
  const q=yaw(angle);
  return (u:number,y:number,v:number)=>new V(u,y,v).applyQuaternion(q).add(new V(x,0,z));
}

const rearEnd:SitePoint=[-41.07,116.02];
function gateFront(b:Batch){
  const g=cfg.mainGate,angle=deg(g.yawDeg),at=frame(g.x,g.z,angle);
  const r=g.spanM/2,spring=.30+g.crownM-r-.88;
  const unit=new V(1,1,1);
  b.add("Gate inscription",()=>{
    const positions:number[]=[],uv:number[]=[],indices:number[]=[];
    for(let i=0;i<=80;i++){
      const u=i/80,a=deg(170-160*u);
      for(const v of [0,1]){
        const radius=r+.13+v*.62;
        positions.push(radius*Math.cos(a),radius*Math.sin(a),0);
        uv.push(u,v);
      }
      const j=i*2;
      if(i<80) indices.push(j,j+2,j+1,j+1,j+2,j+3);
    }
    const ribbon=new T.BufferGeometry();
    ribbon.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    ribbon.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    ribbon.setIndex(indices);ribbon.computeVertexNormals();
    return ribbon;
  },"archSign",at(0,spring,.625),unit,yaw(angle),false);

  // Continue directly from the nameplate pier to the rear boundary.
  const start=at(r+.88+g.wicketM+1.1-.16,0,.25);
  const turn=angle-deg(35);
  const bend=frame(start.x,start.z,turn)(12,0,0);
  const path=[start,bend,north(rearEnd)];
  type Piece=[number,number,number,number,number,number];
  const stone:T.BufferGeometry[]=[],brick:T.BufferGeometry[]=[],metal:T.BufferGeometry[]=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],end=path[i],len=a.distanceTo(end),rot=bearing(a,end);
    const wall=frame(a.x,a.z,rot);
    function piece(group:T.BufferGeometry[],[x,y,z,w,h,d]:Piece){
      const geo=new T.BoxGeometry(w,h,d),uv=geo.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*(j<8?d:w)/2,uv.getY(j)*(j>=8&&j<16?d:h)/2);
      group.push(geo.translate(x,y,z).rotateY(rot).translate(a.x,0,a.z));
    }
    // Hide end cuts within slightly wider corner piers.
    const lo=i===1?0:.16,hi=len-.16,mid=(lo+hi)/2;
    if(i===1){
      const half=len/2,side=half-2.8;
      piece(stone,[side/2,1.375,0,side,2.75,.42]);
      piece(stone,[(half+2.8+hi)/2,1.375,0,hi-half-2.8,2.75,.42]);
      piece(stone,[half,.42,0,5.6,.84,.42]);
      piece(stone,[half,2.385,0,5.6,.73,.42]);
      piece(stone,[half,1.43,-.065,5.6,1.18,.29]);
      piece(brick,[half,1.43,.116,5.6,1.18,.068]);
      b.add("College nameplate",()=>new T.PlaneGeometry(4.7,.65),"granite",wall(half,1.43,.157),unit,yaw(rot),false);
    }else piece(stone,[mid,1.375,0,hi-lo,2.75,.42]);
    piece(brick,[mid,2.8,0,hi-lo,.1,.5]);
    piece(stone,[len,1.38,0,.6,2.76,.6]);
    piece(brick,[len,2.82,0,.66,.12,.66]);
    const bars=Math.ceil(len*8);
    for(let j=1;j<=bars;j++)piece(metal,[len*j/bars,3.45,0,j%16===0||j===bars ? .055:.012,1.2,.032]);
    for(let j=0;j<=8;j++)piece(metal,[len/2,2.86+j*.147,.021,len,j===8 ? .042:.012,.019]);
    b.colliders.walls.push([[0,-.21],[len,-.21],[len,.21],[0,.21]].map(([x,z])=>{
      const p=wall(x,0,z);return [p.x,p.z];
    }));
    b.colliders.walls.push([[-.3,-.3],[.3,-.3],[.3,.3],[-.3,.3]].map(([x,z])=>{
      const p=wall(len+x,0,z);return [p.x,p.z];
    }));
  }
  for(const [finish,parts] of [["cutStone",stone],["brick",brick],["security",metal]] as const){
    b.add("East boundary "+finish,()=>mergeGeometries(parts),finish,new V(),unit,yaw(0),finish!=="security");
    parts.forEach(part=>part.dispose());
  }
}

// Keep the garden in the existing bark and alpha-cutout foliage batches.
function gateGarden(b:Batch){
  const rnd=randomSequence(318);
  const greens=[0x376722,0x4d822a,0x598430,0x285220,0x679443];
  function crown(x:number,z:number,base:number,height:number,width:number){
    const count=height>2?18:10;
    for(let i=0;i<count;i++){
      const a=i*2.4+rnd()*.35,t=(i+.5)/count;
      const radius=.25*width*Math.sin(Math.PI*t);
      const pos=new V(x+radius*Math.cos(a),base+height*(.27+.46*t),z+radius*Math.sin(a));
      b.add("Chinar sprigs",()=>mergeGeometries([
        new T.PlaneGeometry(),new T.PlaneGeometry().rotateY(Math.PI/2)
      ]),"canopy",pos,new V(width*.65,height*.6,width*.65),yaw(a),false,
        greens[Math.floor(rnd()*greens.length)]);
    }
  }
  for(const [x,z,h] of [[-51.5,105.3,4.08],[-48.5,106.95,4.25],[-45.6,108.7,3.94],[-42.54,111.25,4.22]]){
    b.add("boughs",()=>new T.CylinderGeometry(.52,1,1,8),"bark",
      new V(x,1.19,z),new V(.135,2.3,.135),yaw(rnd()*6));
    b.colliders.trunks.push({x,z,radius:.135});
    crown(x,z,1.62,h-1.58,2.32);
  }
  for(const [x,z] of [[-53.3,103.4],[-52.4,104.3],[-50.3,106.8],[-49.2,107.8],
    [-47.65,109.1],[-46.4,110.1],[-45.1,111.1],[-43.8,112.15],
    [-42.36,113.22],[-41.65,109.4],[-41.45,107.9],[-41.1,106.4],[-44.1,107.2]])
    crown(x,z,.04,.98+.66*rnd(),1.35+.38*rnd());
}

function courtyardPlanting(b:Batch){
  const rnd=randomSequence(108);
  const up=new V(0,1,0);
  // Trailing ivy shares the garden's alpha-tested cards and visibility.
  for(let i=0;i<26;i++){
    const t=i/25,angle=noticeKiosk.turn;
    const u=1.08+.19*Math.sin(t*5)+rnd()*.12,d=.5+(rnd()-.5)*.13;
    const pos=new V(noticeKiosk.x+u*Math.cos(angle)+d*Math.sin(angle),
      3.11-1.73*t,noticeKiosk.z-u*Math.sin(angle)+d*Math.cos(angle));
    const size=.28+rnd()*.25;
    b.add("Court foliage",()=>mergeGeometries([new T.PlaneGeometry(),new T.PlaneGeometry().rotateY(Math.PI/2)]),
      "canopy",pos,new V(size,size,size),yaw(angle+rnd()-.5),true,[0x356123,0x508133,0x679443][i%3]);
  }
  function limb(a:Vec,end:Vec,r:number){
    const v=end.clone().sub(a);
    b.add("Court bark",()=>new T.CylinderGeometry(.46,1,1,9),"bark",
      a.clone().lerp(end,.5),new V(r,v.length(),r),new T.Quaternion().setFromUnitVectors(up,v.normalize()));
  }
  for(const [x,z,r,h] of courtyardTrees){
    const cedar=h>5,base=cedar?.36:.34,count=cedar?125:38;
    limb(new V(x,base,z),new V(x,base+h*.91,z),r);
    for(let j=0;j<7;j++){
      const a=j*2.4,y=base+h*(.32+j*.05);
      limb(new V(x,y,z),new V(x+.78*Math.cos(a),y+.86,z+.78*Math.sin(a)),r*.33);
    }
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,a=j*2.4+rnd()*.4;
      const width=cedar?1.45*(1-t*.78):1.08*Math.sin(t*Math.PI);
      const size=cedar?2.28-t:1.24;
      const pos=new V(x+width*Math.cos(a),base+h*(cedar?.21+.71*t:.5+.33*t),z+width*Math.sin(a));
      const q=new T.Quaternion().setFromEuler(new T.Euler(rnd()*.7-.35,a,.14,"YXZ"));
      b.add("Court foliage",()=>mergeGeometries([new T.PlaneGeometry(),new T.PlaneGeometry().rotateY(Math.PI/2)]),
        "canopy",pos,new V(size,size,size),q,true,
        (cedar?[0x254633,0x2c5538,0x42613b]:[0x50702e,0x4f8537,0x78a34a])[j%3]);
    }
  }
}

function fieldFence(b:Batch,boxes:SiteFeature[]){
  const {heightM:h,postSpacingM,baseHeightM:base,baseWidthM:width}=cfg.fieldFence;
  const points=fencePath(boxes);
  const loop=points.map(({x,z}):[number,number]=>[x,z]);
  b.colliders.fence={points:loop,widthM:width};
  b.add("closed field base",()=>rimGeometry(loop,width,base),"block",new V(),new V(1,1,1),
    new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2));
  points.forEach((a,i)=>{
    const end=points[(i+1)%points.length],length=a.distanceTo(end);
    const bays=Math.max(1,Math.round(length/postSpacingM));
    const bars=Math.max(1,Math.round(length/bays/.14));
    const angle=bearing(a,end);
    const mid=a.clone().lerp(end,.5);
    for(const y of [base+.04,h-.04]) b.box("fieldIron",mid.clone().setY(y),length,.065,.065,angle,false,false);
    for(let j=0;j<bays*bars;j++){
      const post=j%bars===0;
      const p=a.clone().lerp(end,j/(bays*bars)).setY((base+h)/2);
      const size=post ? .105 : .023;
      b.box(post?"gold":"fieldIron",p,size,post?h-base:h-base-.08,size,angle,false,false);
    }
  });
}

function cabin(b:Batch,angle:number){
  const {x,z,yawOffsetDeg,widthM:w,lengthM:d,heightM:h,baseM:y}=cfg.guardCabin;
  const turn=angle+deg(yawOffsetDeg), at=frame(x,z,turn);
  b.box("plaster",at(0,y+h/2,0),w,h,d,turn,true);
  b.box("trim",at(0,y/2,0),w+.08,y,d+.08,turn);
  const rise=1, slope=Math.atan2(rise,w/2);
  const gable=new T.Shape([new T.Vector2(-w/2,0),new T.Vector2(0,rise),new T.Vector2(w/2,0)]);
  b.add("gable",()=>new T.ExtrudeGeometry(gable,{depth:d,bevelEnabled:false}),"plaster",
    at(0,y+h,-d/2),new V(1,1,1),yaw(turn));
  for(const sign of [-1,1]){
    const q=yaw(turn).multiply(new T.Quaternion().setFromAxisAngle(new V(0,0,1),-sign*slope));
    b.boxRotated("roof",at(sign*w/4,y+h+rise/2,0),new V(Math.hypot(w/2,rise)+.54,.15,d+.6),q);
    b.box("trim",at(0,y+1.65,sign*d/2),1.48,1.35,.12,turn);
    b.box("recess",at(0,y+1.65,sign*(d/2+.065)),1.32,1.14,.04,turn);
    b.box("roof",at(0,y+1.65,sign*(d/2+.1)),.055,1.18,.04,turn);
  }
  b.box("recess",at(w/2,y+1.12,1.18),.09,2.24,.97,turn);
  b.box("trim",at(w/2,y+1.65,-.81),.15,1.38,2.15,turn);
  b.box("recess",at(w/2+.08,y+1.65,-.81),.04,1.22,1.99,turn);
  b.box("roof",at(w/2+.12,y+1.65,-.81),.05,1.24,.055,turn);
}

function westWall(b:Batch,path:SiteFeature){
  const start=north(path.points[0]),end=north(path.points[path.points.length-1]);
  const dir=end.clone().sub(start).normalize(), west=new V(dir.z,0,-dir.x);
  const offset=(path.widthM??4.95)/2+.12;
  const g=cfg.mainGate;
  const pier=frame(g.x,g.z,deg(g.yawDeg))(-(g.spanM/2+.88+g.wicketM+.55),0,-.45);
  const wallEnd=end.clone().addScaledVector(west,offset);
  // Terminate just inside the north face of the west stone pier.
  const length=wallEnd.clone().sub(pier).dot(dir);
  const angle=bearing(start,end);
  const {stationM:s,openingM,swingDeg}=cfg.sideGate;
  const half=openingM/2;
  const at=(t:number,y:number)=>wallEnd.clone().addScaledVector(dir,-t).setY(y);
  function span(a:number,z:number){
    if(z<=a)return;
    b.box("brick",at((a+z)/2,.6),z-a,1.2,.24,angle,true);
    b.box("sheet",at((a+z)/2,1.7),z-a,1,.08,angle);
  }
  if(length<s+half+.55){span(0,length);return}
  span(0,s-half-.54);
  span(s+half+.54,length);
  for(const sign of [-1,1]){
    const post=s+sign*(half+.275);
    b.box("brick",at(post,1.535),.55,3.07,.55,angle,true);
    for(const [h,w] of [[3.11,.67],[3.18,.61],[3.23,.56]])
      b.box("trim",at(post,h),w,.075,w,angle);
    const hinge=at(s+sign*half,0),rot=angle-(sign<0?deg(swingDeg):0);
    const leaf=frame(hinge.x,hinge.z,rot),width=half-.022;
    const center=sign*width/2;
    // The same transforms position the solid leaves and their walk obstacles.
    b.box("sideGate",leaf(center,1.625,0),width,2.15,.067,rot,true);
    for(const z of [-.043,.043]){
      for(const h of [.595,1.62,2.655])b.box("sideGate",leaf(center,h,z),width,.077,.032,rot);
      for(let i=0;i<=8;i++)b.box("sideGate",leaf(sign*(.028+(width-.056)*i/8),1.625,z),
        i%8===0?.056:.014,2.08,.02,rot);
    }
    b.box("steel",leaf(sign*(width-.14),1.61,.081),.23,.065,.045,rot);
  }
}

function entryBooth(b:Batch,angle:number){
  const {x,z,yawOffsetDeg,widthM:w,lengthM:d,heightM:h,baseM:y}=cfg.entryBooth;
  const turn=angle+deg(yawOffsetDeg), at=frame(x,z,turn);
  const front=w/2, half=d/2;
  // The recessed front is built around an open counter and a separate door.
  b.colliders.walls.push([[-front,-half],[front,-half],[front,half],[-front,half]].map(([u,v])=>{
    const p=at(u,0,v);return [p.x,p.z];
  }));
  b.box("timber",at(-.085,y+h/2,0),w-.17,h,d,turn);
  const panel=(v:number,len:number,base:number,height:number)=>
    b.box("timber",at(front-.085,y+base+height/2,v),.17,height,len,turn);
  for(const v of [-half+.06,half-.06,.22]) panel(v,.12,0,h);
  const windowLeft=-half+.12,windowLength=.16-windowLeft;
  const center=windowLeft+windowLength/2;
  panel(center,windowLength,0,.94);
  panel(center,windowLength,1.96,h-1.96);
  panel((half+.16)/2,half-.4,2.03,h-2.03);
  b.box("recess",at(front-.15,y+1.45,center),.045,1.02,windowLength,turn);
  b.box("recess",at(front-.14,y+1.015,(half+.16)/2),.065,2.03,half-.4,turn);
  b.box("roof",at(front+.055,y+.95,center),.46,.07,windowLength+.1,turn);
  for(const v of [center-.20,center+.20])
    b.box("roof",at(front-.045,y+1.46,v),.04,.98,.035,turn);
  b.box("trim",at(front-.10,y+1,.4),.07,.055,.055,turn);
  for(const sign of [-1,1]){
    for(let i=1;i<12;i++) b.box("timber",at(-front+w*i/12,y+h/2,sign*(half+.012)),.024,h,.034,turn);
  }
  const rise=.54,slope=Math.atan2(rise,front);
  const triangle=new T.Shape([new T.Vector2(-front,0),new T.Vector2(0,rise),new T.Vector2(front,0)]);
  b.add("booth gable",()=>new T.ExtrudeGeometry(triangle,{depth:d,bevelEnabled:false}),"timber",
    at(0,y+h,-half),new V(1,1,1),yaw(turn));
  for(const sign of [-1,1]){
    const q=yaw(turn).multiply(new T.Quaternion().setFromAxisAngle(new V(0,0,1),-sign*slope));
    const span=Math.hypot(front,rise)+(sign===1 ? .40 : .13);
    const ridge=at(0,y+h+rise,0);
    const point=(dy:number,v:number)=>new V(sign*span/2,dy,v).applyQuaternion(q).add(ridge);
    b.boxRotated("boothRoof",point(0,0),new V(span,.085,d+.36),q);
    for(let i=0;i<=19;i++) b.boxRotated("boothRoof",point(.052,(i/19-.5)*(d+.32)),new V(span,.028,.027),q);
  }
}

export function bikeStripes(road:SiteFeature,stripe:(p:Vec,q:Vec,divider:boolean)=>void){
  const start=north(road.points[0]), end=north(road.points[road.points.length-1]);
  const dir=end.clone().sub(start).normalize(), west=new V(dir.z,0,-dir.x);
  const length=start.distanceTo(end);
  const at=(s:number,inset:number)=>start.clone().addScaledVector(dir,s)
    .addScaledVector(west,(road.widthM??6.61)/2-inset).setY(road.elevationM+.008);
  const c=cfg.guardCabin;
  const hut=new V(c.x,0,c.z).sub(start).dot(dir);
  for(const [a,d] of [[5,hut-4.5],[hut+4.5,length-3]]){
    if(d-a<2.0) continue;
    stripe(at(a,2.1),at(d,2.1),false);
    for(let s=a;s+2<=d;s+=1.1) stripe(at(s,.24),at(s+2,2.1),true);
  }
}

// Rear survey line, from the NE of block 2 around to the SW of block 5.
function compoundWall(b:Batch){
  const path:SitePoint[]=[[105.15,12.18],[106.84,43.12],[106.1,50.86],
    [108.92,97.09],
    // Ease outward behind the east courtyard, then turn back behind block 3.
    [110.2,103],[107.5,107.4],[97,108.7],[89,112.4],
    [84.5,120],[83,132],[78.5,138],[72.8,138.9],[68.18,136.03],[32.71,132.63],
    [23.65,130.56],[-8.43,126.97],[-17.3,122.35],rearEnd];
  const footprints:SitePoint[][]=[];
  // Miter the ends of each box before baking the metre-scaled UVs.
  function strip(finish:"masonry"|"tin",y:number,h:number,depth:number){
    const sides=[offset(path,-depth/2,false),offset(path,depth/2,false)];
    const parts=path.slice(1).map((end,i)=>{
      const length=north(end).distanceTo(north(path[i]));
      const g=new T.BoxGeometry(),v=g.attributes.position,uv=g.attributes.uv;
      for(let j=0;j<v.count;j++){
        const [x,z]=sides[v.getZ(j)>0?1:0][i+Number(v.getX(j)>0)];
        v.setXYZ(j,x,y+(v.getY(j)+.5)*h,z);
        uv.setXY(j,uv.getX(j)*(j<8?depth:length)*(finish==="tin"?1.4:.32),
          uv.getY(j)*(finish==="tin"?1:2));
      }
      g.computeVertexNormals();
      if(finish==="masonry") footprints.push([sides[0][i],sides[0][i+1],sides[1][i+1],sides[1][i]]);
      return g;
    });
    b.add("compound "+finish,()=>mergeGeometries(parts),finish,new V(),new V(1,1,1));
    parts.forEach(g=>g.dispose());
  }
  strip("masonry",0,6.1,.35);
  strip("tin",6.1,3.05,.045);
  for(let i=1;i<path.length;i++){
    const a=north(path[i-1]),end=north(path[i]),angle=bearing(a,end),len=a.distanceTo(end);
    const at=frame(a.x,a.z,angle);
    const bays=Math.max(1,Math.round(len/6)),posts=Math.ceil(len/3.5);
    for(let j=0;j<bays;j++) b.box("pier",at(j*len/bays,3.04,0),.43,6.08,.54,angle);
    for(let j=0;j<posts;j++) b.box("steel",at(j*len/posts,7.62,0),.09,3.04,.11,angle);
    for(const y of [6.23,7.6,9.09]) b.box("steel",at(len/2,y,-.062),len,.08,.065,angle);
    if(i===path.length-1){
      b.box("pier",at(len-.215,3.04,0),.43,6.08,.54,angle);
      b.box("steel",at(len-.045,7.62,0),.09,3.04,.11,angle);
    }
  }
  return footprints;
}

export function campusLandmarks(scene:T.Scene,entries:Map<string,SiteFeature>,anisotropy:number,finished=true){
  // The bundled configuration is authoritative. Retire stale browser copies
  // without persisting temporary gate placement edits.
  try{
    const key="col3d.landmarks.v1";
    const cached=localStorage.getItem(key);
    if(cached && JSON.parse(cached)?.revision!==settings.revision){
      localStorage.setItem(key+".before-gate-v8",cached);
      localStorage.setItem(key,JSON.stringify(settings));
    }
  }catch{ /* The scene also works without storage access. */ }
  const palette=landmarkMaterials(anisotropy);
  function build(){
    const b=batches(palette);
    const road=entries.get(cfg.entranceRoadId)??Array.from(entries.values()).find(f=>f.name==="Road / Plaza 1");
    const [a,d]=road?.points??[[-59.86,79.82],[-56.85,59.45]];
    const angle=-Math.atan2(d[0]-a[0],a[1]-d[1]);
    const trees=Array.from(entries.values()).filter(f=>f.kind==="tree_box");
    chinarTrees(b,trees,cfg.chinarDefaults);
    fieldFence(b,trees);
    const approach=entranceGate(b,cfg.mainGate);
    gateFront(b);
    gateGarden(b);
    courtyardPlanting(b);
    const path=entries.get(cfg.westPathId);
    if(path) westWall(b,path);
    cabin(b,angle);
    entryBooth(b,angle);
    function stripe(p:Vec,q:Vec){
      const rotation=yaw(bearing(p,q)).multiply(new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2));
      b.add("bike parking",()=>new T.PlaneGeometry(),"paint",p.clone().lerp(q,.5),
        new V(p.distanceTo(q),.075,1),rotation,false);
    }
    if(road) bikeStripes(road,stripe);
    const boundary=compoundWall(b);
    const result=b.finish();
    const wall=result.root.children.filter(o=>o instanceof T.Mesh &&
      (o.name.startsWith("Court ") ||
      [palette.materials.pier,palette.materials.steel,palette.materials.masonry,palette.materials.tin].includes(o.material)));
    function showCompound(value:boolean){
      finished=value;
      for(const child of wall) child.visible=value;
      result.colliders.compound=value?boundary:undefined;
    }
    showCompound(finished);
    scene.add(result.root);
    return {...result,...approach,showCompound};
  }
  let model=build();
  return {
    config:cfg,
    showCompound(value:boolean){model.showCompound(value)},
    get model(){return model},
    rebuild(){
      const visible=model.root.visible;
      model.dispose();
      model=build();
      model.root.visible=visible;
    },
    dispose(){model.dispose();palette.dispose()}
  };
}
