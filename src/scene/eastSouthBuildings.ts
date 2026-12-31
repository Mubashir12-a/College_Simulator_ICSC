import {northQuadrangles,courtyardDetails} from "./northQuadrangles";
﻿import {libraryCourtyardBuildings} from "./libraryCourtyardBuildings";
import {neSportsCorner,neFoliage} from "./neSportsCorner";
import {northHeritageBlock} from "./northHeritageBlock";
import {libraryBuilding} from "./libraryBuilding";
import * as T from "three";
import type {BuildingEntry} from "../types/mapData";
import type {Finish,BuildingPalette} from "./buildingMaterials";

import {academicPlan,academicBatch,orientedFootprint} from "./academicInteriors";
export {orientedFootprint};
type P=[number,number,number];
const V=T.Vector3;
type Surface={colors:number[];positions:number[];uv:number[];indices:number[];ranges:{end:number;id:string}[]};
export function eastSouthBuildings(entries:BuildingEntry[],palette:BuildingPalette,buildLibrary=libraryBuilding,buildHeritage=northHeritageBlock,buildNE=neSportsCorner,buildCourt=libraryCourtyardBuildings){
  const group=new T.Group();
  const solarFaces:{id:string;points:T.Vector3[];pg:boolean}[]=[];
  let streetRoof=false;
  const academic=academicBatch(group,palette);
  const surfaces=new Map<Finish,Surface>();
  const screens=new Map<Finish,[number,number][]>();
  let screening=false;
  let parts=0;
  for(const entry of entries){
    const plan=academicPlan(entry);
    let inside=false;
    const heritage=entry.facadePreset==="north_heritage_block";
    const quad=entry.facadePreset==="north_quad_west";
    const northeast=entry.facadePreset==="ne_sports_green_strip"||entry.facadePreset==="ne_white_garden_block";
    const court=entry.facadePreset==="library_mgmt_veranda"||entry.facadePreset==="library_itss_block"||
      entry.facadePreset==="west_red_brick_two_story";
    const basis=quad||heritage||northeast||court?{length:0,depth:0,world:([x,y,z]:P)=>new V(x,y,z)}:orientedFootprint(entry);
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
      teal:tint(0x186451,0x2d5e55),frame:tint(0x38231c,0x272e32)
    }:dormer?{plaster:new T.Color(0xeee6bc),teal:tint(0x21715f,0x2d5e55),stone:tint(0xb59876,0xc2a378)}:
      west?{plaster:new T.Color(0xe5e5df),teal:tint(0x256757,0x2d5e55),slate:tint(0x4c5256,0x96a0a8)}:
      heritage?{emerald:tint(0x296b54,0x2a7859)}:preset==="library_memorial"?{frame:tint(0x193846,0x272e32)}:frame?{rcc:tint(0x8c8a84,0xaaa69d)}:{};
    if(twoTier){tints.cream=new T.Color(1.12,1.14,1.19);tints.teal=tint(0x187458,0x2d5e55)}
    if(northeast)tints.silver=tint(entry.footprint.length===6?0x4ea649:0x717d79,0xbcc4c0);
    const scale=quad||heritage||northeast||court?1:entry.heightM/(preset==="library_memorial"?14.8:frame?16.8:twoTier?18.5:grey?18.2:west?15.6:15.2);
    function face(f:Finish|"ribbon",points:P[],custom?:number[][]){
      if(plan&&f==="glass")f="academicGlass";
      const ribbon=f==="ribbon";
      if(f==="ribbon") f="glass";
      let surface=surfaces.get(f);
      if(!surface){
        surface={colors:[],positions:[],uv:[],indices:[],ranges:[]};
        surfaces.set(f,surface);
      }
      const tint=ribbon?new T.Color(0x7fc393):tints[f]??white;
      if(screening){
        const offsets=screens.get(f)??[];
        offsets.push([surface.indices.length,points.length===4?6:3]);
        screens.set(f,offsets);
      }
      const start=surface.positions.length/3;
      const vertices=points.map(([x,y,z])=>basis.world([x,plan?1.52+(inside?y:y*scale):y<0?y:y*scale,z]));
      const pg=preset==="library_mgmt_veranda";
      if((streetRoof||pg)&&points.length===4&&(f==="silver"||f==="oxideRedRoofMat")
        &&points[2][1]-points[0][1]>1.8&&(!pg||points[0][1]===7.4)
        &&(pg||points[0][2]>points[3][2]&&(points[0][0]>-25||f==="oxideRedRoofMat")))
        solarFaces.push({id:entry.id,points:vertices,pg});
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
    function sideWalls(eaves:number,stories:number){
      // Set the side and rear glass behind actual wall returns.
      for(const right of [false,true]){
        const count=grey&&!right?7:west?3:Math.max(3,Math.round(D/4.4)),step=(D-1.8)/count;
        const edge=(depth:number)=>right?L-depth:0;
        for(let i=0;i<count;i++){
          const z=.9+i*step,w=step*.53;
          if(grey&&!right&&i===3){
            box("bronze",-.16,0,z,.46,eaves,step);
            box("glass",-.19,0,z+.13,.03,eaves,step-.26);
            for(let k=0;k<12;k++)box("frame",-.215,k*eaves/12,z+.13,.05,.046,step-.26);
            for(const dz of [.13,step/2,step-.18])box("bronze",-.217,0,z+dz,.05,eaves,.05);
            continue;
          }
          const porch=grey&&right&&i<2;
          for(let j=porch?1:0;j<stories;j++){
            const h=eaves/stories,y=j*h;
            const x=right?L-.19:.13;
            box("glass",x,y+.85,z+(step-w)/2,.06,h-.85-.68,w);
            for(const dz of [0,w/2,w-.06])
              box("frame",right?L-.115:.04,y+.85,z+(step-w)/2+dz,.075,h-1.53,.06);
            box("frame",right?L-.115:.04,y+h-.99,z+(step-w)/2,.075,.065,w);
            box(wall,edge(.29),y,z,.29,.85,step);
            box(wall,edge(.29),y+h-.68,z,.29,.68,step);
          }
          for(const dz of [0,(step+w)/2]) box(wall,edge(.29),porch?eaves/stories:0,z+dz,.29,eaves-(porch?eaves/stories:0),(step-w)/2);
        }
        box(wall,edge(.29),0,D-.9,.29,eaves,.9);
      }
      const rearCount=west?6:Math.round(L/4.5), bay=L/rearCount;
      for(let j=0;j<stories;j++){
        const h=eaves/stories;
        for(let i=0;i<rearCount;i++){
          if(west && (i===2 || i===3)) continue;
          const x=i*bay+bay*.26;
          const y=j*h;
          for(const offset of [i*bay,x+bay*.48])box(wall,offset,y,D-.24,bay*.26,h,.24);
          box(wall,x,y,D-.24,bay*.48,.89,.24);
          box(wall,x,y+h-.74,D-.24,bay*.48,.74,.24);
          box("glass",x,j*h+.89,D-.13,bay*.48,h-1.63,.16);
          for(const offset of [0,bay*.24,bay*.48-.06])
            box("frame",x+offset,j*h+.89,D+.03,.062,h-1.63,.065);
        }
      }
    }

    function east(){
      const eaves=14.2, bay=L/5;
      for(const x of [0,L-.3]) box(wall,x,0,.85,.3,eaves,.05);
      for(let i=0;i<=5;i++){
        const x=i*(L-.68)/5;
        box(wall,x,0,-.16,.68,3.4,1.04);
        box("stone",x-.05,0,-.21,.78,.32,1.14);
        box("fascia",x-.06,3.06,-.22,.80,.34,1.13);
        box(wall,x,3.4,-.45,.68,10.64,1.38);
        box("fascia",x+.08,3.54,-.49,.52,10.3,.075);
      }
      box("fascia",-.26,3.31,-.26,L+.52,.24,.68);
      for(let i=0;i<5;i++){
        const cx=bay*(i+.5),w=bay*.54,x=cx-w/2;
        const gap=i===2?1.16:1.7;
        for(const u of [i*bay,cx+gap])box(wall,u,0,2.55,bay/2-gap,3.31,.24);
        if(i!==2)windowBay(cx-1.7,.07,2.46,3.4,2.98,4);
        box(wall,cx-gap,i===2?2.48:3.05,2.55,2*gap,i===2?.83:.26,.24);
        box(wall,i*bay,3.3,0,bay,.26,.4);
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
      const halfRun=D/2-3.92;
      for(const sign of [-1,1])box(metal,2.62,sign<0?16.73:18.5,D/2+(sign<0?-halfRun:0),L-5.24,.1,halfRun,0,-sign*1.77);
      for(const x of [2.86,L-2.86]){
        const gable:P[]=[[x,16.58,3.92],[x,16.58,D-3.92],[x,18.5,D/2]];
        face("dado",x<L/2?gable:gable.reverse(),[[0,0],[halfRun/1.8,0],[halfRun/3.6,.55]]);
      }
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
      if(west){
        for(const X of [wing,2*wing-.2])for(const Z of [0,back])box(wall,X,0,Z,.2,eaves,recess);
        for(const x of [bayLeft,bayRight-.19])box(wall,x,0,recess,.19,eaves,2.32);
        for(let j=0;j<4;j++){
          const y=j*floor+.78;
          for(const X of [wing,center+2])box(wall,X,j*floor,back-.19,wing/2-2,floor,.19);
          box(wall,center-2,j*floor,back-.19,4,.78,.19);
          box(wall,center-2,y+1.72,back-.19,4,floor-2.5,.19);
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
        if(!j || (dormer&&j<=2)){
          for(const u of [bayLeft,bayRight-pier])box(wall,u,y,recess,pier,floor,2.28);
          box("shadow",x,y+2.72,recess,opening,.43,2.28);
          if(!j){
            const jamb=west?.72:2.15;
            for(const u of [x,center+1.15])box(wall,u,0,recess+jamb,opening/2-1.15,2.72,.15);
            box("frame",center-1.15,2.46,recess+jamb,2.30,.26,.15);
            box("fascia",bayLeft,y+2.93,recess-.36,width,.22,2.65);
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
          if(!j&&i===4)return;
          if(!j&&i===5){
            const a=L*.482-1.15;
            box(wall,edge,0,0,a-edge,floor,.72);
            box(wall,a,2.5,0,2.3,floor-2.5,.72);
            edge=a+2.3;
          }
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
        box("fascia",-.115,y+floor-.62,-.115,L+.23,.62,.12);
        box("fascia",-.115,y+floor-.62,D-.005,L+.23,.62,.12);
        for(const X of [-.115,L-.005])box("fascia",X,y+floor-.62,0,.12,.62,D);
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
      box(wall,L-.29,0,.9,.29,floor,2.5);
      box(wall,L-.29,0,5.56,.29,floor,.9+2*(D-1.8)/Math.round(D/4.4)-5.56);
      box(wall,L-.29,2.49,3.4,.29,floor-2.49,2.16);
      box(metal,L-.12,3.21,2.88,2.56,.15,3.22,-.42);
      for(const z of [3.06,5.83])box("cream",L+1.66,0,z,.14,2.93,.14);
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
    if(quad||heritage){
      tints.plaster=new T.Color(0xeaece8);
      parts+=northQuadrangles(heritage,face);
      if(heritage){streetRoof=true;parts+=buildHeritage(entry.footprint,face,value=>screening=value);streetRoof=false;}
    }
    else if(court) parts+=buildCourt(entry,face);
    else if(northeast) parts+=buildNE(entry,face);

    else {
      if(plan){
        inside=true;
        plan.build(box,academic.details(entry.id,plan.basis));
        inside=false;
        if(twoTier)east();
        else if(grey)modern();
        else if(!frame)southBlocks();
      }else{
        band("rcc",-.4,.4,0);
        if(preset==="library_memorial")buildLibrary(L,D,face,box);
      }
    }
    for(const surface of surfaces.values()){
      const end=surface.indices.length/3;
      if(surface.ranges.at(-1)?.end!==end) surface.ranges.push({end,id:entry.id});
    }
  }

  // One indexed mesh per finish, with triangle ranges retained for ray picking.
  const sliders:((open:boolean)=>void)[]=[];
  let opened=false;
  function updatePassage(open:boolean){
    if(opened===open)return;
    opened=open;
    for(const update of sliders)update(open);
  }
  let triangles=0;
  for(const [finish,s] of surfaces){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(s.positions,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(s.colors,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(s.uv,2));
    geometry.setIndex(s.indices);
    geometry.computeVertexNormals();
    const offsets=screens.get(finish);
    if(offsets){
      const index=geometry.index!;
      sliders.push(open=>{
        for(const [start,count] of offsets){
          for(let i=start;i<start+count;i++)index.setX(i,open?s.indices[start]:s.indices[i]);
          index.addUpdateRange(start,count);
        }
        index.needsUpdate=true;
      });
    }
    const mesh=new T.Mesh(geometry,palette[finish]);
    mesh.name=finish;
    mesh.userData.ranges=s.ranges;
    mesh.castShadow=mesh.receiveShadow=finish!=="water"&&finish!=="pondWater";
    // Write water depth before the transparent map and grid overlays.
    if(finish==="pondWater")mesh.renderOrder=-1;
    group.add(mesh);
    triangles+=s.indices.length/3;
  }
  const leaves=neFoliage(entries,group,palette);
  triangles+=leaves*2;
  const repeated=academic.finish();
  triangles+=repeated.triangles;
  const details=courtyardDetails(group,palette,
    entries.find(e=>e.facadePreset==="north_heritage_block")?.id,
    entries.find(e=>e.facadePreset==="north_quad_west")?.id,solarFaces);
  triangles+=details.triangles;
  function identify(hit:T.Intersection){
    if(hit.object.userData.owners)return hit.object.userData.owners[hit.instanceId??0] as string;
    const ranges=hit.object.userData.ranges as Surface["ranges"];
    return ranges.find(range=>range.end>(hit.faceIndex??-1))?.id;
  }
  function dispose(){
    group.removeFromParent();
    for(const mesh of group.children) if(mesh instanceof T.Mesh){
      mesh.geometry.dispose();
      if(mesh instanceof T.InstancedMesh)mesh.dispose();
    }
  }
  return {group,identify,dispose,updatePassage,stats:{drawCalls:group.children.length,parts,triangles,instances:leaves+details.instances+repeated.count}};
}
