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

const gardenTop=.34+.6096;
const gardenStart=-45.96,gardenEnd=-29.85,gardenLeft=15.7,gardenRight=20.25;
const gardenTree=quadPoint((gardenStart+gardenEnd)/2,(gardenLeft+gardenRight)/2);
export const courtyardTrees=[[-103.87,-25.58,.28,8.5],[...quadPoint(-74.94,35.4),.13,3.4],[...gardenTree,.13,3.4,gardenTop]] as const;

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
const driveY=.30,courtY=driveY-4*.3048;
const near=.15,far=7.55,top=-3.38,bottom=station-1.8;
const centerU=(near+far)/2,centerS=(top+bottom)/2;
const court=yardRect(near,top,far,bottom);

// Cut map and grid at the surveyed court edges.
export function cutCourt(material:T.Material){
  material.onBeforeCompile=shader=>{
    shader.uniforms.courtOrigin={value:new T.Vector2(...yardPoint(centerU,centerS))};
    shader.uniforms.courtAxes={value:new T.Vector4(-c,-d,-d,c)};
    shader.uniforms.courtHalf={value:new T.Vector2((far-near)/2,(bottom-top)/2)};
    shader.vertexShader="varying vec2 yardXZ;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nyardXZ=(modelMatrix*vec4(position,1.0)).xz;");
    shader.fragmentShader="varying vec2 yardXZ; uniform vec2 courtOrigin,courtHalf; uniform vec4 courtAxes;\n"+
      shader.fragmentShader.replace("#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nvec2 deltaXZ=yardXZ-courtOrigin;\n"+
        "if(all(lessThan(abs(vec2(dot(deltaXZ,courtAxes.xy),dot(deltaXZ,courtAxes.zw))),courtHalf)))discard;");
  };
}
export const badmintonPoles=[-1,1].map(sign=>{
  const [x,z]=yardPoint(centerU+sign*3.05,centerS);
  return {x,z,radius:.035};
});

export function yardPaint(strip:(p:P[],y:number,loop:boolean,half:number)=>void){
  function line(a:number,b:number,x:number,z:number){
    strip([yardPoint(centerU+a,centerS+b),yardPoint(centerU+x,centerS+z)],courtY+.006,false,.021);
  }
  for(const sign of [-1,1]){
    for(const x of [2.59,3.05])line(sign*x,-6.7,sign*x,6.7);
    for(const z of [1.98,5.94,6.7])line(-3.05,sign*z,3.05,sign*z);
    line(0,sign*1.98,0,sign*6.7);
  }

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
  const net=new T.Mesh(new T.PlaneGeometry(6.1,.76),new T.MeshStandardMaterial({
    color:0x202927,alphaMap:map,alphaTest:.3,side:T.DoubleSide,transparent:true,
    opacity:.82,depthWrite:false,forceSinglePass:true
  }));
  const [x,z]=yardPoint(centerU,centerS);
  net.position.set(x,courtY+1.17,z);net.rotation.y=yaw;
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
    quadPoint(-30.75,10.8),quadPoint(-16,10.8),
    ...plaza.points.slice(0,10).reverse() as P[],[-57.94,-15.31],
    yardPoint(0,top-.15),yardPoint(far+.12,top-.15),yardPoint(far+.12,-.18),[-89.84,-19.69],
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
  const pole:P=[-43.83,-43.53],libraryPole:P=[-52.15,-33.62];
  surface([[-54.86,-19.7],south,corner,kiosk(-1.2,0),[-52.91,-39.34]],.34,materials.lawn);
  const curbRuns:[P,P][]=[[south,corner],[corner,kiosk(-1.2,0)]];
  function footprint(a:P,b:P,width:number){
    const angle=Math.atan2(a[1]-b[1],b[0]-a[0]),length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const at=local(...a,angle);
    return [at(0,-width/2),at(length,-width/2),at(length,width/2),at(0,width/2)];
  }
  function curb(points:P[]){
    surface(points,.62,materials.plinth);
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
  // Keep the stair approach clear beside the raised cross-boundary.
  const pathEdge=12.4;
  surface(box(G+3.3,10.8,-29.2,pathEdge),.36,materials.gardenPath);
  surface(box(gardenStart,pathEdge,-29.2,gardenLeft),.36,materials.gardenPath);
  grass(G+3.3,pathEdge,gardenStart-.38,14);
  pathPad(left,14,right,40);
  const spur=localZ([-72.04,center]);
  surface([Q(right,spur-1.4),Q(-51.25,spur-1.4),[-73.9,lo],[-73.9,hi],Q(-51.25,spur+1.4),Q(right,spur+1.4)],.36,paving);
  pathPad(-85,40,-75.6,44.65);
  // Leave the building-side links open at both ends of the west lawn.
  const bedWest=-83,bedSouth=18.2,southWalk=37.5;
  pathPad(-85,14,bedWest,bedSouth);
  grass(-85,bedSouth,left,southWalk);
  pathPad(-85,southWalk,left,40);
  pathPad(-85,36,-83.65,southWalk);
  grass(right,14,-51.25,spur-1.4);
  grass(right,spur+1.4,-51.25,44.65);
  grass(-63.07,40,right,44.65);
  grass(-51.25,14,gardenStart-.38,20.35);
  // The two planting strips taper into the unchanged surveyed porch and stair cheeks.
  surface([Q(-51.25,20.35),Q(-46.5,20.35),[-69.5,center-2.85],[-72.84,center-2.85],
    [-72.84,lo],[-73.9,lo],Q(-51.25,spur-1.4)],.34,materials.lawn);
  surface([Q(-51.25,spur+1.4),[-73.9,hi],[-72.84,hi],[-72.84,center+2.85],
    [-69.43,center+2.85],Q(-46.1,40.7),Q(-48.74,41.16),Q(-51.25,41.16)],.34,materials.lawn);
  grass(-51.25,41.16,-46.1,43.65);
  surface([Q(-48.74,41.16),Q(-46.1,40.7),Q(-46.1,41.16)],.34,materials.lawn);
  grass(-51.25,43.65,-41,44.65);
  const yard=box(-95.8,40,-85,45);
  surface(yard,.34,materials.tree_box);
  surface([[-38.62,-43.51],[-32.2,-41.39],[-32.55,-40.43],[-38.62,-42.69]],.34,materials.lawn);
  const blocks=courtyardBlocks(anisotropy);
  const bed=box(gardenStart,gardenLeft,gardenEnd,gardenRight);
  const boundary=box(gardenStart-.38,pathEdge,gardenStart,20.35);
  surface(bed,gardenTop-.015,blocks);
  surface(box(gardenStart+.09,gardenLeft+.09,gardenEnd-.09,gardenRight-.09),gardenTop,materials.lawn);
  surface(boundary,gardenTop,blocks);
  walls.push(bed,boundary);
  // Plain grass terrace, three feet above the Library lawn.
  const stripTop=.34+.9144;
  const westBed=box(bedWest,14,left,bedSouth);
  surface(westBed,stripTop-.02,materials.plinth);
  surface(box(bedWest+.07,14.07,left-.07,bedSouth-.07),stripTop,materials.lawn);
  walls.push(westBed);
  // Follow the stair cheek, then return around the projecting gate landing.
  const stripEnd=16.98;
  const terrace=(inset:number)=>[
    Q(right+inset,14+inset),Q(G-3.3-inset,14+inset),
    Q(G-3.3-inset,14.6+inset),Q(G+3.3-inset,14.6+inset),
    Q(G+3.3-inset,stripEnd-inset),Q(right+inset,stripEnd-inset)
  ];
  const strip=terrace(0);
  surface(strip,stripTop-.02,materials.plinth);
  surface(terrace(.07),stripTop,materials.lawn);
  walls.push(strip);
  const landing=box(G-3.3,11.8,G+3.3,14.6);
  surface(landing,1.88,blocks);
  for(const side of [-1,1])surface(box(G+side*1.5,10.8,G+side*3.3,11.8),1.88,blocks);
  // The west flight spans the paved apron. The east flight narrows
  // beside the garden wall so the bottom two treads meet the path.
  const flights=[{edge:G-3.3,step:-.5,outer:14},{edge:G+3.3,step:.28,outer:13.4}];
  const inner=10.8;
  for(const {edge,step,outer} of flights){
    for(let i=0;i<8;i++){
      const end=step>0&&i>=5?pathEdge:outer;
      surface(box(edge+i*step,inner,edge+(i+1)*step,end),1.88-.19*i,blocks);
    }
    walls.push(box(edge,inner-.045,edge+8*step,inner+.045));
    walls.push(box(edge,outer-.045,edge+(step>0?5:8)*step,outer+.045));
    if(step>0)walls.push(box(edge+5*step-.045,pathEdge,edge+5*step+.045,outer));
    walls.push(box(edge-.045,outer,edge+.045,14.6));
  }
  walls.push(box(G-3.3,14.52,G+3.3,14.61));
  for(let i=0;i<3;i++)surface(box(G-1.5,10.9+i*.3,G+1.5,11.2+i*.3),1.265+(i+1)*.615/3,blocks);
  surface(rect(-72.04,center-2.85,-69.43,center+2.85),.60,materials.plinth);
  for(const z of [center-2.85,hi]){
    surface(rect(-72.84,z,-72.44,z+1.7),.44,materials.plinth);
    surface(rect(-72.44,z,-72.04,z+1.7),.52,materials.plinth);
  }
  const ramp=(x:number)=>.36+.24*(x+73.9)/1.86;
  surface(rect(-72.04,lo,-69.43,hi),.605,paving);
  const slope=slab(rect(-73.9,lo,-72.04,hi),.36,paving).geometry.rotateX(-Math.PI/2);
  const pos=slope.attributes.position;
  for(let i=0;i<pos.count;i++) if(pos.getY(i)>.2) pos.setY(i,ramp(pos.getX(i)));
  slope.computeVertexNormals();surfaces.get(paving)!.push(slope);
  const courtTint=materials.plinth.clone();
  courtTint.color.set(0xd7d9d8);
  const floor=slab(court,.16,courtTint);
  floor.position.y=courtY-.16;
  root.add(floor);
  surface(yardRect(-.12,bottom,7.35,station+1.8),driveY,materials.gardenPath);
  surface(yardRect(7.35,bottom,13.35,station+1.8),driveY,materials.plinth);
  const net=badmintonNet();
  root.add(net);
  for(const post of badmintonPoles)shrubs.push(post);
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
  for(const {x,z} of badmintonPoles)part(0x214539,x,courtY+.775,z,.07,1.55,.07,0,yaw);
  yardBox(0xf5f3ee,centerU,centerS,courtY+1.54,6.17,.04,.044);
  function solid(a:number,b:number,x:number,z:number,base:number,h:number,color:number){
    yardBox(color,(a+x)/2,(b+z)/2,base+h/2,x-a,h,z-b);
    walls.push(yardRect(a,b,x,z));
  }
  const retaining=0x999995;
  solid(near-.15,top,near,bottom,courtY,driveY-courtY,retaining);
  solid(far,top,far+.12,bottom,courtY,driveY-courtY,retaining);
  solid(near-.15,top-.15,far+.12,top,courtY,driveY-courtY,retaining);
  solid(near-.15,bottom,far+.12,bottom+.15,courtY,-courtY,retaining);
  // Empty single-van bay, open toward the side gate.
  for(const s of [bottom,station+1.65])
    solid(7.35,s,13.35,s+.15,driveY,2.85,0xd4cabb);
  solid(13.2,bottom+.15,13.35,station+1.65,driveY,2.85,0xd4cabb);
  yardBox(0x596866,10.35,station,3.24,6.24,.18,3.84);
  yardBox(0x384342,7.4,station,3.03,.15,.24,3.3);
  const iron=0x49342b,green=0x216452;
  const wires:number[]=[];
  function rail(a:number,b:number,x:number,z:number,base=.34,skipFirst=false){
    const length=Math.hypot(x-a,z-b),n=Math.ceil(length/2.2);
    const side=.07*(z-b)/length,end=.07*(x-a)/length;
    part(0xdfdcd1,(a+x)/2,base+.03,(b+z)/2,length,.06,.14,0,-Math.atan2(z-b,x-a));
    const curb:P[]=[[a-side,b+end],[x-side,z+end],[x+side,z-end],[a+side,b-end]];
    zones.push({points:curb,height:base+.06,holes:[]});
    walls.push(curb);
    const point=(t:number,y:number)=>new V(a+t*(x-a),y,b+t*(z-b));
    for(let i=0;i<=n;i++){
      const p=point(i/n,base+.84);
      if(i||!skipFirst)part(iron,p.x,base+.47,p.z,.06,.86,.06);
      if(i===n) break;
      const q=(u:number)=>point((i+u)/n,base+.79-.84*u*(1-u));
      for(let k=0;k<8;k++) wires.push(...q(k/8).toArray(),...q((k+1)/8).toArray());
    }
  }
  // Keep the north walk, the PG approach and the porch junction open.
  const chainRun=(a:number,b:number,x:number,z:number)=>rail(...Q(a,b),...Q(x,z));
  chainRun(-83.58,southWalk-.1,left-.1,southWalk-.1);
  // Keep the three paved sides of the west bed at terrace height.
  const westCorner=Q(bedWest+.1,14.1),eastCorner=Q(left-.1,14.1);
  rail(...Q(bedWest+.1,bedSouth-.07),...westCorner,stripTop);
  rail(...westCorner,...eastCorner,stripTop,true);
  rail(...eastCorner,...Q(left-.1,bedSouth-.07),stripTop,true);
  chainRun(left-.1,bedSouth+.07,left-.1,33.9);
  chainRun(left-.1,36.1,left-.1,southWalk-.1);
  const stripCorner=Q(right+.1,14.1);
  rail(...Q(G-3.4,14.1),...stripCorner,stripTop);
  rail(...stripCorner,...Q(right+.1,stripEnd-.07),stripTop,true);
  for(const sign of [-1,1]){
    const v=spur+sign*1.5;
    chainRun(right+.1,v,-51.3,v);
    chainRun(right+.1,v,right+.1,spur+sign*4.25);
    chainRun(right+.1,spur+sign*6.55,right+.1,sign<0?stripEnd+.07:44.45);
  }
  const piece=(color:number,u:number,y:number,v:number,w:number,h:number,d:number,tilt=0,angle=0)=>{
    const [x,z]=Q(u,v);part(color,x,y,z,w,h,d,tilt,rot+angle);
  };
  const cap=0xbeb8ad,metal=0xdddcd5;
  piece(cap,G,1.864,13.2,6.63,.036,2.82);
  for(const y of [2,2.85])piece(0x594540,G,y,14.55,6.6,.06,.065);
  for(let i=0;i<=44;i++){
    const w=i%11?.03:.075;
    piece(i%11?metal:0x594540,G-3.3+i*.15,2.38,14.55,w,1,w);
  }
  for(const {edge,step,outer} of flights){
    for(let i=0;i<8;i++){
      const end=step>0&&i>=5?pathEdge:outer;
      const u=edge+step*(i+.5);
      piece(cap,u,1.864-i*.19,(inner+end)/2,Math.abs(step),.036,end-inner);
      for(const v of [inner,end])piece(metal,u,2.33-i*.19,v,.045,.94,.045);
    }
    piece(0x594540,edge,2.85,(14.55+outer)/2,.06,.06,14.55-outer);
    const handrail=(v:number,a:number,b:number)=>{
      const run=Math.abs(step)*(b-a),drop=.19*(b-a);
      piece(0x594540,edge+step*(a+b)/2,2.9-.095*(a+b),v,.06,.06,
        Math.hypot(run,drop),Math.atan2(drop,run),Math.sign(step)*Math.PI/2);
    };
    handrail(inner,0,8);
    if(step<0)handrail(outer,0,8);
    else{
      handrail(outer,0,5);
      handrail(pathEdge,5,8);
      piece(0x594540,edge+5*step,1.95,(outer+pathEdge)/2,.06,.06,outer-pathEdge);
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
    const steel=0x423637,teal=0x228b81;
    for(const dx of [-1.32,1.32]){
      for(const dz of [-.66,.66]){
        const top=2.86-dz*Math.tan(.09);
        piece(teal,dx,(top+.34)/2,dz,.07,top-.34,.07);
        piece(0x324e49,dx,.4,dz,.105,.12,.105);
      }
      piece(teal,dx,2.81,0,.07,.085,1.7,.09);
    }
    piece(green,0,2.89,0,3.2,.09,1.91,.09);
    // Solid timber seat and raked back in a square steel armrest frame.
    piece(0x633e32,0,.805,0,2.25,.055,.55);
    piece(0x69463b,0,1.105,.319,2.25,.6,.047,.19);
    for(const dx of [-1.14,1.14]){
      for(const dz of [-.25,.25])piece(steel,dx,.565,dz,.045,.45,.045);
      piece(steel,dx,.776,0,.045,.055,.58);
      piece(steel,dx,.94,-.25,.04,.32,.04);
      piece(steel,dx,1.1,.035,.045,.04,.61);
      piece(steel,dx,1.09,.316,.045,.65,.045,.19);
    }
    piece(steel,0,.76,-.25,2.28,.045,.045);
    piece(steel,0,1.4,.376,2.31,.038,.05);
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
  const pale=0x8d8981,steel=0x243234,gateColor=0x154c3b;
  for(let i=0;i<124;i++){
    const x=-38.46+(i*1.73%6),z=-43.16+(x+38.46)*.33+(i*.23%.45);
    part(i%2?0x647136:0x546529,x,.39,z,.027,.11+(i%6)*.021,.025,i%3-.9,i);
  }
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
        const [x,z]=at((2*i+1)*r-1.32*r*Math.cos(theta),0);
        boxes.push(new T.Matrix4().compose(new V(x,1.61+1.32*r*Math.sin(theta),z),
          new T.Quaternion().setFromEuler(new T.Euler(0,rot,Math.PI/2-theta,"YXZ")),
          new V(r*.71,.018,.02)));
        colors.push(new T.Color(pale));
      }
    }
  }
  // Staggered brick courses stop short of the recessed felt board.
  function masonry(u:number,y:number,d:number,w:number,h:number,depth:number,color=0x873e32){
    const [x,z]=kiosk(u,d);
    part(color,x,y,z,w,h,depth,0,turn);
  }
  masonry(0,1.785,-.057,2.55,2.33,.83,0x683e36);
  for(let j=0;j<20;j++){
    const y=.62+(j+.5)*.1175;
    for(let i=-4;i<=4;i++){
      const x=i*.315+(j%2)*.1575;
      const a=Math.max(-1.275,x-.152),b=Math.min(1.275,x+.152);
      if(b<=a)continue;
      const tone=[0x943d2d,0xa24b37,0x82362a][(i+j+6)%3];
      if(j>=6&&j<=14){
        if(a<-.8)masonry((a+Math.min(b,-.8))/2,y,.365,Math.min(b,-.8)-a,.11,.12,tone);
        if(b>.8)masonry((b+Math.max(a,.8))/2,y,.365,b-Math.max(a,.8),.11,.12,tone);
      }else masonry((a+b)/2,y,.365,b-a,.11,.12,tone);
    }
    for(const sign of [-1,1])masonry(sign*1.17,y,.02,.21,.111,.95,j%2?0x943e30:0x873528);
  }
  masonry(0,2.95,0,2.65,.12,1.05);
  masonry(0,3.045,0,2.76,.085,1.12,0x713128);
  const signs={...plazaSigns(anisotropy),notices:plazaNotices(anisotropy)};
  const [nx,nz]=kiosk(0,.422);
  display(signs.notices,nx,1.854,nz,1.65,.95,turn);
  // Swing the gate back along the Library side from the kiosk corner.
  // The utility pole stays on the original plaza line.
  const [gx,gz]=pole;
  const hinge=kiosk(1.2,-.49);
  const yawGate=turn+Math.PI/4;
  const gateAt=local(...hinge,yawGate);
  // Seat the hinge in the kiosk and terminate the opposite jamb at the wing.
  const start=-.09;
  const wingOrigin=quadPoint(-29,westQuad.k),along=quadPoint(-28,westQuad.k);
  const wingSlope=(along[1]-wingOrigin[1])/(along[0]-wingOrigin[0]);
  const span=(hinge[1]-wingOrigin[1]-wingSlope*(hinge[0]-wingOrigin[0]))/
    (Math.sin(yawGate)+wingSlope*Math.cos(yawGate));
  walls.push(footprint(gateAt(start,0),gateAt(span,0),.26));
  function gatePart(color:number,u:number,y:number,d:number,w:number,h:number,depth:number){
    const [x,z]=gateAt(u,d);
    part(color,x,y,z,w,h,depth,0,yawGate);
  }
  const gateStart=boxes.length;
  const jambs=[start,(start+span-1.03)/2,span-1.03,span];
  for(const u of jambs)gatePart(gateColor,u,1.815,0,.082,3.03,.14);
  gatePart(gateColor,(span+start)/2,3.33,0,span-start+.082,.075,.14);
  for(let i=0;i<3;i++){
    const a=jambs[i],b=jambs[i+1],n=Math.round((b-a)/.101);
    for(let j=0;j<n;j++)gatePart(gateColor,a+(j+.5)*(b-a)/n,1.50,0,.066,2.40,.071);
    for(const y of [.36,1.44,2.58])gatePart(gateColor,(a+b)/2,y,.049,b-a,.09,.052);
    gatePart(steel,i===0?b-.13:a+.13,1.47,.105,.04,.26,.045);
  }
  const gateMatrices=boxes.splice(gateStart),gateColors=colors.splice(gateStart);
  for(let i=0;i<7;i++)gatePart(0x81968a,jambs[1]-.54+.1*i,1.44,.078,.042,.045,.006);
  function display(material:T.Material,x:number,y:number,z:number,w:number,h:number,yaw=0){
    part(steel,x,y,z,w+.095,h+.095,.095,0,yaw);
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
    mesh.rotation.y=yaw;
    mesh.position.set(x+.055*Math.sin(yaw),y,z+.055*Math.cos(yaw));
    mesh.receiveShadow=true;
    root.add(mesh);
  }
  part(steel,-44.94,1.44,-44.14,.05,2.28,.05);
  display(signs.direction,-44.94,2.51,-44.14,1.1,.34,-.31);
  // Utility crossarms and sagging wires share the chain line batch.
  function utility([x,z]:P,base:number,h:number,width:number){
    part(width<.16?0x524137:0x969994,x,base+h/2,z,width,h,width);
    part(0x777973,x,base+.31,z,width+.13,.62,width+.13);
    walls.push(rect(x-width/2-.065,z-width/2-.065,x+width/2+.065,z+width/2+.065));
    for(let i=0;i<3;i++){
      const y=base+h-.35-i*.41;
      part(steel,x,y,z,1.48,.062,.069);
      for(const side of [-1,1])part(0xeeeada,x+side*.56,y+.094,z,.086,.15,.086);
    }
    if(width<.16)return;
    part(steel,x,base+h-1.97,z+.64,.064,.061,1.52,-.49);
    part(0x586361,x,base+h-1.63,z+1.42,.26,.11,.53);
    part(0xe8e1c5,x,base+h-1.7,z+1.42,.21,.044,.47);
  }
  utility(pole,.3,8.4,.18);
  utility(libraryPole,.34,7.6,.135);
  for(let j=0;j<5;j++){
    const u=j%2?.56:-.56,y=.18+Math.floor(j/2)*.41;
    const path=[new V(libraryPole[0]+u,7.94-y,libraryPole[1]),
      new V(gx+u,8.7-y,gz),new V(-35+u,5.6-y,-42.39)];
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
  for(const dz of [-.19,0,.19]){
    plant(-52.42,-32.68+dz,.45,2.55,true,.34,.405);
    tints[tints.length-1].set(0x38662e);
  }
  // Board, feet and collision share the same west-facing local frame.
  const dx=-36.63,dz=-41.82,angle=-.88;
  const board=(u:number,d:number):P=>[dx+u*Math.cos(angle)+d*Math.sin(angle),
    dz-u*Math.sin(angle)+d*Math.cos(angle)];
  display(signs.directory,dx,1.57,dz,1.55,1.85,angle);
  for(const sign of [-1,1]){
    const [x,z]=board(sign*.51,0);
    part(gateColor,x,.55,z,.065,.5,.065,0,angle);
  }
  walls.push(rect(-.83,-.065,.83,.065).map(([u,d])=>board(u,d)));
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
  const gatePaint=new T.MeshStandardMaterial({roughness:.48,metalness:.35});
  batch(new T.BoxGeometry(),gatePaint,gateMatrices,gateColors);
  batch(bush,foliage,plants,tints);
  function elevation(x:number,z:number){
    if(!root.visible||x< -125||x>-38||z< -57||z>16)return 0;
    if(contains(court,x,z))return courtY;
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
    paving.map?.dispose();paving.dispose();gatePaint.dispose();plain.dispose();foliage.dispose();chain.dispose();
  }};
}
