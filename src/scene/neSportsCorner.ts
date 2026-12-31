import siteData from "../data/siteData.json";
import * as T from "three";
import type {BuildingEntry,Corner} from "../types/mapData";
import type {BuildingPalette,Finish} from "./buildingMaterials";
import {facadeFrames} from "./northHeritageBlock";

type P=[number,number,number];
type Edge=ReturnType<ReturnType<typeof facadeFrames>["frame"]>;
const white="ne_white_garden_block",sports="ne_sports_green_strip";
const main=(e:BuildingEntry)=>e.facadePreset===sports&&e.footprint.length===8;
// Two five-foot rises from the sports apron. Each tread and landing
// supplies both its rendered top and its walk height.
const rise=1.524,frontLevel=.32+rise,rearLevel=frontLevel+rise;
type Deck=[number,number,number,number,number];
function stairs(x:number,z:number,base:number):Deck[]{
  return Array.from({length:8},(_,i)=>[x+i*.28,z,x+(i+1)*.28,z+1.65,base+(i+1)*rise/8]);
}
const frontDeck:Deck[]=[
  ...stairs(75.2,-7.15,.32),
  [76.7,-12.14,78.6,-7.15,frontLevel],
  [77.44,-7.15,78.6,-5.5,frontLevel],
  [76,-5.5,78.6,-.6,frontLevel],
  [78.6,-12.14,85.4,-10.1,frontLevel]
];
const rearDeck:Deck[]=[
  ...stairs(85.4,-12.14,frontLevel),
  [87.64,-12.14,90,-9.7,rearLevel]
];
function decks(e:BuildingEntry){
  if(e.renderMode!=="pbr"||e.facadePreset!==sports)return [];
  return main(e)?frontDeck:rearDeck;
}
export function sportsSurfaces(entries:BuildingEntry[]){
  const steps=entries.flatMap(decks);
  return (x:number,z:number)=>{
    let height=0;
    for(const [a,b,c,d,y] of steps)
      if(x>=a&&x<=c&&z>=b&&z<=d)height=Math.max(height,y);
    return height;
  };
}
// Road / Plaza 4 and 2 outer edges. Share the survey coordinates with the walk surface.
const roadEdge=(name:string,start:number,end:number)=>
  siteData.features.find(f=>f.name===name)!.points.slice(start,end) as Corner[];
const gardenApron:Corner[]=[...roadEdge("Road / Plaza 4",28,43),
  [78,-15],[76,-45],[59,-46],[59.21,-39.57],[57.27,-25.49]];
const sportsApron:Corner[]=[...roadEdge("Road / Plaza 2",0,8),
  [77.76,12.82],[102.15,12.18],[102,-15],[78,-15]];
const garden:Corner[]=[[59.6,-33],[61,-38],[59.9,-42],[75,-30],[74,-25],[72,-20],[76,-18]];
const grove:Corner[]=[[80,-14.4],[78,-13.4],[81,-13],[85,-13.8]];
const arch:Corner[]=[[57.78,-26.8],[61.18,-26.8]];
const board:Corner[]=[[76.8,-10.4],[75.4,-8]];
function fixtures(e:BuildingEntry){
  return e.facadePreset===white?{trees:garden,posts:arch,apron:gardenApron}:
    main(e)?{trees:grove,posts:board,apron:sportsApron}:null;
}
const shed:Corner[]=[[73,-9.95],[75.6,-9.95],[75.6,-15.45],[73,-15.45]];
const border:Corner[]=Array.from({length:13},(_,i)=>{
  const t=i/12;
  return [71.15+3.6*t,-11.6+8*t-.42*Math.sin(t*Math.PI)];
});
export function neWalls(e:BuildingEntry):Corner[][]{
  if(!decks(e).length)return [];
  const edge=(a:number,b:number,c:number,d:number):Corner[]=>[[a,b],[c,b],[c,d],[a,d]];
  if(!main(e))return [
    edge(85.4,-12.19,90,-12.14),edge(85.4,-10.49,87.64,-10.44),
    edge(87.64,-9.7,90,-9.65),edge(87.59,-10.49,87.64,-9.7)
  ];
  return [edge(76.7,-12.19,85.4,-12.14),edge(76.65,-12.14,76.7,-7.15),
    edge(75.2,-7.2,77.44,-7.15),edge(75.2,-5.5,77.44,-5.45),
    edge(75.95,-5.5,76,-.6),edge(76,-.6,78,-.55),edge(78.6,-10.1,85.4,-10.05),shed,...border.slice(1).map((b,i):Corner[]=>[border[i],b,[b[0]+.19,b[1]],[border[i][0]+.19,border[i][1]]])];
}
export function neObstacles(e:BuildingEntry){
  const site=e.renderMode==="pbr"&&fixtures(e);
  return site?[...site.trees.map(([x,z])=>({x,z,radius:.19})),
    ...site.posts.map(([x,z])=>({x,z,radius:.06}))]:[];
}
export function neAprons(entries:BuildingEntry[]){
  return entries.flatMap(e=>{
    const site=e.renderMode==="pbr"&&fixtures(e);
    return site?[site.apron]:[];
  });
}

export function neFoliage(entries:BuildingEntry[],group:T.Group,palette:BuildingPalette){
  const cards:T.Matrix4[]=[],owners:string[]=[],colors:T.Color[]=[];
  for(const e of entries)fixtures(e)?.trees.forEach(([x,z],i)=>{
    function crown(y:number,r:number,h:number,color:number){
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3+i+y;
        cards.push(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(r*1.75,h,1))
          .setPosition(x+.32*r*Math.sin(a),y,z+.32*r*Math.cos(a)));
        owners.push(e.id);colors.push(new T.Color(color));
      }
    }
    const h=8+(i*7%5);
    if(i%2)for(let k=0;k<5;k++)crown(3+k*(h-4)/4,3-.44*k,3.7,0x416343);
    else for(let k=0;k<3;k++)crown(h-4+k*1.45,k===2?2.1:3,4.7,0x608748);
    crown(.94,1.5,1.45,0x728e50);
  });
  if(cards.length){
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(),palette.sprigs,cards.length);
    mesh.userData.owners=owners;mesh.name="NE garden foliage";
    cards.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i])});
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  return cards.length;
}

export function neSportsCorner(entry:BuildingEntry,face:Parameters<typeof facadeFrames>[0]){
  const emit=face;
  let lift=0;
  face=(finish,points,uv)=>emit(finish,lift?points.map(([x,y,z]):P=>[x,y+lift,z]):points,uv);
  const frames=facadeFrames(face),frame=frames.frame,p=entry.footprint;
  const academic=entry.facadePreset===white,annex=p.length===6;
  const wall=academic?"neWhitePlasterMat":"sportsGreyPlasterMat";
  const eaves=academic?6.6:annex?3.65:6.8;
  function floor(ring:Corner[],y:number,f:Finish){
    for(const tri of T.ShapeUtils.triangulateShape(ring.map(v=>new T.Vector2(...v)),[])){
      const vertices=tri.map((i):P=>[ring[i][0],y,ring[i][1]]);
      face(f,vertices.reverse(),vertices.map(([x,,z])=>[x/4,z/4]));
    }
  }
  if(main(entry)){
    const hut=frame(shed[0],shed[1]);
    hut.box("teal",0,.32,0,2.6,2.42,5.5);
    hut.box("emerald",-.09,2.68,-.11,2.78,.14,5.72,0,.25);
    hut.box("frame",.43,.32,-.06,1.74,2.09,.08);
    for(let i=0;i<14;i++)hut.box("teal",.46+i*.12,.34,-.09,.107,2.02,.05);
    border.slice(1).forEach((b,i)=>{
      const run=frame(border[i],b);
      run.box("neWhitePlasterMat",-.008,.32,0,run.length+.016,.75,.18);
    });
  }
  const site=fixtures(entry);
  if(site){
    floor(site.apron,.32,"rcc");
    if(academic){
      floor([[58.5,-31.6],[61.7,-31.3],[63.35,-44.5],[59.5,-44.8]],.326,"leaf");
      floor([[72,-31],[75,-34],[77.8,-15.2],[72.5,-14],[70.5,-19]],.326,"leaf");
    }else floor([[76,-13.8],[87,-14.8],[86,-11.4],[77,-12]],.326,"leaf");
    for(const [x,z] of site.trees)frame([x,z],[x+1,z]).box("timber",-.16,.25,-.16,.32,5.2,.32);
    const [a,b]=site.posts;
    const {box,at,length:w,panel}=frame(a,b);
    for(const x of [0,w]){
      if(!academic){box("frame",x-.05,.3,-.05,.1,2.44,.1);continue}
      const rim=(k:number,y:number)=>at(x+.052*Math.cos(k*Math.PI/4),y,.052*Math.sin(k*Math.PI/4));
      for(let k=0;k<8;k++)face("emerald",[rim(k,.3),rim(k+1,.3),rim(k+1,3.46),rim(k,3.46)]);
    }
    if(academic){
      const point=(t:number,h:number)=>at(w*t,3.42+2.1*t*(1-t)+h,0);
      for(let i=0;i<24;i++){
        const l=i/24,r=(i+1)/24;
        const q=[point(l,0),point(r,0),point(r,.39),point(l,.39)];
        face("botanical",q,[[l,0],[r,0],[r,1],[l,1]]);
        face("emerald",q.reverse());
        for(const h of [0,.39])box("emerald",l*w,point(l,h)[1]-.018,-.025,w/24,.036,.05,point(r,h)[1]-point(l,h)[1]);
      }
    }else{
      box("frame",-.04,1.02,-.08,w+.08,1.76,.12);
      panel("score",0,1.05,-.09,w,1.7);
    }
  }
  if(!academic){
    const level=annex?rearLevel:frontLevel;
    for(const [a,b,c,d,y] of decks(entry)){
      frame([a,d],[c,d]).box("rcc",0,.3,0,c-a,y-.3,d-b);
    }
    lift=level-.34;
  }
  floor(p,.34,"rcc");
  function rail({box}:Edge,x:number,y:number,d:number,w:number,rise=0){
    const n=Math.ceil(w/.14);
    for(let i=0;i<=n;i++)box("frame",x+w*i/n,y+rise*i/n,d,.025,.94,.025);
    for(const h of [.12,.94])box("frame",x,y+h,d-.01,w+.025,.05,.046,rise);
  }
  function windowBay({box,panel}:Edge,c:number,y:number,w:number,h:number,d=0,n=3){
    const x=c-w/2;
    if(academic){
      panel("glass",x,y,d-.018,w,h);
      for(let i=0;i<=n;i++)box("slate",x+i*w/n-.03,y,d-.079,.06,h,.07);
      for(const dy of [0,h*.72,h])box("slate",x,y+dy-.03,d-.083,w,.06,.07);
    }else{
      panel("sportsWhiteWindowMat",x,y,d-.018,w,h);
      for(const u of [x-.05,x+w])box("fascia",u,y,d-.09,.05,h,.1);
      box("fascia",x-.05,y+h,d-.09,w+.1,.05,.1);
    }
    box("fascia",x-.08,y-.08,d-.16,w+.16,.08,.18);
  }
  function recess(edge:Edge,x:number,w:number,y:number,h:number,d:number){
    const {box,panel}=edge;
    panel("shadow",x,y,d,w,h);
    for(const u of [x,x+w-.12])box(wall,u,y,.005,.12,h,d);
    box(wall,x,y+h-.1,0,w,.1,d);
    box("rcc",x,y,0,w,.045,d);
  }
  function whiteFront(edge:Edge){
    const {box,panel,at,length:w}=edge,m=w*.53,c=m/2;
    recess(edge,0,m,.34,2.98,1.5);
    box(wall,m,.34,0,w-m,2.98,.15);
    panel(wall,0,3.32,0,w,3.28);
    for(const x of [0,m-.25])box(wall,x,.34,-.06,.25,2.98,.28);
    box("timber",.45,.39,1.39,1.16,2.4,.1);
    windowBay(edge,m-.88,1.27,1.2,1.24,1.5,2);
    panel("emerald",1.76,1.86,1.47,.65,.34);
    box("fascia",0,3.17,-.95,m,.18,.96);
    rail(edge,.04,3.35,-.91,m-.08);
    for(const x of [.04,m-.04])rail(frame([at(x,0,-.91)[0],at(x,0,-.91)[2]],
      [at(x,0,0)[0],at(x,0,0)[2]]),0,3.35,0,.91);
    box("emerald",-.1,6.16,-1.1,m+.2,.095,1.14);
    windowBay(edge,c,3.39,1.44,1.77,0,2);
    for(const x of [c-1.18,c+1.18])windowBay(edge,x,3.55,.66,1.61,0,1);
    const arc=(i:number,r:number)=>at(c+r*Math.cos(i*Math.PI/20),5.16+r*Math.sin(i*Math.PI/20),-.04);
    for(let i=0;i<20;i++){
      face("glass",[at(c,5.16,-.04),arc(i,.72),arc(i+1,.72)]);
      face("slate",[arc(i,.72),arc(i,.79),arc(i+1,.79),arc(i+1,.72)]);
    }
    box("slate",c-.03,5.16,-.08,.06,.73,.05);
    box("slate",c-.62,5.51,-.081,1.24,.05,.05);
    box("frame",m-1.55,4.94,-.37,1.7,1,.3);
    windowBay(edge,(m+w)/2,4.32,2.65,1.4);
    windowBay(edge,(m+w)/2,1.69,1.88,.91);
  }
  p.forEach((a,i)=>{
    const edge=frame(a,p[(i+1)%p.length]),{box,panel,length:w}=edge;
    panel("rcc",0,-lift,0,w,.34+lift);
    if(academic){
      if(i===1)return whiteFront(edge);
      panel(wall,0,.34,0,w,eaves-.34);
      const n=Math.round(w/4);
      for(let k=0;k<n;k++){
        const x=(k+.5)*w/n;
        if(i===2&&k<2)continue;
        for(const y of [1.32,4.38])windowBay(edge,x,y,2.27,1.43);
      }
      if(i===2){
        for(let j=0;j<17;j++)box("rcc",j*.3,0,-1.1,.3,.32+(j+1)*3.03/17,1.1);
        box("rcc",5.1,0,-1.1,1.35,3.35,1.1);
        panel("timber",5.2,3.35,-.02,1.06,2.31);
        rail(edge,0,.48,-1.08,5.1,2.87);
        rail(edge,5.13,3.35,-1.08,1.28);
      }
      return;
    }
    const count=!annex&&i===2?2:Math.max(1,Math.round(w/3.75)),pitch=w/count;
    if(!annex&&i===0){
      panel(wall,0,.34,0,w,3.18);
      panel(wall,pitch,3.52,0,w-pitch,eaves-3.52);
      recess(edge,0,pitch,3.52,eaves-3.52,1.08);
      windowBay(edge,pitch/2,3.64,1.94,2.25,1.08);
      rail(edge,.3,3.56,-.05,pitch-.6);
    }else panel(wall,0,.34,0,w,eaves-.34);
    for(let j=0;j<=count;j++){
      const width=Math.min(.71,pitch*.25);
      const x=j===0?0:j===count?w-width:j*pitch-width/2;
      box("greenStoneStripMat",x,.34,-.11,width,eaves-.34,.135);
    }
    if(w<1.9)return;
    for(let j=0;j<count;j++){
      const x=(j+.5)*pitch+(count===1?0:j===0?.16:j===count-1?-.16:0);
      const width=Math.min(2.36,pitch-(count===1?1.57:1.18));
      if(!annex&&i===2&&!j){
        for(const u of [x-.74,x])box("timber",u,.34,-.052,.73,2.52,.08);
        for(const u of [x-.1,x+.1])box("doorBrass",u,1.34,-.11,.032,.36,.065);
      }else windowBay(edge,x,1.34,width,1.52);
      if(!annex&&(i!==0||j!==0))windowBay(edge,x,4.45,width,1.55);
    }
  });

  // Ridge follows the long axis. Extend the short return of the annex separately.
  function hip(ring:Corner[],base:number,peak:number){
    const mid=(i:number,j:number):Corner=>[(ring[i][0]+ring[j][0])/2,(ring[i][1]+ring[j][1])/2];
    const a=mid(0,3),b=mid(1,2);
    const ridge=(t:number):P=>[a[0]+t*(b[0]-a[0]),peak,a[1]+t*(b[1]-a[1])];
    const north=ridge(.27),south=ridge(.73);
    floor(ring,base-.15,"fascia");
    ring.forEach((v,i)=>{
      const {at,length:w,box}=frame(v,ring[(i+1)%4]);
      box("fascia",0,base-.15,0,w,.15,.19);
      const points=[at(0,base,0),at(w,base,0),i<2?south:north];
      if(i%2===0)points.push(i===0?north:south);
      const u=w/3;
      face(academic?"neRoof":"silver",points,[[0,0],[u,0],[i%2?u/2:u*.73,2],[u*.27,2]]);
    });
  }
  if(academic)hip(p.map(([x,z],i)=>[x+(i<2?-.55:.55),z+(i===0||i===3?-.58:.58)]),eaves,8.6);
  else if(annex){
    hip([[89.55,-12.92],[87.42,4.82],[99.35,6.34],[100.36,-11.44]],eaves,5);
    hip([[92.11,3.8],[92.06,9.25],[98.94,10.29],[99.31,4.68]],eaves-.03,4.56);
  }else{
    const roof:Corner[]=[[77.8,-11.86],[76.18,6.06],[87.14,6.59],[88.54,-9.69]];
    hip(roof,eaves,8.8);
    const {at,box,length}=frame(roof[0],roof[1]),c=length/2;
    const top=at(c,7.93,.55),left=at(c-1.21,6.94,.55),right=at(c+1.21,6.94,.55);
    face("frame",[left,right,top]);
    for(let k=-4;k<=4;k++)box("slate",c+k*.215,6.96,.49,.052,.86-.17*Math.abs(k),.06);
    for(const sign of [-1,1]){
      const q=[at(c,8.04,.35),at(c+sign*1.36,6.91,.35),at(c+sign*1.36,6.91,3.78),at(c,8.04,3.78)];
      face("silver",sign>0?q:q.reverse());
      box("fascia",c+(sign<0?-1.36:0),sign<0?6.91:8.04,.32,1.36,.089,.24,-sign*1.13);
    }
  }
  return frames.parts;
}
