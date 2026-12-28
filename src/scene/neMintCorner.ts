import * as T from "three";
import type {Corner} from "../types/mapData";
import {facadeFrames} from "./northHeritageBlock";

// The west edge has two short returns and a chamfer at the south veranda.
export function neMintCorner(p:Corner[],face:Parameters<typeof facadeFrames>[0]){
  const frames=facadeFrames(face);
  const triangles=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[]);
  function slab(y:number,h:number){
    for(const tri of triangles){
      face("fascia",tri.map(i=>[p[i][0],y,p[i][1]]));
      face("fascia",tri.map((i):[number,number,number]=>[p[i][0],y+h,p[i][1]]).reverse());
    }
    p.forEach((a,i)=>{
      const edge=frames.frame(a,p[(i+1)%p.length]);
      edge.panel("fascia",0,y,0,edge.length,h);
    });
  }
  slab(0,.30);slab(3.44,.24);slab(6.64,.22);
  const floors:Corner[][]=[
    [[79.97,-10.64],[79.65,.18],[79.62,4.03],[86.62,4.34],p[7]],
    [p[0],p[1],p[2],[77.44,-1.44],[79.49,-1.34],[79.33,5.48],p[6],p[7]]
  ];
  floors.forEach((ring,j)=>{
    const bottom=j?3.68:.3,top=j?6.64:3.44;
    ring.forEach((a,i)=>{
      const {panel,box,length}=frames.frame(a,ring[(i+1)%ring.length]);
      panel(j?"fascia":"mint",0,bottom,0,length,top-bottom);
      if(length<2.25)return;
      const count=Math.max(1,Math.round(length/3.45)),bay=length/count;
      for(let k=0;k<count;k++){
        const door=!j&&(i===1||(i===0&&k===1));
        const w=door?1.82:bay*.76,x=(k+.5)*bay-w/2,y=bottom+(door ? .015:.77);
        const h=top-.44-y;
        panel("glass",x,y,-.035,w,h);
        for(let n=0;n<=4;n++) box("frame",x+n*(w-.054)/4,y,-.102,.054,h,.078);
        for(const dy of [0,h*.63,h-.055]) box("frame",x,y+dy,-.11,w,.055,.076);
        if(door)for(const sign of [-1,1]) box("stone",x+w/2+sign*.12,y+.92,-.165,.035,.37,.075);
        else box("fascia",x-.06,y-.078,-.18,w+.12,.078,.2);
      }
    });
  });
  // White columns on the veranda, with a wraparound balcony above.
  for(let i=0;i<6;i++){
    const {length,box}=frames.frame(p[i],p[i+1]);
    const count=Math.ceil(length/3.8);
    for(let j=0;j<count;j++){
      const x=j*length/count;
      box("fascia",x,.3,0,.19,3.14,.19);
      box("fascia",x-.04,.3,-.04,.27,.27,.27);
    }
    if(i<2)continue;
    const start=i===2?1.98:0,end=i===5?1.36:length;
    box("frame",start,4.63,.05,end-start,.057,.054);
    box("frame",start,3.78,.05,end-start,.04,.05);
    const posts=Math.ceil((end-start)/.16);
    for(let k=0;k<=posts;k++) box("frame",start+k*(end-start)/posts,3.68,.06,.024,.96,.025);
  }
  const porch=frames.frame(p[3],p[5]);
  porch.box("fascia",-.14,3.21,-.88,4.44,.2,2.4);
  for(const x of [.08,3.91]) porch.box("fascia",x,3.68,.1,.16,2.96,.16);
  const roof:Corner[]=[[77.8,-11.86],[76.18,6.06],[87.14,6.59],[88.66,-9.69]];
  const north:[number,number,number]=[82.72,8.9,-5.74],south:[number,number,number]=[81.94,8.9,1.06];
  roof.forEach((a,i)=>{
    const {length,box,at}=frames.frame(a,roof[(i+1)%4]);
    box("fascia",0,6.72,0,length,.15,1.56);
    const pts=[at(0,6.87,0),at(length,6.87,0),i<2?south:north];
    if(i%2===0)pts.push(i===0?north:south);
    const u=length/2.8;
    face("rust",pts,[[0,0],[u,0],[i%2?u/2:u-1.94,2],[1.94,2]]);
  });
  return frames.parts;
}

