export function touchControls(root:HTMLElement){
  const stick=document.createElement("div");
  stick.className="absolute bottom-16 left-6 size-32 rounded-full border border-white/70 bg-slate-900/35 touch-none grid place-items-center";
  stick.innerHTML='<div class="size-12 rounded-full bg-white/90 shadow-md pointer-events-none"></div>';
  const knob=stick.firstElementChild as HTMLElement;
  const axis={x:0,y:0};
  let pointer:number|undefined;
  function move(e:PointerEvent){
    if(pointer!==e.pointerId) return;
    const rect=stick.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2, y=e.clientY-rect.top-rect.height/2;
    const scale=Math.max(40,Math.hypot(x,y));
    axis.x=x/scale;
    axis.y=-y/scale;
    knob.style.transform=`translate(${40*axis.x}px,${-40*axis.y}px)`;
  }
  function reset(){
    pointer=undefined;
    axis.x=axis.y=0;
    knob.style.transform="";
  }
  stick.onpointerdown=e=>{
    if(pointer!==undefined) return;
    pointer=e.pointerId;
    stick.setPointerCapture(pointer);
    move(e);
  };
  stick.onpointermove=move;
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
    if(e.pointerId===pointer) reset();
  };
  function show(enabled:boolean){
    reset();
    if(enabled) root.append(stick);
    else stick.remove();
  }
  return {axis,show,reset};
}
