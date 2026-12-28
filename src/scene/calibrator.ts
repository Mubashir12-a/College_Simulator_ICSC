import * as T from "three";
import config from "../data/layoutConfig.json";
export type Point = [number,number];
export const targets = {
  Field:[config.fieldAreaSqM,config.fieldPerimeterM],
  Campus:[config.campusAreaSqM,config.campusPerimeterM]
};
export type Target = keyof typeof targets;
export function measure(points:Point[]) {
  let twice=0, perimeter=0;
  points.forEach(([x,z],i)=>{
    const [a,b]=points[(i+1)%points.length];
    twice+=x*b-a*z;
    perimeter+=Math.hypot(a-x,b-z);
  });
  return {area:Math.abs(twice)/2,perimeter};
}
export function boundary(points:Point[]) {
  const group=new T.Group();
  if(!points.length) return group;
  const geometry=new T.BufferGeometry().setFromPoints(points.map(([x,z])=>new T.Vector3(x,.06,z)));
  const style={transparent:true,depthTest:false,depthWrite:false};
  const line=new T.LineLoop(geometry,new T.LineBasicMaterial({...style,color:0xff4600}));
  const dots=new T.Points(geometry.clone(),new T.PointsMaterial({...style,color:0xff4600,size:8,sizeAttenuation:false}));
  line.renderOrder=5;
  dots.renderOrder=6;
  group.add(line,dots);
  return group;
}
