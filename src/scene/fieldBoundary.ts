import * as T from "three";
import layout from "../data/layoutConfig.json";
import settings from "../data/landmarksConfig.json";
import type {SiteFeature,SitePoint} from "../types/siteData";
import {outline,offset} from "./siteGeometry";

const north=(p:number[])=>new T.Vector3(p[0],0,p[1]);
const cfg=settings;
// The closing edge of the saved polygon runs north up the west touchline.
// Express the live boxes in that frame and keep the full stone rims inside.
export function fencePath(boxes:SiteFeature[]){
  const points=layout.fieldVertices.map(north);
  const start=points[points.length-1], end=points[0];
  const length=start.distanceTo(end);
  const dir=end.clone().sub(start).normalize(), west=new T.Vector3(dir.z,0,-dir.x);
  const jogs:T.Vector3[][]=[];
  for(const box of boxes){
    const polygon=outline(box);
    const clockwise=T.ShapeUtils.isClockWise(polygon.map(([x,z])=>new T.Vector2(x,z)));
    const margin=cfg.fieldFence.baseWidthM/2+.10;
    const ring=offset(polygon,clockwise?margin:-margin,true).map(north);
    const distance=(p:T.Vector3)=>p.clone().sub(start).dot(west);
    const station=(p:T.Vector3)=>p.clone().sub(start).dot(dir);
    // Clip the offset ring at the field line. Only the road-facing chain
    // and the two returns are needed, preserving each box's own angles.
    const first=ring.findIndex(p=>distance(p)<=0);
    if(first<0) continue;
    let jog:T.Vector3[]=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[(first+i)%ring.length], d=ring[(first+i+1)%ring.length];
      const u=distance(a),v=distance(d);
      if((u>0)!==(v>0)) jog.push(a.clone().lerp(d,u/(u-v)));
      if(v>0) jog.push(d);
      else if(jog.length){
        if(station(jog[0])>station(jog[jog.length-1])) jog.reverse();
        if(station(jog[0])>0 && station(jog[jog.length-1])<length) jogs.push(jog);
        jog=[];
      }
    }
  }
  jogs.sort((a,b)=>a[0].clone().sub(b[0]).dot(dir));
  for(const jog of jogs) points.push(...jog);
  return points;
}

// The slab terminates on the concrete wall centreline, 15 cm under its face.
// Keep the surveyed ribbon as the editor and parking reference.
export function entranceSurface(road:SiteFeature, boxes:SiteFeature[]):SitePoint[]{
  const loop=fencePath(boxes);
  const west=offset(road.points,-(road.widthM??6.61)/2-.10,false);
  const boundary=[loop[0],...loop.slice(layout.fieldVertices.length-1).reverse()];
  return [...west,...boundary.map(({x,z}):SitePoint=>[x,z])];
}

