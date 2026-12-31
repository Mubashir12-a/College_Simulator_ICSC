import {neWalls,neObstacles} from "./neSportsCorner";
import {academicPlan} from "./academicInteriors";
import {westQuad,eastQuad} from "./northQuadrangles";
﻿import {eastRailFootprints} from "./northHeritageBlock";
import {backrestThickness,courtPoles,goalPosts} from "./playingField";
import type {LandmarkColliders} from "../types/landmarks";
import type { BuildingEntry, Corner } from "../types/mapData";

const radius = 0.45;
const clamp = (n:number, limit:number) => Math.max(-limit, Math.min(limit,n));

function obstacle({footprint,minY=-10,maxY=50}: {footprint:Corner[],minY?:number,maxY?:number}) {
  const xs = footprint.map(p=>p[0]), zs = footprint.map(p=>p[1]);
  const left = Math.min(...xs)-radius, right = Math.max(...xs)+radius;
  const top = Math.min(...zs)-radius, bottom = Math.max(...zs)+radius;
  const edges = footprint.map(([x,z],i)=>{
    const [u,v] = footprint[(i+1)%footprint.length];
    const dx=u-x, dz=v-z;
    return {x,z,u,v,dx,dz,lengthSq:dx*dx+dz*dz};
  }).filter(e=>e.lengthSq>0);
  const winding = Math.sign(edges.reduce((sum,e)=>sum+e.x*e.v-e.z*e.u,0)) || 1;

  return (p:Corner,footY:number) => {
    if(footY+.15>maxY||footY+1.65<minY)return false;
    const [x,z]=p;
    if(x<left || x>right || z<top || z>bottom) return false;
    let inside=false, best=Infinity, nx=0, nz=0;
    for(const e of edges){
      if((e.z>z)!==(e.v>z) && x<e.x+(z-e.z)*e.dx/e.dz) inside=!inside;
      const t=Math.max(0,Math.min(1,((x-e.x)*e.dx+(z-e.z)*e.dz)/e.lengthSq));
      const a=x-e.x-t*e.dx, b=z-e.z-t*e.dz;
      const d=a*a+b*b;
      if(d>=best) continue;
      best=d;
      if(d===0){
        nx=winding*e.dz/Math.sqrt(e.lengthSq);
        nz=-winding*e.dx/Math.sqrt(e.lengthSq);
      }else{
        nx=a/Math.sqrt(d);
        nz=b/Math.sqrt(d);
      }
    }
    const distance=Math.sqrt(best);
    if(!inside && distance>=radius-1e-8) return false;
    const push=inside ? -distance-radius : radius-distance;
    p[0]+=nx*push;
    p[1]+=nz*push;
    return true;
  };
}

export function collision(buildings:Iterable<BuildingEntry>, width:number, height:number, landmarks?:LandmarkColliders,fieldVisible=true){
  const entries=Array.from(buildings);
  const walls:ReturnType<typeof obstacle>[]=[];
  const trunks:{x:number,z:number,radius:number}[]=[];
  for(const e of entries){
    trunks.push(...neObstacles(e));
    for(const footprint of neWalls(e))walls.push(obstacle({footprint}));
    const block=academicPlan(e);
    if(block){
      block.build(()=>{},()=>{});
      const parts=block.walls.map(obstacle);
      const {centerX,centerZ,length,depth}=block.basis;
      const limit=Math.hypot(length,depth)*.65+6;
      walls.push((p,foot)=>{
        if(Math.abs(p[0]-centerX)>limit||Math.abs(p[1]-centerZ)>limit)return false;
        let pushed=false;
        for(const part of parts)if(part(p,foot))pushed=true;
        return pushed;
      });
      continue;
    }
    const plan=e.renderMode!=="pbr"?null:e.facadePreset==="north_quad_west"?westQuad:
      e.facadePreset==="north_heritage_block"?eastQuad:null;
    if(!plan){walls.push(obstacle(e));continue}
    for(const footprint of plan.walls)walls.push(obstacle({footprint}));
    trunks.push(...plan.trees);
  }
  if(entries.some(e=>e.renderMode==="pbr"&&e.facadePreset==="north_heritage_block")){
    for(const footprint of eastRailFootprints)walls.push(obstacle({footprint}));
  }
  // Use every generated wall span and corner pier, including the curved rear boundary.
  for(const group of [landmarks?.walls,landmarks?.compound,landmarks?.garden?.walls]){
    for(const footprint of group??[]) walls.push(obstacle({footprint}));
  }
  // Capsules include both endpoints. The final span joins back to point zero.
  if(landmarks?.fence){
    const {points,widthM}=landmarks.fence;
    // The deck is walkable. Only the thin backrest extends the solid fence
    // on the field side. Leave the outside road clearance unchanged.
    const outer=radius+widthM/2;
    const clearance=fieldVisible?outer+backrestThickness:outer;
    points.forEach(([x,z],i)=>{
      const [u,v]=points[(i+1)%points.length];
      const dx=u-x,dz=v-z,len2=dx*dx+dz*dz;
      if(!len2) return;
      const left=Math.min(x,u)-clearance,right=Math.max(x,u)+clearance;
      const top=Math.min(z,v)-clearance,bottom=Math.max(z,v)+clearance;
      walls.push(p=>{
        if(p[0]<left||p[0]>right||p[1]<top||p[1]>bottom) return false;
        const t=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-z)*dz)/len2));
        const a=p[0]-x-dx*t,b=p[1]-z-dz*t,d=Math.hypot(a,b);
        const limit=dx*b-dz*a>0?clearance:outer;
        if(d>=limit-1e-8) return false;
        p[0]+=(d?a/d:dz/Math.sqrt(len2))*(limit-d);
        p[1]+=(d?b/d:-dx/Math.sqrt(len2))*(limit-d);
        return true;
      });
    });
  }
  const circles=[...trunks,...(landmarks?.trunks??[]),...(landmarks?.garden?.shrubs??[]),...(fieldVisible?[...courtPoles,...goalPosts]:[])];
  for(const circle of circles){
    walls.push(p=>{
      const x=p[0]-circle.x,z=p[1]-circle.z,min=radius+circle.radius;
      const d=Math.hypot(x,z);
      if(d>=min-1e-8) return false;
      p[0]=circle.x+(d?x/d:1)*min;
      p[1]=circle.z+(d?z/d:0)*min;
      return true;
    });
  }
  const limitX=Math.max(0,width/2-2), limitZ=Math.max(0,height/2-2);
  function resolve(p:Corner,foot:number){
    for(let pass=0;pass<12;pass++){
      p[0]=clamp(p[0],limitX);
      p[1]=clamp(p[1],limitZ);
      let changed=false;
      for(const wall of walls) if(wall(p,foot)) changed=true;
      if(!changed) return true;
    }
    return false;
  }
  return (x:number,z:number,dx:number,dz:number,foot=0):Corner=>{
    // Short steps prevent crossing thin walls during sprint or a slow frame.
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(radius/2)));
    const p:Corner=[x,z];
    for(let i=0;i<steps;i++){
      p[0]=x+dx/steps;
      p[1]=z+dz/steps;
      if(!resolve(p,foot)) return [x,z];
      [x,z]=p;
    }
    return p;
  };
}
