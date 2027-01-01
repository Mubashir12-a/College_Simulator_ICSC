import type {LandmarkColliders} from "../types/landmarks";
import type {CampusLife} from "../life/campus";
import * as T from "three";
import type {Engine} from "./engine";
import type {BuildingEntry} from "../types/mapData";
import {collision} from "../scene/collision";
import {touchControls} from "../ui/touchControls";

export function enterWalk(engine:Engine, buildings:Iterable<BuildingEntry>,
  bounds:{width:number,height:number}, root:HTMLElement, toggle:HTMLInputElement,
  getGroundElevationAt:(x:number,z:number,footY?:number)=>number, readout:HTMLElement,
  roadYaw:number,spawn:[number,number],landmarks?:LandmarkColliders,fieldVisible=true,life?:CampusLife){
  const {camera,renderer,controls:stage}=engine;
  const orbit=stage.controls;
  const canvas=renderer.domElement;
  const saved={
    position:camera.position.clone(), target:orbit.target.clone(),
    fov:camera.fov, near:camera.near, damping:orbit.enableDamping
  };
  stage.clearKeys();
  orbit.enabled=false;
  // Consume pending orbit damping before moving the shared camera.
  orbit.enableDamping=false;
  orbit.update();
  const move=collision(buildings,bounds.width,bounds.height,landmarks,fieldVisible);
  const [sx,sz]=spawn;
  const [x,z]=move(sx,sz,0,0);
  let ground=getGroundElevationAt(x,z),foot=ground;
  camera.position.set(x,1.7+ground,z);
  camera.near=.08;
  camera.lookAt(x-40*Math.sin(roadYaw),ground+1.7,z-40*Math.cos(roadYaw));
  const angles=new T.Euler().setFromQuaternion(camera.quaternion,"YXZ");
  const limit=T.MathUtils.degToRad(80);
  function look(dx:number,dy:number,sensitivity:number){
    angles.y-=dx*sensitivity;
    angles.x=T.MathUtils.clamp(angles.x-dy*sensitivity,-limit,limit);
    camera.quaternion.setFromEuler(angles);
  }

  const abort=new AbortController();
  const options={signal:abort.signal};
  const keys=new Set<string>();
  const codes=["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowLeft","ArrowDown","ArrowRight","ShiftLeft","ShiftRight"];
  const joystick=touchControls(root);
  joystick.show(toggle.checked);
  toggle.addEventListener("change",()=>joystick.show(toggle.checked),options);
  window.addEventListener("keydown",e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || !codes.includes(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
  },options);
  window.addEventListener("keyup",e=>keys.delete(e.code),options);

  let drag:PointerEvent|undefined;
  let moved=false;
  const locked=()=>document.pointerLockElement===canvas;
  window.addEventListener("blur",()=>{
    keys.clear();
    drag=undefined;
    joystick.reset();
  },options);
  canvas.addEventListener("pointerdown",e=>{
    if(locked() || drag || e.button!==0) return;
    if(e.pointerType==="touch" && e.clientX<canvas.getBoundingClientRect().left+canvas.clientWidth/2) return;
    canvas.setPointerCapture(e.pointerId);
    drag=e;
    moved=false;
  },options);
  canvas.addEventListener("pointermove",e=>{
    if(locked() || drag?.pointerId!==e.pointerId) return;
    const dx=e.clientX-drag.clientX, dy=e.clientY-drag.clientY;
    if(!moved && Math.hypot(dx,dy)<3) return;
    moved=true;
    look(dx,dy,e.pointerType==="touch"?.005:.003);
    drag=e;
  },options);
  canvas.addEventListener("pointerup",async e=>{
    if(drag?.pointerId!==e.pointerId) return;
    drag=undefined;
    if(!moved && e.pointerType==="mouse" && canvas.requestPointerLock){
      try{
        await canvas.requestPointerLock();
        if(abort.signal.aborted && locked()) document.exitPointerLock();
      }catch{ /* Drag look remains available if the browser denies lock. */ }
    }
  },options);
  canvas.addEventListener("lostpointercapture",e=>{
    if(drag?.pointerId===e.pointerId) drag=undefined;
  },options);
  document.addEventListener("mousemove",e=>{
    if(locked()) look(e.movementX,e.movementY,.002);
  },options);
  const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
  let elapsed=0;
  engine.setWalk(dt=>{
    if(elapsed<.3){
      elapsed+=dt;
      camera.fov=T.MathUtils.lerp(saved.fov,65,T.MathUtils.smoothstep(elapsed,0,.3));
      camera.updateProjectionMatrix();
    }
    const forward=down("KeyW","ArrowUp")-down("KeyS","ArrowDown")+joystick.axis.y;
    const right=down("KeyD","ArrowRight")-down("KeyA","ArrowLeft")+joystick.axis.x;

    const speed=down("ShiftLeft","ShiftRight")?8.5:4.5;
    const step=dt*speed/Math.max(1,Math.hypot(forward,right));
    const c=Math.cos(angles.y), s=Math.sin(angles.y);
    const p=camera.position;
    life?.update(dt,p,move);
    if(forward || right){
      // Sample support at each substep, independent of camera smoothing or frame rate.
      const count=Math.max(1,Math.ceil(Math.min(dt,.12)*speed/.17));
      const stride=step*Math.min(1,.12/Math.max(.001,dt))/count;
      for(let i=0;i<count;i++){
        const [x,z]=move(p.x,p.z,(right*c-forward*s)*stride,(-forward*c-right*s)*stride,foot);
        const y=getGroundElevationAt(x,z,foot);
        if(y>foot+.60001||life?.blocks(x,z,y))break;
        p.x=x;p.z=z;foot=y;
      }
    }else foot=getGroundElevationAt(p.x,p.z,foot);
    ground=T.MathUtils.damp(ground,foot,12,dt);
    p.y=ground+1.7;
    const label=life?.faculty||`Elev: +${ground.toFixed(2)} m`;
    if(readout.textContent!==label) readout.textContent=label;
  });

  return ()=>{
    life?.dispose();
    abort.abort();
    if(locked()) document.exitPointerLock();
    joystick.show(false);
    engine.setWalk();
    camera.fov=saved.fov;
    camera.near=saved.near;
    camera.updateProjectionMatrix();
    camera.position.copy(saved.position);
    orbit.target.copy(saved.target);
    orbit.enableDamping=saved.damping;
    orbit.enabled=true;
    orbit.update();
  };
}
