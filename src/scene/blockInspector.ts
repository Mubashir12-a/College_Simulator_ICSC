import * as T from "three";
import type {Block, Grid} from "./gridFloor";
import type {Point} from "./calibrator";

export function inspector(canvas:HTMLCanvasElement,camera:T.Camera,grid:()=>Grid,
  hover:(block?:Block,hit?:Point)=>void, click:(block:Block,hit:Point,shift:boolean)=>void,
  gridActive:()=>boolean, tool:(ray:T.Raycaster,hit?:Point)=>void) {
  const ray=new T.Raycaster(), plane=new T.Plane(new T.Vector3(0,1,0),0);
  const frame=new T.LineLoop(new T.BufferGeometry().setFromPoints(
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>new T.Vector3(x/2,0,z/2))),
    new T.LineBasicMaterial({color:0x007b86,transparent:true,depthTest:true,depthWrite:false}));
  frame.visible=false;
  frame.renderOrder=4;
  let enabled=true;
  let start:PointerEvent|undefined;
  const abort=new AbortController();
  const options={signal:abort.signal};
  function clear(){frame.visible=false;hover();}
  function pick(e:PointerEvent,select=false){
    if(!enabled) return;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,
      1-2*(e.clientY-rect.top)/rect.height),camera);
    const p=ray.ray.intersectPlane(plane,new T.Vector3());
    const b=p && grid().at(p.x,p.z);
    if(!gridActive()){
      if(select) tool(ray,p && b ? [p.x,p.z] : undefined);
      return;
    }
    if(!p || !b) return clear();
    frame.visible=true;
    frame.position.set(b.centerX,.03,b.centerZ);
    frame.scale.setScalar(grid().cell);
    hover(b,[p.x,p.z]);
    if(select){
      const {blockId,row,col,centerX,centerZ}=b;
      const round=(n:number)=>Number(n.toFixed(2));
      console.log({blockId,row,col,center:[centerX,centerZ].map(round),hit:[p.x,p.z].map(round)});
      click(b,[p.x,p.z],e.shiftKey);
    }
  }
  canvas.addEventListener("pointerdown",e=>{start=enabled && e.button===0 && e.isPrimary?e:undefined},options);
  canvas.addEventListener("pointermove",e=>{
    if(start && Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)>4) start=undefined;
    pick(e);
  },options);
  canvas.addEventListener("pointerup",e=>{
    if(start?.pointerId===e.pointerId) pick(e,true);
    start=undefined;
  },options);
  canvas.addEventListener("pointerleave",clear,options);
  function enable(value:boolean){
    enabled=value;
    start=undefined;
    clear();
  }
  return {frame,clear,enable,dispose:()=>abort.abort()};
}
export function highlight(b:Block,size:number){
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({
    color:0x00bfa6,opacity:.38,transparent:true,depthTest:true,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(b.centerX,.04,b.centerZ);
  mesh.renderOrder=3;
  return mesh;
}
