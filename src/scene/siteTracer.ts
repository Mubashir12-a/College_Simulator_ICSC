import * as T from "three";
import {boundary,measure} from "./calibrator";
import {disposeLayer} from "./gridFloor";
import {outline} from "./siteGeometry";
import type {SiteFeature,SitePoint} from "../types/siteData";

export function siteTracer(scene:T.Scene){
  const group=new T.Group();
  scene.add(group);
  function clear(){
    while(group.children.length) disposeLayer(group.children[0]!);
  }
  function preview(f:SiteFeature){
    clear();
    const ribbon=f.shapeMode==="ribbon";
    const points=outline(f);
    const shape=boundary(points);
    shape.position.y=f.elevationM+.02;
    if(ribbon && f.points.length>=2){
      const corners=shape.children.find(c=>c instanceof T.Points);
      if(corners){
        corners.geometry.dispose();
        corners.geometry=new T.BufferGeometry().setFromPoints(f.points.map(([x,z])=>new T.Vector3(x,.06,z)));
      }
    }
    group.add(shape);
    return metric(f.points,ribbon);
  }
  return {group,preview,clear};
}

function metric(points:SitePoint[],ribbon:boolean){
  if(!ribbon) return measure(points).area;
  let length=0;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i], [a,b]=points[i-1];
    length+=Math.hypot(x-a,z-b);
  }
  return length;
}
