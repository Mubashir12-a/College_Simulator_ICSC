import {libraryCourtyardBuildings} from "./libraryCourtyardBuildings";
import {neMintCorner} from "./neMintCorner";
import {northHeritageBlock} from "./northHeritageBlock";
import {libraryBuilding} from "./libraryBuilding";
import * as T from "three";
import type {BuildingEntry} from "../types/mapData";
import type {Finish,BuildingPalette} from "./buildingMaterials";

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

type Surface={colors:number[];positions:number[];uv:number[];indices:number[];ranges:{end:number;id:string}[]};
export function eastSouthBuildings(entries:BuildingEntry[],palette:BuildingPalette,buildLibrary=libraryBuilding,buildHeritage=northHeritageBlock,buildMint=neMintCorner,buildCourt=libraryCourtyardBuildings){
  const group=new T.Group();
  const surfaces=new Map<Finish,Surface>();
  let parts=0;
  for(const entry of entries){
    const heritage=entry.facadePreset==="north_heritage_block";
    const mint=entry.facadePreset==="ne_mint_corner";
    const court=entry.facadePreset==="library_mgmt_veranda"||entry.facadePreset==="library_itss_block"||
      entry.facadePreset==="west_red_brick_two_story";
    const basis=heritage||mint||court?{length:0,depth:0,world:([x,y,z]:P)=>new V(x,y,z)}:orientedFootprint(entry);
    const {length:L,depth:D}=basis;
    const preset=entry.facadePreset;
    const twoTier=preset==="east_cream_two_tier", grey=preset==="south_grey_modern";
    const frame=preset==="east_rcc_skeleton", dormer=preset==="south_cream_dormer";
    const west=preset==="south_west_h_roof";
    const wall=west||dormer?"plaster":grey?"grey":"cream";
    const metal="teal";
    // Keep the original shared finishes and tint only these preset faces.
    const white=new T.Color(0xffffff);
    const tint=(to:number,from:number)=>{
      const a=new T.Color(to),b=new T.Color(from);
      return new T.Color(a.r/b.r,a.g/b.g,a.b/b.b);
    };
    const tints:Partial<Record<Finish,T.Color>>=grey?{
      grey:tint(0xeceeed,0xdbe0e4),fascia:tint(0xb2b9c0,0xf5f1e6),
      teal:tint(0x2c6458,0x2d5e55),frame:tint(0x38231c,0x272e32)
    }:dormer?{plaster:new T.Color(0xeee6bc),teal:tint(0x6ea394,0x2d5e55),stone:tint(0xb59876,0xc2a378)}:
      west?{plaster:new T.Color(0xe5e5df),teal:tint(0x4f6d6b,0x2d5e55),slate:tint(0x4c5256,0x96a0a8)}:
      heritage?{emerald:tint(0x296b54,0x2a7859)}:mint?{fascia:tint(0xeceee9,0xf5f1e6)}:preset==="library_memorial"?{frame:tint(0x193846,0x272e32)}:frame?{rcc:tint(0x8c8a84,0xaaa69d)}:{};
    const scale=heritage||mint||court?1:entry.heightM/(preset==="library_memorial"?14.8:frame?16.8:twoTier?18.5:grey?18.2:west?15.6:15.2);
    function face(f:Finish|"ribbon",points:P[],custom?:number[][]){
      const ribbon=f==="ribbon";
      if(f==="ribbon") f="glass";
      let surface=surfaces.get(f);
      if(!surface){
        surface={colors:[],positions:[],uv:[],indices:[],ranges:[]};
        surfaces.set(f,surface);
      }
      const tint=ribbon?new T.Color(0x7fc393):tints[f]??white;
      const start=surface.positions.length/3;
      const vertices=points.map(([x,y,z])=>basis.world([x,y<0?y:y*scale,z]));
      const u=f==="glass"?1:vertices[0].distanceTo(vertices[1])/3.6;
      const v=f==="glass"?1:vertices[0].distanceTo(vertices[vertices.length-1])/3.6;
      const tex=custom??[[0,0],[u,0],[u,v],[0,v]];
      for(let k=0;k<vertices.length;k++){
        surface.colors.push(tint.r,tint.g,tint.b);
        surface.positions.push(...vertices[k].toArray());
        surface.uv.push(...tex[k]);
      }
      surface.indices.push(start,start+1,start+2);
      if(points.length===4) surface.indices.push(start,start+2,start+3);
    }
    // Closed solids with optional sloped cross section for pediments and awnings.
    function box(f:Finish|"ribbon",x:number,y:number,z:number,w:number,h:number,d:number,rise=0,backRise=0){
      parts++;
      const a:P=[x,y,z],b:P=[x+w,y+rise,z],c:P=[x+w,y+rise+backRise,z+d],e:P=[x,y+backRise,z+d];
      const lift=([u,v,s]:P):P=>[u,v+h,s];
      const A=lift(a),B=lift(b),C=lift(c),E=lift(e);
      face(f,[a,b,B,A]);face(f,[b,c,C,B]);face(f,[c,e,E,C]);face(f,[e,a,A,E]);
      if(f===metal && rise) face(f,[A,B,C,E],[[0,0],[0,w/4],[d/4,w/4],[d/4,0]]);
      else face(f,[A,B,C,E]);
      face(f,[e,c,b,a]);
    }
    function band(f:Finish,y:number,height:number,out:number){
      box(f,-out,y,-out,L+2*out,height,D+2*out);
    }
    function windowBay(x:number,y:number,z:number,w:number,h:number,panes=2){
      box("glass",x,y,z,w,h,.065);
      for(let i=0;i<=panes;i++) box("frame",x+i*(w-.066)/panes,y,z-.07,.066,h,.09);
      for(const dy of [0,h*.72,h-.07]) box("frame",x,y+dy,z-.08,w,.07,.095);
    }
    function hipped(x:number,z:number,w:number,d:number,y:number,rise:number){
      const inset=Math.min(d*.45,w*.32),ridgeY=y+rise-.075;
      if(west&&d>w){
        const mid=x+w/2,k=w*.42;
        const a:P=[x,y,z],b:P=[x+w,y,z],c:P=[x+w,y,z+d],e:P=[x,y,z+d];
        const l:P=[mid,ridgeY,z+k],r:P=[mid,ridgeY,z+d-k];
        for(const p of [[a,b,l],[c,e,r]])face(metal,p,[[0,0],[w/4,0],[w/8,1]]);
        for(const p of [[b,c,r,l],[e,a,l,r]])face(metal,p,[[0,0],[d/4,0],[(d-k)/4,1],[k/4,1]]);
        box(metal,mid-.08,ridgeY-.04,z+k,.16,.115,d-2*k);
        box("fascia",x,y-.19,z,w,.19,d);
        return;
      }
      const a:P=[x,y,z],b:P=[x+w,y,z],c:P=[x+w,y,z+d],e:P=[x,y,z+d];
      const l:P=[x+inset,ridgeY,z+d/2],r:P=[x+w-inset,ridgeY,z+d/2];
      const u=w/4,v=d/4,k=inset/4;
      face(metal,[a,b,r,l],[[0,0],[u,0],[u-k,v/2],[k,v/2]]);
      face(metal,[b,c,r],[[0,0],[v,0],[v/2,k]]);
      face(metal,[c,e,l,r],[[0,0],[u,0],[u-k,v/2],[k,v/2]]);
      face(metal,[e,a,l],[[0,0],[v,0],[v/2,k]]);
      box(metal,x+inset-.06,ridgeY-.04,z+d/2-.1,w-2*inset+.12,.115,.2);
      box("fascia",x,y-.19,z,w,.19,d);
      box("frame",x-.025,y-.04,z-.025,w+.05,.046,d+.05);
    }
    function skeleton(){
      const bays=9, pitch=(L-.42)/bays;
      const front=(i:number)=>i<3?.55:i<6?-.65:.12;
      const split=D*.43;
      for(let i=0;i<=bays;i++){
        const x=i*pitch;
        const rows=[front(Math.max(0,i-1)),front(Math.min(i,8)),D*.33,D*.66,D-.42];
        for(const z of new Set(rows)){
          box("rcc",x-.008,0,z-.008,.436,16.24,.436);
          if(z<1 || z>D-1 || !i || i===bays){
            for(const dx of [.07,.35]) for(const dz of [.07,.35])
              box("frame",x+dx,16.24,z+dz,.023,.56,.023);
          }
        }
      }
      for(let i=0;i<bays;i++){
        const z=front(i),x=i*pitch+.21;
        box("rcc",x,0,z+.05,pitch,.58,.31);
        box("rcc",x,.58,z+.025,pitch,.08,.36);
      }
      for(let floor=1;floor<=5;floor++){
        const y=floor*3.2;
        for(const i of [0,3,6]){
          const z=front(i),x=i===0?0:i*pitch+.21;
          const end=i===6?L:(i+3)*pitch+.21;
          box("rcc",x,y-.54,z,end-x,.28,.4);
          // Reserve openings for the two opposing stair flights.
          if(i===3 && floor<5){
            let edge=x;
            for(const bay of [3,5]){
              const left=bay*pitch+.53,run=pitch-1.05;
              box("rcc",edge,y-.26,z,left-edge,.26,split-z);
              box("rcc",left,y-.26,z,run,.26,1.9-z);
              box("rcc",left,y-.26,3.65,run,.26,split-3.65);
              edge=left+run;
            }
            box("rcc",edge,y-.26,z,end-edge,.26,split-z);
          }else box("rcc",x,y-.26,z,end-x,.26,split-z);
        }
        if(floor<5) box("rcc",0,y-.26,split,L,.26,D-split);
        else{

          // Leave three real openings between the structural beam lines.
          const size=3, start=D*.65-size/2;
          box("rcc",0,y-.26,split,L,.26,start-split);
          box("rcc",0,y-.26,start+size,L,.26,D-start-size);
          let edge=0;
          for(const bay of [3,4,5]){
            const x=.21+(L-.42)*(bay+.5)/bays-size/2;
            box("rcc",edge,y-.26,start,x-edge,.26,size);
            // Recessed shaft lining and shaded landing one storey below.
            box("shadow",x,y-3.2,start,size,.025,size);
            for(const sx of [x-.12,x+size]) box("shadow",sx,y-3.2,start,.12,2.94,size);
            for(const dz of [start-.12,start+size]) box("shadow",x,y-3.2,dz,size,2.94,.12);
            edge=x+size;
          }
          box("rcc",edge,y-.26,start,L-edge,.26,size);
        }
        box("rcc",0,y-.54,D-.36,L,.28,.36);
        for(let k=0;k<=bays;k++){
          const z=Math.min(front(Math.max(0,k-1)),front(Math.min(k,8)))+.4;
          box("rcc",k*pitch+.03,y-.53,z,.36,.27,D-z-.36);
        }
        if(floor<5) for(const bay of [3,5]){
          const x=bay*pitch+.53,run=pitch-1.05;
          const rise=bay===3?3.2:-3.2;
          const base=rise>0?y-3.2:y;
          box("rcc",x,base,1.94,run,.18,1.66,rise);
          for(let k=0;k<18;k++){
            const h=base+rise*(k+(rise>0?1:0))/18;
            box("rcc",x+k*run/18,h-.11,1.94,run/18,.29,1.66);
          }
        }
      }
      for(const x of [L*.35,L*.64]) box("shadow",x,0,D*.54,.24,15.74,D*.23);
      for(const z of [D*.54,D*.76]) box("shadow",L*.35,0,z,L*.29,15.74,.24);
    }

    function sideWalls(eaves:number,stories:number){
      // Set the side and rear glass behind actual wall returns.
      const count=west?3:Math.max(3,Math.round(D/4.4)), step=(D-1.8)/count;
      for(const right of [false,true]){
        const edge=(depth:number)=>right?L-depth:0;
        for(let i=0;i<count;i++){
          const z=.9+i*step,w=step*.53;
          for(let j=0;j<stories;j++){
            const h=eaves/stories,y=j*h;
            const x=right?L-.19:.13;
            box("glass",x,y+.85,z+(step-w)/2,.06,h-.85-.68,w);
            for(const dz of [0,w/2,w-.06])
              box("frame",right?L-.115:.04,y+.85,z+(step-w)/2+dz,.075,h-1.53,.06);
            box("frame",right?L-.115:.04,y+h-.99,z+(step-w)/2,.075,.065,w);
            box(wall,edge(.29),y,z,.29,.85,step);
            box(wall,edge(.29),y+h-.68,z,.29,.68,step);
          }
          for(const dz of [0,(step+w)/2]) box(wall,edge(.29),0,z+dz,.29,eaves,(step-w)/2);
        }
        box(wall,edge(.29),0,D-.9,.29,eaves,.9);
      }
      const rearCount=west?6:Math.round(L/4.5), bay=L/rearCount;
      for(let j=0;j<stories;j++){
        const h=eaves/stories;
        for(let i=0;i<rearCount;i++){
          if(west && (i===2 || i===3)) continue;
          const x=i*bay+bay*.26;
          box("glass",x,j*h+.89,D-.13,bay*.48,h-1.63,.16);
          for(const offset of [0,bay*.24,bay*.48-.06])
            box("frame",x+offset,j*h+.89,D+.03,.062,h-1.63,.065);
        }
      }
    }

    function east(){
      const eaves=14.2, bay=L/5;
      box(wall,.23,0,2.55,L-.46,3.4,D-2.55);
      box(wall,.23,3.4,.42,L-.46,eaves-3.4,D-.42);
      for(const x of [0,L-.3]) box(wall,x,0,.85,.3,eaves,.05);
      for(let i=0;i<=5;i++){
        const x=i*(L-.68)/5;
        box(wall,x,0,-.16,.68,3.4,1.04);
        box("stone",x-.05,0,-.21,.78,.32,1.14);
        box("fascia",x-.06,3.06,-.22,.80,.34,1.13);
        box(wall,x,3.4,-.45,.68,10.64,1.38);
        box("fascia",x+.08,3.54,-.49,.52,10.3,.075);
      }
      band("fascia",3.31,.24,.26);
      for(let i=0;i<5;i++){
        const cx=bay*(i+.5),w=bay*.54,x=cx-w/2;
        windowBay(cx-1.7,.07,2.46,3.4,2.98,4);
        for(const offset of [i*bay,x+w]) box(wall,offset,3.55,0,(bay-w)/2,10.48,.46);
        const base=3.78, shoulder=12.74, peak=13.91;
        box(wall,x,3.55,0,w,base-3.55,.46);
        box("fascia",x-.12,base-.1,-.16,w+.24,.1,.46);
        box("glass",x,base,.18,w,shoulder-base,.09);
        face("glass",[[x,shoulder,.18],[x+w,shoulder,.18],[cx,peak,.18]],[[0,0],[1,0],[.5,1]]);
        for(const u of [x,cx-.032,x+w-.064])
          box("frame",u,base,.102,.064,shoulder-base,.085);
        for(let k=0;k<=9;k++){
          const y=base+(shoulder-base)*k/9;
          if(k===3||k===6) box("fascia",x,y-.22,.074,w,.44,.083);
          box("frame",x,y-.034,.083,w,.068,.065);
        }
        for(const sign of [-1,1]){
          const left=sign<0?x:cx, y=sign<0?shoulder:peak;
          box("frame",left,y-.055,.09,w/2,.09,.11,-sign*(peak-shoulder));
          box("fascia",left,y+.035,-.1,w/2,.12,.4,-sign*(peak-shoulder));
          box("fascia",sign<0?x-.1:x+w,base,-.1,.1,shoulder-base+.15,.25);
          face(wall,[[left,y+.145,0],[left+w/2,y-sign*(peak-shoulder)+.145,0],
            [left+w/2,14.09,0],[left,14.09,0]]);
        }
      }
      sideWalls(eaves,4);
      band("clay",13.98,.13,.54);
      band("fascia",14.11,.11,.64);
      // A truncated hip leaves a flat seat for the clerestory. Its outer
      // slope stays visible from eye level on the opposite touchline.
      const x=3.3,z=4.65,low=14.4,high=15.94;
      const outer:P[]=[[-.9,low,-.9],[L+.9,low,-.9],[L+.9,low,D+.9],[-.9,low,D+.9]];
      const inner:P[]=[[x,high,z],[L-x,high,z],[L-x,high,D-z],[x,high,D-z]];
      for(let i=0;i<4;i++){
        const next=(i+1)%4;
        const span=((i%2?D:L)+1.8)/4,k=((i%2?z:x)+.9)/4;
        face(metal,[outer[i],outer[next],inner[next],inner[i]],[[0,0],[span,0],[span-k,1],[k,1]]);
      }
      band("fascia",14.21,.19,.90);
      band("clay",14.34,.065,.93);
      box(wall,x,high,z,L-2*x,.67,D-2*z);
      box("frame",x-.08,high-.015,z-.08,L-2*x+.16,.072,D-2*z+.16);
      for(let i=0;i<6;i++) windowBay(4.3+i*(L-8)/6,16.02,z-.08,(L-8)/6-.62,.43,3);
      box("clay",2.57,16.59,3.87,L-5.14,.056,D-7.74);
      hipped(2.62,3.92,L-5.24,D-7.84,16.73,1.77);
    }

    function southBlocks(){
      const floor=3.15, eaves=12.6;
      const wing=L/3, recess=west?D*.22:0;
      const bayLeft=west?wing:L*.337,bayRight=west?2*wing:L*.615;
      const stair=L*.24, center=(bayLeft+bayRight)/2;
      // Recessed glazing between actual plaster returns.
      function grid(x:number,y:number,z:number,w:number,h:number,n:number,rows=3){
        box("glass",x,y,z,w,h,.065);
        for(let i=0;i<=n;i++)box("frame",x+i*(w-.06)/n,y,z-.066,.06,h,.076);
        for(let j=0;j<=rows;j++)box("frame",x,y+j*(h-.06)/rows,z-.073,w,.06,.082);
      }
      function classroom(x:number,end:number,mid:number,w:number,z:number,y:number,n:number){
        const left=mid-w/2;
        box(wall,x,y,z,left-x,floor,.71);
        box(wall,left+w,y,z,end-left-w,floor,.71);
        box(wall,left,y,z,w,.79,.71);
        box(wall,left,y+2.49,z,w,.66,.71);
        grid(left,y+.79,z+.18,w,1.7,n,2);
      }
      const back=D-recess;
      for(const [a,b] of [[0,bayLeft],[bayRight,L]]){
        box(wall,a+.22,0,.7,b-a-.44,eaves,D-.7);
        if(west)box(wall,a===0?b-.23:a,0,.71,.23,eaves,D-.71);
      }
      box(wall,bayLeft,0,recess+2.26,bayRight-bayLeft,eaves,back-recess-2.26);
      if(west){
        for(const x of [bayLeft,bayRight-.19])box(wall,x,0,recess,.19,eaves,2.32);
        for(let j=0;j<4;j++){
          const y=j*floor+.78;
          box("glass",center-2,y,back-.025,4,1.72,.075);
          for(let k=0;k<=3;k++)box("frame",center-2+k*1.31,y,back+.04,.066,1.72,.073);
          box("frame",center-2,y+.91,back+.05,4,.065,.075);
        }
      }else{
        const w=bayLeft-stair;
        // Floor landing strips stay behind the vertical mullions.
        grid(stair,0,.47,w,12.48,4,16);
        for(let i=1;i<=3;i++)box("slate",stair+.07,i*floor-.11,.445,w-.14,.26,.04);
        box(wall,stair,12.48,0,w,.12,.71);
      }
      for(let j=0;j<4;j++){
        const y=j*floor;
        const left=west?wing:stair, right=L-bayRight;
        classroom(0,left/2,left*.249,west?2.28:2.34,0,y,3);
        classroom(left/2,left,left*.75,west?1.46:2.04,0,y,2);
        classroom(bayRight,L-right/2,bayRight+right*.26,west?2.22:2.88,0,y,3);
        classroom(L-right/2,L,L-right*.245,west?2.04:2.88,0,y,3);
        const width=bayRight-bayLeft;
        const pier=west?1.12:1.04;
        const opening=width-2*pier;
        const x=bayLeft+pier;
        if(!j || (dormer&&j===2)){
          for(const u of [bayLeft,bayRight-pier])box(wall,u,y,recess,pier,floor,2.28);
          box("shadow",x,y+2.72,recess,opening,.43,2.28);
          grid(x,y+.035,recess+2.15,opening,2.69,4,2);
          if(!j){
            box("frame",center-1.23,.015,recess+2.055,2.46,2.61,.095);
            for(const side of [-1,1])box("glass",center+side*.58-.525,.11,recess+2.04,1.05,2.39,.03);
            box("fascia",bayLeft,y+2.93,recess-.36,width,.22,2.65);
          }else{
            box("fascia",x-.22,y-.16,-.75,opening+.44,.22,3.03);
            for(const h of [.13,1.08]){
              box("slate",x-.07,y+h,-.68,opening+.14,.055,.055);
              for(const sx of [x-.07,x+opening+.02])box("slate",sx,y+h,-.65,.055,.055,.72);
            }
            for(let k=0;k<=38;k++)box("slate",x-.06+k*(opening+.1)/38,y+.06,-.66,.033,1.04,.033);
            for(const sx of [x-.06,x+opening+.04])for(let k=1;k<=4;k++)
              box("slate",sx,y+.06,-.66+k*.15,.033,1.04,.033);
          }
        }else{
          const z=west?recess:j===1 ? .38 : 0;
          const w=west?4.38:opening-.05;
          if(west){
            classroom(bayLeft,bayRight,center,w,z,y,3);
            box(wall,bayLeft+.19,y,recess+.71,width-.38,floor,1.55);
          }
          else{
            for(const u of [bayLeft,center+w/2])box(wall,u,y,0,(width-w)/2,floor,2.29);
            box(wall,center-w/2,y,z,w,.52,2.3-z);
            box(wall,center-w/2,y+2.66,z,w,.49,2.3-z);
            grid(center-w/2,y+.52,z+.09,w,2.14,5);
          }
        }
        if(j&&dormer)for(const [u,w] of [[0,left],[bayRight,right]])
          box(wall,u,y-.045,-.022,w,.06,.035);
      }
      sideWalls(eaves,4);
      for(const x of [0,L-.29])box(wall,x,0,.68,.29,eaves,.22);
      if(west){
        // Two long hips and a lower transverse ridge keep the H plan open.
        const half=(wing+1.12)/2;
        for(const x of [-.56,2*wing-.56])
          hipped(x,-.72,2*half,D+1.44,eaves+.18,1.94);
        const mid=D/2,run=mid-recess+.4;
        const reach=half*(1.24/1.865);
        box("fascia",wing,12.52,recess-.42,wing,.25,back-recess+.84);
        for(const sign of [-1,1]){
          const z=mid+sign*run;
          face(metal,[[wing-.56,12.78,z],[2*wing+.56,12.78,z],
            [2*wing+reach,14.02,mid],[wing-reach,14.02,mid]],
            [[0,0],[(wing+1.12)/4,0],[(wing+.56+reach)/4,1],[(.56-reach)/4,1]]);
        }
        const front=recess-1.07;
        box("slate",center-2.58,11.99,front,5.16,2.53,5.9);
        grid(center-1.66,12.15,front-.09,3.32,2.22,5,4);
        for(let i=0;i<15;i++)box("slate",center-2.57+i*.36,14.39,front-.023,.018,.13,.028);
        hipped(center-3.04,front-.52,6.08,6.93,14.6,1);
      }else creamRoof();
    }

    function creamRoof(){
      const run=D/2+.78,rise=2.52;
      for(const side of [-1,1]){
        const z=side<0?-.78:D/2,y=side<0?12.6:15.12;
        box("fascia",-.72,y-.17,z,L+1.44,.17,run,0,-side*rise);
        box(metal,-.74,y,z,L+1.48,.08,run,0,-side*rise);
      }
      for(const x of [0,L]){
        const tri:P[]=[[x,12.59,0],[x,12.59,D],[x,15.11,D/2]];
        face(wall,x===0?tri.reverse():tri);
      }
      for(const cx of [L*.293,L*.635]){
        const half=1.88,z=-.23,base=13.74,peak=14.69;
        const meet=(y:number)=>(y-12.68)*run/rise-.78;
        const depth=meet(base)-z;
        box("stone",cx-half,12.58,z,half*2,base-12.58,depth);
        face("stone",[[cx-half,base,z],[cx+half,base,z],[cx,peak,z]]);
        box("frame",cx-.27,12.89,z-.04,.54,.55,.06);
        for(let j=0;j<12;j++){
          const arc=(i:number):P=>[cx-.27*Math.cos(i*Math.PI/12),13.44+.27*Math.sin(i*Math.PI/12),z-.04];
          face("frame",[[cx,13.44,z-.04],arc(j+1),arc(j)]);
        }
        for(const sign of [-1,1]){
          const x=cx+sign*half,front=z-.33;
          box("stone",sign<0?x:cx,sign<0?base-.11:peak-.11,front,half,.11,.34,-sign*(peak-base));
          face(metal,[[x,base,front],[cx,peak,front],[cx,peak,meet(peak)],[x,base,meet(base)]],
            [[0,0],[0,.47],[(meet(peak)-front)/4,.47],[(meet(base)-front)/4,0]]);
        }
      }
    }
    function modern(){
      const floor=3.42, top=4*floor, eave=15.05, ridge=18.12;
      const tower=L*.855;
      box(wall,.26,0,.64,L-.52,top,D-.64);
      sideWalls(top,4);
      for(const x of [0,L-.29]) box(wall,x,0,.62,.29,top,.28);
      // Classroom pairs, a recessed stair slot and short corridor lights.
      const openings=[
        [.064,2.62],[.174,2.62],[.288,1.82],[.393,2.45],
        [.482,1.02],[.54,.92],[.619,.98],[.704,2.5],[.807,2.5]
      ];
      for(let j=0;j<4;j++){
        const y=j*floor;
        let edge=0;
        openings.forEach(([fraction,width],i)=>{
          const w=width*L/36, x=L*fraction-w/2;
          const stair=i===2, small=i>=4 && i<=6;
          const z=stair?.24:small?.12:0;
          const h=small?1.04:1.59, sill=2.68-h;
          box(wall,edge,y,0,x-edge,floor,.72);
          box(wall,x,y,z,w,sill,.71);
          box(wall,x,y+2.68,z,w,floor-2.68,.71);
          windowBay(x,y+sill,z+.15,w,h,small?2:stair?3:4);
          if(!small) box("frame",x,y+sill+.64,z+.064,w,.046,.09);
          edge=x+w;
        });
        box(wall,edge,y,0,tower-edge,floor,.7);
        band("fascia",y+floor-.62,.62,.115);
      }
      // Four-storey bronze corner return, with uninterrupted tinted lights.
      box("bronze",tower,0,-.52,L-tower+.38,top,1.35);
      box("bronze",L+.01,0,.83,.37,top,2.37);
      for(const u of [.14,.71]){
        const x=tower+(L-tower)*u;
        box("ribbon",x,0,-.58,.84,top-.77,.08);
        box("ribbon",L+.375,0,u*3-.24,.06,top-.77,.47);
        for(const dx of [-.043,.84]) box("frame",x+dx,0,-.61,.043,top-.77,.09);
        for(let k=1;k<=9;k++){
          box("frame",x,k*1.28,-.613,.84,.04,.055);
          box("frame",L+.42,k*1.28,u*3-.24,.04,.04,.47);
        }
      }
      // Side entrance faces west. The two rails follow the stair pitch.
      const door=3.34;
      box("glass",L,.44,door,.09,2.32,2.86);
      box("frame",L+.085,.44,door+1.4,.06,2.32,.07);
      box(metal,L-.12,3.21,door-.53,3.36,.15,3.92,-.5);
      box("stone",L,0,door-.35,1.32,.48,3.56);
      for(let k=0;k<3;k++) box("rcc",L+1.32+k*.36,0,door-.35,.36,.36-.12*k,3.56);
      for(const z of [door-.18,door+3.04]){
        box("cream",L+2.85,0,z,.17,2.79,.17);
        box("frame",L+.08,1.34,z,1.24,.053,.05);
        box("frame",L+1.32,1.34,z,1.08,.053,.05,-.48);
        for(let k=0;k<=6;k++) box("frame",L+.12+k*.37,0,z,.034,1.34-Math.max(0,k-3)*.16,.034);
      }
      band("timber",top,eave-top,.025);
      const run=D/2+.96, rise=ridge-eave;
      for(const end of [0,L]){
        const y=eave+rise*.96/run;
        const x=end?L+.025:-.025;
        const base:P[]=[[x,eave,0],[x,eave,D],[x,y,D],[x,y,0]];
        const tri:P[]=[[x,y,0],[x,y,D],[x,ridge,D/2]];
        face("timber",end?base:base.reverse());
        face("timber",end?tri:tri.reverse(),[[0,0],[D/3.6,0],[D/7.2,(ridge-y)/3.6]]);
        box("glass",x-.06,15.18,D/2-2.35,.12,1.52,4.7);
        for(let k=0;k<=8;k++) box("frame",x-.09,15.18,D/2-2.35+k*.58,.18,1.53,.065);
        box("frame",x-.1,16.24,D/2-2.35,.2,.065,4.7);
      }
      box(metal,-.88,eave,-.96,L+1.76,.08,run,0,rise);
      box(metal,-.88,ridge,D/2,L+1.76,.08,run,0,-rise);
      for(const z of [-.96,D+.78]) box("timber",-.88,eave-.14,z,L+1.76,.14,.18);
      for(let i=0;i<4;i++){
        const cx=L*(.125+i*.25), half=1.64;
        // Side cheeks die into the roof, leaving the glazing behind the timber lip.
        const join=(16.13-eave-.08)*run/rise-.96;
        for(const dx of [-half,.94]) box("timber",cx+dx,14.16,-1.18,half-.94,1.97,join+1.18);
        box("timber",cx-.94,14.16,-1.18,1.88,.22,.65);
        box("timber",cx-.94,15.91,-1.18,1.88,.22,.65);
        face("timber",[[cx-half,16.13,-1.18],[cx+half,16.13,-1.18],[cx,17,-1.18]],
          [[0,0],[.91,0],[.455,.24]]);
        windowBay(cx-.94,14.38,-.99,1.88,1.53,3);
        for(const sign of [-1,1]){
          const left=sign<0?cx-half:cx,y=sign<0?16.13:17;
          box("timber",left,y-.14,-1.43,half,.14,3.93,-sign*.87);
          // Terminate each dormer slope exactly at the main roof plane.
          const meet=(height:number)=>(height-eave)*run/rise-.96;
          const a=y+.08,b=a-sign*.87;
          face(metal,[[left,a,-1.46],[left+half,b,-1.46],[left+half,b,meet(b-.08)],[left,a,meet(a-.08)]],
            [[0,0],[0,.41],[meet(b-.08)/4+.365,.41],[meet(a-.08)/4+.365,0]]);
        }
      }
    }
    if(court) parts+=buildCourt(entry,face);
    else if(mint) parts+=buildMint(entry.footprint,face);
    else if(heritage) parts+=buildHeritage(entry.footprint,face);
    else {
    band("rcc",-.4,.4,0);
    if(preset==="library_memorial") buildLibrary(L,D,face,box);
    else if(frame) skeleton();
    else if(twoTier) east();
    else if(grey) modern();
    else southBlocks();
    }
    for(const surface of surfaces.values()){
      const end=surface.indices.length/3;
      if(surface.ranges.at(-1)?.end!==end) surface.ranges.push({end,id:entry.id});
    }
  }

  // One indexed mesh per finish, with triangle ranges retained for ray picking.
  let triangles=0;
  for(const [finish,s] of surfaces){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(s.positions,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(s.colors,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(s.uv,2));
    geometry.setIndex(s.indices);
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,palette[finish]);
    mesh.name=finish;
    mesh.userData.ranges=s.ranges;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    triangles+=s.indices.length/3;
  }
  function identify(hit:T.Intersection){
    const ranges=hit.object.userData.ranges as Surface["ranges"];
    return ranges.find(range=>range.end>(hit.faceIndex??-1))?.id;
  }
  function dispose(){
    group.removeFromParent();
    for(const mesh of group.children) if(mesh instanceof T.Mesh) mesh.geometry.dispose();
  }
  return {group,identify,dispose,stats:{drawCalls:group.children.length,parts,triangles}};
}
