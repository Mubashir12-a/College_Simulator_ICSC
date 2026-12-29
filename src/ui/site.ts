import type * as T from "three";
import {siteManager} from "../scene/siteManager";
import {siteTracer} from "../scene/siteTracer";
import {defaultWidth,levels,type Kind,type SiteFeature,type SitePoint} from "../types/siteData";
import {format,type hud} from "./hud";

const presets:[Kind,SiteFeature["shapeMode"]][]=[
  ["road","ribbon"],["road","polygon"],["footpath","polygon"],["footpath","ribbon"],
  ["tree_box","polygon"],["plinth","polygon"],["lawn","polygon"]
];

export function siteEditor(scene:T.Scene,ui:ReturnType<typeof hud>,anisotropy:number){
  const {el,input,select,button,copy,root}=ui;
  const message=(text:string)=>{el("status").textContent=text};
  const manager=siteManager(scene,anisotropy,message);
  const tracer=siteTracer(scene);
  const name=input("siteName"),preset=select("preset"),kind=select("kind");
  const level=input("level"),width=input("siteWidth"),rim=input("rim");
  let active=false,forceTrace=false,current="";
  let points:SitePoint[]=[];
  let shapeMode:SiteFeature["shapeMode"]="ribbon";

  input("field").onchange=()=>{manager.showField(input("field").checked)};
  input("pitch").onchange=()=>{manager.pitch.visible=input("pitch").checked};

  function list(){
    el("siteList").replaceChildren(...Array.from(manager.entries.values(),f=>{
      const row=document.createElement("button");
      row.textContent=`${f.name} · +${f.elevationM} m`;
      row.className="text-left break-words";
      row.classList.toggle("primary",current===f.id);
      row.onclick=()=>open(f);
      return row;
    }));
  }

  function values():SiteFeature{
    const k=kind.value as Kind;
    const fallback=manager.entries.get(current)?.name??`${kind.selectedOptions[0].text} ${manager.entries.size+1}`;
    return {id:current,name:name.value.trim()||fallback,points,shapeMode,kind:k,
      elevationM:level.valueAsNumber,
      ...(shapeMode==="ribbon"?{widthM:width.valueAsNumber}:{}),
      ...(k==="tree_box"?{curbHeightM:rim.valueAsNumber}:{})};
  }
  function draw(){
    const f=values(), ribbon=shapeMode==="ribbon";
    el("widthLabel").hidden=!ribbon;
    el("rimLabel").hidden=f.kind!=="tree_box";
    const valid=f.elevationM>0 && (!ribbon || width.valueAsNumber>0) &&
      (f.kind!=="tree_box" || rim.valueAsNumber>=0);
    button("siteCreate").disabled=!valid || points.length<(ribbon?2:3);
    if(!valid){
      el("siteInfo").textContent="Check elevation, width and rim values.";
      return false;
    }
    const metric=tracer.preview(f);
    el("siteInfo").textContent=points.length?
      `${points.length} points · ${format(metric)} ${ribbon?"m":"m²"}`:
      `Trace the ${ribbon?"centerline":"boundary"} · Enter to finish`;
    return true;
  }
  function defaults(){
    const k=kind.value as Kind;
    level.value=String(levels[k]);
    width.value=String(defaultWidth(k));
    rim.value="0.2";
  }
  function open(f?:SiteFeature,force=false){
    forceTrace=force;
    current=f?.id??"";
    points=f?.points??[];
    const [k,mode]=presets[preset.selectedIndex];
    kind.value=f?.kind??k;
    shapeMode=f?.shapeMode??mode;
    name.value=f?.name??"";
    defaults();
    if(f){
      level.value=String(f.elevationM);
      width.value=String(f.widthM??defaultWidth(f.kind));
      rim.value=String(f.curbHeightM??.2);
    }
    el("siteTitle").textContent=f?"Edit feature":force?"Tracing feature":"New feature";
    preset.hidden=el("siteDraft").hidden=!!f;
    kind.hidden=el("siteDelete").hidden=!f;
    draw();
    list();
  }
  function change(){
    if(draw() && current){
      manager.update(current,values());
      list();
    }
  }
  for(const field of [level,width,rim,name]) field.oninput=change;
  kind.onchange=()=>{defaults();change()};
  preset.onchange=()=>open(undefined,true);
  el("siteNew").onclick=()=>open(undefined,true);
  function create(){
    if(current || !draw() || button("siteCreate").disabled) return;
    const id=crypto.randomUUID();
    if(!manager.update(id,{...values(),id})){
      el("siteInfo").textContent="Trace a nonzero area before creating.";
      return;
    }
    open();
  }
  function undo(){points.pop();draw()}
  function clear(){points=[];forceTrace=false;el('siteTitle').textContent='New feature';draw()}
  el("siteCreate").onclick=create;
  el("siteUndo").onclick=undo;
  el("siteClear").onclick=clear;
  el("siteDelete").onclick=()=>{
    if(current && confirm("Delete this site feature?")){manager.update(current);open()}
  };
  el("siteReset").onclick=()=>{
    if(confirm("Discard local site changes and reload siteData.json?")){manager.reset();open()}
  };
  el("siteCopy").onclick=()=>copy(manager.data());
  el("siteDownload").onclick=()=>{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(manager.data(),null,2)],{type:"application/json"}));
    link.download="siteData.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  function click(ray:T.Raycaster,hit?:SitePoint){
    if(!active) return;
    if(!forceTrace && (current || !points.length)){
      const id=manager.pick(ray);
      if(id){open(manager.entries.get(id));return}
    }
    if(!hit) return;
    if(current) open();
    if(points.some(([x,z])=>Math.hypot(hit[0]-x,hit[1]-z)<.001)) return;
    if(document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) document.activeElement.blur();
    points.push(hit);
    draw();
  }
  function keyboard(e:KeyboardEvent){
    if(!active || current || !points.length || root.querySelector("dialog[open]") ||
      (e.target instanceof HTMLElement && e.target.matches("input,select,textarea,[contenteditable]"))) return;
    if(e.key==="Escape") clear();
    else if(e.key==="Backspace" || (e.ctrlKey && e.key.toLowerCase()==="z")) undo();
    else if(e.key==="Enter") create();
    else return;
    e.preventDefault();
  }
  window.addEventListener("keydown",keyboard);
  open();
  return {setAcademicBuildings:manager.setAcademicBuildings,heritage:manager.heritage,setHeritageVisible:manager.setHeritageVisible,garden:manager.garden,curb:manager.curb,entries:manager.entries,subscribe:manager.subscribe,click,getGroundElevationAt:manager.getGroundElevationAt,
    visible(value:boolean,walking=false){
      active=tracer.group.visible=value;
      manager.markers.visible=!walking;
    },
    dispose(){
      window.removeEventListener("keydown",keyboard);
      manager.dispose();
      tracer.clear();
    }};
}
