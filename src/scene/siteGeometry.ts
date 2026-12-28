import * as T from "three";
import {defaultWidth,type SitePoint as Point,type SiteFeature} from "../types/siteData";

export function contains(points:Point[], x:number,z:number){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i], [c,d]=points[j];
    if((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
  }
  return inside;
}

export function center(points:Point[]):Point{
  let x=0,z=0,sum=0;
  points.forEach(([a,b],i)=>{
    const [c,d]=points[(i+1)%points.length];
    const k=a*d-b*c;
    sum+=k;
    x+=(a+c)*k;
    z+=(b+d)*k;
  });
  return [x/(3*sum),z/(3*sum)];
}

// Signed parallel offset with a bevel at sharp outer bends.
export function offset(points:Point[], distance:number, closed:boolean):Point[]{
  const vertices=points.map(([x,z])=>new T.Vector2(x,z));
  const n=vertices.length, result:Point[]=[];
  const normals=vertices.map((v,i)=>{
    const d=vertices[(i+1)%n].clone().sub(v).normalize();
    return new T.Vector2(-d.y,d.x);
  });
  vertices.forEach((v,i)=>{
    const a=normals[(i+n-1)%n], b=normals[i];
    const add=(normal:T.Vector2,k=distance)=>result.push([v.x+normal.x*k,v.y+normal.y*k]);
    if(!closed && i===0) return add(b);
    if(!closed && i===n-1) return add(a);
    const divisor=1+a.dot(b);
    if(divisor<.125 && a.cross(b)*distance<0){add(a);add(b)}
    else add(a.clone().add(b),distance/Math.max(divisor,.125));
  });
  return result;
}

export function outline(f:SiteFeature):Point[]{
  if(f.shapeMode==="polygon" || f.points.length<2) return f.points;
  const half=(f.widthM??defaultWidth(f.kind))/2;
  return [...offset(f.points,half,false),...offset(f.points,-half,false).reverse()];
}

const vectors=(points:Point[])=>points.map(([x,z])=>new T.Vector2(x,-z));
function extrude(points:Point[],height:number,holes:Point[][]){
  const shape=new T.Shape(vectors(points));
  for(const hole of holes) shape.holes.push(new T.Path(vectors(hole)));
  return new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
}

export function slab(points:Point[],height:number,material:T.Material,holes:Point[][]=[]){
  const geometry=extrude(points,height,holes);
  const mesh=new T.Mesh(geometry,material);
  mesh.rotation.x=-Math.PI/2;
  mesh.receiveShadow=true;
  return mesh;
}

export function rimGeometry(points:Point[],width:number,height:number){
  const outward=T.ShapeUtils.isClockWise(vectors(points))?-1:1;
  return extrude(offset(points,outward*width/2,true),height,
    [offset(points,-outward*width/2,true)]);
}

export function rim(points:Point[],width:number,height:number,material:T.Material){
  const mesh=new T.Mesh(rimGeometry(points,width,height),material);
  mesh.rotation.x=-Math.PI/2;
  mesh.receiveShadow=true;
  return mesh;
}

export function releaseGeometry(group:T.Object3D){
  group.removeFromParent();
  group.traverse(obj=>{if(obj instanceof T.Mesh) obj.geometry.dispose()});
}
