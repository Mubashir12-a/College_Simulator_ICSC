import {categories} from "../types/mapData";
import {targets} from "../scene/calibrator";
export const format=(n:number)=>n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});

export function hud(container:HTMLElement){
  const root=document.createElement("div");
  root.innerHTML=`
    <div class="absolute top-4 left-4 flex items-center gap-2">
      <div class="rounded-full bg-white shadow-md size-16 grid place-items-center text-center font-bold leading-4 text-slate-600" id="rose">
        <div><strong class="text-teal-700">N</strong><br>W　✧　E<br>S</div>
      </div>
      <button id="walk" class="primary shadow-md whitespace-nowrap" title="Toggle walkthrough (V)">Walk Campus</button>
      <button id="refs" class="shadow-sm">Reference Image</button>
    </div>
    <label id="joystickLabel" hidden class="absolute top-4 right-4 rounded-lg bg-white/90 p-2 shadow">
      <input id="joystick" type="checkbox"> Touch Joystick
    </label>
    <div hidden id="walkHint" class="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-max max-w-[94vw] rounded-full bg-slate-950/65 text-white px-4 py-2 text-center">WASD move · Shift sprint · Click/Drag look · V exit walk · <span id="elev" class="tabular-nums"></span></div>
    <details open class="absolute top-4 right-4 w-72 max-w-[92vw] max-h-[94dvh] overflow-auto rounded-2xl bg-white/95 shadow-xl backdrop-blur">
      <summary class="cursor-pointer p-4 font-bold tracking-wide text-sm">Col_3D　<span class="text-teal-700">Campus model</span></summary>
      <section>
        <label>Satellite opacity <output id="percent" class="float-right">55%</output>
        <input id="opacity" class="w-full accent-teal-700" type="range" value="55"></label>
        <div class="flex items-center justify-between"><label><input id="visible" type="checkbox"> Numbered grid</label>
        <select aria-label="Cell size" id="cell"><option value="10">10 m</option><option value="20">20 m</option><option value="5">5 m</option></select></div>
        <label><input type="checkbox" id="finishedBuildings" checked> Show Finished Buildings</label>
        <div class="flex justify-between gap-1"><label><input type="checkbox" id="draftBuildings" checked> Show Draft Buildings</label>
        <label><input type="checkbox" id="landmarks" checked> Show Landmarks</label></div>
        <div class="flex justify-between"><label><input type="checkbox" id="field" checked> Show Playing Field</label>
        <label><input type="checkbox" id="pitch" checked> Cricket pitch</label></div>
        <label><input type="checkbox" id="life" checked> People and traffic in Walk</label>
        <label class="flex items-center justify-between">Walk start
          <select id="walkStart"><option value="gate">Main Gate</option><option value="field">Playing Field</option><option value="parking">Scooter parking</option><option value="north">North car park</option><option value="class">Classroom</option><option value="grille">Department gate</option></select>
        </label>
        <div class="flex gap-2"><button id="top">Top-down 2D</button><button id="angle">Angled view</button></div>
      </section>
      <nav class="flex gap-1 px-3 pb-2">
        <button id="Site">Site</button><button id="Buildings">Buildings</button><button id="Grid">Grid</button><button id="Calibrate">Calibrate</button>
      </nav>
      <section id="SitePanel">
        <details class="rounded-lg border border-slate-200 p-2">
          <summary class="cursor-pointer font-semibold">Gate Placement</summary>
          <div class="grid grid-cols-3 gap-1 my-2">
            <label>X<input class="w-full" id="gateX" type="number" step="0.1"></label>
            <label>Z<input class="w-full" id="gateZ" type="number" step="0.1"></label>
            <label>Yaw (°)<input class="w-full" id="gateYaw" type="number" step="0.5"></label>
          </div>
          <button class="w-full" id="placeGate">Click Floor to Place Gate</button>
          <button class="w-full mt-1" id="copyGate">Copy landmarksConfig.json</button>
        </details>
        <div class="flex items-center justify-between"><b id="siteTitle">New feature</b><button id="siteNew" class="max-w-20">+ New</button></div>
        <select id="preset" aria-label="Site preset">
          <option>Road (Ribbon 6 m, +0.30 m)</option>
          <option>Road / Plaza (Polygon, +0.30 m)</option>
          <option>Footpath (Polygon, +0.52 m)</option>
          <option>Footpath (Ribbon 1.3 m, +0.52 m)</option>
          <option>Chinar Tree Box (Polygon, +0.35 m)</option>
          <option>Building Plinth (Polygon, +0.90 m)</option>
          <option>Courtyard Lawn (Polygon, +0.30 m)</option>
        </select>
        <input id="siteName" placeholder="Feature name" aria-label="Feature name">
        <select id="kind" aria-label="Feature kind">
          <option value="road">Road / Plaza</option><option value="footpath">Footpath</option>
          <option value="tree_box">Tree box</option><option value="plinth">Plinth</option><option value="lawn">Lawn</option>
        </select>
        <div class="grid grid-cols-2 gap-2">
          <label>Elevation (m)<input class="w-full" type="number" min=".01" step=".01" id="level"></label>
          <label id="widthLabel">Width (m)<input class="w-full" type="number" min=".01" step=".05" id="siteWidth"></label>
          <label id="rimLabel">Rim (m)<input class="w-full" type="number" min="0" step=".01" id="rim"></label>
        </div>
        <div id="siteInfo" class="text-teal-800 tabular-nums"></div>
        <div id="siteDraft" class="grid gap-2">
          <div class="flex gap-2"><button id="siteUndo">Undo Point</button><button id="siteClear">Clear Draft</button></div>
          <button id="siteCreate" class="primary">Create Feature</button>
        </div>
        <button id="siteDelete" class="text-red-700">Delete Feature</button>
        <div id="siteList" class="flex flex-col gap-1 max-h-32 min-h-0 overflow-y-auto"></div>
        <button id="siteCopy">Copy siteData.json</button>
        <button id="siteDownload">Download siteData.json</button>
        <button id="siteReset">Reset to siteData.json</button>
      </section>
      <section id="BuildingsPanel">
        <div class="flex items-center justify-between"><b id="title">New building</b><button id="new" class="max-w-20">+ New</button></div>
        <label>Name<input class="w-full" id="buildingName" placeholder="Building name"></label>
        <label>Category<select class="w-full capitalize" id="category">${categories.map(c=>`<option value="${c}">${c}</option>`).join("")}</select></label>
        <div class="grid grid-cols-2 gap-2">
          <label>Floors<input class="w-full" type="number" id="floors" min="1" value="3"></label>
          <label>Height (m)<input class="w-full" type="number" id="height" min="0.01" step="any" value="10"></label>
        </div>
        <div id="area" class="text-teal-800 tabular-nums"></div>
        <div id="draft" class="grid gap-2">
          <div class="flex gap-2"><button id="back">Undo Point</button><button id="discard">Clear Draft</button></div>
          <button class="primary" id="create">Create 3D Building</button>
        </div>
        <button id="delete" class="text-red-700">Delete Building</button>
        <b id="count"></b>
        <div id="list" class="flex flex-col gap-1 max-h-40 min-h-0 overflow-y-auto"></div>
        <button id="copyMap">Copy mapData.json</button>
        <button id="download">Download mapData.json</button>
        <button id="reset">Reset to mapData.json</button>
      </section>
      <section id="GridPanel" hidden>
        <div id="badge" class="rounded-lg bg-teal-50 p-2 text-teal-900 tabular-nums whitespace-pre-line"></div>
        <div id="ids" class="max-h-16 overflow-auto"></div>
        <input id="name" placeholder="Zone name" aria-label="Zone name">
        <button id="add">Add Selected to Zone</button>
        <div id="zones" class="break-words max-h-24 overflow-auto"></div>
        <button id="copyZones">Copy Zones JSON</button>
      </section>
      <section id="CalibratePanel" hidden>
        <b>Area calibrator</b>
        <select id="mode" aria-label="Calibration mode"><option value="">Choose boundary</option>
        ${Object.entries(targets).map(([key,[area]])=>`<option value="${key}">Calibrate ${key} (${format(area)} m²)</option>`).join("")}</select>
        <div id="trace" class="grid gap-2">
          <div id="metrics" class="whitespace-pre-line tabular-nums"></div>
          <div class="flex gap-2"><button id="undo">Undo Point</button><button id="clear">Clear</button></div>
          <button id="apply" class="primary">Apply Scale</button>
        </div>
        <div id="dimensions"></div>
        <button id="copyLayout">Copy Layout JSON</button>
      </section>
      <output id="status" class="block px-4 pb-2 text-teal-800" role="status"></output>
    </details>
    <dialog class="m-auto rounded-xl p-4 w-[96vw] backdrop:bg-slate-950/60">
      <form method="dialog"><button class="float-right">Close</button></form><h2 class="font-bold py-2">Boundary references</h2>
      <div class="grid grid-cols-2 gap-3">${["campus","field"].map(k=>`<figure class="capitalize">${k}<img class="max-h-[75vh] object-contain" src="/assets/${k}-boundary-ref.jpg" alt="${k} boundary"></figure>`).join("")}</div>
    </dialog>`;
  container.append(root);
  const el=(id:string)=>root.querySelector<HTMLElement>("#"+id)!;
  const input=(id:string)=>root.querySelector<HTMLInputElement>("input#"+id)!;
  const select=(id:string)=>root.querySelector<HTMLSelectElement>("select#"+id)!;
  const button=(id:string)=>root.querySelector<HTMLButtonElement>("button#"+id)!;
  el("refs").onclick=()=>root.querySelector("dialog")!.showModal();
  async function copy(data:unknown){
    const json=JSON.stringify(data,null,2);
    try{await navigator.clipboard.writeText(json);el("status").textContent="JSON copied";}
    catch{window.prompt("Copy JSON",json)}
  }
  return {root,el,input,select,button,copy};
}
