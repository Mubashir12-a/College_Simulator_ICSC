import type { Vector3,WebGLRenderer } from "three";

// Fixed cells keep collision queries local. Update membership only when
// a walker actually crosses a cell, including after a stair transition.
export function spatialGrid<P extends Vector3>(){
  const cells=new Map<number,Set<P>>();
  const index=(x:number,z:number)=>Math.floor(x/4)*65536+Math.floor(z/4);
  function insert(p:P){
    const key=index(p.x,p.z);
    let bucket=cells.get(key);
    if(!bucket){bucket=new Set();cells.set(key,bucket)}
    bucket.add(p);
  }
  function move(p:P,x:number,y:number,z:number){
    const prev=index(p.x,p.z);
    p.set(x,y,z);
    if(prev!==index(x,z)){cells.get(prev)?.delete(p);insert(p)}
  }
  function near(x:number,z:number,radius:number,test:(p:P)=>boolean){
    for(let i=Math.floor((x-radius)/4);i<=Math.floor((x+radius)/4);i++)
      for(let j=Math.floor((z-radius)/4);j<=Math.floor((z+radius)/4);j++){
        const bucket=cells.get(i*65536+j);
        if(bucket)for(const p of bucket)if(test(p))return true;
      }
    return false;
  }
  function blocked(x:number,z:number,y:number,r:number,except?:P){
    return near(x,z,r,p=>p!==except&&Math.abs(p.y-y)<1.65&&(p.x-x)**2+(p.z-z)**2<r*r);
  }
  return {move,insert,near,blocked};
}
export type Crowd=ReturnType<typeof spatialGrid<Vector3>>;

// Never cap requestAnimationFrame. Use sustained intervals, not one slow
// frame during shader compilation, to adapt the cost of the walk.
export function budget(mobile:boolean,renderer?:WebGLRenderer){
  let seconds=0,frames=0,slow=0,fast=0,pressure=0;
  const original=renderer?.getPixelRatio()??1;
  let owned=original;
  function resolution(){
    if(!renderer)return;
    const cap=mobile?[1.35,1.1,.94,.8]:[2,1.55,1.16,.94];
    const target=Math.min(original,cap[pressure]);
    if(renderer.getPixelRatio()!==target)renderer.setPixelRatio(target);
    owned=target;
  }
  resolution();
  return {
    update(dt:number){
      if(dt<=0)return;
      seconds+=dt;frames++;
      if(seconds<1)return;
      const interval=seconds/frames;
      frames=seconds=0;
      slow=interval>.0184?slow+1:0;
      fast=interval<.0172?fast+1:0;
      if(slow>=2||fast>=6){
        pressure=Math.max(0,Math.min(3,pressure+(slow>=2?1:-1)));
        slow=fast=0;
      }
      resolution();
    },
    get radius(){return (mobile?52:87)-pressure*(mobile?7:12)},
    get detail(){return (mobile?.83:1)-pressure*.12},
    get pressure(){return pressure},
    dispose(){
      if(renderer&&renderer.getPixelRatio()===owned&&owned!==original)renderer.setPixelRatio(original);
    }
  };
}
export type Budget=ReturnType<typeof budget>;

// Opt in with ?perf. Measure wall time because the simulation clamps its dt.
export function walkMeter(renderer:WebGLRenderer){
  const meter=document.createElement("output");
  meter.style.cssText="position:absolute;left:8px;bottom:58px;padding:6px 9px;background:#0c1928df;color:white;font:12px monospace;border-radius:6px;pointer-events:none";
  renderer.domElement.parentElement!.appendChild(meter);
  let start=performance.now(),frames=0,request=0,cpu=0;
  function frame(now:number){
    request=requestAnimationFrame(frame);
    if(document.hidden||now-start>2400){start=now;frames=cpu=0;return}
    frames++;
    if(now-start<1000)return;
    const fps=Math.round(frames*1000/(now-start));
    const {triangles,calls}=renderer.info.render;
    meter.textContent=fps+" FPS · Life "+(cpu/frames).toFixed(2)+" ms · "+Math.round(triangles/1000)+"k tris · "+calls+" draws";
    start=now;frames=cpu=0;
  }
  request=requestAnimationFrame(frame);
  return {sample(ms:number){cpu+=ms},dispose(){cancelAnimationFrame(request);meter.remove()}};
}
