import {walkMeter} from "./life/performance";
import {readCampus} from "./life/campusAdapter";
import {campusLife} from "./life/campus";
import type {Wardrobe} from "./life/people";
import {streetCenter} from "./scene/northQuadrangles";
﻿import {campusLandmarks} from "./scene/campusLandmarks";
import landmarksConfig from "./data/landmarksConfig.json";
import {siteEditor} from "./ui/site";
import {enterWalk} from "./core/walkControls";
import {buildingEditor} from "./ui/buildings";
import "./style.css";
import * as T from "three";
import {createEngine} from "./core/engine";
import config from "./data/layoutConfig.json";
import {blueprintPlane} from "./scene/blueprintPlane";
import {layout,gridFloor,disposeLayer,type Block} from "./scene/gridFloor";
import {highlight,inspector} from "./scene/blockInspector";
import {boundary,measure,targets,type Target,type Point} from "./scene/calibrator";
import {hud,format} from "./ui/hud";

const container=document.querySelector<HTMLElement>("#app")!;
const engine=createEngine(container);
const {scene,camera,renderer,controls:{controls}}=engine;
const key="col3d.layout.v1";
type Saved={widthM:number,heightM:number,target:Target,vertices:Point[]};

async function start(){
  const {mesh,ratio,anisotropy}=await blueprintPlane(renderer);
  const ui=hud(container);
  const {root,el,input,select,button,copy}=ui;
  const buildings=buildingEditor(scene,ui,anisotropy);
  const site=siteEditor(scene,ui,anisotropy);
  const landmarks=campusLandmarks(scene,site.entries,anisotropy,input("finishedBuildings").checked);
  site.subscribe(landmarks.rebuild);
  function showLandmarks(){
    const enabled=input("landmarks").checked;
    landmarks.model.root.visible=enabled;
    site.curb.visible=!enabled;
    site.garden.root.visible=enabled && input('finishedBuildings').checked;
    buildings.replaceDraft(enabled?landmarksConfig.guardCabin.replaceDraftId:"");
  }
  input("landmarks").onchange=showLandmarks;
  showLandmarks();
  const gate=landmarks.config.mainGate;
  const fields=[["gateX","x"],["gateZ","z"],["gateYaw","yawDeg"]] as const;
  let placing=false;
  function placeMode(value:boolean){
    placing=value;
    el("placeGate").classList.toggle("primary",value);
    el("placeGate").textContent=value?"Cancel placement":"Click Floor to Place Gate";
    renderer.domElement.style.cursor=value?"crosshair":"";
    if(value && !input("landmarks").checked){
      input("landmarks").checked=true;
      showLandmarks();
    }
  }
  for(const [id,key] of fields){
    const field=input(id);
    field.value=String(gate[key]);
    field.oninput=()=>{
      if(!Number.isFinite(field.valueAsNumber)) return;
      gate[key]=field.valueAsNumber;
      landmarks.rebuild();
    };
    field.onblur=()=>{field.value=String(gate[key])};
  }
  el("placeGate").onclick=()=>placeMode(!placing);
  el("copyGate").onclick=()=>copy(landmarks.config);
  input("finishedBuildings").onchange=()=>{buildings.finished.visible=input("finishedBuildings").checked;
    site.setHeritageVisible(buildings.finished.visible);
    landmarks.showCompound(buildings.finished.visible);
    site.garden.root.visible=buildings.finished.visible && landmarks.model.root.visible};
  input("draftBuildings").onchange=()=>{buildings.drafts.visible=input("draftBuildings").checked};
  const tabs=["Site","Buildings","Grid","Calibrate"] as const;
  let tab:typeof tabs[number]="Site";
  let saved:Saved|undefined;
  try { saved=JSON.parse(localStorage.getItem(key)??"null") ?? undefined; }
  catch {el("status").textContent="Local calibration unavailable"}
  const width=saved?.widthM??config.widthM;
  const height=saved?.heightM??(saved?saved.widthM*ratio:config.heightM);
  let grid=layout(width,height,config.defaultCellSizeM);
  let layer=gridFloor(grid,anisotropy);
  layer.lines.visible=input("visible").checked;
  scene.add(mesh,layer.floor,layer.lines);
  mesh.scale.set(grid.width,grid.height,1);
  const selected=new Map<number,Block>();
  const zones=new Map<string,{name:string,widthM:number,heightM:number,cellSizeM:number,blockIds:number[]}>();
  const selection=new T.Group();
  let polygon=boundary([]);
  scene.add(selection,polygon);
  let mode:Target|""="";
  let points:Point[]=[];
  const drafts:Record<Target,Point[]>={Field:(config.fieldVertices as Point[]).map(([x,z])=>[x,z]),Campus:[]};
  if(saved?.vertices) drafts[saved.target]=saved.vertices.slice();

  function badge(b?:Block,hit?:Point){
    b??=Array.from(selected.values()).at(-1);
    el("badge").textContent=b?`Block #${b.blockId}   ·   Row ${b.row} / Col ${b.col}\nX ${(hit?.[0]??b.centerX).toFixed(2)} m   Z ${(hit?.[1]??b.centerZ).toFixed(2)} m`:"Click a block · Shift-click to toggle";
  }
  function refresh(){
    while(selection.children.length) disposeLayer(selection.children[0]!);
    for(const b of selected.values()) selection.add(highlight(b,grid.cell));
    el("ids").textContent="Selected · "+([...selected.keys()].join(", ")||"None");
    el("dimensions").textContent=`${format(grid.width)} × ${format(grid.height)} m · ${grid.cols} × ${grid.rows} cells`;
    button("add").disabled=!selected.size;
    badge();
  }
  function draw(){
    disposeLayer(polygon);
    polygon=boundary(points);
    polygon.visible=tab==="Calibrate";
    scene.add(polygon);
    el("trace").hidden=!mode;
    if(!mode) return;
    const {area,perimeter}=measure(points);
    const [a,p]=targets[mode];
    el("metrics").textContent=`${points.length} points · measured / reference\nArea   ${format(area)} / ${format(a)} m²\nPerimeter   ${format(perimeter)} / ${format(p)} m`;
    button("apply").disabled=area<1e-6;
  }
  const picker=inspector(renderer.domElement,camera,()=>grid,badge,(b,hit,shift)=>{
    if(!shift) selected.clear();
    if(selected.has(b.blockId)) selected.delete(b.blockId);
    else selected.set(b.blockId,b);
    refresh();
    badge(b,hit);
  },()=>tab==="Grid",(ray,hit)=>{
    if(tab==="Site" && placing){
      if(hit){
        gate.x=Number(hit[0].toFixed(3));
        gate.z=Number(hit[1].toFixed(3));
        input("gateX").value=String(gate.x);
        input("gateZ").value=String(gate.z);
        landmarks.rebuild();
        placeMode(false);
      }
      return;
    }
    if(tab==="Site") site.click(ray,hit);
    else if(tab==="Buildings") buildings.click(ray,hit);
    else if(tab==="Calibrate" && mode && hit){points.push(hit);draw()}
  });
  scene.add(picker.frame);
  function switchTab(next:typeof tab){
    placeMode(false);
    tab=next;
    picker.clear();
    selection.visible=tab==="Grid";
    polygon.visible=tab==="Calibrate";
    site.visible(tab==="Site");
    buildings.visible(tab==="Buildings");
    for(const item of tabs){
      el(item+"Panel").hidden=item!==tab;
      el(item).classList.toggle("primary",item===tab);
      el(item).setAttribute("aria-pressed",String(item===tab));
    }
  }
  for(const item of tabs) el(item).onclick=()=>switchTab(item);
  switchTab("Site");
  function snap(angled=false){
    controls.enableDamping=false;
    controls.update();
    controls.target.set(0,0,0);
    const span=Math.max(grid.height,grid.width/camera.aspect);
    const distance=span*(angled?1.63:1.32);
    controls.maxDistance=Math.max(900,distance*2);
    camera.far=Math.max(3500,distance*4);
    camera.updateProjectionMatrix();
    camera.position.set(0,angled?.8:1,angled?.6:0).multiplyScalar(distance);
    controls.update();
    controls.enableDamping=true;
  }
  controls.addEventListener("change",()=>{
    el("rose").style.transform=`rotate(${-controls.getAzimuthalAngle()}rad)`;
  });
  function rebuild(w:number,cell:number){
    disposeLayer(layer.floor);
    disposeLayer(layer.lines);
    grid=layout(w,w*ratio,cell);
    mesh.scale.set(w,grid.height,1);
    layer=gridFloor(grid,anisotropy);
    layer.lines.visible=input("visible").checked;
    scene.add(layer.floor,layer.lines);
    selected.clear();
    picker.clear();
    refresh();
  }
  input("opacity").oninput=()=>{
    mesh.material.opacity=input("opacity").valueAsNumber/100;
    el("percent").textContent=input("opacity").value+"%";
  };
  input("visible").onchange=()=>{layer.lines.visible=input("visible").checked};
  select("cell").value=String(grid.cell);
  select("cell").onchange=()=>rebuild(grid.width,Number(select("cell").value));
  el("top").onclick=()=>snap();
  el("angle").onclick=()=>snap(true);
  el("add").onclick=()=>{
    const name=input("name").value.trim();
    if(!name){input("name").focus();return}
    const id=JSON.stringify([name,grid.width,grid.cell]);
    const blockIds=[...new Set([...(zones.get(id)?.blockIds??[]),...selected.keys()])].sort((a,b)=>a-b);
    zones.set(id,{name,widthM:grid.width,heightM:grid.height,cellSizeM:grid.cell,blockIds});
    el("zones").replaceChildren(...Array.from(zones.values(),z=>{
      const item=document.createElement("div");
      item.textContent=`${z.name} (${z.cellSizeM} m) · ${z.blockIds.join(", ")}`;
      return item;
    }));
    selected.clear();
    input("name").value="";
    refresh();
  };
  el("copyZones").onclick=()=>copy([...zones.values()]);
  select("mode").onchange=()=>{
    mode=select("mode").value as Target|"";
    points=mode?drafts[mode]:[];
    draw();
  };
  el("undo").onclick=()=>{points.pop();draw()};
  el("clear").onclick=()=>{points.length=0;draw()};
  const exportLayout=()=>({...config,...saved,widthM:grid.width,heightM:grid.height,defaultCellSizeM:grid.cell});
  el("apply").onclick=()=>{
    if(!mode) return;
    const scale=Math.sqrt(targets[mode][0]/measure(points).area);
    const w=grid.width*scale;
    const count=Math.ceil(w/5)*Math.ceil(w*ratio/5);
    if(!Number.isFinite(w)||count>40000){
      el("status").textContent="Boundary too small for the grid memory budget. Trace the full outline.";
      return;
    }
    for(const draft of Object.values(drafts)) for(const p of draft){p[0]*=scale;p[1]*=scale}
    saved={widthM:w,heightM:w*ratio,target:mode,vertices:points.map(([x,z])=>[x,z])};
    rebuild(w,grid.cell);
    draw();
    snap();
    const json=JSON.stringify(exportLayout(),null,2);
    console.log(json);
    try{localStorage.setItem(key,json);el("status").textContent="Calibration saved locally"}
    catch{el("status").textContent="Storage unavailable · Copy Layout JSON to save"}
  };
  el("copyLayout").onclick=()=>copy(exportLayout());
  refresh();
  draw();
  snap();
  const panel=root.querySelector("details")!;
  const joystick=input("joystick");
  joystick.checked=navigator.maxTouchPoints>0 || matchMedia("(pointer: coarse)").matches;
  let exitWalk:(()=>void)|undefined;
  let gridVisible=false;
  let wardrobe:Wardrobe|undefined;
  let loading=false,disposed=false;
  async function toggleWalk(){
    if(loading)return;
    if(!exitWalk&&input("life").checked&&!wardrobe){
      loading=true;
      el("walk").textContent="Loading people…";
      try{
        const {loadPeople}=await import("./life/people");
        wardrobe=await loadPeople();
        if(disposed){wardrobe.dispose();return}
      }catch(error){
        if(disposed)return;
        console.error(error);
        input("life").checked=false;
        el("status").textContent="People could not load. Re-enable the option to retry.";
      }finally{loading=false}
    }
    placeMode(false);
    const walking=!exitWalk;
    el("walk").textContent=walking?"Exit Walk":"Walk Campus";
    el("walk").blur();
    panel.hidden=walking;
    el("refs").hidden=el("rose").hidden=walking;
    el("joystickLabel").hidden=el("walkHint").hidden=!walking;
    picker.enable(!walking);
    if(exitWalk){
      exitWalk();
      buildings.updatePassage(false);
      exitWalk=undefined;
      layer.lines.visible=gridVisible;
      switchTab(tab);
    }else{
      gridVisible=layer.lines.visible;
      layer.lines.visible=selection.visible=polygon.visible=false;
      buildings.visible(false);
      site.visible(false,true);
      const {root:layer3D,colliders,angle,spawn}=landmarks.model;
      const obstacles=buildings.obstacles();
      site.setAcademicBuildings(obstacles);
      const start=select("walkStart").value;
      const onField=start==="field";
      const map=readCampus(obstacles,site.entries,landmarks.config);
      const view=map.view(start);
      const meter=new URLSearchParams(location.search).has("perf")?walkMeter(renderer):undefined;
      const life=wardrobe&&input("life").checked?campusLife(scene,wardrobe,map,
        site.getGroundElevationAt,layer3D.visible,input("field").checked,renderer,camera,meter):undefined;
      const leave=enterWalk(engine,obstacles,grid,root,joystick,(x,z,foot)=>{
        buildings.updatePassage(Math.hypot(x-streetCenter[0],z-streetCenter[1])<6);
        return site.getGroundElevationAt(x,z,foot);
      },el("elev"),
        view?.yaw??(onField?-Math.PI/2:angle),view?.spawn??(onField?[-30,40]:spawn),layer3D.visible?{...colliders,garden:site.garden.root.visible?site.garden:undefined}:undefined,input("field").checked,life);
      exitWalk=()=>{meter?.dispose();leave()};
    }
  }
  function shortcut(e:KeyboardEvent){
    if(e.code!=="KeyV" || e.repeat || e.ctrlKey || e.altKey || e.metaKey ||
      root.querySelector("dialog[open]")) return;
    if(e.target instanceof HTMLElement && (e.target.isContentEditable ||
      e.target.matches("textarea,select,input:not([type=checkbox],[type=range])"))) return;
    e.preventDefault();
    toggleWalk();
  }
  el("walk").onclick=toggleWalk;
  window.addEventListener("keydown",shortcut);
  engine.start();
  import.meta.hot?.dispose(()=>{
    window.removeEventListener("keydown",shortcut);
    exitWalk?.();
    disposed=true;
    wardrobe?.dispose();
    landmarks.dispose();
    site.dispose();
    buildings.dispose();
    picker.dispose();
    root.remove();
    disposeLayer(scene);
    engine.dispose();
  });
}
start().catch(error=>{console.error(error);container.textContent="Unable to load the campus plan."});
