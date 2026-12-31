import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {seatingMarble,randomSequence} from "./landmarkMaterials";
import * as T from "three";
import config from "../data/layoutConfig.json";
import settings from "../data/landmarksConfig.json";
import type {SiteFeature,SitePoint} from "../types/siteData";
import {center,outline,contains,offset,rim,slab} from "./siteGeometry";
import {fencePath} from "./fieldBoundary";
import type {Materials} from "./siteMaterials";

const court={x:-22,z:-10,angle:Math.PI/2};
const postOffsets=[-4.6,4.6];
export const courtPoles=postOffsets.map(d=>({x:court.x+d*Math.sin(court.angle),z:court.z+d*Math.cos(court.angle),radius:.045}));

// Follow the surveyed north touchline, with clearance for the spectator steps.
const [west,east]=config.fieldVertices.slice(5,7);
const direction=Math.atan2(east[1]-west[1],east[0]-west[0]);
// Keep the first goal and project its centre across to the opposite fence.
const tx=Math.cos(direction),tz=Math.sin(direction);
const gx=west[0]+17*tx,gz=west[1]+17*tz;
const [a,b]=config.fieldVertices.slice(21,23);
const slope=(b[1]-a[1])/(b[0]-a[0]);
const span=(a[1]-gz+slope*(gx-a[0]))/(tx+slope*tz);
const goals=[1,-1].map(side=>(u:number,h:number,d:number)=>{
  const depth=(side===1?0:span)+side*(3.15+d);
  return new T.Vector3(gx+side*u*tx-depth*tz,h+.012,gz+side*u*tz+depth*tx);
});
export const goalPosts=goals.flatMap(point=>[-2.8,2.8].map(u=>{
  const {x,z}=point(u,0,0);
  return {x,z,radius:.055};
}));
function footballGoals(field:T.Group,white:T.Material){
  const matrices:T.Matrix4[]=[],lines:number[]=[];
  function tube(a:T.Vector3,b:T.Vector3,r=.042){
    const axis=b.clone().sub(a),length=axis.length();
    matrices.push(new T.Matrix4().compose(a.lerp(b,.5),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()),new T.Vector3(r,length,r)));
  }
  for(const p of goals){
    for(const u of [-2.8,2.8]){
      tube(p(u,0,0),p(u,2.35,0),.055);
      tube(p(u,.04,0),p(u,.04,-1.5));
      tube(p(u,.04,-1.5),p(u,2.35,0));
      for(let i=1;i<14;i++){
        const d=i/14;
        lines.push(...p(u,0,-1.5*d).toArray(),...p(u,2.35*(1-d),-1.5*d).toArray());
      }
    }
    tube(p(-2.8,2.35,0),p(2.8,2.35,0),.055);
    tube(p(-2.8,.04,-1.5),p(2.8,.04,-1.5));
    for(const sign of [-1,1])for(let i=-46;i<47;i++){
      const x=i*.12;
      for(const h of [Math.max(0,-2.8-x),Math.min(2.35,2.8-x)]){
        if(x+2.35< -2.8||x>2.8)continue;
        lines.push(...p(sign*(x+h),h,-1.5*(1-h/2.35)).toArray());
      }
    }
  }
  const frame=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),white,matrices.length);
  matrices.forEach((m,i)=>frame.setMatrixAt(i,m));
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(lines,3));
  const net=new T.LineSegments(geometry,new T.LineBasicMaterial({transparent:true,opacity:.38,depthWrite:false}));
  field.add(frame,net);
  return ()=>{frame.dispose();frame.geometry.dispose();geometry.dispose();net.material.dispose()};
}

// Colour and wear share the same map, including edge opacity and chalk.
function fieldMaterials(anisotropy:number){
  let seed=156;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const maps:T.Texture[]=[];
  function texture(paint:(ctx:CanvasRenderingContext2D)=>void,alpha=false){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    paint(canvas.getContext("2d")!);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=alpha?T.NoColorSpace:T.SRGBColorSpace;
    map.anisotropy=Math.min(8,anisotropy);
    maps.push(map);
    return map;
  }
  function patch(kind:"cover"|"clay"|"mat"|"dust",color:string){
    const map=texture(c=>{
      c.fillStyle=color;
      c.fillRect(0,0,512,512);
      for(let i=0;i<1700;i++){
        c.fillStyle=random()<.5?"#432e1c0c":"#fff7db0e";
        c.beginPath();
        c.ellipse(random()*512,random()*512,2+random()*19,1+random()*12,0,0,Math.PI*2);
        c.fill();
      }
      if(kind==="cover"){
        for(let i=0;i<7;i++){
          c.fillStyle=i%2?"#1d284312":"#fff7eb0a";
          c.fillRect(0,i*73,512,73);
          c.fillStyle="#252b372e";c.fillRect(0,i*73,512,1);
        }
      }
      if(kind==="mat"){
        c.fillStyle="#f4f1dce6";
        for(const y of [10,40,470,500]) c.fillRect(0,y,512,2);
        for(const x of [28,477]) for(const y of [0,470]) c.fillRect(x,y,7,42);
      }
      if(kind==="dust"){
        c.strokeStyle="#fff9e694";
        c.lineWidth=2;
        c.strokeRect(512/18,512/10,512*16/18,512*8/10);
        c.fillStyle="#fff9e666";
        c.fillRect(255,51,2,410);
      }
      const soil=[161,134,101];
      const image=c.getImageData(0,0,512,512);
      for(let i=0;i<image.data.length;i+=4){
        const x=(i/4)%512,y=Math.floor(i/2048);
        const edge=Math.min(x,511-x,y,511-y);
        const wear=5*Math.sin(x*.061)+4*Math.cos(y*.08)+random()*10;
        const grain=(random()-.5)*31;
        const dirt=kind==="cover"?T.MathUtils.clamp((17+wear-edge)/13,0,1):0;
        for(let k=0;k<3;k++) image.data[i+k]=T.MathUtils.lerp(image.data[i+k],soil[k],dirt)+grain;
        if(kind==="dust") image.data[i+3]=255*T.MathUtils.smoothstep(edge-wear,-4,27);
      }
      c.putImageData(image,0,0);
    });
    return new T.MeshStandardMaterial({map,roughness:.97,transparent:kind==="dust",
      depthWrite:kind!=="dust",polygonOffset:true,polygonOffsetFactor:-.4,
      polygonOffsetUnits:kind==="mat"?-4:-1});
  }
  const grid=texture(c=>{
    c.fillStyle="black";c.fillRect(0,0,512,512);
    c.fillStyle="white";
    for(let i=0;i<10;i++){
      c.fillRect(Math.round(i*51.2),0,3,512);
      c.fillRect(0,Math.round(i*51.2),512,3);
    }
  },true);
  grid.wrapS=grid.wrapT=T.RepeatWrapping;
  grid.repeat.set(9.2,1);
  const materials={
    cover:patch("cover","#646b82"),clay:patch("clay","#c8ae86"),
    mat:patch("mat","#315744"),dust:patch("dust","#b29978"),
    steel:new T.MeshStandardMaterial({color:0xc9502e,metalness:.24,roughness:.61}),
    net:new T.MeshStandardMaterial({color:0x1a2523,alphaMap:grid,alphaTest:.3,side:T.DoubleSide,
      transparent:true,opacity:.84,depthWrite:false,roughness:1}),
    tape:new T.MeshStandardMaterial({color:0xf4f2e8,roughness:.84})
  };
  materials.net.forceSinglePass=true;
  return {materials,dispose(){
    for(const map of maps) map.dispose();
    for(const material of Object.values(materials)) material.dispose();
  }};
}

function volleyball(m:ReturnType<typeof fieldMaterials>["materials"]){
  const group=new T.Group();
  group.name="Volleyball";
  group.position.set(court.x,0,court.z);
  const posts=new T.InstancedMesh(new T.CylinderGeometry(.045,.045,2.45,12),m.steel,2);
  group.rotation.y=court.angle;
  postOffsets.forEach((d,i)=>posts.setMatrixAt(i,new T.Matrix4().makeTranslation(0,1.225,d)));
  posts.castShadow=posts.receiveShadow=true;
  const net=new T.Mesh(new T.PlaneGeometry(9.2,1),m.net);
  net.rotation.y=Math.PI/2;
  net.position.y=1.9;
  net.renderOrder=4;
  const tape=new T.InstancedMesh(new T.BoxGeometry(),m.tape,2);
  for(const [i,y,h] of [[0,2.4,.055],[1,1.4,.016]]){
    tape.setMatrixAt(i,new T.Matrix4().makeScale(.024,h,9.2).setPosition(0,y,0));
  }
  group.add(posts,net,tape);
  return group;
}

export const seatBackHeight=.68, backrestThickness=.004;
const innerFace=settings.fieldFence.baseWidthM/2;
const deckDepth=.55,lip=.025;

// Fence jogs run around the roadside of the trees. The grass edge makes
// the opposite turns, so the seats and the three beds share one deck.
export function spectatorSteps(boxes:SiteFeature[]){
  const orient=(points:SitePoint[])=>T.ShapeUtils.isClockWise(
    points.map(([x,z])=>new T.Vector2(x,z)))?[...points].reverse():points;
  const loop=orient(fencePath(boxes).map(({x,z}):SitePoint=>[x,z]));
  const back=offset(loop,innerFace+backrestThickness,true);
  const field=config.fieldVertices as SitePoint[];
  const front=offset(field,innerFace+deckDepth,true);
  const [x0,z0]=field[0],[x1,z1]=field[field.length-1];
  const length=Math.hypot(x1-x0,z1-z0);
  const dx=(x1-x0)/length,dz=(z1-z0)/length;
  const local=(u:number,v:number):SitePoint=>[x0+u*dz+v*dx,z0-u*dx+v*dz];
  const openings=new Map<string,{ring:SitePoint[];level:number}>();
  const returns:{station:number;points:SitePoint[]}[]=[];
  for(const box of boxes){
    const polygon=outline(box);
    const [x,z]=center(polygon);
    const u=(x-x0)*dz-(z-z0)*dx,v=(x-x0)*dx+(z-z0)*dz;
    // Keep isolated editor planters independent of the perimeter.
    const across=polygon.map(([a,b])=>(a-x0)*dz-(b-z0)*dx);
    if(Math.min(...across)>=0||Math.max(...across)<=0||v<=0||v>=length)continue;
    const rect=(w:number,d:number)=>orient([
      local(u-w,v-d),local(u+w,v-d),local(u+w,v+d),local(u-w,v+d)
    ]);
    let w=1.63,d=1.82;
    while(w>.3 && !rect(w,d).every(([a,b])=>contains(polygon,a,b))){
      w*=.94;d*=.94;
    }
    const ring=rect(w,d);
    if(!ring.every(([a,b])=>contains(back,a,b)))continue;
    openings.set(box.id,{ring,level:box.elevationM});
    const edge=innerFace+deckDepth,far=u+w+deckDepth;
    const start=v-d-deckDepth,end=v+d+deckDepth;
    returns.push({station:v,points:[local(edge,end),local(far,end),local(far,start),local(edge,start)]});
  }
  returns.sort((a,b)=>b.station-a.station);
  for(const turn of returns)front.push(...turn.points);
  const riser=orient(front),nose=offset(riser,lip,true);
  const underside=offset(riser,lip-.008,true);

  function batch(){
    const positions:number[]=[],uv:number[]=[],indices:number[]=[];
    function strip(a:SitePoint[],y:number,b:SitePoint[],h:number){
      let distance=0;
      a.forEach(([x,z],i)=>{
        const j=(i+1)%a.length;
        const len=Math.hypot(a[j][0]-x,a[j][1]-z);
        const start=positions.length/3;
        positions.push(x,y,z,a[j][0],y,a[j][1],b[j][0],h,b[j][1],b[i][0],h,b[i][1]);
        uv.push(distance,y,distance+len,y,distance+len,h,distance,h);
        indices.push(start,start+1,start+2,start,start+2,start+3);
        distance+=len;
      });
    }
    function deck(){
      const rings=[back,nose,...Array.from(openings.values(),o=>o.ring)];
      const [outer,...holes]=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z)));
      const start=positions.length/3;
      const triangles=T.ShapeUtils.triangulateShape(outer,holes);
      for(const ring of rings)for(const [x,z] of ring){
        positions.push(x,.52,z);uv.push(x*dz-z*dx,x*dx+z*dz);
      }
      for(const [a,b,c] of triangles)indices.push(start+a,start+c,start+b);
    }
    function finish(){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);g.computeVertexNormals();
      return g;
    }
    return {strip,deck,finish};
  }
  const stone=batch(),marble=batch();
  stone.strip(riser,0,riser,.48);
  marble.deck();
  // Bridge the thin facing back to the concrete without a coplanar overlay.
  marble.strip(back,seatBackHeight,offset(loop,innerFace,true),seatBackHeight);
  marble.strip(back,.48,back,seatBackHeight);
  marble.strip(riser,.48,underside,.48);
  marble.strip(underside,.48,nose,.488);
  marble.strip(nose,.488,nose,.52);
  for(const {ring,level} of openings.values()){
    stone.strip(ring,level,ring,.48);
    marble.strip(ring,.48,ring,.52);
  }
  function elevation(x:number,z:number){
    if(!contains(back,x,z)||contains(nose,x,z))return 0;
    for(const bed of openings.values())if(contains(bed.ring,x,z))return bed.level;
    return .52;
  }
  return {nose,geometry:stone.finish(),cap:marble.finish(),elevation,
    exposedSoil:(id:string,polygon:SitePoint[])=>openings.get(id)?.ring??polygon};
}

function fieldTurf(anisotropy:number,pitch:T.Group){
  const random=randomSequence(541);
  const canvas=document.createElement("canvas");canvas.width=canvas.height=512;
  const c=canvas.getContext("2d")!;
  c.fillStyle="#517630";c.fillRect(0,0,512,512);
  for(let i=0;i<2500;i++){
    const x=random()*512,y=random()*512,r=1+random()*14;
    c.fillStyle=["#77644220","#324f1e22","#93a55622"][i%3];
    for(const a of [x,x+(x<256?512:-512)])for(const b of [y,y+(y<256?512:-512)]){
      c.beginPath();c.ellipse(a,b,r,r*.74,0,0,Math.PI*2);c.fill();
    }
  }
  const pixels=c.getImageData(0,0,512,512);
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(random()-.5)*36;
    for(let k=0;k<3;k++)pixels.data[i+k]+=n;
  }
  c.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.setScalar(1/9);
  const turf=new T.MeshStandardMaterial({map,roughness:.96});
  // Slab top UVs are (world X, -world Z) before the texture transform.
  const showPitch={value:1};
  turf.onBeforeRender=()=>{showPitch.value=pitch.visible?1:0};
  turf.onBeforeCompile=shader=>{
    shader.uniforms.showPitch=showPitch;
    shader.fragmentShader="uniform float showPitch;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec2 fieldXZ=vMapUv*vec2(9.,-9.);
      mat2 toPitch=mat2(.990268,-.139173,.139173,.990268);
      vec2 westGap=abs(toPitch*(fieldXZ-vec2(3.5,42.)))-vec2(4.5,17.);
      vec2 eastGap=abs(toPitch*(fieldXZ-vec2(23.,39.)))-vec2(3.5,15.);
      vec2 courtGap=abs(fieldXZ-vec2(-22.,-10.))-vec2(5.,9.);
      float strips=min(length(max(westGap,0.)),length(max(eastGap,0.)));
      float wear=min(length(max(courtGap,0.)),strips+10.*(1.-showPitch));
      float blades=diffuseColor.g;
      diffuseColor.rgb*=1.+.095*smoothstep(-.18,.18,sin(fieldXZ.x*.63));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.205,.106),
        .76*(1.-smoothstep(.03,1.65,wear+blades*2.-.39)));
    `);
  };
  const blade=document.createElement("canvas");blade.width=blade.height=256;
  const ctx=blade.getContext("2d")!;
  const gradient=ctx.createLinearGradient(0,250,0,5);
  gradient.addColorStop(0,"#766947");gradient.addColorStop(.55,"#dae6c7");gradient.addColorStop(1,"#fffed9");
  ctx.fillStyle=gradient;
  for(let i=0;i<65;i++){
    const x=42+random()*172,tx=T.MathUtils.clamp(x+(x-128)*.36+random()*70-35,2,254);
    const y=4+random()*130+Math.abs(tx-128)*.32;
    ctx.beginPath();ctx.moveTo(x-4,256);ctx.quadraticCurveTo(x-6,y+45,tx,y);
    ctx.quadraticCurveTo(x+5,y+49,x+4,256);ctx.closePath();ctx.fill();
  }
  const blades=new T.CanvasTexture(blade);
  blades.colorSpace=T.SRGBColorSpace;blades.anisotropy=Math.min(8,anisotropy);
  const material=new T.MeshStandardMaterial({map:blades,side:T.DoubleSide,alphaTest:.42,roughness:.92});
  const planes=[0,1,2].map(i=>new T.PlaneGeometry(.55,.2).translate(0,.1,0).rotateY(i*Math.PI/3));
  const tufts=new T.InstancedMesh(mergeGeometries(planes),material,7500);
  planes.forEach(p=>p.dispose());
  tufts.name="Field tufts";tufts.receiveShadow=true;tufts.castShadow=false;tufts.frustumCulled=true;
  const shades=[0x3f6626,0x527c31,0x6b8f3c].map(v=>new T.Color(v));
  function scatter(ring:SitePoint[]){
    const rand=randomSequence(13931),temp=new T.Object3D();
    const safe=offset(ring,1.02,true);
    const xs=safe.map(p=>p[0]),zs=safe.map(p=>p[1]);
    const minX=Math.min(...xs),minZ=Math.min(...zs),w=Math.max(...xs)-minX,h=Math.max(...zs)-minZ;
    const angle=T.MathUtils.degToRad(8),cos=Math.cos(angle),sin=Math.sin(angle);
    function clear(x:number,z:number,a:number,b:number){
      return Math.abs(x*cos+z*sin)>a+1.36||Math.abs(z*cos-x*sin)>b+1.36;
    }
    let n=0;
    for(let i=0;i<50000&&n<7500;i++){
      const x=minX+w*rand(),z=minZ+h*rand();
      if(!contains(safe,x,z)||!clear(x-3.5,z-42,4.5,17)||!clear(x-23,z-39,3.5,15))continue;
      if(Math.abs(x-court.x)<5.96&&Math.abs(z-court.z)<9.96)continue;
      const size=.75+.55*rand();
      temp.position.set(x,.01,z);temp.rotation.y=rand()*Math.PI*2;
      temp.scale.set(size,.8+.4*rand(),size);temp.updateMatrix();
      tufts.setMatrixAt(n,temp.matrix);tufts.setColorAt(n++,shades[Math.floor(rand()*3)]);
    }
    tufts.count=n;tufts.instanceMatrix.needsUpdate=true;
    if(tufts.instanceColor)tufts.instanceColor.needsUpdate=true;
    tufts.computeBoundingSphere();
  }
  return {turf,tufts,scatter,dispose(){
    map.dispose();turf.dispose();tufts.dispose();blades.dispose();material.dispose();
  }};
}

export function playingField(materials:Materials,anisotropy:number){
  const palette=fieldMaterials(anisotropy),m=palette.materials;
  const points=config.fieldVertices as SitePoint[];
  const field=new T.Group(), pitch=new T.Group();
  const turf=fieldTurf(anisotropy,pitch);
  const grass=slab(points,.01,turf.turf);
  const releaseGoals=footballGoals(field,m.tape);
  field.add(turf.tufts);
  const curb=rim(points,.25,.3,materials.plinth);
  const courtGroup=volleyball(m);
  field.add(grass,curb,pitch,courtGroup);
  function patch(parent:T.Group,name:string,x:number,y:number,z:number,w:number,d:number,material:T.Material,angle=0){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),material);
    mesh.name=name;
    mesh.rotation.y=angle;
    mesh.position.set(x,y,z);
    mesh.receiveShadow=true;
    parent.add(mesh);
  }
  const angle=-T.MathUtils.degToRad(8);
  patch(pitch,"West cover",3.5,.025,42,9,34,m.cover,angle);
  patch(pitch,"East clay",23,.025,39,7,30,m.clay,angle);
  patch(pitch,"East mat",23,.032,39,2.8,20.5,m.mat,angle);
  patch(courtGroup,"Dust court",0,.022,0,18,10,m.dust);
  const concrete=new T.MeshStandardMaterial({map:materials.plinth.map,color:0xcccfd1,roughness:.94});
  const steps=new T.Mesh(new T.BufferGeometry(),concrete);
  steps.name="Spectator steps";
  steps.castShadow=steps.receiveShadow=true;
  const marble=seatingMarble(anisotropy);
  const cap=new T.Mesh(new T.BufferGeometry(),marble);
  cap.name="Marble seat";
  cap.castShadow=cap.receiveShadow=true;
  field.add(steps,cap);
  let current:ReturnType<typeof spectatorSteps>;
  function rebuild(boxes:SiteFeature[]){
    const next=spectatorSteps(boxes);
    steps.geometry.dispose();
    steps.geometry=next.geometry;
    cap.geometry.dispose();
    cap.geometry=next.cap;
    turf.scatter(next.nose);
    current=next;
  }
  function dispose(){
    for(const child of courtGroup.children) if(child instanceof T.InstancedMesh) child.dispose();
    releaseGoals();turf.dispose();
    marble.map?.dispose();marble.roughnessMap?.dispose();marble.dispose();
    concrete.dispose();
    palette.dispose();
  }
  return {field,pitch,curb,rebuild,dispose,
    exposedSoil:(id:string,box:SitePoint[])=>field.visible?current.exposedSoil(id,box):box,
    ground:(x:number,z:number)=>field.visible?current.elevation(x,z):0};
}
