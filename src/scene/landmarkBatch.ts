import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import {landmarkMaterials,type Finish} from "./landmarkMaterials";
import type {LandmarkColliders} from "../types/landmarks";

export const V=T.Vector3;
export type Vec=T.Vector3;
export const yaw=(angle:number)=>new T.Quaternion().setFromAxisAngle(new V(0,1,0),angle);
export function batches(palette:ReturnType<typeof landmarkMaterials>){
  const root=new T.Group();
  const colliders:LandmarkColliders={trunks:[],walls:[]};
  const groups=new Map<string,{geometry:T.BufferGeometry;finish:Finish;cast:boolean;
    matrices:T.Matrix4[];colors:T.Color[]}>();
  function add(key:string,geometry:()=>T.BufferGeometry,finish:Finish,p:Vec,size:Vec,
    q=new T.Quaternion(),cast=true,color=0xffffff){
    let batch=groups.get(key);
    if(!batch){
      batch={geometry:geometry(),finish,cast,matrices:[],colors:[]};
      groups.set(key,batch);
    }
    batch.matrices.push(new T.Matrix4().compose(p,q,size));
    batch.colors.push(new T.Color(color));
  }
  function box(finish:Finish,p:Vec,w:number,h:number,d:number,rotation=0,solid=false,cast=true){
    boxRotated(finish,p,new V(w,h,d),yaw(rotation),cast);
    if(solid){
      colliders.walls.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
        const v=new V(i*w/2,0,j*d/2).applyQuaternion(yaw(rotation)).add(p);
        return [v.x,v.z];
      }));
    }
  }
  function boxRotated(finish:Finish,p:Vec,size:Vec,q:T.Quaternion,cast=true){
    // Group long textured slabs by metre span to avoid stretched blocks.
    const repeats=["brick","sheet","stone"].includes(finish);
    const u=repeats?Math.max(1,Math.round(size.x/2)):1;
    const v=repeats?Math.max(1,Math.round(size.y/2)):1;
    add(`box-${finish}-${cast}-${u}-${v}`,()=>{
      const g=new T.BoxGeometry();
      const uv=g.getAttribute("uv");
      for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(i<8?1:u),uv.getY(i)*v);
      return g;
    },finish,p,size,q,cast);
  }
  // Bake the differing wall UV scales into two static strips.
  function mergeWall(finish:"brick"|"sheet"){
    const parts:T.BufferGeometry[]=[];
    for(const [key,b] of groups){
      if(b.finish!==finish || !b.cast) continue;
      for(const matrix of b.matrices) parts.push(b.geometry.clone().applyMatrix4(matrix));
      b.geometry.dispose();
      groups.delete(key);
    }
    if(parts.length){
      const merged=mergeGeometries(parts);
      parts.forEach(part=>part.dispose());
      add("west wall "+finish,()=>merged,finish,new V(),new V(1,1,1));
    }
  }
  function finish(){
    mergeWall("brick");
    mergeWall("sheet");
    let instances=0, shadowBatches=0;
    for(const [name,b] of groups){
      const mesh=new T.InstancedMesh(b.geometry,palette.materials[b.finish],b.matrices.length);
      mesh.name=name;
      mesh.castShadow=b.cast;
      mesh.receiveShadow=true;
      b.matrices.forEach((m,i)=>{
        mesh.setMatrixAt(i,m);
        if(b.finish==="canopy") mesh.setColorAt(i,b.colors[i]);
      });
      if(b.cast) shadowBatches++;
      instances+=mesh.count;
      root.add(mesh);
    }
    groups.clear();
    return {root,colliders,stats:{instances,drawCalls:root.children.length,shadowBatches},
      dispose(){
        root.removeFromParent();
        for(const mesh of root.children) if(mesh instanceof T.InstancedMesh){
          mesh.geometry.dispose();
          mesh.dispose();
        }
      }};
  }
  return {add,box,boxRotated,colliders,finish};
}
export type Batch=ReturnType<typeof batches>;
