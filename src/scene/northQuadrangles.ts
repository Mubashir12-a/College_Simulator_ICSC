import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import type {BuildingPalette} from "./buildingMaterials";
import {facadeFrames} from "./northHeritageBlock";
import type {Corner} from "../types/mapData";
import type {Finish} from "./buildingMaterials";
import map from "../data/mapData.json";

type Face=Parameters<typeof facadeFrames>[0];
type XYZ=[number,number,number];
const p=map.buildings.find(b=>b.facadePreset==="north_heritage_block")!.footprint;
const [ox,oz]=p[11], angle=Math.atan2(p[12][1]-oz,p[12][0]-ox);
const c=Math.cos(angle),s=Math.sin(angle);
export function quadPoint(x:number,z:number):Corner{return [ox+c*x-s*z,oz+s*x+c*z]}
const at=(x:number,y:number,z:number):XYZ=>{const [u,v]=quadPoint(x,z);return [u,y,v]};
// Use the central existing street bay, retaining the adjacent piers.
const bay=(25-p[4][0])/15;
export const streetCenter:Corner=[p[4][0]+7.5*bay,p[4][1]+7.5*bay*(p[3][1]-p[4][1])/(p[3][0]-p[4][0])];
const stage={x:-38,back:-39,front:-34.4,half:3.4};
const lift=.305,deck=.96+lift,tread=.30,steps=5;
const stepTop=(i:number)=>deck-i*(deck-.38)/steps;
const streetStair=14.49;
const sideZ=(stage.front+stage.back)/2,sideHalf=.86;
const pond={left:42.36,right:46.76,north:-7.26,south:-1.46,wall:.28};
function pondRectangle(inset:number){
  const {left,right,north,south}=pond;
  return [quadPoint(left+inset,north+inset),quadPoint(right-inset,north+inset),
    quadPoint(right-inset,south-inset),quadPoint(left+inset,south-inset)];
}
export const pondOpening=pondRectangle(pond.wall);
type Stair={x:number;z:number;dx:number;dz:number;half:number};
const cedars=[[6,-6,12.4],[10,-4,10.1],[5,-11,11.6],[-16,-18,10.5],
  [-17,12,9.8],[15,17,11.3],[18,-17,9.2],[-9,19,10.8]];
const clipped=[[-3.45,6.55,3.25],[-9,-6,3.1],[12,7,3.5],[-17,-8,2.7],
  [16,-11,3.2],[-7,13,3.75],[7,18,2.8],[18,10,3.4],[-13,6,3]];
const umbrellas=[[-11,-13,4.7],[10,13,4.2]];
const palms=[[-18,20,3.7],[14,-19,4.1]];
const archX=13;
const seats=[[-5.4,-4.2],[4.9,-4.9],[5.4,4.2],[-5.4,4.2],[-11,22],[10,-22]];
function seatFrame(u:number,v:number){
  const length=Math.hypot(u,v);
  return {dx:-v/length,dz:u/length};
}
type Rect=[number,number,number,number];
const width=3.2,hubX=-4.5,blueX=50.30;
const split=11.78,highCeiling=7.65,lowCeiling=4.7;
const hub:Rect=[hubX-3.4,0,hubX+3.4,split];
const foyer:Rect=[hub[0],split,hub[2],18.59];
const shelf:Rect=[foyer[0],13.36,foyer[0]+.48,16.76];
const stack=.34,stackDepth=.065;
const gates=[
  {x:-8,z:1.75,dx:0,dz:1,span:3.5},
  {x:-width/2,z:-.32,dx:1,dz:0,span:width},
  {x:.32,z:1.75,dx:0,dz:1,span:3.5}
];
function gatePoint(g:typeof gates[number],across:number,along:number):Corner{
  return quadPoint(g.x+across*g.dx+-along*g.dz,g.z+across*g.dz+along*g.dx);
}
const thresholds=[
  {x:hubX,begin:15.5,end:18.1,y:.90},
  {x:blueX,begin:11.9,end:16.42,y:.75}
];
function network(east:boolean,l:number,r:number,n:number,x:number,z:number){
  const routes:Rect[]=[
    [l-width,n-width,r+width,n],[l-width,n,l,0],[r,n,r+width,0],
    [l-width,0,east?64:-20,3.5],
    [x-1.5,n-16,x+1.5,n],[x-1.5,0,x+1.5,east?streetStair:11.8],
    [east?-20:-89,z-1.5,l,z+1.5]
  ];
  if(east)routes.push([r,z-1.5,67,z+1.5],[-20,0,0,3.5],
    hub,foyer,[hubX-1.6,foyer[3],hubX+1.6,19.04],
    [blueX-1.6,0,blueX+1.6,17.42],[60.8,0,64,6.4],[60.8,3.2,78.6,6.4]);
  else routes.push([r,-28.5,-20,-25.5]);
  return routes;
}
function inside([a,b,c,d]:Rect,x:number,z:number){return x>=a&&x<=c&&z>=b&&z<=d}
function subtract(room:Rect,paths:Rect[]):Rect[]{
  let parts=[room];
  for(const [l,n,r,s] of paths){
    const next:Rect[]=[];
    for(const [a,b,c,d] of parts){
      if(l>=c||r<=a||n>=d||s<=b){next.push([a,b,c,d]);continue}
      if(l>a)next.push([a,b,l,d]);
      if(r<c)next.push([r,b,c,d]);
      if(n>b)next.push([Math.max(l,a),b,Math.min(r,c),n]);
      if(s<d)next.push([Math.max(l,a),s,Math.min(r,c),d]);
    }
    parts=next;
  }
  return parts;
}
function plan(east:boolean){
  const stairs:Stair[]=[];
  const l=east?0:-74,r=east?48.21:-29,n=east?-54:-39;
  const x=east?(streetCenter[0]-ox)*c+(streetCenter[1]-oz)*s+.12:(l+r)/2,z=n/2;
  const a=east?-16:-88,b=east?66:-20,h=n-15,k=east?16.25:10.8;
  const walls:Corner[][]=[],trees:{x:number,z:number,radius:number}[]=[];
  const solid=(u:number,v:number,w:number,t:number)=>walls.push([quadPoint(u,v),quadPoint(w,v),quadPoint(w,t),quadPoint(u,t)]);
  // Projecting pilasters below the plaza tower.
  if(!east)solid(-26.8,k,-23.4,k+.25);
  if(east)for(const x of [4.8,7.2,7.8,10.2])for(const z of [-5.4,-3])solid(x-.04,z-.04,x+.04,z+.04);
  const routes=network(east,l,r,n,x,z);
  const rooms:Rect[]=[];
  const bays:{a:Corner;b:Corner;posts:number[]}[]=[];
  const wings=[
    {start:[l,n],end:[r,n],depth:15,gate:x-l,pre:l-a,post:b-r},
    {start:[r,n],end:[r,0],depth:b-r,gate:east?-z:0,pre:0,post:0},
    {start:[r,0],end:[l,0],depth:k,gate:r-x,pre:b-r,post:l-a},
    {start:[l,0],end:[l,n],depth:l-a,gate:-z,pre:0,post:0}
  ];
  for(const [i,w] of wings.entries()){
    const [u,v]=w.start,[U,V]=w.end,L=Math.hypot(U-u,V-v),dx=(U-u)/L,dz=(V-v)/L;
    const pt=(t:number,d:number)=>quadPoint(u+dx*t+dz*d,v+dz*t-dx*d);
    if(w.gate){
      const add=(distance:number,sign:number)=>stairs.push({
        x:u+dx*w.gate+dz*distance,z:v+dz*w.gate-dx*distance,
        dx:dz*sign,dz:-dx*sign,half:1.48
      });
      add(0,-1);
      if(east?i!==3:i!==2)add(east&&i===2?streetStair:w.depth+1,1);
    }
    // Exclude the stair and pavilion thresholds from the rail runs.
    const gaps:number[][]=w.gate?[[w.gate-1.72,w.gate+1.72]]:[];
    if(!east&&i===0)gaps.push([stage.x-l-stage.half-.22,stage.x-l+stage.half+.22]);
    let from=0;
    for(const [to,after] of [...gaps,[L,L]]){
      const count=Math.max(1,Math.round((to-from)/3.8));
      const posts=Array.from({length:count+1},(_,j)=>from+(to-from)*j/count);
      bays.push({a:pt(0,0),b:pt(L,0),posts});
      walls.push([pt(from,-.075),pt(to,-.075),pt(to,.075),pt(from,.075)]);
      for(const t of posts)walls.push([pt(t-.21,-.21),pt(t+.21,-.21),pt(t+.21,.21),pt(t-.21,.21)]);
      from=after;
    }
  }
  const volumes:Rect[]=[[a,h,b,n],[a,n,l,0],[r,n,b,0],[a,0,b,east?15.92:k]];
  if(east)volumes.push([-20,-28.5,-16,10.8],[66,2.58,79.95,16.5],[-8.9,15.92,-6.1,19.45],[-2.9,15.92,0,19.45]);
  // The street stairs descend inside the south wing behind its fixed piers.
  const clearances:Rect[]=east?[...routes,[x-1.5,streetStair,x+1.5,16.2]]:routes;
  for(const rect of volumes)for(const part of subtract(rect,clearances)){
    rooms.push(part);solid(...part);
  }
  if(east){
    solid(...shelf);
    solid(-20,-28.65,-16,-28.5);
    for(const gate of gates)for(const side of [-1,1]){
      const edge=side*gate.span/2;
      const inner=edge-side*stack,d=stackDepth/2;
      walls.push([gatePoint(gate,edge,-d),gatePoint(gate,inner,-d),
        gatePoint(gate,inner,d),gatePoint(gate,edge,d)]);
    }
    walls.push(pondRectangle(0));
    function circle(u:number,v:number,radius:number){
      const [X,Z]=quadPoint(x+u,z+v);
      trees.push({x:X,z:Z,radius});
    }
    circle(0,0,2.70);
    for(const [u,v,H] of [...cedars,...clipped,...umbrellas,...palms])circle(u,v,H>8?.24:.14);
    for(const side of [-1,1])circle(archX,side*1.88,.33);
    for(const [i,[u,v]] of seats.entries()){
      const {dx,dz}=seatFrame(u,v),w=i<4?1.04:1.33;
      walls.push([[-w,-.35],[w,-.35],[w,.35],[-w,.35]].map(([a,b])=>
        quadPoint(x+u+a*dx+b*dz,z+v+a*dz-b*dx)));
    }
  }else{
    solid(stage.x-3.08,stage.front-.38,stage.x+3.08,stage.front-.26);
    for(const sign of [-1,1]){
      const X=stage.x+sign*3.08;
      for(const Z of [n+.32,stage.front-.32])solid(X-.26,Z-.26,X+.26,Z+.26);
      const edge=stage.x+sign*stage.half;
      stairs.push({x:edge,z:sideZ,dx:sign,dz:0,half:sideHalf});
      solid(X-.05,n+.58,X+.05,sideZ-sideHalf);
      solid(X-.05,sideZ+sideHalf,X+.05,stage.front-.58);
      const end=edge+sign*steps*tread;
      solid(Math.min(X,end),sideZ+sideHalf-.05,Math.max(X,end),sideZ+sideHalf+.05);
    }

  }
  const plants:number[][]=[];
  if(!east)for(const i of [-1,1])for(const j of [-1,1]){
    const spots=i<0?[[14,10]]:[[8,11],[16,6]];
    for(const [u,v] of spots){
      const X=x+i*u,Z=z+j*v,[tx,tz]=quadPoint(X,Z);
      trees.push({x:tx,z:tz,radius:.19});
      plants.push([X,Z,5.9+.79*i+.48*j+u%3*.52]);
    }
    for(const [u,v] of [[5,12],[12,4],[16,14]])plants.push([x+i*u,z+j*v,1.14+.16*i+.12*j]);
  }
  return {l,r,n,x,z,a,b,h,k,wings,walls,trees,plants,stairs,bays,routes,rooms};
}
export const westQuad=plan(false),eastQuad=plan(true);

export function quadElevation(X:number,Z:number){
  const u=(X-ox)*c+(Z-oz)*s,v=(Z-oz)*c-(X-ox)*s;
  for(const t of thresholds){
    if(Math.abs(u-t.x)<=(t.x===hubX&&v<=foyer[3]?3.4:1.6)&&v>=t.begin&&v<=t.end+.95)
      return deck+(t.y-deck)*Math.min(1,(v-t.begin)/(t.end-t.begin));
  }
  if(Math.abs(u-stage.x)<=stage.half&&v>=stage.back&&v<=stage.front)return deck;
  if(u>-20&&u<-16&&v>-25.5&&v<0)return 0;
  for(const q of [westQuad,eastQuad]){
    if(q.routes.some(rect=>inside(rect,u,v)))return deck;
    if(u<q.a-2.6||u>q.b+2.6||v<q.h-2.6||v>q.k+2.6)continue;
    for(const stair of q.stairs){
      const X=u-stair.x,Z=v-stair.z;
      if(Math.abs(X*stair.dz-Z*stair.dx)>stair.half)continue;
      const dist=X*stair.dx+Z*stair.dz;
      if(dist>=0&&dist<steps*tread)return stepTop(Math.floor(dist/tread));
      if(dist<0&&dist>=-1.01)return deck;
    }
    if(u>=q.a&&u<=q.b&&v>=q.h&&v<=q.k&&
      (u<=q.l||u>=q.r||v<=q.n||v>=0)){
      if(q===eastQuad&&v>streetStair&&Math.abs(u-q.x)<=1.5)return .38;
      if(q===eastQuad&&v>14&&Math.abs(u-q.x)>1.5)return 0;
      return deck;
    }
  }

  if(u>=westQuad.a&&u<=-20&&v>=10.8&&v<=15.8)return 0;
  if((Math.abs(u-westQuad.x)<2.3&&v>=-56&&v<=-54)||
     (Math.abs(u-eastQuad.x)<2.3&&v>=-72&&v<=-69)||
     (Math.abs(v-westQuad.z)<2.3&&u>=-91&&u<-88)||
     (Math.abs(v-eastQuad.z)<2.3&&u>66&&u<=69)){
    if(v< -54||v>10.8||u< -88||u>66)return .38;
  }
  for(const q of [westQuad,eastQuad]){
    const {l,r,n,x,z,a,b,h,k}=q,east=q===eastQuad;
    if(u<a-1||u>b+1||v<h-1||v>k+1)continue;
    if(!east&&u>b&&v<-23)return .34;
    const du=Math.abs(u-x),dv=Math.abs(v-z);
    if(du<=1.4||((east||u<x)&&dv<=(east?1.4:1.25))||
      (east&&du*du+dv*dv<=5.3**2)||(!east&&u>=-43.3&&u<=-32.7&&v<n+6.3))return .38;
    if(u<l-1.65||u>r+1.65||v<n-1.65||v>1.65)return .34;
    return Math.min(u-l,r-u,v-n,-v)<1.3?.38:.36;
  }
  if(u>-20&&u<-16&&v>=-54&&v<=10.8)
    return Math.abs(v-eastQuad.z)<1.5&&u>=-19?.38:.34;
  return 0;
}

export function northQuadrangles(east:boolean,emit:Face){
  // Only the heritage quadrangle architecture is raised. Street geometry
  // belongs to northHeritageBlock and the courtyard landscaping stays at grade.
  let raised=true,extraParts=0;
  const face:Face=(finish,points,uv)=>emit(finish,raised?
    points.map(([x,y,z])=>[x,y===0?.30:y+.60+lift,z]):points,uv);
  const ground=facadeFrames(emit);
  const q=east?eastQuad:westQuad;
  const {l,r,n,x,z,a,b,h,k}=q;
  const frames=facadeFrames(face),{frame}=frames;
  const base=frame(quadPoint(0,0),quadPoint(1,0));
  const block=(f:Finish,u:number,v:number,U:number,V:number,y:number,Y:number)=>
    base.box(f,u,y,-V,U-u,Y-y,V-v);
  const pave=(u:number,v:number,U:number,V:number,y=.38)=>{
    const pts=[[u,V],[U,V],[U,v],[u,v]];
    face(east&&v>=n-1.65&&V<=1.65&&u>=l-1.65&&U<=r+1.65?"terracotta":"quadPaver",pts.map(([i,j])=>at(i,y,j)),pts);
  };
  function facade(F:ReturnType<typeof frame>,start:number,end:number,inside:boolean,stageBay=false,streetReturn=false){
    const {box,panel}=F,L=end-start;
    if(L<.2)return;
    box("foundationBlockMat",start,0,0,L,.36,.2);
    box("plaster",start,.36,0,L,streetReturn?3.55-lift:4.16,.2);
    const bays=Math.max(1,Math.round(L/3.65)),w=L/bays;
    for(let j=0;j<bays;j++){
      const m=start+w*(j+.5),door=inside&&(stageBay?j===3:j%4===1);
      const width=Math.min(w*.69,door?1.54:2.28),u=m-width/2,y=door?.38:1.36;
      if(width<.6)continue;
      box("frame",u-.065,y,-.08,width+.13,3.74-y,.09);
      panel(door?"timber":"glass",u,y+.05,-.086,width,3.59-y);
      const panes=door?2:4;
      for(let t=1;t<panes;t++)box("frame",u+width*t/panes-.025,y,-.118,.05,3.66-y,.04);
      for(const Y of door?[2.92]:[2.43,3.18])box("frame",u,Y,-.12,width,.047,.04);
      if(!door)box("fascia",u-.12,y-.09,-.19,width+.24,.1,.21);
    }
  }
  function plazaWing(F:ReturnType<typeof frame>,start:number,end:number){
    const {box,at,panel}=F;
    const count=Math.round((end-start)/3.22),w=(end-start)/count;
    box("foundationBlockMat",start,0,0,end-start,.41,.26);
    box("grey",start,.41,0,end-start,4.16,.19);
    box("slate",start,4.22,-.28,end-start,.33,.32);
    for(let j=0;j<count;j++){
      const x=start+j*w,m=x+w/2;
      box("slate",x,.4,-.25,.23,3.83,.31);
      panel("glass",x+.23,1.1,-.04,w-.25,3.08);
      for(let t=1;t<24;t++)panel("frame",x+.22+t*(w-.23)/24,1.1,-.081,t%6?.022:.06,3.09);
      for(let t=1;t<=5;t++)box("frame",x+.23,1.1+t*.6,-.11,w-.23,.047,.08);
      box("dado",x+.23,.4,-.18,w-.23,.75,.2);
      box("dado",m-.69,1.15,-.18,1.38,.54,.21);
      emit("dado",[at(m-.69,1.69,-.18),at(m+.69,1.69,-.18),at(m,2.2,-.18)],
        [[0,0],[.38,0],[.19,.14]]);
      for(const sign of [-1,1])box("grey",sign<0?m-.69:m,sign<0?1.69:2.2,-.2,.69,.05,.21,-sign*.51);
    }
  }
  for(const [i,w] of q.wings.entries()){
    const [u,v]=w.start,[U,V]=w.end,L=Math.hypot(U-u,V-v),dx=(U-u)/L,dz=(V-v)/L;
    const pt=(t:number,d:number)=>quadPoint(u+dx*t+dz*d,v+dz*t-dx*d);
    const {box,at:P}=frame(pt(0,0),pt(L,0)),D=w.depth,g=w.gate;
    const ranges=g?[[0,g-1.5],[g+1.5,L]]:[[0,L]];
    const street=east&&i===2;
    // Outer facades remain on the survey. The inner walls follow the free
    // edges of the floor plan, including the openings between quadrangles.
    if(!street){
      const exterior=frame(pt(L,D),pt(0,D));
      for(const [f,t] of ranges){
        const A=f===0?f-w.pre:f,B=t===L?t+w.post:t;
        if(!east&&i===2&&f===0){
          facade(exterior,L-B,-33.6-l,false);
          plazaWing(exterior,-33.6-l,L-A);
        }else if(!east&&i===1){
          facade(exterior,L-B,L-13.5,false);facade(exterior,L-10.5,L-A,false);
        }else facade(exterior,L-B,L-A,false);
      }
    }
    const floor=ground.frame(pt(0,0),pt(L,0));
    box("fascia",0,4.21,-.16,L,.28,.34);
    const cut=east&&i===3?1.52:0;
    if(i===2||east&&i===3){
      // Only retain the eave lip. The corridor grid supplies the inner soffit.
      box("plaster",cut,4.445,-.45,L-cut,.067,.62);
    }else box("plaster",cut-w.pre,4.445,-.45,L+w.pre+w.post-cut,.067,D+.45);

    if(g){
      // Stop inside the surveyed street wall, which angles across the opening.
      const stop=street?16.14:D+1;
      for(const sign of [-1,1]){
        const edge=g+sign*1.5;
        for(const d of street||east&&i===3?[-.75]:[-.75,D+.55]){
          box("plaster",edge+(sign<0?-1.2:0),0,d,1.2,4.94,.45);
          box("slate",edge+(sign<0?-1.2:0),0,d-.02,1.2,.71,.49);
        }
      }
      box("plaster",g-2.7,3.78,-.75,5.4,1.2,street?8.74:stop+.75);
      if(street)floor.box("plaster",g-1.5,4.36,7.99,3,.16,stop-7.99);
      const end=street?8:stop+.32;
      for(const d of [-.76,end-.05]){
        const tri=[P(g-2.7,4.96,d),P(g+2.7,4.96,d),P(g,7.36,d)];
        face("plaster",tri);face("plaster",[...tri].reverse());
      }
      for(const sign of [-1,1]){
        const start=sign<0?g-3:g;
        box("fascia",start,sign<0?4.72:7.3,-1.12,3,.12,end+1.12,-sign*2.58);
        face("silver",[P(start,sign<0?4.85:7.43,-1.13),P(start+3,sign<0?7.43:4.85,-1.13),
          P(start+3,sign<0?7.43:4.85,end),P(start,sign<0?4.85:7.43,end)],[[0,0],[0,1.4],[end/3,1.4],[end/3,0]]);
      }
    }
  }

  // Adjacent slopes share both endpoints of each hip.
  const rectangle=(A:number,B:number,C:number,D:number)=>[[A,B],[C,B],[C,D],[A,D]];
  function slope(A:number[],B:number[],C:number[],D:number[],y=4.52,Y=6.8,oxide=false){
    const length=Math.hypot(B[0]-A[0],B[1]-A[1]);
    face(oxide?"oxideRedRoofMat":"silver",[A,B,C,D].map(([u,v],i)=>at(u,i<2?y:Y,v)),
      [[0,0],[length/3,0],[length/3,2.8],[0,2.8]]);
    const eave=frame(quadPoint(A[0],A[1]),quadPoint(B[0],B[1]));
    eave.box("fascia",0,y-.18,-.045,length,.18,.09);
  }
  const outside=rectangle(a-.49,h-.49,b+.49,k+.49);
  const inside=rectangle(l+.46,n+.46,r-.46,-.46);
  const ridge=rectangle((a+l)/2,n-7.5,(b+r)/2,k/2);
  if(east){
    // Tie the side ridges into the back of the surveyed street roof.
    ridge[3]=[-8,-.48];ridge[2]=[57,.18];
    outside[2]=[66,1.38];outside[3]=[-16.49,-.32];
    inside[2]=[48.21,-.4];inside[3]=[0,-.4];
    for(const i of [2,3]){
      const [A,B]=outside[i],[C,D]=inside[i],[U,V]=ridge[i];
      const triangle=[at(A,4.52,B),at(C,4.52,D),at(U,6.8,V)];
      face("plaster",triangle);face("plaster",[...triangle].reverse());
    }
  }
  for(let i=0;i<4;i++){
    if(east&&i===2)continue; // The heritage street roof spans this side.
    const j=(i+1)%4;
    const red=east?(i===1||i===3):i===1;
    slope(outside[i],outside[j],ridge[j],ridge[i],4.52,6.8,red);
    // Keep the two inner eaves parallel to their ridges up to the street return.
    const A=east&&i===3?[l+.46,inside[i][1]]:inside[i];
    const B=east&&i===1?[r-.46,inside[j][1]]:inside[j];
    slope(A,B,ridge[j],ridge[i],4.52,6.8,red);
  }
  // Returns across the ends of the north and south wings.
  for(const X of [a,b]){
    for(const [A,B] of [[h,n],[0,east?(X===a?13.94:1.38):k]]){
      const start=X===a?B:A,end=X===a?A:B;
      const corner=east&&X===a&&A===0?p[8] as Corner:quadPoint(X,start);
      const f=frame(corner,quadPoint(X,end));
      if(A===0&&((!east&&X===b)||(east&&X===a))){
        if(east)facade(f,0,f.length-width-.16,false,false,true);
        else facade(f,width,f.length,false);
      }else if(!(east&&A===0&&X===b))facade(f,0,f.length,false,false,east&&A===0);
    }
  }
  if(east){
    // The street roof already covers the SE projection.
    for(const i of [1,2]){
      const f=frame(p[i+1] as Corner,p[i] as Corner);
      facade(f,0,f.length,false,false,true);
    }

  }else{
    {
      const [A,B,C,D]=[-20,-28.5,-16,k];
      facade(frame(quadPoint(C,B),quadPoint(A,B)),0,C-A,false);
      plazaWing(frame(quadPoint(A,D+.01),quadPoint(C,D+.01)),0,C-A);
      {
        for(const X of [A,C])slope([X,B-.35],[X,D+.35],[-18,D+.35],[-18,B-.35],3.95,5.05,true);
        for(const Z of [B,D]){
          const tri=[at(A,3.92,Z),at(C,3.92,Z),at(-18,5.05,Z)];
          face("plaster",tri);face("plaster",[...tri].reverse());
        }
      }
    }
    raised=false;
    pave(-20,h,-16,-23,.34);

    pave(-43.3,n+1.3,-32.7,n+6.3);
  }
  raised=false;
  extraParts+=corridorNetwork(q,emit);
  for(const stair of q.stairs){
    const {x:X,z:Z,dx,dz,half}=stair;
    const t=ground.frame(quadPoint(X,Z),quadPoint(X-dz,Z+dx));
    for(let i=0;i<steps;i++){
      const top=stepTop(i);
      t.box("foundationBlockMat",-half,.30,i*tread,2*half,top-.335,tread);
      t.box("rcc",-half,top-.035,i*tread,2*half,.035,tread);
    }
  }
  if(!east){
    const elevated:Face=(mat,points,uv)=>emit(mat,points.map(([X,Y,Z])=>[X,Y+lift,Z]),uv);
    const hut=facadeFrames(elevated);
    buildPavilion(hut,elevated);
    ground.frame(quadPoint(stage.x,stage.front),quadPoint(stage.x+1,stage.front))
      .box("foundationBlockMat",-stage.half,.30,0,2*stage.half,deck-.34,stage.front-stage.back);
    extraParts+=hut.parts;
  }else buildPond(ground,emit);
  // Apron and passage paving. Each arm reaches the circular hub.
  const edge=1.3,d=east?1.4:1.25;
  pave(l-1.65,n-1.65,r+1.65,n+edge);
  pave(l-1.65,-edge,r+1.65,1.65);
  pave(l-1.65,n+edge,l+edge,-edge);
  pave(r-edge,n+edge,r+1.65,-edge);
  if(east){
    pave(x-2.3,-72,x+2.3,-70);
    pave(67,z-2.3,69,z+2.3);
    pave(-18.99,z-1.5,-17,z+1.5);
  }else{
    pave(x-2.3,-56,x+2.3,-55);
    pave(-91,z-2.3,-89,z+2.3);
    const tower=ground.frame(quadPoint(-26.8,k+.38),quadPoint(-23.4,k+.38));
    // The tower rises through the roof without entering the rooms below.
    tower.box("powder",0,4.99,0,3.4,2.93,3.4);
    tower.box("slate",-.07,4.93,-.06,3.54,.12,.5);
    tower.box("slate",-.12,7.92,-.12,3.64,.16,3.64);
    tower.box("grey",-.22,8.08,-.22,3.84,.13,3.84);
    tower.panel("frame",1.34,6.72,-.01,.72,.85);
    for(let j=0;j<7;j++)tower.box("slate",1.34,6.76+j*.12,-.052,.72,.034,.06);
    const gable=ground.frame(quadPoint(-22,k),quadPoint(-21,k));
    const {at:peak}=gable;
    emit("frame",[peak(-1.85,5.38,-.73),peak(1.85,5.38,-.73),peak(0,6.82,-.73)]);
    for(let j=1;j<7;j++){
      const w=3.56*(1-j/7);
      gable.box("slate",-w/2,5.38+j*.19,-.78,w,.05,.07);
    }
    for(const sign of [-1,1]){
      const x=sign<0?-2:0,y=sign<0?5.31:6.87;
      gable.box("silver",x,y,-.86,2,.11,4.55,-sign*1.56);
      gable.box("fascia",x,y-.08,-.91,2,.16,.12,-sign*1.56);
    }

  }
  if(east)for(const u of [6,9]){
    const corners=rectangle(u-1.2,-5.4,u+1.2,-3);
    corners.forEach(([x,z],i)=>{
      const next=corners[(i+1)%4];
      ground.frame(quadPoint(x,z),quadPoint(x+1,z)).box("fascia",-.035,.34,-.035,.07,2.42,.07);
      emit("fascia",[at(x,2.76,z),at(u,3.37,-4.2),at(next[0],2.76,next[1])]);
    });
  }
  const gap=east?5.08:4.99;
  const cut=east?gap:1.25;
  pave(x-1.4,n+edge,x+1.4,z-cut);
  pave(x-1.4,z+cut,x+1.4,-edge);
  pave(l+edge,z-d,east?x-gap:x+1.4,z+d);
  if(east)pave(x+gap,z-d,r-edge,z+d);
  for(const sign of [-1,1]){
    const X=x+sign*1.46,Z=z+sign*(d+.06);
    block(east?"basalt":"fascia",X-.06,n+edge,X+.06,z-cut,.36,.42);
    block(east?"basalt":"fascia",X-.06,z+cut,X+.06,-edge,.36,.42);
    block(east?"basalt":"fascia",l+edge,Z-.06,x-(east?gap:1.4),Z+.06,.36,.42);
    if(east)block("basalt",x+gap,Z-.06,r-edge,Z+.06,.36,.42);
  }
  function round(f:Finish,X:number,Z:number,R:number,S:number,y:number,Y:number,num:number,skip=false){
    for(let i=0;i<num;i++){
      const t=i*2*Math.PI/num,u=(i+1)*2*Math.PI/num;
      if(skip&&Math.min(Math.abs(Math.cos((t+u)/2)),Math.abs(Math.sin((t+u)/2)))<.29)continue;
      const pt=(a:number,r:number,H:number)=>at(X+r*Math.cos(a),H,Z+r*Math.sin(a));
      const verts=[pt(t,R,y),pt(t,S,Y),pt(u,S,Y),pt(u,R,y)];
      face(f,verts,y===Y?verts.map(([a,,b])=>[(a-ox)*c+(b-oz)*s,(b-oz)*c-(a-ox)*s]):undefined);
    }
  }
  if(east){
    round("terracotta",x,z,5.31,2.63,.382,.382,96);
    round("basalt",x,z,5.36,5.36,.36,.42,96,true);
    round("basalt",x,z,5.36,5.22,.42,.42,96,true);
    round("basalt",x,z,5.22,5.22,.42,.36,96,true);
    // Basin, bevelled cap and the three water surfaces.
    for(const [R,S,y,Y] of [[2.65,2.65,.36,.78],[2.65,2.71,.78,.79],[2.71,2.71,.79,.825],
      [2.71,2.69,.825,.84],[2.69,2.28,.84,.84],[2.28,2.28,.84,.44],[2.28,0,.44,.44]])
      round("basalt",x,z,R,S,y,Y,48);
    for(const [R,S,y] of [[2.28,.25,.76],[.82,.14,1.397],[.416,.08,2.03]])round("water",x,z,R,S,y,y,48);

    function crown(X:number,Z:number,Y:number,H:number,R:number,profile:number[],f:Finish="leaf"){
      const step=H/(profile.length-1);
      for(let i=1;i<profile.length;i++)
        round(f,X,Z,R*profile[i-1],R*profile[i],Y+(i-1)*step,Y+i*step,10);
    }
    const egg=[0,.82,1,.93,.66,.32,0],dome=[0,.93,1,.91,.66,.31,0];
    for(const [i,[u,v,H]] of clipped.entries()){
      const X=x+u,Z=z+v;
      round("timber",X,Z,.13,.09,.36,1.93,9);
      if(i===0)block("cypress",X-1.02,Z-.77,X+1.02,Z+.77,1.68,H+.36);
      else crown(X,Z,1.59,H-1.23,i%2?.86:1.12,i%2?egg:dome,i%3?"leaf":"cypress");
    }
    for(const [u,v,H] of umbrellas){
      round("timber",x+u,z+v,.17,.12,.36,H-.5,10);
      crown(x+u,z+v,H-1.6,1.96,2.68,[0,.98,1,.85,.61,.32,0]);
    }
    for(const [u,v,H] of palms)round("timber",x+u,z+v,.17,.12,.36,H,9);
    for(const [u,v,H] of cedars)round("timber",x+u,z+v,.245,.04,.36,H,10);
    for(const side of [-1,1]){
      for(let i=0;i<6;i++){
        const t=side*(6.6+i*3.05);
        for(const offset of [-2.13,2.13]){
          const shrub=(a:number,b:number)=>crown(x+a,z+b,.36,1.16+.12*(i%3),.52,egg,"cypress");
          shrub(offset,t);
          if(Math.abs(t-archX)>1.4)shrub(t,offset);
        }
      }
      for(let j=0;j<3;j++)crown(x+side*(7.26+j*1.2),z+side*3.64,.36,1.08,.46,egg);
    }
    // Rounded clipped arch along the east arm. The open centre spans 3 m.
    for(const side of [-1,1]){
      const Z=z+side*1.88;
      round("timber",x+archX,Z,.135,.12,.36,2.32,9);
      crown(x+archX,Z,.41,1.65,.38,[.75,1,1,1],"cypress");
    }
    const arc=frame(quadPoint(x+archX,z),quadPoint(x+archX,z+1));
    const arch=(i:number,j:number)=>{
      const a=i*Math.PI/20,b=j*Math.PI/5,R=1.88+.38*Math.cos(b);
      return arc.at(R*Math.cos(a),2.06+.82*R*Math.sin(a),.52*Math.sin(b));
    };
    for(let i=0;i<20;i++)for(let j=0;j<10;j++)
      face("cypress",[arch(i,j),arch(i,j+1),arch(i+1,j+1),arch(i+1,j)]);
    for(const [i,[u,v]] of seats.entries()){
      const {dx,dz}=seatFrame(u,v);
      const bench=ground.frame(quadPoint(x+u-dx,z+v-dz),quadPoint(x+u+dx,z+v+dz));
      for(const t of [.16,1.78]){
        bench.box("frame",t,.36,-.28,.065,.46,.58);
        bench.box("frame",t,.79,.24,.065,.66,.07);
      }
      for(let j=0;j<4;j++){
        bench.box("timber",0,.8,-.27+j*.13,2,.064,.115);
        bench.box("timber",0,.95+j*.13,.191,2,.107,.06);
      }
      if(i>=4){
        for(const t of [-.32,2.26])bench.box("teal",t,.36,.23,.065,2.21,.07);
        bench.box("fascia",-.5,2.44,-.86,3,.08,1.62,0,.15);
        bench.box("teal",-.5,2.52,-.86,3,.058,1.62,0,.15);
      }
    }
  }
  function plant(X:number,Z:number,H:number,y=.36){
    const tall=H>3;
    if(tall)round("timber",X,Z,.18,.13,y,y+1.6,8);
    const radius=tall?H*.15:.65;
    for(let j=0;j<4;j++){
      const t=j/4,m=tall?.14:0;
      const width=(i:number)=>radius*(tall?[.58,1,.83,.51,.02]:[.62,.95,1,.8,.04])[i];
      round(j%2?"cypress":"leaf",X,Z,width(j),width(j+1),
        y+H*(m+t*(1-m)),y+H*(m+(t+.25)*(1-m)),10);
    }
  }
  for(const [X,Z,H] of q.plants)plant(X,Z,H);
  if(!east)for(const i of [-1,1]){
    const X=x+i*2.15,Z=z+i*7,A=i*Math.PI/2;
    const dx=Math.cos(A),dz=Math.sin(A);
    const {box}=frame(quadPoint(X-dx,Z-dz),quadPoint(X+dx,Z+dz));
    for(const t of [.19,1.74]){
      box("frame",t,.36,-.27,.07,.46,.58);
      box("frame",t,.8,.24,.07,.59,.07);
    }
    for(let j=0;j<4;j++){
      box("timber",0,.8,-.27+j*.13,2,.063,.115);
      box("timber",0,.92+j*.13,.2,2,.11,.06);
    }
  }
  return frames.parts+ground.parts+extraParts;
}
function buildPavilion(frames:ReturnType<typeof facadeFrames>,face:Face){
  const {x,front,back,half}=stage;
  const F=frames.frame(quadPoint(x,front),quadPoint(x+1,front));
  const {box,at:P}=F;
  const depth=front-back;
  const wood="deodarVerticalWoodMat";
  box("quadPaver",-half,.92,0,2*half,.04,depth);
  for(const sign of [-1,1]){
    const u=sign*3.08;
    for(const d of [.32,depth-.32]){
      box("ochreStoneMat",u-.26,deck-lift,d-.26,.52,2.61,.52);
      box(wood,u-.28,3.46,d-.28,.56,.12,.56);
    }
    box(wood,sign*2.22-.14,deck-lift,depth-.27,.28,2.72,.27);
  }
  // The underside follows the same curved profile as the two arch faces.
  function arch(f:ReturnType<typeof frames.frame>,span:number,rise:number){
    const low=(u:number)=>3.79-rise*(2*u/span-1)**2;
    const count=24;
    for(let i=0;i<count;i++){
      const u=span*i/count,v=span*(i+1)/count;
      const A=f.at(u,low(u),0),B=f.at(v,low(v),0),C=f.at(v,low(v),.21),D=f.at(u,low(u),.21);
      const uv=[[u/2,low(u)/2],[v/2,low(v)/2],[v/2,2.03],[u/2,2.03]];
      face(wood,[A,B,f.at(v,4.06,0),f.at(u,4.06,0)],uv);
      face(wood,[C,D,f.at(u,4.06,.21),f.at(v,4.06,.21)],[uv[1],uv[0],uv[3],uv[2]]);
      face(wood,[A,D,C,B]);
    }
  }
  const edge=(u:number,d:number,v:number,t:number)=>frames.frame(quadPoint(x+u,front-d),quadPoint(x+v,front-t));
  arch(edge(-3.08,.14,3.08,.14),6.16,.62);
  arch(edge(-2.22,depth-.27,2.22,depth-.27),4.44,.48);
  for(const sign of [-1,1])arch(edge(sign*3.08,.32,sign*3.08,depth-.32),depth-.64,.66);
  // A shallow four-plane hip. The back overhang nests under the veranda.
  const corners=[[-4.25,-.85],[4.25,-.85],[4.25,depth+.85],[-4.25,depth+.85]];
  for(let i=0;i<4;i++){
    const [u,d]=corners[i],[v,t]=corners[(i+1)%4];
    const side=edge(u,d,v,t),L=side.length;
    const roof=[P(u,4.26,d),P(v,4.26,t),P(Math.sign(v)*1.1,5.52,depth/2)];
    if(i%2===0)roof.push(P(Math.sign(u)*1.1,5.52,depth/2));
    face("silver",roof,[[0,0],[L/2.4,0],[(L+(i%2?0:2.2))/4.8,1.4],[(L-2.2)/4.8,1.4]]);
    side.box(wood,0,4.04,0,L,.2,.09);
    side.box("fascia",0,4.23,-.025,L,.03,.14);
    const teeth=Math.round(L/.22);
    for(let j=0;j<teeth;j++){
      const a=L*j/teeth,w=L/teeth;
      face(wood,[side.at(a,4.04,0),side.at(a+w*.25,3.97,0),side.at(a+w*.75,3.97,0),side.at(a+w,4.04,0)]);
    }
  }
  box(wood,-4.24,4.03,-.84,8.48,.05,depth+1.68);
  box(wood,-3.26,3.955,.12,6.52,.08,depth-.24);
  face("khatambandCeilingMat",[P(-3,3.95,.25),P(-3,3.95,depth-.25),P(3,3.95,depth-.25),P(3,3.95,.25)],
    [[0,0],[0,2.05],[3,2.05],[3,0]]);
  for(const u of [-3.06,2.98])box(wood,u,3.89,.19,.08,.11,depth-.38);
  for(const d of [.19,depth-.27])box(wood,-3,3.89,d,6,.11,.08);

  function disc(finish:Finish,u:number,d:number,y:number,r:number,h:number){
    for(let i=0;i<12;i++){
      const point=(j:number,Y:number)=>P(u+r*Math.cos(j*Math.PI/6),Y,d+r*Math.sin(j*Math.PI/6));
      face(finish,[P(u,y,d),point(i+1,y),point(i,y)]);
      face(finish,[point(i,y),point(i+1,y),point(i+1,y+h),point(i,y+h)]);
    }
  }
  for(let j=0;j<6;j++)disc("soffitLamp",-3.5+1.4*j,-.43,4.016,.074,.018);
  for(const u of [-2.48,-.91,.91,2.48])for(const d of [.79,3.76])disc("soffitLamp",u,d,3.926,.065,.027);
  for(const [u,d,phase] of [[0,1.32,0],[-1.78,2.98,.52],[1.78,2.98,.97]]){
    disc("fascia",u,d,3.84,.105,.11);
    disc("fascia",u,d,3.59,.025,.26);
    disc("fascia",u,d,3.49,.14,.12);
    for(let j=0;j<3;j++){
      const a=phase+j*2*Math.PI/3;
      edge(u,d,u+Math.cos(a),d+Math.sin(a)).box("fascia",.105,3.54,-.068,.73,.026,.136,0,.023);
    }
  }
}

// One batch per repeated detail, shared by both quadrangles where applicable.
export function courtyardDetails(group:T.Group,palette:BuildingPalette,eastId?:string,westId?:string,roofs:{id:string;points:T.Vector3[];pg:boolean}[]=[]){
  const V=T.Vector3;
  let triangles=0,instances=0;
  function add(mesh:T.Mesh,ids:string[]){
    const count=mesh instanceof T.InstancedMesh?mesh.count:1;
    if(mesh instanceof T.InstancedMesh)instances+=count;
    triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)*count/3;
    mesh.userData.owners=ids;
    mesh.receiveShadow=true;
    mesh.castShadow=mesh.name!=="jet"&&mesh.name!=="tactile";
    group.add(mesh);
  }
  function batch(name:Finish,g:T.BufferGeometry){
    const transforms:T.Matrix4[]=[],ids:string[]=[],colors:T.Color[]=[];
    return {
      put(id:string,matrix:T.Matrix4,tint=0xffffff){
        transforms.push(matrix);ids.push(id);colors.push(new T.Color(tint));
      },
      finish(){
        if(!ids.length){g.dispose();return}
        const mesh=new T.InstancedMesh(g,palette[name],ids.length);
        mesh.name=name;
        transforms.forEach((m,i)=>{
          mesh.setMatrixAt(i,m);
          if(name==="sprigs"||name==="blooms")mesh.setColorAt(i,colors[i]);
        });
        add(mesh,ids);
      }
    };
  }
  const panels=batch("solar",new T.PlaneGeometry(1.05,1.8));
  for(const q of [westQuad,eastQuad]){
    const id=q===eastQuad?eastId:westId;
    if(!id)continue;
    for(const [i,w] of q.wings.entries()){
      if(i===2&&q===eastQuad)continue;
      const [u,v]=w.start,[U,W]=w.end,L=Math.hypot(U-u,W-v);
      const du=(U-u)/L,dv=(W-v)/L;
      const pitch=2.28/(w.depth/2+.46);
      const across=new V(du*c-dv*s,0,du*s+dv*c);
      const up=new V(across.z,pitch,-across.x).normalize();
      const normal=new V().crossVectors(across,up);
      for(const dist of (i===0||q===eastQuad?[1.13,3.04,4.95]:[1.1,3.04]))for(let t=1.35;t<L-1.3;t+=1.1){
        if(w.gate&&Math.abs(t-w.gate)<(i===0?2.32:4.1))continue;
        if(q===westQuad&&i===0&&Math.abs(u+t-stage.x)<5)continue;
        const center=new V(...at(u+du*t+dv*dist,5.12+lift+(dist+.46)*pitch+.055,v+dv*t-du*dist));
        panels.put(id,new T.Matrix4().makeBasis(across,up,normal).setPosition(center));
      }
    }
  }
  // Outer face of the connector, across the ridge from the inner west bank.
  if(eastId){
    const slope=2.28/8.49;
    const axis=new V(s,0,-c),up=new V(c,slope,s).normalize();
    const normal=new V().crossVectors(axis,up).negate();
    for(const d of [1.25,3.2,5.15])for(let z=-49;z<-5;z+=1.1){
      const center=new V(...at(-16.49+d,5.12+lift+d*slope+.055,z));
      panels.put(eastId,new T.Matrix4().makeBasis(axis.clone().negate(),up,normal).setPosition(center));
    }
  }
  // Fit each rack to a single roof triangle, including the skewed end hip.
  for(const {id,points:[a,b,c,d],pg} of roofs){
    const x=b.clone().sub(a).normalize();
    const lower=b.clone().sub(a).length();
    const normal=x.clone().cross(d.clone().sub(a)).normalize();
    const up=normal.clone().cross(x);
    const height=d.clone().sub(a).dot(up);
    const westFront=!pg&&a.x< -30;
    const rows=pg||westFront?1:Math.min(3,Math.floor((height-.25)/1.88));
    const triangles=[new T.Triangle(a,b,c),new T.Triangle(a,c,d)];
    const down=new V(0,-1,0);
    const project=(p:T.Vector3)=>{
      const ray=new T.Ray(p.clone().addScaledVector(down,-4),down);
      for(const tri of triangles){
        const hit=ray.intersectTriangle(tri.a,tri.b,tri.c,false,new V());
        if(hit)return hit;
      }
    };
    for(let j=0;j<rows;j++)for(let t=.75;t<lower-.65;t+=1.1){
      const h=height-1.14-j*1.88;
      const center=a.clone().addScaledVector(x,t).addScaledVector(up,h);
      if(!pg&&!westFront&&(center.x<4.4||center.x>23.9&&center.x<31.5))continue;
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
        project(center.clone().addScaledVector(x,u*.53).addScaledVector(up,v*.91)));
      const [sw,se,ne,nw]=corners;
      if(!sw||!se||!ne||!nw)continue;
      // Preserve the shared eave spacing across a non-planar hip.
      const right=se.clone().sub(sw).add(ne.clone().sub(nw)).normalize();
      const rise=nw.clone().sub(sw).add(ne.clone().sub(se)).normalize();
      const twist=Math.abs(sw.y+ne.y-se.y-nw.y)/4;
      if(twist>.04)continue;
      center.y=(sw.y+se.y+ne.y+nw.y)/4+.045+twist;
      panels.put(id,new T.Matrix4().makeBasis(right,rise,right.clone().cross(rise).normalize()).setPosition(center));
    }
  }
  panels.finish();
  if(westId)balustrade(westId,batch,add,palette);
  if(eastId)grilles(eastId,batch);
  if(!eastId)return {triangles,instances};
  const steel=batch("slidingGateSteel",new T.BoxGeometry());
  for(const g of gates){
    const half=g.span/2,yaw=-angle-Math.atan2(g.dz,g.dx);
    // All members share the same doorway plane. Roll only tilts links in that plane.
    function bar(x:number,y:number,z:number,w:number,h:number,d:number,roll=0){
      const [X,Z]=gatePoint(g,x,z);
      steel.put(eastId!,new T.Matrix4().compose(new V(X,y,Z),
        new T.Quaternion().setFromEuler(new T.Euler(0,yaw,roll,"YXZ")),new V(w,h,d)));
    }
    function link(x:number,y:number,dx:number,dy:number,z:number){
      bar(x+dx/2,y+dy/2,z,Math.hypot(dx,dy),.014,.009,Math.atan2(dy,dx));
    }
    const header=3.8,base=deck+.018;
    bar(0,deck+.009,0,g.span,.018,.06);
    // Downward-open U channel, then clipped diamonds under the ceiling rail.
    bar(0,header+.052,0,g.span,.012,.078);
    for(const s of [-1,1])bar(0,header+.023,s*.034,g.span,.046,.01);
    bar(0,4.63,0,g.span,.04,.065);
    const height=4.61-header-.058;
    for(const sign of [-1,1])for(let k=-half-height;k<half;k+=.245){
      const a=Math.max(-half,k),b=Math.min(half,k+height*.68);
      if(b-a<.01)continue;
      link(a,header+.058+(sign>0?0:height)+sign*(a-k)/.68,b-a,sign*(b-a)/.68,sign*.006);
    }
    for(const s of [-1,1]){
      const x=(inset:number)=>s*(half-inset);
      const mid=(header+base)/2;
      bar(x(.02),(base+4.61)/2,0,.04,4.61-base,.065);
      bar(x(stack-.019),mid,0,.038,header-base,.065);
      bar(x(stack-.027),deck+1.08,.046,.05,.14,.027);
      const pitch=(stack-.098)/5;
      for(let j=0;j<6;j++){
        const u=x(.05+j*pitch);
        bar(u,mid,0,.018,header-base,.039);
        if(j===5)continue;
        for(const y of [base+.17,mid-.23,header-.63]){
          link(u,y,-s*pitch,.46,.025);
          link(u,y+.46,-s*pitch,-.46,-.025);
        }
      }
    }
  }
  steel.finish();
  const {x,z}=eastQuad;
  const pos=(u:number,y:number,v:number)=>new V(...at(x+u,y,z+v));
  const transform=(center:T.Vector3,w:number,h:number,d:number,yaw=0,tilt=0,roll=0)=>
    new T.Matrix4().compose(center,new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw-angle,roll,"YXZ")),new V(w,h,d));
  const tiles=batch("tactile",new T.PlaneGeometry(.76,.76).rotateX(-Math.PI/2));
  for(const sign of [-1,1])for(let i=0;i<9;i++){
    const t=sign*(6.16+2.3*i);
    tiles.put(eastId,transform(pos(0,.384,t),1,1,1));
    if(i<8)tiles.put(eastId,transform(pos(t,.384,0),1,1,1,Math.PI/2));
  }
  tiles.finish();

  const profile=[[0,.44],[.48,.44],[.48,.69],[.41,.73],[.41,.81],[.32,.85],
    [.29,.91],[.22,1.13],[.26,1.22],[.41,1.25],[.71,1.29],[.88,1.37],[.92,1.4],
    [.92,1.43],[.86,1.44],[.8,1.386],[.65,1.35],[.23,1.33],[.19,1.36],[.16,1.43],
    [.19,1.47],[.19,1.51],[.13,1.56],[.104,1.79],[.16,1.9],[.34,1.94],
    [.46,2.01],[.48,2.055],[.435,2.07],[.38,2.01],[.21,1.985],[.09,1.986],
    [.085,2.1],[.124,2.15],[.12,2.2],[.066,2.26],[.055,2.35],[0,2.35]];
  const lathe=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64);
  const vertices=lathe.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i);
    if((y>.85&&y<1.23)||(y>1.52&&y<1.89)){
      const factor=1+.066*Math.cos(Math.floor(i/profile.length)*Math.PI/2);
      vertices.setX(i,vertices.getX(i)*factor);
      vertices.setZ(i,vertices.getZ(i)*factor);
    }
  }
  lathe.computeVertexNormals();
  const stone=new T.Mesh(lathe,palette.sandstone);
  stone.name="sandstone";stone.position.copy(pos(0,0,0));add(stone,[eastId]);
  const tubes:T.TubeGeometry[]=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const point=(r:number,y:number)=>pos(r*Math.cos(a),y,r*Math.sin(a));
    const path=i%2===0?[point(.015,2.34),point(.21,2.62),point(.35,2.02)]:
      [point(.89,1.43),point(1.19,1.47),point(1.39,.75)];
    tubes.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(path[0],path[1],path[2]),12,.014,5,false));
  }
  const jets=new T.Mesh(mergeGeometries(tubes),palette.jet);
  jets.name="jet";add(jets,[eastId]);tubes.forEach(g=>g.dispose());

  const flowers=batch("blooms",new T.IcosahedronGeometry(1,0));
  const leaves=batch("sprigs",new T.PlaneGeometry(1,1));
  const sprig=(u:number,y:number,v:number,w:number,h:number,a:number,t:number,color:number)=>
    leaves.put(eastId,transform(pos(u,y,v),w,h,1,a,t),color);
  for(const sign of [-1,1])for(const side of [-1,1]){
    const a=Math.atan2(sign,side);
    for(let i=0;i<42;i++){
      const t=a+.38*Math.sin(i*2.4),r=5.47+.44*(i%7)/6;
      const u=Math.cos(t)*r,v=Math.sin(t)*r;
      if(i%2===0)sprig(u,.49,v,.58,.56,i,.65,0x49813b);
      flowers.put(eastId,transform(pos(u,.6+.08*Math.sin(i*7),v),.092,.083,.093,i),
        [0xf46996,0xe03c31,0xffbc31][i%3]);
    }
  }
  flowers.finish();
  for(const [u,v,H] of cedars){
    for(let j=0;j<9;j++){
      const t=j/9,R=H*(.215-.17*t),y=2.1+(H-2.1)*t;
      for(let k=0;k<10;k++){
        const a=k*Math.PI/5+j*2.4+H;
        const r=R*(.56+.09*Math.sin(k*4+j));
        const X=u+Math.sin(a)*r,Z=v+Math.cos(a)*r;
        const tint=[0x264528,0x345932,0x3e6337][(j+k)%3];
        sprig(X,y+.12*Math.cos(k+j),Z,R*1.15,R*1.75,a,1.15,tint);
        sprig(X,y-.15,Z,R*1.24,1.65-t*.5,a,.27,tint);
      }
    }
    for(let j=0;j<4;j++)sprig(u,H-.51,v,1.23,2,j*.82,0,0x345932);
  }
  for(const [u,v,H] of umbrellas)for(let i=0;i<42;i++){
    const a=i*2.4;
    sprig(u+2.41*Math.sin(a),H-1.17+.23*Math.cos(i),v+2.41*Math.cos(a),1.48,2.21,a,.23,0x467335);
  }
  for(const [u,v,H] of palms)for(let i=0;i<18;i++){
    const a=i*2.4;
    sprig(u+.69*Math.sin(a),H+.25*Math.sin(i),v+.69*Math.cos(a),.86,2.44,a,1.54+.58*Math.sin(i),0x608445);
  }
  for(let i=0;i<=24;i++){
    const a=i*Math.PI/24;
    for(const sign of [-1,1])sprig(archX+sign*.44,2.06+1.54*Math.sin(a),1.88*Math.cos(a),.88,.89,Math.PI/2,.1,0x406c32);
  }
  leaves.finish();
  return {triangles,instances};
}
function buildPond(ground:ReturnType<typeof facadeFrames>,emit:Face){
  const {left:L,right:R,north:N,south:S,wall:w}=pond;
  const base=ground.frame(quadPoint(0,0),quadPoint(1,0));
  const l=L+w,r=R-w,n=N+w,s=S-w;
  base.box("basalt",l-.01,-2.23,-s-.01,r-l+.02,.15,s-n+.02);
  // The submerged lining overlaps the lawn cut by 4 mm, hiding the turf edge.
  for(let i=0;i<4;i++){
    const f=ground.frame(pondOpening[i],pondOpening[(i+1)%4]);
    const {length,at:P}=f;
    const extra=i%2===0?w:0;
    f.box("foundationBlockMat",-extra,.36,0,length+2*extra,.57,w);
    const lip=i%2===0?w+.025:-.025;
    f.box("fascia",-lip,.93,-.025,length+2*lip,.04,w+.05);
    f.box("wetConcrete",0,-2.08,0,length,2.44,w);
    emit("wetConcrete",[P(0,-2.08,-.004),P(length,-2.08,-.004),P(length,.36,-.004),P(0,.36,-.004)],
      [[0,0],[length/2.44,0],[length/2.44,1],[0,1]]);
    f.box("basalt",0,.086,-.011,length,.036,.012);
  }
  emit("pondWater",[at(l,.10,s),at(r,.10,s),at(r,.10,n),at(l,.10,n)],[[0,0],[2,0],[2,3],[0,3]]);
}

type BatchFactory=(name:Finish,geometry:T.BufferGeometry)=>{
  put(id:string,matrix:T.Matrix4):void;
  finish():void;
};

function grilles(id:string,batch:BatchFactory){
  const steel=batch("stainless",new T.BoxGeometry());
  const {left,right,north,south,wall}=pond;
  const l=left+wall/2,r=right-wall/2,n=north+wall/2,s=south-wall/2;
  const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-angle);
  function bar(x:number,z:number,y:number,w:number,h:number,d:number){
    steel.put(id,new T.Matrix4().compose(new T.Vector3(...at(x,y,z)),rotation,new T.Vector3(w,h,d)));
  }
  for(const u of [l,r])for(const v of [n,s])bar(u,v,1.425,.044,.91,.044);
  for(const alongX of [true,false]){
    const length=alongX?r-l:s-n,count=Math.round(length/.17);
    for(const edge of alongX?[n,s]:[l,r]){
      const tube=(t:number,y:number,width:number,height:number,depth:number,offset=0)=>
        bar(alongX?l+t:edge+offset,alongX?edge+offset:n+t,y,alongX?width:depth,height,alongX?depth:width);
      for(const y of [.99,1.86])tube(length/2,y,length-.044,.04,.04);
      for(let i=1;i<count;i++)tube(length*i/count,1.425,.028,.83,.028);
      for(const y of [1.18,1.27,1.56,1.65])
        tube(length/2,y,length-.044,.026,.025,(edge===n||edge===l?1:-1)*.026);
    }
  }
  steel.finish();
}

function balustrade(id:string,batch:BatchFactory,add:(m:T.Mesh,ids:string[])=>void,palette:BuildingPalette){
  const turned=(profile:number[][],segments=12)=>new T.LatheGeometry(
    profile.map(([r,y])=>new T.Vector2(r,y)),segments);
  const half=[[.034,0],[.034,.065],[.043,.082],[.029,.104],[.038,.132],
    [.024,.15],[.019,.216],[.04,.315],[.046,.351],[.032,.41]];
  const spindle=turned([...half,...half.slice(0,-1).reverse().map(([r,y])=>[r,.82-y])]);
  const spindles=batch("varnish",spindle);
  const parts:T.BufferGeometry[]=[];
  const post=turned([[.084,0],[.084,.14],[.065,.17],[.065,.72],[.081,.76],[.081,.8],
    [.073,.82],[.073,.94],[.09,.96],[.09,.99],[.052,1.01],[.081,1.04],
    [.098,1.085],[.091,1.13],[.064,1.16],[.035,1.177],[0,1.184]],16);
  const point=(x:number,z:number,y:number)=>new T.Vector3(...at(x,y,z));
  function newel(x:number,z:number,y:number){
    parts.push(post.clone().translate(...at(x,y,z)));
  }
  function run(a:number,b:number,z:number,y:number,endY=y){
    const count=Math.max(2,Math.round(Math.abs(b-a)/.145));
    for(let j=1;j<count;j++){
      const t=j/count;
      spindles.put(id,new T.Matrix4().makeTranslation(...at(a+(b-a)*t,y+(endY-y)*t+.064,z)));
    }
    for(const [h,r] of [[.045,.032],[.916,.056]]){
      const start=point(a,z,y+h),end=point(b,z,endY+h);
      const rail=new T.CylinderGeometry(r,r,start.distanceTo(end),12);
      const dir=end.clone().sub(start).normalize();
      rail.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir));
      parts.push(rail.translate(...start.lerp(end,.5).toArray()));
    }
  }
  const front=stage.front-.32;
  run(stage.x-2.7,stage.x+2.7,front,deck);
  for(const sign of [-1,1]){
    newel(stage.x+sign*2.7,front,deck);
    const side=stage.x+sign*3.08,edge=stage.x+sign*stage.half;
    const z=sideZ+sideHalf,end=edge+sign*(steps-.5)*tread;
    for(const [A,B] of [[stage.back+.58,sideZ-sideHalf],[z,stage.front-.58]]){
      const count=Math.round((B-A)/.14);
      for(let j=0;j<count;j++)spindles.put(id,new T.Matrix4().makeTranslation(...at(side,deck+.064,A+(j+.5)*(B-A)/count)));
      for(const [h,r] of [[.045,.032],[.916,.056]]){
        const rail=new T.CylinderGeometry(r,r,B-A,12).rotateX(Math.PI/2).rotateY(-angle);
        parts.push(rail.translate(...at(side,deck+h,(A+B)/2)));
      }
    }
    run(side,edge,z,deck);
    newel(edge,z,deck);
    newel(end,z,stepTop(steps-1));
    run(edge,end,z,deck,stepTop(steps-1));
  }
  spindles.finish();
  const rails=new T.Mesh(mergeGeometries(parts),palette.varnish);
  rails.name="turned handrails";
  add(rails,[id]);
  post.dispose();parts.forEach(g=>g.dispose());
}
function corridorNetwork(q:ReturnType<typeof plan>,face:Face){
  const F=facadeFrames(face),east=q===eastQuad;
  const {l,r,n,routes}=q;
  const local=(x:number,z:number,u:number,v:number)=>F.frame(quadPoint(x,z),quadPoint(u,v));
  const base=local(0,0,1,0);
  const route=(x:number,z:number)=>routes.some(rect=>inside(rect,x,z));
  // Tile the union once. The same rectangles carve the classroom colliders.
  const cuts=(i:number)=>Array.from(new Set(routes.flatMap(p=>[p[i],p[i+2]])
    .concat(i?[0,.45,n,...thresholds.flatMap(t=>[t.begin,t.end])]:[l,r]))).sort((a,b)=>a-b);
  const xs=cuts(0),zs=cuts(1);
  function ceiling(x:number,z:number){
    if(z>=0&&z<=3.5||east&&x>=-width&&x<=0&&z>=-27)return lowCeiling;
    const distance=Math.max(0,l-x,x-r,n-z,z);
    const slope=Math.min(1,distance/width);
    return deck+3.21+slope*(east&&z>0?.09:.53);
  }
  function top(x:number,z:number){
    const t=east&&thresholds.find(t=>Math.abs(x-t.x)<=(t.x===hubX?3.401:1.601)&&z>=t.begin);
    return t?deck+(t.y-deck)*Math.min(1,(z-t.begin)/(t.end-t.begin)):deck;
  }
  for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){
    const a=xs[i-1],b=xs[i],d=zs[j-1],e=zs[j],x=(a+b)/2,z=(d+e)/2;
    if(!route(x,z))continue;
    const points=[[a,e],[b,e],[b,d],[a,d]];
    const ramp=east&&thresholds.find(t=>Math.abs(x-t.x)<(t.x===hubX?3.41:1.61)&&z>=t.begin);
    const floor=(X:number,Z:number)=>ramp?top(X,Z):deck;
    const marble=z>=0&&z<3.5||east&&(inside(hub,x,z)||inside(foyer,x,z)||x>=-width&&x<=0&&z>=-27);
    const finish=marble?"whiteMarbleCorridorMat":"corridorTileMat";
    if(!ramp||z<ramp.end){
      const end=ramp?Math.min(e,ramp.end):e;
      const ring=[[a,end],[b,end],[b,d],[a,d]];
      face(finish,ring.map(([u,v])=>at(u,floor(u,v),v)),ring);
      base.box("foundationBlockMat",a,.3,-end,b-a,Math.min(floor(a,end),floor(a,d))-.305,end-d);
    }else{
      // Continue under the door leaves just below the exterior stone landing.
      base.box(finish,a,.3,-e,b-a,ramp.y-.302,e-d);
    }
    const tall=east&&inside(foyer,x,z);
    const soffit=(u:number,v:number)=>{
      if(tall)return highCeiling;
      // Bevel only the lip behind the low courtyard fascia.
      if(marble&&v===0&&(u<hub[0]||u>hub[2]))return 4.49;
      return marble?lowCeiling:ceiling(u,v);
    };
    const uv=points.map(([u,v])=>[u/4,v/4]);
    face(tall?"foyerWoodPanelMat":"corridorTimberCeilingMat",points.map(([u,v])=>at(u,soffit(u,v),v)).reverse(),uv.reverse());
  }
  // Build only the room faces exposed to a corridor. Merge adjoining runs
  // before spacing windows so intersections do not produce narrow bays.
  const sides=new Map<string,{z:number;axis:number;sign:number;runs:number[][]}>();
  function side(axis:number,z:number,sign:number,a:number,b:number){
    const values=[a,...(axis?zs:xs).filter(t=>t>a&&t<b),b];
    for(let i=1;i<values.length;i++){
      const A=values[i-1],B=values[i],mid=(A+B)/2,test=z+sign*.01;
      if(!route(axis?test:mid,axis?mid:test))continue;
      const key=[axis,z,sign].join();
      const item=sides.get(key)??{z,axis,sign,runs:[]};
      item.runs.push([A,B]);sides.set(key,item);
    }
  }
  // Green rubble facing below the Library court windows, clear of the gate.
  if(!east){
    base.box("greenStoneStripMat",-85,.34,-10.85,30.2,.86,.06);
    base.box("fascia",-85,1.2,-10.87,30.2,.055,.09);
  }
  for(const [a,b,c,d] of q.rooms){
    base.box("foundationBlockMat",a,0,-d,c-a,deck,d-b);
    side(0,b,-1,a,c);side(0,d,1,a,c);side(1,a,-1,b,d);side(1,c,1,b,d);
  }
  for(const {axis,z,sign,runs} of sides.values()){
    const spans:number[][]=[];
    for(const [a,b] of runs.sort((p,q)=>p[0]-q[0])){
      const last=spans.at(-1);
      if(last&&Math.abs(last[1]-a)<.001)last[1]=b;
      else spans.push([a,b]);
    }
    // Reserve solid jambs for the retracted gates, and a blank notice bay.
    const blanks:number[][]=[];
    if(east){
      if(axis&&Math.abs(z+width)<.001)blanks.push([-2.08,0]);
      if(!axis&&z===0)blanks.push([-9.92,-width]);
      if(!axis&&z===3.5)blanks.push([-9.92,-7.9],[0,2.26]);
    }
    for(const [start,end] of spans){
      const cuts=[start,...blanks.flat().filter(t=>t>start&&t<end).sort((a,b)=>a-b),end];
      for(let j=1;j<cuts.length;j++){
        const a=cuts[j-1],b=cuts[j];
        if(east&&!axis&&z===foyer[3])continue;
        if(east&&axis&&a>=foyer[3]&&Math.abs(Math.abs(z-hubX)-1.6)<.001){
          base.box("foyerWoodPanelMat",z<hubX?z-.06:z,.89,-b,.06,3.79,b-a);
          continue;
        }
        if(east&&axis&&(z===hub[0]||z===hub[2])&&a>=3.5)continue;
        const f=axis?local(z,sign<0?a:b,z,sign<0?b:a):local(sign>0?a:b,z,sign>0?b:a,z);
        const L=b-a,qty=Math.max(1,Math.round(L/3.4)),w=L/qty;
        f.box("plaster",0,deck,0,L,3.79,.15);
        if(blanks.some(([lo,hi])=>a>=lo&&b<=hi)){
          f.box("brownMarbleDadoMat",0,deck,-.038,L,1.1,.04);
          continue;
        }
        for(let i=0;i<qty;i++){
          const u=i*w,m=u+w/2,door=w>1.65&&(i%4===1||qty===1);
          if(door){
            const half=.69;
            for(const t of [u,m+half])f.box("brownMarbleDadoMat",t,deck,-.038,w/2-half,1.1,.04);
            f.box("frame",m-half,deck,-.05,1.38,2.48,.06);
            for(const t of [m-.62,m+.01])f.panel("timber",t,deck,-.055,.61,2.4);
            f.box("stone",m-.09,deck+1,-.1,.055,.18,.05);
          }else{
            f.box("brownMarbleDadoMat",u,deck,-.038,w,1.1,.04);
            if(w>1.15){
              const W=Math.min(2.35,w-.38);
              f.box("fascia",m-W/2-.075,deck+1.10,-.074,W+.15,1.87,.08);
              f.panel("corridorWindowMat",m-W/2,deck+1.155,-.078,W,1.75);
            }
          }
        }
      }
    }
  }
  function tube(a:XYZ,b:XYZ,radius:number){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A).normalize();
    const u=new T.Vector3(0,0,1);
    if(Math.abs(u.dot(v))>.95)u.set(1,0,0);
    u.cross(v).normalize().multiplyScalar(radius);
    const ring=(i:number)=>u.clone().applyAxisAngle(v,i*Math.PI/4);
    for(let j=0;j<8;j++){
      const U=ring(j),V=ring(j+1);
      face("verandaRail",[A.clone().add(U),A.clone().add(V),B.clone().add(V),B.clone().add(U)].map(p=>p.toArray() as XYZ));
    }
  }
  for(const bay of q.bays){
    const f=F.frame(bay.a,bay.b);
    for(const [i,t] of bay.posts.entries()){
      if(!(t===f.length)){
        f.box("brownMarbleDadoMat",t-.21,deck,-.21,.42,1.1,.42);
        f.box("plaster",t-.21,deck+1.1,-.21,.42,2.29,.42);
      }
      if(!i)continue;
      const A=bay.posts[i-1]+.21,B=t-.21;
      f.box("verandaCurb",A,deck,-.075,B-A,.14,.15);
      for(const h of [.57,1.02])tube(f.at(A,deck+h,0),f.at(B,deck+h,0),.032);
      for(let j=1;j<=3;j++){
        const U=A+(B-A)*j/4;
        tube(f.at(U,deck+.14,0),f.at(U,deck+(j===2?1.02:.57),0),.024);
      }
    }
  }
  for(const [i,w] of q.wings.entries()){
    const f=local(w.start[0],w.start[1],w.end[0],w.end[1]);
    if(i!==2)for(const d of [.43,2.74])f.box("ochreStripe",0,deck+.002,d,f.length,.003,.083);
    for(let t=2;t<f.length;t+=5.6){
      if(i!==2)f.box("ochreStripe",t,deck+.002,.52,.11,.003,2.2);
      const y=i===2?lowCeiling-.02:4.68;
      for(let k=0;k<12;k++){
        const pt=(j:number)=>f.at(t+.099*Math.cos(j*Math.PI/6),y,1.57+.099*Math.sin(j*Math.PI/6));
        face("soffitLamp",[f.at(t,y,1.57),pt(k+1),pt(k)]);
      }
    }
    if(w.gate){
      const g=w.gate;
      face("fascia",[f.at(g-2.66,5.89,-.79),f.at(g+2.66,5.89,-.79),f.at(g,8.08,-.79)]);
      face("shadow",[f.at(g-1.27,6.15,-.81),f.at(g+1.27,6.15,-.81),f.at(g,7.24,-.81)]);
      for(let j=0;j<5;j++)f.box("slate",g-1.12+j*.2,6.23+j*.175,-.86,2.24-j*.4,.054,.06);
    }
  }

  function sign(X:number,Z:number,acrossX:boolean,index:number){
    const f=local(X,Z,X+Number(acrossX),Z+Number(!acrossX));
    const u=index%3/3,v=1-Math.floor(index/3)/2;
    const uv=[[u+.003,v-.494],[u+.33,v-.494],[u+.33,v-.006],[u+.003,v-.006]];
    const W=index===1?1.85:1.44;
    for(const t of [-.48,.48])f.box("frame",t,deck+3,-.014,.023,.38,.028);
    f.box("frame",-W/2,deck+2.45,-.027,W,.58,.054);
    f.panel("directions",-W/2,deck+2.45,-.029,W,.58,uv);
    face("directions",[f.at(W/2,deck+2.45,.029),f.at(-W/2,deck+2.45,.029),
      f.at(-W/2,deck+3.03,.029),f.at(W/2,deck+3.03,.029)],uv);
  }
  if(east){
    sign(8,1.6,false,0);sign(37,1.6,false,2);sign(50,-30,true,3);
    sign(-1.6,-6,true,4);sign(-11,-27,false,5);
    // A single full-width opening below the south-facing clock wall.
    const front=local(hubX,split,hubX+1,split);
    front.box("foyerWoodPanelMat",-3.4,lowCeiling,0,6.8,highCeiling-lowCeiling,.12);
    function gallery(f:ReturnType<typeof local>,a:number,length:number){
      f.box("timber",a,4.72,-.065,length,.56,.07);
      f.panel("legacyPortraitsMat",a,4.75,-.069,length,.50);
      for(const h of [4.72,5.25])f.box("timber",a,h,-.081,length,.03,.021);
    }
    gallery(front,-3.4,6.8);
    front.box("deodarVerticalWoodMat",-1.13,5.32,-.09,2.26,1.66,.1);
    front.panel("clockJaaliPanelMat",-1.08,5.35,-.094,2.16,1.60);
    for(const side of [-1,1]){
      const x=hubX+side*3.4;
      for(const [a,b,h] of [[3.5,split,lowCeiling],[split,foyer[3],highCeiling]]){
        const wall=local(x,side>0?a:b,x,side>0?b:a);
        if(a===split){
          wall.box("foyerWoodPanelMat",0,.85,0,b-a,h-.85,.15);
          gallery(wall,side>0?.069:0,b-a-.069);
          for(const y of [1.36,2.09,7.49])wall.box("timber",0,y,-.03,b-a,.065,.04);
        }else{
          wall.box("plaster",0,.85,0,b-a,h-.85,.15);
          wall.box("brownMarbleDadoMat",0,.89,-.025,b-a,deck+1.1-.89,.03);
        }
      }
      for(const v of [13.5,16.9])base.box("soffitLamp",hubX+side*1.69-.3,highCeiling-.08,-v-.36,.6,.08,.72);
    }
    // Close the returns against the entrance screen, above the door opening.
    const entry=local(hubX,foyer[3],hubX-1,foyer[3]);
    entry.box("foyerWoodPanelMat",-3.4,4.68,0,6.8,highCeiling-4.68,.06);
    for(const a of [-3.4,1.6])entry.box("foyerWoodPanelMat",a,.89,0,1.8,3.79,.06);
    // Screen the closed central bay without disturbing the open right-hand arm.
    const notice=local(hubX,0,hubX+1,0);
    notice.box("frame",-.94,2.49,-.105,1.88,1.03,.11);
    notice.panel("shadow",-.90,2.53,-.11,1.80,.95);
    // Narrow backing piers on the lawn side keep the lattice off the veranda rails.
    for(const pier of [local(0,0,2.24,0),local(0,-2.1,0,0)]){
      pier.box("plaster",0,deck,0,pier.length,3.39,.09);
      pier.box("brownMarbleDadoMat",0,deck,-.02,pier.length,1.10,.025);
    }
    for(let i=1;i<4;i++){
      base.box("foyerWoodPanelMat",hub[0]+i*1.7-.04,highCeiling-.09,-foyer[3],.08,.09,foyer[3]-split);
      base.box("foyerWoodPanelMat",hub[0],highCeiling-.085,-split-i*1.7,6.8,.085,.08);
    }
    // Local X follows the west wall toward the north. Negative depth faces the room.
    const cabinet=local(shelf[0],shelf[3],shelf[0],shelf[1]);
    const W=cabinet.length;
    cabinet.box("foyerWoodPanelMat",0,2.15,-.068,W,2.10,.07);
    for(const t of [0,W/3,2*W/3,W-.055])
      cabinet.box("foyerWoodPanelMat",t,2.15,-.46,.055,2.10,.4);
    for(let row=0;row<=4;row++){
      const y=2.15+.51*row;
      cabinet.box("foyerWoodPanelMat",0,y,-.46,W,.055,.41);
      cabinet.box("timber",0,y,-.48,W,.056,.02);
    }
    cabinet.panel("displayGlass",.04,2.2,-.472,W-.08,2);
    // One merged material for the cups, books and shields.
    let swatch=0;
    const items=facadeFrames((_,points)=>face("memorabilia",points,points.map(()=>[(swatch+.5)/8,.5])))
      .frame(quadPoint(shelf[0],shelf[3]),quadPoint(shelf[0],shelf[1]));
    function trophy(x:number,y:number,color:number){
      swatch=7;items.box("memorabilia",x-.095,y,-.35,.19,.055,.19);
      swatch=color;
      const profile=[[.055,.066],[.09,.025],[.17,.021],[.21,.078],[.365,.126],[.38,.135],[.38,.118],[.27,.076]];
      for(let k=0;k<10;k++){
        const ring=(j:number,i:number)=>{
          const [h,r]=profile[j],a=i*Math.PI/5;
          return items.at(x+r*Math.cos(a),y+h,-.25+r*Math.sin(a));
        };
        for(let j=1;j<profile.length;j++){
          const points=[ring(j-1,k),ring(j-1,k+1),ring(j,k+1),ring(j,k)];
          face("memorabilia",points,points.map(()=>[(color+.5)/8,.5]));
        }
      }
    }
    for(let row=0;row<4;row++){
      const y=2.205+row*.51;
      for(let col=0;col<3;col++){
        const x=(col+.5)*W/3;
        if((row+col)%3===0){
          for(let i=0;i<8;i++){
            const u=x-.36+i*.083;
            swatch=3+(i+row)%3;
            items.box("memorabilia",u,y,-.385,.078,.27+.035*(i%4),.235);
            swatch=6;items.box("memorabilia",u+.005,y+.16,-.388,.068,.018,.005);
          }
        }else if((row+col)%3===1){
          trophy(x-.2,y,0);trophy(x+.2,y,1);
        }else{
          swatch=2;items.box("memorabilia",x-.21,y,-.34,.42,.04,.18);
          items.box("memorabilia",x-.17,y+.04,-.27,.34,.36,.05);
          const points=[[-.13,.35],[.13,.35],[.1,.18],[0,.09],[-.1,.18]];
          swatch=0;
          for(let i=0;i<5;i++){
            const p=(k:number)=>items.at(x+points[k][0],y+points[k][1],-.276);
            face("memorabilia",[p((i+1)%5),p(i),items.at(x,y+.24,-.276)],[[.0625,.5],[.0625,.5],[.0625,.5]]);
          }
        }
      }
    }
  }else sign(-59,-40.6,false,1);
  return F.parts;
}
