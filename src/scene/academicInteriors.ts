import * as T from "three";
import type {BuildingEntry,Corner} from "../types/mapData";
import type {BuildingPalette,Finish} from "./buildingMaterials";

type P=[number,number,number]; // local right, up, away from field
const V=T.Vector3;
export function orientedFootprint(entry:BuildingEntry){
  const points=entry.footprint.map(([x,z])=>new V(x,0,z));
  const center=points.reduce((sum,p)=>sum.add(p),new V()).multiplyScalar(.25);
  const toward=new V(10,0,40).sub(center).normalize();
  const edges=points.map((p,i)=>{
    const end=points[(i+1)%4];
    return {i,length:p.distanceTo(end),score:p.clone().lerp(end,.5).sub(center).normalize().dot(toward)};
  });
  const axis=edges[0].length+edges[2].length>edges[1].length+edges[3].length?0:1;
  const i=edges[axis].score>edges[axis+2].score?axis:axis+2;
  const right=points[(i+1)%4].clone().sub(points[i]).normalize();
  const sign=new V(-right.z,0,right.x).dot(toward)>0?1:-1;
  const corners=[0,1,2,3].map(n=>points[(i+(sign===1?n:1-n)+4)%4]);
  const [a,b,c,d]=corners;
  const length=a.distanceTo(b),depth=(a.distanceTo(d)+b.distanceTo(c))/2;
  const yaw=Math.atan2(a.z-b.z,b.x-a.x);
  // Bilinear correction keeps both rear corners on the surveyed quadrilateral.
  function world([x,y,z]:P){
    const u=x/length,v=z/depth;
    return a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),v).setY(.30+y);
  }
  return {centerX:center.x,centerZ:center.z,length,depth,yaw,world};
}


const presets=["east_rcc_skeleton","east_cream_two_tier","south_grey_modern","south_cream_dormer","south_west_h_roof"];
type Rect=[number,number,number,number];
type Block=(material:Finish,x:number,y:number,z:number,w:number,h:number,d:number,rise?:number)=>void;
type Detail=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,rise?:number,light?:boolean)=>void;
type Wall={footprint:Corner[],minY:number,maxY:number};
const datum=1.82,storey=3.4,run=2.7;
export function academicPlan(entry:BuildingEntry){
  const id=presets.indexOf(entry.facadePreset??"")+1;
  if(!id||entry.renderMode!=="pbr"||entry.footprint.length!==4)return null;
  const basis=orientedFootprint(entry),{length:L,depth:D,world}=basis;
  const project=(x:number,z:number):Corner=>{const p=world([x,0,z]);return [p.x,p.z]};
  const origin=project(0,0),end=project(L,0),back=project(0,D),far=project(L,D);
  // Invert the same bilinear survey transform used by the facade, including skew.
  const ax=(end[0]-origin[0])/L,az=(end[1]-origin[1])/L;
  const bx=(back[0]-origin[0])/D,bz=(back[1]-origin[1])/D;
  const cx=(far[0]-end[0]-back[0]+origin[0])/(L*D),cz=(far[1]-end[1]-back[1]+origin[1])/(L*D);
  function local(X:number,Z:number){
    let x=0,z=0;
    for(let i=0;i<4;i++){
      const u=X-origin[0]-x*ax-z*bx-x*z*cx,v=Z-origin[1]-x*az-z*bz-x*z*cz;
      const a=ax+z*cx,b=bx+x*cx,c=az+z*cz,d=bz+x*cz,det=a*d-b*c;
      x+=(u*d-v*b)/det;z+=(v*a-u*c)/det;
    }
    return [x,z];
  }
  const rcc=id===1,H=id===5,levels=rcc?4:3;
  const entryX=L*(id===4?.476:id===3?.482:.5);
  const front=rcc?-.65:H?D*.22:0;
  const door=front+(id===2?2.46:H?.72:id===4?2.15:0);
  const lip=rcc?-.65:H?2.4:id===4?1:id===2?.6:0;
  const start=H?6.7:5.8,turn=start+run,stop=turn+1.85;
  const cores=id===3||id===4?[2.48,L-2.48]:[L/2];
  const balconyWidth=L*.278-2.08;
  const wings:Rect[]=H?[[0,0,L/3,D],[L/3,front,2*L/3,D-front],[2*L/3,0,L,D]]:
    rcc?[[0,.55,L/3,D],[L/3,front,L*2/3,D],[L*2/3,.12,L,D]]:[[0,0,L,D]];
  const walls:Wall[]=[];
  function barrier(x:number,z:number,w:number,d:number,minY=-10,maxY=50){
    walls.push({footprint:[project(x,z),project(x+w,z),project(x+w,z+d),project(x,z+d)],minY,maxY});
  }
  const inRange=(n:number,a:number,b:number)=>n>=a-1e-6&&n<=b+1e-6;
  function elevation(X:number,Z:number,foot?:number){
    if(Math.abs(X-basis.centerX)>L+D||Math.abs(Z-basis.centerZ)>L+D)return 0;
    const [x,z]=local(X,Z);
    const limit=foot===undefined?datum+.001:foot+.600001;
    if(id===3&&inRange(x,L+4.04,L+6.2)&&inRange(z,-2.4,6.15))return .30;
    if(id===3&&x>L&&x<=L+4.04&&Math.abs(z-4.48)<=1.30){
      const y=.3+.19*Math.min(8,1+Math.floor((L+4.04-x)/.28));
      return y<=limit?y:0;
    }
    // The upper balcony and the entrance steps share a horizontal footprint.
    if(limit<datum+storey&&Math.abs(x-entryX)<=1.45&&z>=lip-4.04&&z<=Math.max(lip,front)){
      const y=.30+.19*Math.min(8,1+Math.floor((z-lip+4.04)/.28));
      return y<=limit?y:0;
    }
    if(id===4&&z<0&&z>=-.75&&Math.abs(x-entryX)<=balconyWidth/2){
      return limit>=datum+6.8?datum+6.8:limit>=datum+3.4?datum+3.4:0;
    }
    if(!wings.some(([a,b,c,d])=>inRange(x,a,c)&&inRange(z,b,d)))return 0;
    const core=cores.find(u=>Math.abs(x-u)<=1.65);
    if(core!==undefined&&z>start&&z<=stop){
      const t=Math.min(1,(z-start)/run);
      const rise=storey*.5*(x<core?t:2-t);
      for(let i=levels-2;i>=0;i--){
        const y=datum+i*storey+rise;
        if(y<=limit)return y;
      }
      return datum<=limit?datum:0;
    }
    for(let i=levels-1;i>=0;i--)if(datum+i*storey<=limit)return datum+i*storey;
    return 0;
  }

  // Coordinates below are relative to the finished ground floor.
  type Classroom={seats:T.Vector3[],teacher:T.Vector3,door:T.Vector3};
  function build(box:Block,part:Detail,rooms?:Classroom[]){
    const dark=0x263438,wood=0x88542e,stone=0xbdbbb5;
    const slab=rcc?"rcc":"corridorTileMat";
    for(const [a,b,c,d] of wings){
      box("foundationBlockMat",a,-datum,b,c-a,datum-.06,d-b);
      box("fascia",a,-.075,d-.005,c-a,.06,.05);
      box(slab,a,-.06,b,c-a,.06,d-b);
      for(let x=a+1;x<c-1;x+=3.5)if(Math.abs(x-entryX)>2)
        box("shadow",x,-.62,b-.014,.68,.18,.02);
      box("fascia",a,-.075,b-.045,c-a,.06,.05);
    }
    for(const x of [-.045,L-.005])box("fascia",x,-.075,wings[x<0?0:wings.length-1][1],.05,.06,D-wings[x<0?0:wings.length-1][1]);
    const half=1.45;
    box("foundationBlockMat",entryX-half,-1.82,lip-1.8,2*half,1.81,1.8+Math.max(0,front-lip));
    box("rcc",entryX-half,-.05,lip-1.8,2*half,.05,1.8+front-lip);
    for(let i=0;i<8;i++){
      const y=-1.52+.19*(i+1),z=lip-4.04+.28*i;
      part(stone,entryX-half,-1.82,z,half*2,y+1.82,.28);
      for(const side of [-1,1]){
        const x=entryX+side*half;
        part(0x999993,x-.085,-1.82,z,.17,y+2.02,.28);
        part(dark,x-.023,y+.2,z+.12,.046,.74,.046);
      }
    }
    for(const side of [-1,1]){
      const x=entryX+side*half;
      part(dark,x-.03,-.48,lip-4.04,.06,.06,2.24,1.52);
      const landingEnd=Math.max(front,lip);
      part(dark,x-.03,1.04,lip-1.8,.06,.06,1.8+landingEnd-lip);
      for(const z of [lip-1.8,landingEnd-.06])part(dark,x-.025,0,z,.05,1.05,.05);
      barrier(x-.09,lip-4.04,.18,4.04+landingEnd-lip,-2,3);
      if(!rcc){
        const hinge=entryX+side*1.08;
        part(wood,hinge-.045,0,door,.09,2.42,1.07);
        barrier(hinge-.065,door,.13,1.07,datum,datum+2.42);
        part(0xc99c50,entryX+side*.99-.04,1,door+.88,.08,.18,.045);
      }
    }
    function frontWall(a:number,b:number,z:number,opening:number,low:number,high:number){
      if(!opening){barrier(a,z,b-a,.28,low,high);return}
      const l=entryX-opening/2,r=l+opening;
      barrier(a,z,l-a,.28,low,high);barrier(r,z,b-r,.28,low,high);
    }
    barrier(0,0,.29,D);
    if(id===3){
      // The bronze return has a second entry aligned to the west stair core.
      barrier(L-.29,0,.29,3.4);barrier(L-.29,5.56,.29,D-5.56);
      barrier(L-.29,3.4,.29,2.16,datum+2.5);
      box("rcc",L+4.04,-datum,-2.4,2.16,.298,8.55);
      box("foundationBlockMat",L,-datum,3.18,1.8,datum,2.6);
      for(let k=0;k<8;k++){
        const h=datum-.19*k;
        part(stone,L+1.8+.28*k,-datum,3.18,.28,h,2.6);
      }
      for(const z of [3.18,5.78]){
        barrier(L,z-.06,4.04,.12,-2,3);
        box("rcc",L,-datum,z-.06,1.8,datum+.16,.12);
        box("frame",L,1,z-.03,1.8,.055,.06);
        for(let k=0;k<8;k++){
          const x=L+1.8+k*.28;
          part(stone,x,-datum,z-.065,.28,datum+.16-.19*k,.13);
          part(dark,x,.16-.19*k,z-.025,.05,.88,.05);
        }
        for(const x of [L,L+.9])part(dark,x,.16,z-.025,.05,.88,.05);
        box("frame",L+1.8,1,z-.03,2.24,.055,.06,-1.52);
        part(wood,L-1.04,0,z<4?3.4:5.48,1.04,2.42,.08);
        barrier(L-1.04,z<4?3.4:5.48,1.04,.08,datum,datum+2.42);
      }
    }else barrier(L-.29,0,.29,D);
    if(H){
      for(const x of [L/3,2*L/3-.18]){
        barrier(x,0,.18,front);barrier(x,D-front,.18,front);
      }
    }
    for(const [a,b,c,d] of wings){
      barrier(a,d-.23,c-a,.23);
      if(entryX<a||entryX>c)frontWall(a,c,b,0,-10,50);
      else{
        frontWall(a,c,b,2.08,-10,datum+2.7);
        frontWall(a,c,b,id===4?balconyWidth:0,datum+2.7,50);
      }
    }
    if(rcc){
      for(let i=0;i<=9;i++){
        const x=i*(L-.42)/9;
        const zs=[.55,-.65,.12];
        for(const z of new Set([zs[Math.max(0,Math.floor((i-1)/3))],zs[Math.min(2,Math.floor(i/3))],D*.33,D*.66,D-.42])){
          box("rcc",x,0,z,.42,16.24,.42);barrier(x,z,.42,.42);
          if(z<1||z>D-1||!i||i===9)for(const dx of [.07,.35])for(const dz of [.07,.35])
            part(dark,x+dx,16.24,z+dz,.023,.56,.023);
        }
      }
      for(const x of [L/3,2*L/3]){
        barrier(x-.1,front,.2,1.2);
        for(let i=0;i<levels;i++)box("rcc",x-.1,i*storey,front,.2,.95,1.2);
      }
    }

    // Slabs are partitioned around the shafts. Never cap a flight with a floor.
    function floor(y:number,holes:boolean){
      for(const [a,b,c,d] of wings){
        let edge=a;
        if(holes)for(const u of cores){
          if(u<a||u>c)continue;
          box(slab,edge,y-.2,b,u-1.65-edge,.2,d-b);
          if(rcc && y===16){
            // Separate lift opening in the roof bay ahead of the stairwell.
            const z=start-3.2;
            box(slab,u-1.65,y-.2,b,3.3,.2,z-b);
            for(const x of [u-1.65,u+1]){
              box(slab,x,y-.2,z,.65,.2,2);
            }
            box(slab,u-1.65,y-.2,z+2,3.3,.2,1.2);
            for(const x of [u-1.1,u+1])box(slab,x,y,z-.1,.1,.24,2.2);
            for(const v of [z-.1,z+2])box(slab,u-1,y,v,2,.24,.1);
          }else box(slab,u-1.65,y-.2,b,3.3,.2,start-b);
          box(slab,u-1.65,y-.2,stop,3.3,.2,d-stop);
          edge=u+1.65;
        }
        box(slab,edge,y-.2,b,c-edge,.2,d-b);
      }
    }
    function guard(a:number,b:number,w:number,d:number,y:number){
      for(const h of [.46,1.04])part(dark,a,y+h,b,w,.055,d);
      for(let i=0;i<=4;i++)part(dark,a+(w-.05)*i/4,y,b+(d-.05)*i/4,.05,1.05,.05);
      barrier(a,b,w,d,datum+y,datum+y+1.1);
    }
    for(const u of cores){
      for(const x of [u-1.74,u+1.65])barrier(x,start,.09,stop-start);
      barrier(u-1.74,stop,3.48,.1);
      barrier(u-.045,start,.09,run);
      guard(u, start-.03,1.65,.055,0);
      guard(u-1.65,start-.03,1.65,.055,(levels-1)*storey);
      for(let i=0;i<levels-1;i++){
        const y=i*storey;
        box("rcc",u-1.65,y+1.52,turn,3.3,.18,stop-turn);
        guard(u-1.65,stop-.055,3.3,.055,y+1.7);
        for(const side of [-1,1]){
          const x=side<0?u-1.65:u;
          const y0=y+(side<0?0:storey),rise=-side*1.7;
          for(let k=0;k<9;k++){
            const top=y0+rise*(k+(side<0?1:0))/9;
            part(rcc?0x8c8a84:stone,x,top-.245,start+k*.3,1.65,.245,.3);
          }
          for(const offset of [.045,1.55]){
            const X=x+offset;
            part(dark,X,y0+1.04,start,.05,.05,run,rise);
            for(let k=0;k<=6;k++)part(dark,X,y0+1.7*(-side)*k/6,start+k*run/6,.045,1.05,.045);
          }
          part(dark,u+side*1.61,y+2.74,turn,.05,.05,stop-turn);
        }
      }
      // Full-height side screens along the exposed shaft edges.
      for(const X of [u-1.74,u+1.65]){
        for(let k=0;k<=12;k++)part(dark,X,0,start+k*(stop-start)/12,.045,(levels-1)*storey+1,.045);
        for(let i=0;i<levels;i++)part(dark,X,i*storey+1,start,.06,.05,stop-start);
      }
      for(let i=0;i<levels;i++)guard(u-1.65,stop,3.3,.06,i*storey);
    }
    for(let i=0;i<levels;i++){
      const y=i*storey;
      if(i)floor(y,true);
      if(rcc){
        for(const [a,b,c] of wings){
          if(!i&&entryX>a&&entryX<c){
            box("rcc",a,y,b,entryX-a-half,.95,.24);
            box("rcc",entryX+half,y,b,c-entryX-half,.95,.24);
          }else box("rcc",a,y,b,c-a,.95,.24);
          box("rcc",a,y+2.92,b,c-a,.28,.39);
        }
        for(const x of [0,L-.23])box("rcc",x,y,.18,.23,.95,D-.18);
        box("rcc",0,y,D-.23,L,.95,.23);
        continue;
      }
      if(id===4&&i>0){
        const x=entryX-balconyWidth/2;
        box("fascia",x,y-.16,-.75,balconyWidth,.16,.75);
        guard(x,-.72,balconyWidth,.065,y);
        for(const a of [x,x+balconyWidth-.055])guard(a,-.72,.055,.75,y);
      }
      for(let x=2;x<L;x+=4.5)part(0xfff8e8,x-.66,y+3.15,H?4.44:3.5,1.32,.05,.19,0,true);
      const ranges=H||id===2?[[.35,L/2-1.78],[L/2+1.78,L-.35]]:[[4.27,L-4.27]];
      for(const [a,b] of ranges){
        const count=H||id===2?2:id===3?4:3,w=(b-a)/count;
        const z=H?start+.45:start,depth=D-z-.26;
        function partition(x:number,v:number,w:number,d:number){
          box("cream",x,y,v,w,3.2,d);
          part(0xb6ad96,x-.007,y,v-.007,w+.014,1,d+.014);
          barrier(x,v,w,d,datum+y,datum+y+3.2);
        }
        for(let j=0;j<count;j++){
          const x=a+j*w;
          partition(x,z,.13,depth);
          if(j===count-1)partition(x+w-.13,z,.13,depth);
          partition(x+.13,z,.48,.14);
          partition(x+2.11,z,w-2.24,.14);
          part(wood,x+.61,y+2.39,z,1.5,.81,.14);
          part(wood,x+.62,y,z+.14,.075,2.39,1.33);
          barrier(x+.62,z+.14,.075,1.33,datum+y,datum+y+2.39);
          part(0x205448,x+2.22,y+1.01,z+.16,w-2.56,1.27,.06);
          part(0xfff8e8,x+w/2-.7,y+3.15,z+depth*.5,1.4,.05,.18,0,true);
          const anchor=(u:number,v:number)=>world([u,datum+y-.30,v]);
          const seats:T.Vector3[]=[];
          if(rooms&&i===0)rooms.push({seats,teacher:anchor(x+w-1.36,z+.78),door:anchor(x+1.45,z-.9)});
          function desk(X:number,Z:number,seat:boolean){
            if(rooms&&seat&&i===0)seats.push(anchor(X+.67,Z+.84));
            const size=seat?1.34:1.48;
            part(wood,X,y+.74,Z,size,.075,.56);
            for(const dx of [.06,size-.12]){
              part(dark,X+dx,y,Z+.2,.055,.74,.07);
              if(seat)part(dark,X+dx,y,Z+.82,.055,.43,.055);
            }
            if(seat)part(0x956441,X,y+.43,Z+.68,size,.065,.32);
            barrier(X,Z,size,seat?1:.56,datum+y,datum+y+.83);
          }
          desk(x+w-2.1,z+1.32,false);
          for(let row=0;row<3;row++){
            const v=z+3+row*1.83;
            desk(x+.54,v,true);
            desk(x+w-1.91,v,true);
          }
        }
      }
    }
    floor(levels*storey,false);
    if(rcc){
      floor(16,true);
      for(const u of cores){
        for(const x of [u-1.75,u+1.65])box("rcc",x,16,start-.1,.1,.24,stop-start+.2);
        for(const z of [start-.1,stop])box("rcc",u-1.65,16,z,3.3,.24,.1);
      }
    }
  }
  return {id,basis,levels,cores,start,stop,turn,entryX,door,lip,walls,build,elevation};
}

// One shared unit box batch per finish, retaining building IDs for editor picking.
export function academicBatch(group:T.Group,palette:BuildingPalette){
  const batches=[{key:"academicHardware" as const,matrices:[] as T.Matrix4[],colors:[] as T.Color[],owners:[] as string[]},
    {key:"academicHardware" as const,matrices:[] as T.Matrix4[],colors:[] as T.Color[],owners:[] as string[]},
    {key:"academicLED" as const,matrices:[] as T.Matrix4[],colors:[] as T.Color[],owners:[] as string[]}];
  function details(owner:string,basis:ReturnType<typeof orientedFootprint>):Detail{
    return (color,x,y,z,w,h,d,rise=0,light=false)=>{
      const p=basis.world([x+w/2,y+1.52+h/2+rise/2,z+d/2]);
      const X=basis.world([x+w,0,z+d/2]).sub(basis.world([x,0,z+d/2]));
      const Z=basis.world([x+w/2,rise,z+d]).sub(basis.world([x+w/2,0,z]));
      const batch=batches[light?2:rise!==0?1:0];
      batch.matrices.push(new T.Matrix4().makeBasis(X,new V(0,h,0),Z.negate()).setPosition(p));
      batch.colors.push(new T.Color(color));batch.owners.push(owner);
    };
  }
  function finish(){
    let count=0;
    let triangles=0;
    for(const [index,{key,matrices,colors,owners}] of batches.entries()){
      if(!matrices.length)continue;
      const geometry=index===1?new T.CylinderGeometry(.5,.5,1,8).rotateX(Math.PI/2):new T.BoxGeometry();
      triangles+=geometry.index!.count/3*matrices.length;
      const mesh=new T.InstancedMesh(geometry,palette[key],matrices.length);
      matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i])});
      mesh.name=index===1?"academicRails":key;mesh.userData.owners=owners;mesh.receiveShadow=true;
      group.add(mesh);count+=matrices.length;
    }
    return {count,triangles};
  }
  return {details,finish};
}
