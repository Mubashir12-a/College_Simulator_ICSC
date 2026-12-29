import type * as T from "three";
import {buildingManager} from "../scene/buildingManager";
import {buildingTracer} from "../scene/buildingTracer";
import {measure,type Point} from "../scene/calibrator";
import type {BuildingEntry} from "../types/mapData";
import {format,type hud} from "./hud";

export function buildingEditor(scene:T.Scene, ui:ReturnType<typeof hud>,anisotropy:number){
  const {el,input,select,button,copy,root}=ui;
  const message=(text:string)=>{el("status").textContent=text};
  const manager=buildingManager(scene,message,anisotropy);
  const name=input("buildingName"), category=select("category");
  const floors=input("floors"), height=input("height");
  let current="";
  let active=true;
  function metrics(count:number,area:number){
    el("area").textContent=count ? `${count} vertices · ${format(area)} m²` : "Click the building corners on the map.";
    button("create").disabled=count<3 || area<1e-6;
  }
  const draft=buildingTracer(scene,metrics);
  function list(){
    el("count").textContent=`Buildings (${manager.entries.size})`;
    el("list").replaceChildren(...Array.from(manager.entries.values(),entry=>{
      const row=document.createElement("button");
      row.textContent=`${entry.name} · ${entry.heightM} m`;
      row.className="shrink-0 flex-none min-h-9 text-left whitespace-normal break-words";
      row.classList.toggle("primary",entry.id===current);
      row.onclick=()=>edit(entry.id);
      return row;
    }));
  }
  function edit(id=""){
    current=id;
    const entry=manager.entries.get(id);
    manager.highlight(active?id:"");
    draft.group.visible=active && !entry;
    el("title").textContent=entry?"Edit building":"New building";
    el("new").hidden=!entry;
    el("draft").hidden=!!entry;
    el("delete").hidden=!entry;
    name.value=entry?.name??"";
    category.value=entry?.category??"academic";
    floors.value=String(entry?.floors??3);
    height.value=String(entry?.heightM??10);
    if(entry) metrics(entry.footprint.length,measure(entry.footprint).area);
    else draft.draw();
    list();
  }
  function fields(){
    if(!floors.value || !height.value || !floors.checkValidity() || !height.checkValidity()) return;
    return {name:name.value.trim(),category:category.value as BuildingEntry["category"],
      floors:floors.valueAsNumber,heightM:height.valueAsNumber};
  }
  function change(){
    const entry=manager.entries.get(current), values=fields();
    if(!entry || !values) return;
    manager.save({...entry,...values,name:values.name||entry.name});
    list();
  }
  floors.oninput=()=>{
    if(floors.value && floors.checkValidity()) height.value=(floors.valueAsNumber*3.3).toFixed(1);
    change();
  };
  name.oninput=height.oninput=category.onchange=change;
  name.onblur=()=>{if(current && !name.value.trim()) name.value=manager.entries.get(current)!.name};
  function create(){
    const footprint=draft.footprint(), values=fields();
    if(!footprint || current) return;
    if(!values){message("Enter positive floors and height. Floors must be whole numbers.");return}
    const entry:BuildingEntry={...values,id:crypto.randomUUID(),renderMode:"greybox",
      name:values.name||`Building ${manager.entries.size+1}`,footprint};
    manager.save(entry);
    console.log(entry);
    draft.clear();
    edit(entry.id);
  }
  el("create").onclick=create;
  el("new").onclick=()=>edit();
  el("delete").onclick=()=>{
    if(confirm("Delete this building?")){manager.remove(current);edit()}
  };
  el("reset").onclick=()=>{
    if(confirm("Discard local building edits and reload mapData.json?")){
      manager.reset();draft.clear();edit();
    }
  };
  el("back").onclick=draft.undo;
  el("discard").onclick=draft.clear;
  el("copyMap").onclick=()=>copy(manager.data());
  el("download").onclick=()=>{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(manager.data(),null,2)],{type:"application/json"}));
    link.download="mapData.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  function keyboard(e:KeyboardEvent){
    if(!active || current || !draft.points.length || root.querySelector("dialog[open]") ||
      (e.target instanceof HTMLElement && e.target.matches("input,select,textarea,[contenteditable]"))) return;
    if(e.key==="Backspace" || (e.ctrlKey && e.key.toLowerCase()==="z")) draft.undo();
    else if(e.key==="Escape") draft.clear();
    else if(e.key==="Enter") create();
    else return;
    e.preventDefault();
  }
  window.addEventListener("keydown",keyboard);
  function click(ray:T.Raycaster,hit?:Point){
    if(!draft.points.length || current){
      const id=manager.pick(ray);
      if(id){edit(id);return}
    }
    if(hit){
      if(current) edit();
      draft.add(hit);
    }
  }
  function visible(value:boolean){
    active=value;
    draft.group.visible=value && !current;
    manager.highlight(value?current:"");
  }
  edit();
  return {updatePassage:manager.updatePassage,finished:manager.finished,obstacles:manager.obstacles,replaceDraft:manager.replaceDraft,drafts:manager.drafts,entries:manager.entries,click,visible,dispose:()=>{window.removeEventListener("keydown",keyboard);manager.dispose()}};
}
