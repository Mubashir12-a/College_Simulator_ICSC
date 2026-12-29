import settings from "../data/landmarksConfig.json";
import map from "../data/mapData.json";
import {quadPoint,westQuad} from "./northQuadrangles";
import {managementCenter} from "./libraryCourtyardBuildings";
import {plazaNotices} from "./landmarkMaterials";
import data from "../data/siteData.json";
import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {contains,slab} from "./siteGeometry";
import type {Materials} from "./siteMaterials";
import type {SitePoint as P} from "../types/siteData";
import {courtyardBlocks,lawnPavers,plazaSigns} from "./buildingMaterials";

export const courtyardTrees=[[-103.87,-25.58,.28,8.5],[-99.1,-29.73,.13,3.4]] as const;

// Coordinates follow Footpath 5. u is metres west of the wall and
// s is the distance south from its Library end.
const path=data.features.find(f=>f.id===settings.westPathId)!;
const [southEnd,northEnd]=path.points;
const length=Math.hypot(southEnd[0]-northEnd[0],southEnd[1]-northEnd[1]);
const c=(southEnd[1]-northEnd[1])/length,d=(northEnd[0]-southEnd[0])/length;
const wall=(path.widthM??1.9)/2+.12;
const station=settings.sideGate.stationM;
const yaw=Math.atan2(-d,c);
export function yardPoint(u:number,s:number):P{
  return [northEnd[0]-c*(wall+u)-d*s,northEnd[1]-d*(wall+u)+c*s];
}
function yardRect(a:number,b:number,x:number,z:number):P[]{
  return [yardPoint(a,b),yardPoint(x,b),yardPoint(x,z),yardPoint(a,z)];
}
const centerU=3.62,centerS=5.64,scale=5.45/6.1;
export const badmintonPoles=[-1,1].map(sign=>{
  const [x,z]=yardPoint(centerU+sign*2.725,centerS);
  return {x,z,radius:.035};
});

export function yardPaint(strip:(p:P[],y:number,loop:boolean,half:number)=>void){
  function line(a:number,b:number,x:number,z:number){
    strip([yardPoint(centerU+a*scale,centerS+b*scale),yardPoint(centerU+x*scale,centerS+z*scale)],.346,false,.021);
  }
  for(const sign of [-1,1]){
    for(const x of [2.59,3.05])line(sign*x,-6.7,sign*x,6.7);
    for(const z of [1.98,5.94,6.7])line(-3.05,sign*z,3.05,sign*z);
    line(0,sign*1.98,0,sign*6.7);
  }
  for(let i=0;i<=3;i++){
    const u=10+i*3.18;
    strip([yardPoint(u,12.16),yardPoint(u,17.55)],.345,false,.05);
  }
  strip([yardPoint(10,12.16),yardPoint(19.54,12.16)],.345,false,.05);
}

function badmintonNet(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d")!;
  ctx.fillStyle="black";ctx.fillRect(0,0,512,512);
  ctx.fillStyle="white";
  for(let i=0;i<512;i+=32){
    ctx.fillRect(i,0,3,512);ctx.fillRect(0,i,512,3);
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(7,1);
  const net=new T.Mesh(new T.PlaneGeometry(5.45,.76),new T.MeshStandardMaterial({
    color:0x202927,alphaMap:map,alphaTest:.3,side:T.DoubleSide,transparent:true,
    opacity:.82,depthWrite:false,forceSinglePass:true
  }));
  const [x,z]=yardPoint(centerU,centerS);
  net.position.set(x,1.51,z);net.rotation.y=yaw;
  net.receiveShadow=true;
  return net;
}

export const noticeKiosk={x:-50.98,z:-39.3,turn:.65};

export function libraryLawn(materials:Materials,anisotropy:number){
  const root=new T.Group();
  root.name="Library Lawn";
  const walls:P[][]=[], shrubs:{x:number;z:number;radius:number}[]=[];
  const zones:{points:P[];height:number;holes:P[][]}[]=[];
  const paving=lawnPavers(anisotropy);
  const surfaces=new Map<T.Material,T.BufferGeometry[]>();
  const rect=(a:number,b:number,x:number,z:number):P[]=>[[a,b],[x,b],[x,z],[a,z]];
  function surface(points:P[],height:number,mat:T.Material,holes:P[][]=[]){
    const mesh=slab(points,height,mat,holes);
    const list=surfaces.get(mat)??[];
    list.push(mesh.geometry.rotateX(-Math.PI/2));
    surfaces.set(mat,list);
    zones.push({points,height,holes});
  }
  // The west facade leans slightly west toward its southern corner.
  const management=map.buildings.find(b=>b.facadePreset==="library_mgmt_veranda")!.footprint as P[];
  const center=-31.60566;
  const north=(x:number)=>-44.25+.15*(x+70);
  const west=-105, east=-68.48;
  const plaza=data.features.find(f=>f.name==="Road / Plaza 4")!;
  const lane:P[]=[[west,north(west)-3.8],[-68.48,-47.1],[-68.48,-48.2],[-56.78,-46.23],
    [-48.32,-45.65],[-39.37,-44.06],[-38.86,-48.1],[-37.51,-48.1],
    ...plaza.points.slice(0,10).reverse() as P[],[-57.94,-15.31],[-89.84,-19.69],
    // Tuck the asphalt a few centimetres under the Library wall.
    [-71.18,-21.63],[-54.91,-19.75],[-52.94,-39.26],[-68.48,-41.57],
    [east,north(east)],[west,north(west)]];
  surface(lane,.30,materials.road);
  // The kiosk is the hinge between the Library frontage and the alley rail.
  const {x:kx,z:kz,turn}=noticeKiosk;
  function local(x:number,z:number,angle:number){
    return (u:number,d:number):P=>[x+u*Math.cos(angle)+d*Math.sin(angle),
      z-u*Math.sin(angle)+d*Math.cos(angle)];
  }
  const kiosk=local(kx,kz,turn);
  const south:P=[-52.94,-19.88],corner:P=[-51.27,-36.58];
  const pole:P=[-43.83,-43.53],libraryPole:P=[-52.48,-33.45];
  surface([[-54.86,-19.7],south,corner,kiosk(-1.2,0),[-52.91,-39.34]],.34,materials.lawn);
  const curbRuns:[P,P][]=[[south,corner],[corner,kiosk(-1.2,0)],
    [kiosk(1.2,0),[-46.57,-41.97]],[[-45.04,-42.84],pole]];
  function footprint(a:P,b:P,width:number){
    const angle=Math.atan2(a[1]-b[1],b[0]-a[0]),length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const at=local(...a,angle);
    return [at(0,-width/2),at(length,-width/2),at(length,width/2),at(0,width/2)];
  }
  function curb(points:P[]){
    surface(points,.60,materials.plinth);
    walls.push(points);
  }
  for(const [a,b] of curbRuns)curb(footprint(a,b,.35));
  curb([kiosk(-1.26,-.49),kiosk(1.26,-.49),kiosk(1.26,.49),kiosk(-1.26,.49)]);
  // All blueprint dimensions use the West Quadrangle's local east/south axes.
  const Q=quadPoint, G=westQuad.x;
  const origin=Q(0,0), axis=Q(1,0),rot=Math.atan2(origin[1]-axis[1],axis[0]-origin[0]);
  const localU=([x,z]:P)=>(x-origin[0])*Math.cos(rot)-(z-origin[1])*Math.sin(rot);
  const localZ=([x,z]:P)=>(x-origin[0])*Math.sin(rot)+(z-origin[1])*Math.cos(rot);
  const cross=localU(management[5])-managementCenter,left=cross-1.5,right=cross+1.5;
  const lo=center-1.15,hi=center+1.15;
  const box=(a:number,b:number,x:number,z:number)=>[Q(a,b),Q(x,b),Q(x,z),Q(a,z)];
  const grass=(a:number,b:number,x:number,z:number)=>surface(box(a,b,x,z),.34,materials.lawn);
  const pathPad=(a:number,b:number,x:number,z:number)=>surface(box(a,b,x,z),.36,paving);
  pathPad(-88,10.8,G-3.3,14);
  pathPad(G-3.3,10.8,G+3.3,11.8);
  pathPad(G+3.3,10.8,-30.75,12.4);
  pathPad(G+3.3,12.4,-44.55,14);
  pathPad(left,14,right,40);
  const spur=localZ([-73.9,center]);
  surface([Q(right,spur-1.4),Q(-51.25,spur-1.4),[-73.9,lo],[-73.9,hi],Q(-51.25,spur+1.4),Q(right,spur+1.4)],.36,paving);
  pathPad(-85,40,-75.6,44.65);
  grass(-85,14,left,40);
  grass(right,14,-51.25,spur-1.4);
  grass(right,spur+1.4,-51.25,44.65);
  grass(-63.07,40,right,44.65);
  grass(-51.25,14,-44.55,20.35);
  // The two planting strips taper into the unchanged surveyed porch and stair cheeks.
  surface([Q(-51.25,20.35),Q(-46.5,20.35),[-69.5,center-2.85],[-72.84,center-2.85],
    [-72.84,lo],[-73.9,lo],Q(-51.25,spur-1.4)],.34,materials.lawn);
  surface([Q(-51.25,spur+1.4),[-73.9,hi],[-72.84,hi],[-72.84,center+2.85],
    [-69.43,center+2.85],Q(-46.1,40.7),Q(-48.74,41.16),Q(-51.25,41.16)],.34,materials.lawn);
  grass(-51.25,41.16,-48.74,43.65);
  grass(-51.25,43.65,-41,44.65);
  const yard=box(-95.8,40,-85,45);
  surface(yard,.34,materials.tree_box);
  const blocks=courtyardBlocks(anisotropy);
  const terrace=box(-44.55,12.4,-30.75,20.25);
  surface(terrace,.94,blocks);
  surface(box(-44.42,12.53,-30.88,20.12),.95,materials.lawn);
  walls.push(terrace);
  const landing=box(G-3.3,11.8,G+3.3,14.6);
  surface(landing,1.88,blocks);
  for(const sign of [-1,1]){
    const edge=G+sign*3.3;
    for(let i=0;i<8;i++){
      const a=edge+sign*i*.28;
      surface(box(a,11.9,a+sign*.28,13.9),1.88-.19*i,blocks);
    }
    for(const v of [11.9,13.9])walls.push(box(edge,v-.045,edge+sign*2.24,v+.045));
    walls.push(box(edge-.045,13.9,edge+.045,14.6));
    walls.push(box(edge,10.8,G+sign*1.5,11.8));
  }
  walls.push(box(G-3.3,14.52,G+3.3,14.61));
  for(let i=0;i<3;i++)surface(box(G-1.5,10.9+i*.3,G+1.5,11.2+i*.3),1.265+(i+1)*.615/3,blocks);
  surface(rect(-72.04,center-2.85,-69.43,center+2.85),.60,materials.plinth);
  for(const z of [center-2.85,hi]){
    surface(rect(-72.84,z,-72.44,z+1.7),.44,materials.plinth);
    surface(rect(-72.44,z,-72.04,z+1.7),.52,materials.plinth);
  }
  const ramp=(x:number)=>.36+.24*(x+73.9)/1.86;
  const slope=slab(rect(-73.9,lo,-72.04,hi),.36,materials.plinth).geometry.rotateX(-Math.PI/2);
  const pos=slope.attributes.position;
  for(let i=0;i<pos.count;i++) if(pos.getY(i)>.2) pos.setY(i,ramp(pos.getX(i)));
  slope.computeVertexNormals();surfaces.get(materials.plinth)!.push(slope);
  // The court and parking share the site's .34 m macadam foundation.
  const courtTint=materials.plinth.clone();
  courtTint.color.set(0x549371);
  courtTint.polygonOffset=true;
  courtTint.polygonOffsetFactor=-1;
  courtTint.polygonOffsetUnits=-1;
  surface(yardRect(.22,-.89,7.09,12.33),.341,courtTint);
  surface(yardRect(2.15,-3.49,15.25,-1.04),.35,paving);
  const net=badmintonNet();
  root.add(net);
  for(const post of badmintonPoles)shrubs.push(post);
  const halfGate=settings.sideGate.openingM/2;
  const run=2.4;
  const yardHeight=(u:number)=>.52-.18*(u+.12)/run;
  const rampGeo=slab(yardRect(-.12,station-halfGate,run-.12,station+halfGate),.52,materials.plinth)
    .geometry.rotateX(-Math.PI/2);
  const vertices=rampGeo.attributes.position;
  for(let i=0;i<vertices.count;i++)if(vertices.getY(i)>.1){
    const u=(northEnd[0]-vertices.getX(i))*c+(northEnd[1]-vertices.getZ(i))*d-wall;
    vertices.setY(i,yardHeight(u));
  }
  rampGeo.computeVertexNormals();
  surfaces.get(materials.plinth)!.push(rampGeo);
  for(const [mat,list] of surfaces){
    const mesh=new T.Mesh(mergeGeometries(list),mat);
    mesh.receiveShadow=true;root.add(mesh);
    list.forEach(g=>g.dispose());
  }
  // One colored box batch for rails, bench slats, shelters, curbs and kiosk.
  const boxes:T.Matrix4[]=[],colors:T.Color[]=[];
  const V=T.Vector3;
  function part(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,yaw=0){
    boxes.push(new T.Matrix4().compose(new V(x,y,z),
      new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0,"YXZ")),new V(w,h,d)));
    colors.push(new T.Color(color));
  }
  function yardBox(color:number,u:number,s:number,y:number,w:number,h:number,depth:number){
    const [x,z]=yardPoint(u,s);
    part(color,x,y,z,w,h,depth,0,yaw);
  }
  for(const {x,z} of badmintonPoles)part(0x214539,x,1.115,z,.07,1.55,.07,0,yaw);
  yardBox(0xf5f3ee,centerU,centerS,1.875,5.52,.04,.044);
  function edging(u:number,s:number,w:number,depth:number){
    yardBox(0xd2cec2,u,s,.377,w,.086,depth);
    zones.push({points:yardRect(u-w/2,s-depth/2,u+w/2,s+depth/2),height:.42,holes:[]});
  }
  edging(.23,5.75,.14,13.4);
  for(const sign of [-1,1])edging(centerU+sign*2.22,12.42,2.38,.14);
  edging(19.91,15.46,.15,8.05);
  edging(14.98,11.78,9.8,.15);
  edging(9.83,-3.46,10.68,.1);
  edging(11.08,-1.06,8.15,.1);
  const iron=0x49342b,green=0x216452;
  const wires:number[]=[];
  function rail(a:number,b:number,x:number,z:number){
    const length=Math.hypot(x-a,z-b),n=Math.ceil(length/2.2);
    const side=.07*(z-b)/length,end=.07*(x-a)/length;
    part(0xdfdcd1,(a+x)/2,.37,(b+z)/2,length,.06,.14,0,-Math.atan2(z-b,x-a));
    const curb:P[]=[[a-side,b+end],[x-side,z+end],[x+side,z-end],[a+side,b-end]];
    zones.push({points:curb,height:.40,holes:[]});
    walls.push(curb);
    const point=(t:number,y:number)=>new V(a+t*(x-a),y,b+t*(z-b));
    for(let i=0;i<=n;i++){
      const p=point(i/n,1.18);
      part(iron,p.x,.81,p.z,.06,.86,.06);
      if(i===n) break;
      const q=(u:number)=>point((i+u)/n,1.13-.84*u*(1-u));
      for(let k=0;k<8;k++) wires.push(...q(k/8).toArray(),...q((k+1)/8).toArray());
    }
  }
  // Keep the north walk, the PG approach and the porch junction open.
  const chainRun=(a:number,b:number,x:number,z:number)=>rail(...Q(a,b),...Q(x,z));
  chainRun(-84.85,14.1,left-.1,14.1);
  chainRun(-84.85,39.9,left-.1,39.9);
  chainRun(left-.1,14.1,left-.1,33.9);
  chainRun(left-.1,36.1,left-.1,39.9);
  chainRun(right+.1,14.1,G-3.5,14.1);
  for(const sign of [-1,1]){
    const v=spur+sign*1.5;
    chainRun(right+.1,v,-51.3,v);
    chainRun(right+.1,v,right+.1,spur+sign*4.25);
    chainRun(right+.1,spur+sign*6.55,right+.1,sign<0?14.1:44.45);
  }
  const piece=(color:number,u:number,y:number,v:number,w:number,h:number,d:number,tilt=0,angle=0)=>{
    const [x,z]=Q(u,v);part(color,x,y,z,w,h,d,tilt,rot+angle);
  };
  const cap=0xd3cec1,metal=0x24443d;
  for(const v of [12.47,20.18])piece(cap,-37.65,.955,v,13.8,.05,.14);
  for(const u of [-44.48,-30.82])piece(cap,u,.955,16.325,.14,.05,7.57);
  piece(cap,G,1.864,13.2,6.63,.036,2.82);
  for(const y of [2,2.85])piece(metal,G,y,14.55,6.6,.06,.065);
  for(let i=0;i<=44;i++){
    const w=i%11?.03:.075;
    piece(metal,G-3.3+i*.15,2.38,14.55,w,1,w);
  }
  for(const sign of [-1,1]){
    const edge=G+sign*3.3;
    for(let i=0;i<8;i++)piece(cap,edge+sign*(i+.5)*.28,1.864-i*.19,12.9,.28,.036,2.04);
    piece(metal,edge,2.85,14.225,.06,.06,.65);
    for(const v of [11.9,13.9]){
      for(let i=0;i<8;i++)piece(metal,edge+sign*(i+.5)*.28,2.33-i*.19,v,.045,.94,.045);
      piece(metal,edge+sign*1.12,2.14,v,.06,.06,Math.hypot(2.24,1.52),Math.atan2(1.52,2.24),sign*Math.PI/2);
    }
  }
  const [treeX,treeZ]=courtyardTrees[0];
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    for(const [r,y,w,h,d,color] of [[1.05,.55,.193,.38,.2,0xaaa79e],[1.05,.755,.203,.05,.23,cap],[.48,.42,.171,.12,.96,0x58432e]])
      part(color,treeX+r*Math.sin(a),y,treeZ+r*Math.cos(a),w,h,d,0,a);
  }
  // Rotate each salvaged frame as a unit, then settle its lowest corner on the soil.
  const wood=0x6e5138,paint=0x4c6452,rust=0x4a3e38;
  function salvage(u:number,v:number,kind:string,angle:number,roll:number,base=.34){
    const start=boxes.length,[x,z]=Q(u,v);
    const frame=new T.Matrix4().makeRotationFromEuler(new T.Euler(roll,rot+angle,0,"YXZ"));
    const desk=kind==="desk",w=desk?1.78:.46,h=desk?.73:.44;
    if(kind==="panel")part(wood,0,0,0,1.28,.07,.81);
    else{
      for(const side of [-1,1]){
        for(const end of [-1,1])part(rust,side*(w/2-.04),h/2,end*.19,.038,h,.038);
        part(rust,side*(w/2-.04),.18,0,.04,.04,.42);
      }
      part(rust,0,.27,.18,w,.036,.04);
      for(let j=-1;j<=1;j++)part(j===1?paint:wood,0,h,j*.16,w,.057,.15);
      if(kind==="chair"){
        for(const side of [-1,1])part(rust,side*.19,.64,.19,.035,.48,.035);
        part(paint,0,.79,.2,w,.17,.045);
      }
      if(desk){
        for(const side of [-1,1])part(rust,side*.72,.21,.62,.05,.42,.05);
        part(wood,0,.43,.62,w,.065,.3);
      }
    }
    let low=Infinity;
    for(const m of boxes.slice(start)){
      const e=m.premultiply(frame).elements;
      low=Math.min(low,e[13]-(Math.abs(e[1])+Math.abs(e[5])+Math.abs(e[9]))/2);
    }
    for(let i=start;i<boxes.length;i++)boxes[i].setPosition(new V().setFromMatrixPosition(boxes[i]).add(new V(x,base-low,z)));
  }
  for(const [u,v,a] of [[-94,41.4,.17],[-90.5,43.25,-.27],[-86.7,41.47,.35]]){
    salvage(u,v,"desk",a,0);
    salvage(u+.08,v,"desk",a-.16,Math.PI,1.10);
    walls.push(box(u-1.14,v-.75,u+1.14,v+1.13));
  }
  for(const [i,[u,v]] of [[-94.7,44],[-93.6,43.8],[-92.4,42.5],[-91.8,40.8],[-89,41],[-88.2,43.6],[-86.9,44],[-85.6,43.4]].entries()){
    salvage(u,v,i%3?"chair":"stool",i*1.7,i%2?1.57:0);
    if(i===2)salvage(u,v,"chair",.4,Math.PI,.82);
    const [x,z]=Q(u,v);shrubs.push({x,z,radius:.39});
  }
  for(const u of [-90.7,-88.95]){
    salvage(u,40.43,"panel",.05,1.28);
    piece(rust,u,.85,40.71,.055,1.04,.05,.42);
    walls.push(box(u-.7,40,u+.7,40.92));
  }
  for(const v of [40.06,44.94])piece(0x91877a,-90.4,.4,v,10.8,.14,.12);
  for(const u of [-95.74,-85.06])piece(0x91877a,u,.4,42.5,.12,.14,4.76);
  const line=new T.BufferGeometry();
  const chain=new T.LineBasicMaterial({color:iron});
  root.add(new T.LineSegments(line,chain));

  const plants:T.Matrix4[]=[],tints:T.Color[]=[];
  function plant(x:number,z:number,r:number,h:number,solid=true,base=solid ? .34 : .55,depth=r){
    plants.push(new T.Matrix4().compose(new V(x,base+h/2,z),new T.Quaternion(),new V(r,h,depth)));
    tints.push(new T.Color(solid?0x528454:0x91b575));
    if(solid) shrubs.push({x,z,radius:r*.76});
  }
  for(const sign of [-1,1]){
    for(let i=0;i<4;i++)plant(...Q(right+2+i*3.25,spur+sign*2.4),.62,2.44+i*.16);
    plant(...Q(-48,spur+sign*6.5),.54,1.64);
  }
  for(const u of [-42,-38,-34])plant(...Q(u,16.4),.82,1.54,true,.95);
  for(let i=0;i<9;i++)plant(...Q(-83+i*1.4,15.2),.4,.6);
  for(let i=0;i<24;i++){
    const u=-95.45+(i*3.71)%10,v=40.34+(i*1.43)%4.32;
    plant(...Q(u,v),.53,.09,false,.30,.68);
    for(let k=-2;k<=2;k++){
      const h=.28+.22*Math.cos(i+k)**2;
      piece(k%2?0x647033:0x899546,u+.05*k,.34+h*.46,v,.048,h,.025,k*.24,i*.8);
    }
  }
  // Positive local Z is the backrest. Rotate the collider with the shelter.
  function bench(x:number,z:number,yaw:number){
    const at=local(x,z,yaw);
    function piece(color:number,u:number,y:number,d:number,w:number,h:number,depth:number,tilt=0){
      const [px,pz]=at(u,d);
      part(color,px,y,pz,w,h,depth,tilt,yaw);
    }
    walls.push(rect(-1.39,-.72,1.39,.72).map(([u,d])=>at(u,d)));
    for(const dx of [-1.32,1.32])for(const dz of [-.66,.66])
      piece(iron,dx,1.61,dz,.06,2.54,.06);
    piece(green,0,2.89,0,3.2,.11,1.91,.09);
    for(const dx of [-.95,.95]){
      piece(iron,dx,.57,0,.08,.46,.6);
      piece(iron,dx,1.02,.3,.07,.77,.07);
    }
    for(let k=0;k<5;k++){
      piece(0x80502f,0,.81,-.24+k*.12,2.38,.067,.106);
      piece(0x80502f,0,.91+k*.105,.26,2.38,.083,.06);
    }
  }
  for(const sign of [-1,1])bench(...Q(right+2,spur+sign*5.4),rot+Math.PI/2);
  bench(...Q(-81,35),rot);
  const [tx,tz]=Q(-61.5,43.32);
  walls.push(rect(tx-.94,tz-.62,tx+.94,tz+.62));
  part(0xb1aba0,tx,.485,tz,1.88,.25,1.24);
  part(0xd8883d,tx,1.435,tz,1.7,1.65,1.1);
  part(0x784631,tx,2.27,tz,1.78,.07,1.16);
  part(0xe29751,tx,1.45,tz-.56,1.17,1.18,.03);
  part(iron,tx+.46,1.47,tz-.598,.06,.22,.06);
  for(const sign of [-1,1])for(let j=0;j<12;j++)
    part(0x463d36,tx+sign*.854,1.1+j*.073,tz,.035,.039,.81);
  part(iron,tx-.56,2.45,tz,.16,.38,.16);
  part(0x635b50,tx-.56,2.66,tz,.32,.13,.24);
  for(const sign of [-1,1])part(iron,-96.04+sign*.56,.99,-26.65,.065,1.3,.065);
  part(0x343a34,-96.04,1.34,-26.65,1.32,.54,.075);
  walls.push(rect(-96.71,-26.7,-95.37,-26.6));
  for(const [x,z,r] of courtyardTrees)shrubs.push({x,z,radius:x===treeX?1.18:r});
  const pale=0xcfd4d8,steel=0x243234,gateColor=0x0c473b;
  for(const [a,b] of curbRuns){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),rot=Math.atan2(a[1]-b[1],b[0]-a[0]);
    const at=local(...a,rot);
    function bar(u:number,y:number,w:number,h:number,d:number){
      const [x,z]=at(u,0);
      part(pale,x,y,z,w,h,d,0,rot);
    }
    for(const h of [.67,1.61,1.83])bar(len/2,h,len,.04,.044);
    const n=Math.max(1,Math.round(len/.32)),r=len/(2*n);
    for(let i=0;i<=n;i++){
      bar(i*2*r,1.225,.031,1.25,.031);
      if(i===n)break;
      bar((i*2+1)*r,1.14,.019,.96,.019);
      for(let j=0;j<6;j++){
        const theta=(j+.5)*Math.PI/6;
        const [x,z]=at((2*i+1)*r-r*Math.cos(theta),0);
        boxes.push(new T.Matrix4().compose(new V(x,1.613+r*Math.sin(theta),z),
          new T.Quaternion().setFromEuler(new T.Euler(0,rot,Math.PI/2-theta,"YXZ")),
          new V(r*.55,.018,.02)));
        colors.push(new T.Color(pale));
      }
    }
  }
  // Staggered brick courses stop short of the recessed felt board.
  function masonry(u:number,y:number,d:number,w:number,h:number,depth:number,color=0x873e32){
    const [x,z]=kiosk(u,d);
    part(color,x,y,z,w,h,depth,0,turn);
  }
  masonry(0,1.775,-.057,2.4,2.35,.736,0x683e36);
  for(let j=0;j<20;j++){
    const y=.6+(j+.5)*.1175;
    for(let i=-4;i<=4;i++){
      const x=i*.315+(j%2)*.1575;
      const a=Math.max(-1.2,x-.152),b=Math.min(1.2,x+.152);
      if(b<=a)continue;
      const tone=[0x943d2d,0xa24b37,0x82362a][(i+j+6)%3];
      if(j>=6&&j<=14){
        if(a<-.8)masonry((a+Math.min(b,-.8))/2,y,.365,Math.min(b,-.8)-a,.11,.12,tone);
        if(b>.8)masonry((b+Math.max(a,.8))/2,y,.365,b-Math.max(a,.8),.11,.12,tone);
      }else masonry((a+b)/2,y,.365,b-a,.11,.12,tone);
    }
    for(const sign of [-1,1])masonry(sign*1.13,y,.02,.18,.111,.88,j%2?0x943e30:0x873528);
  }
  masonry(0,2.95,0,2.51,.12,.99);
  masonry(0,3.045,0,2.63,.085,1.07,0x713128);
  const signs={...plazaSigns(anisotropy),notices:plazaNotices(anisotropy)};
  const [nx,nz]=kiosk(0,.36);
  display(signs.notices,nx,1.834,nz,1.55,.95,turn);
  // Narrow wicket in the east leaf, against the Heritage end wall.
  const [gx,gz]=pole;
  walls.push(rect(gx-.1,gz-.13,gx+5.26,gz+.13));
  for(let i=0;i<2;i++){
    const x=gx+1.3+i*2.6;
    part(gateColor,x,1.525,gz,2.58,2.45,.095);
    for(let j=0;j<22;j++)part(0x15594a,x-1.24+j*.118,1.525,gz+.056,.038,2.45,.039);
    for(const h of [.36,2.68])part(gateColor,x,h,gz+.081,2.59,.08,.047);
    part(steel,gx+2.6+(i-.5)*.2,1.47,gz+.123,.044,.27,.044);
  }
  for(const u of [0,2.6,4.32,5.18])part(gateColor,gx+u,1.54,gz,.094,2.48,.19);
  part(gateColor,gx+2.6,2.79,gz,5.29,.09,.17);
  part(steel,gx+4.49,1.41,gz+.12,.16,.045,.04);
  function display(material:T.Material,x:number,y:number,z:number,w:number,h:number,yaw=0){
    part(steel,x,y,z,w+.095,h+.095,.095,0,yaw);
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
    mesh.rotation.y=yaw;
    mesh.position.set(x+.055*Math.sin(yaw),y,z+.055*Math.cos(yaw));
    mesh.receiveShadow=true;
    root.add(mesh);
  }
  const bx=-48.67,bz=-41.66,billYaw=-.31,signAt=local(bx,bz,billYaw);
  const [px,pz]=signAt(0,-.14);
  part(steel,px,2.37,pz,.205,4.14,.205);
  walls.push(rect(px-.105,pz-.105,px+.105,pz+.105));
  display(signs.welcome,bx,3.425,bz,3.3,1.95,billYaw);
  function hood(u:number,y:number,w:number,color:number){
    const [x,z]=signAt(u,.16);
    boxes.push(new T.Matrix4().compose(new V(x,y,z),
      new T.Quaternion().setFromEuler(new T.Euler(.2,billYaw,0,"YXZ")),new V(w,.055,1.04)));
    colors.push(new T.Color(color));
  }
  hood(0,4.55,3.53,0x087457);
  for(let i=0;i<33;i++)hood(-1.7+i*.106,4.58,.028,0x188666);
  for(const sign of [-1,1]){
    const [x,z]=signAt(sign*1.54,0);
    part(steel,x,4.46,z,.055,.22,.055,0,billYaw);
  }
  // Utility crossarms and sagging wires share the chain line batch.
  function utility([x,z]:P,base:number,h:number,width:number){
    part(0x969994,x,base+h/2,z,width,h,width);
    part(0x777973,x,base+.31,z,width+.13,.62,width+.13);
    walls.push(rect(x-width/2-.065,z-width/2-.065,x+width/2+.065,z+width/2+.065));
    for(let i=0;i<3;i++){
      const y=base+h-.35-i*.41;
      part(steel,x,y,z,1.48,.062,.069);
      for(const side of [-1,1])part(0xeeeada,x+side*.56,y+.094,z,.086,.15,.086);
    }
    part(steel,x,base+h-1.97,z+.64,.064,.061,1.52,-.49);
    part(0x586361,x,base+h-1.63,z+1.42,.26,.11,.53);
    part(0xe8e1c5,x,base+h-1.7,z+1.42,.21,.044,.47);
  }
  utility(pole,.3,8.6,.18);
  utility(libraryPole,.34,7.8,.135);
  for(let j=0;j<5;j++){
    const u=j%2?.56:-.56,y=.18+Math.floor(j/2)*.41;
    const path=[new V(libraryPole[0]+u,8.14-y,libraryPole[1]),
      new V(gx+u,8.9-y,gz),new V(-35+u,5.6-y,-42.39)];
    for(let i=0;i<2;i++){
      const wire=(t:number)=>{
        const v=path[i].clone().lerp(path[i+1],t);
        v.y-=(i?1.28:2.64)*t*(1-t);
        return v;
      };
      for(let k=0;k<18;k++)wires.push(...wire(k/18).toArray(),...wire((k+1)/18).toArray());
    }
  }
  line.setAttribute("position",new T.Float32BufferAttribute(wires,3));
  plant(-52.58,-31.95,.375,2.3,true,.34,.475);
  for(const [x,z] of [[-47.45,-42.59],[-44.97,-43.65],[-44.32,-43.93]])plant(x,z,.36,1.09,true,.30);
  // Board, feet and collision share the same west-facing local frame.
  const dx=-35.67,dz=-40.28,angle=-.72;
  const board=(u:number,d:number):P=>[dx+u*Math.cos(angle)+d*Math.sin(angle),
    dz-u*Math.sin(angle)+d*Math.cos(angle)];
  display(signs.directory,dx,1.91,dz,1.25,1.85,angle);
  for(const sign of [-1,1]){
    const [x,z]=board(sign*.51,0);
    part(gateColor,x,.81,z,.065,.58,.065,0,angle);
  }
  walls.push(rect(-.68,-.065,.68,.065).map(([u,d])=>board(u,d)));
  const plain=new T.MeshStandardMaterial({roughness:.84});
  const foliage=new T.MeshStandardMaterial({map:materials.lawn.map,roughness:1});
  const bush=new T.CapsuleGeometry(1,2,5,12).scale(1,.25,1);
  const uv=bush.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*14,uv.getY(i)*12);
  function batch(g:T.BufferGeometry,m:T.Material,matrices:T.Matrix4[],colors:T.Color[]){
    const mesh=new T.InstancedMesh(g,m,matrices.length);
    matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colors[i])});
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  }
  batch(new T.BoxGeometry(),plain,boxes,colors);
  batch(bush,foliage,plants,tints);
  function elevation(x:number,z:number){
    if(!root.visible||x< -125||x>-38||z< -57||z>16)return 0;
    const u=(northEnd[0]-x)*c+(northEnd[1]-z)*d-wall;
    const s=(northEnd[0]-x)*d+(z-northEnd[1])*c;
    if(Math.abs(s-station)<=halfGate&&u>=-.12&&u<=run-.12)return yardHeight(u);
    if(x>=-73.9&&x<=-72.04&&z>=lo&&z<=hi) return ramp(x);
    let y=0;
    for(const zone of zones) if(zone.height>y&&contains(zone.points,x,z)&&!zone.holes.some(h=>contains(h,x,z))) y=zone.height;
    return y;
  }
  return {root,walls,shrubs,elevation,dispose(){
    root.removeFromParent();
    for(const child of root.children){
      if(child instanceof T.Mesh||child instanceof T.LineSegments) child.geometry.dispose();
      if(child instanceof T.InstancedMesh) child.dispose();
    }
    for(const sign of Object.values(signs)){sign.map?.dispose();sign.dispose()}
    net.material.alphaMap?.dispose();net.material.dispose();courtTint.dispose();
    blocks.map?.dispose();blocks.dispose();
    paving.map?.dispose();paving.dispose();plain.dispose();foliage.dispose();chain.dispose();
  }};
}
