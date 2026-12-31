import type {Finish} from "./buildingMaterials";

type Point=[number,number,number];
type Face=(f:Finish,p:Point[],uv?:number[][])=>void;
type Box=(f:Finish,x:number,y:number,z:number,w:number,h:number,d:number)=>void;

// Work in the surveyed block's local frame. Each facade's u axis runs
// viewer-right, with negative depth toward the viewer.
export function libraryBuilding(L:number,D:number,face:Face,box:Box){
  box("stucco",.34,0,.34,L-.68,10.6,D-.68);
  for(const [y,h] of [[0,.18],[3,.42],[6.55,.45],[10.42,.18]])
    box("belt",-.12,y,-.12,L+.24,h,D+.24);
  for(let side=0;side<4;side++){
    const major=side%2===0, span=major?L:D, mid=span/2;
    const point=(u:number,y:number,v:number):Point=>{
      switch(side){
        case 0:return [u,y,v];
        case 1:return [L-v,y,u];
        case 2:return [L-u,y,D-v];
        default:return [v,y,D-u];
      }
    };
    function block(f:Finish,x:number,y:number,z:number,w:number,h:number,d:number){
      const a=point(x,y,z),b=point(x+w,y,z+d);
      box(f,Math.min(a[0],b[0]),y,Math.min(a[2],b[2]),Math.abs(a[0]-b[0]),h,Math.abs(a[2]-b[2]));
    }
    function panel(f:Finish,x:number,y:number,z:number,w:number,h:number){
      face(f,[point(x,y,z),point(x+w,y,z),point(x+w,y+h,z),point(x,y+h,z)],
        [[0,0],[1,0],[1,1],[0,1]]);
    }
    function arch(cx:number,y:number,r:number,f:Finish,depth:number,width:number,ceiling?:number){
      for(let i=0;i<20;i++){
        const at=(j:number,radius:number,d:number,top?:number)=>{
          const a=Math.PI*j/20;
          return point(cx-radius*Math.cos(a),top??y+radius*Math.sin(a),d);
        };
        const right=i+1;
        face(f,[at(i,r,depth),at(right,r,depth),at(right,r+width,depth),at(i,r+width,depth)]);
        if(ceiling){
          face("stucco",[at(i,r,0),at(right,r,0),at(right,r,0,ceiling),at(i,r,0,ceiling)]);
          face("stucco",[at(right,r,0),at(i,r,0),at(i,r,.36),at(right,r,.36)]);
        }
      }
    }
    function window(cx:number,y:number,w:number,h:number,curved=false,grille=false){
      const x=cx-w/2,z=grille ? .16:.25;
      panel("glass",x,y,z,w,h);
      if(curved&&side!==0){
        for(let i=0;i<16;i++){
          const p=(j:number)=>point(cx-w/2*Math.cos(Math.PI*j/16),y+h+.47*Math.sin(Math.PI*j/16),z);
          face("glass",[point(cx,y+h,z),p(i+1),p(i)]);
        }
      }
      if(side===0){
        // Deep shadow reveals, pale steel casements and narrow security bars.
        const trim=grille?"slate":"grey";
        for(const u of [x,x+w-.071])block(trim,u,y,z-.13,.071,h,.14);
        for(const v of [0,h-.07])block(trim,x,y+v,z-.13,w,.07,.14);
        for(let j=1;j<5;j++)block(trim,x+j*w/5,y,z-.08,.042,h,.08);
        for(let j=1;j<(grille?25:16);j++)block("shadow",x+j*w/(grille?25:16),y,z-.14,.017,h,.022);
        for(const v of [.32,.74])block(trim,x,y+h*v,z-.115,w,.037,.06);
        return;
      }
      for(let i=0;i<=4;i++){
        const u=i/4;
        block("frame",x+u*(w-.065),y,z-.07,.065,h+(curved ? .47*Math.sqrt(4*u*(1-u)):0),.08);
      }
      for(const v of [0,h*.52,h-.065]) block("frame",x,y+v,z-.08,w,.065,.08);
      if(grille) for(let i=0;i<4;i++) for(let j=0;j<2;j++){
        const u=x+i*w/4+.11,v=y+j*h/2+.11;
        for(const a of [0,w/4-.25]) panel("frame",u+a,v,z-.095,.03,h/2-.19);
        for(const a of [0,h/2-.22]) panel("frame",u,v+a,z-.095,w/4-.22,.03);
      }
    }
    const count=major?3:2, bay=span/count;
    for(let i=0;i<count;i++){
      const cx=(i+.5)*bay, central=major&&i===1;
      const width=central?3.2:major?3.64:2.9;
      const left=cx-width/2;
      for(const x of [i*bay,left+width]) block("stucco",x,.18,0,(bay-width)/2,2.82,.37);
      const sill=central ? .3:.76, head=central?2.91:2.48;
      block("stucco",left,0,0,width,sill,.37);
      block("stucco",left,head,0,width,3-head,.37);
      window(cx,sill,width,head-sill,false,!central);
      if(central&&side===0){
        for(let j=-9;j<=9;j++)block("slate",cx+j*.146,.31,-.04,.024,2.49,.039);
        block("slate",cx-1.42,1.51,-.06,2.84,.045,.05);
      }
      if(central) block("frame",cx-.92,.31,.12,1.84,2.52,.14);
      for(const upper of [false,true]){
        const base=upper?7:3.42, top=upper?10.42:6.55;
        const r=major?2.02:1.72,spring=top-r-.26;
        for(const u of [i*bay,cx+r]) block("stucco",u,base,0,bay/2-r,top-base,.36);
        if(side===0){
          for(let j=0;j<20;j++){
            const rim=(k:number)=>point(cx-r*Math.cos(k*Math.PI/20),spring+r*Math.sin(k*Math.PI/20),.31);
            face("libraryBlue",[point(cx,spring,.31),rim(j+1),rim(j)]);
          }
        }
        arch(cx,spring,r,"azure",-.018,.066,top);
        if(central&&!upper&&side!==0) arch(cx,spring,r+.068,"clay",-.024,.16);
        for(const x of [cx-r,cx+r-.056]) block("azure",x,base,-.02,.056,spring-base,.055);
        if(side===0){
          const w=upper?3.04:3.28,h=upper?1.62:1.7;
          block("shadow",cx-w/2-.06,base+.42,.27,w+.12,h+.13,.05);
          window(cx,base+.49,w,h);
        }else window(cx,base+.49,major?3.18:2.56,upper?1.54:1.23,!upper);
      }
    }
    if(!major) continue;
    block("frame",mid-3.66,6.34,-.19,7.32,.94,.1);
    panel("board",mid-3.6,6.36,-.202,7.2,.9);
    if(side===0){
      // Bend the lettering and backing together over the entrance grille.
      const plaque=(t:number,h:number)=>point(mid+2.85*t-1.425,2.73+1.43*t*(1-t)+h,-.32);
      for(let j=0;j<24;j++){
        const a=j/24,b=(j+1)/24;
        face("libraryArch",[plaque(a,0),plaque(b,0),plaque(b,.65),plaque(a,.65)],[[a,0],[b,0],[b,1],[a,1]]);
      }
      arch(mid,2.22,1.31,"frame",-.2,.095);
      for(let k=-4;k<=4;k++) block("frame",mid+k*.27,2.22,-.19,.03,Math.sqrt(1.31**2-(k*.27)**2),.04);
      continue;
    }
    for(const [cx,r] of [[mid,1.27],[mid-2.04,.77],[mid+2.04,.77]]){
      arch(cx,2.52,r,"emerald",-2.65,.105);
      for(let i=0;i<20;i++){
        const q=(j:number,d:number)=>point(cx-r*Math.cos(j*Math.PI/20),2.52+r*Math.sin(j*Math.PI/20),d);
        face("canopy",[q(i,-2.62),q(i+1,-2.62),q(i+1,0),q(i,0)]);
        if(i%4===2){
          const angle=i*Math.PI/20;
          const end=q(i,-2.64);
          face("fascia",[point(cx-.018,2.52,-2.64),point(cx+.018,2.52,-2.64),
            point(cx-r*Math.cos(angle)+.022,2.52+r*Math.sin(angle),-2.64),end]);
        }
      }
    }
    for(const u of [-2.81,-1.27,1.27,2.81]) block("cream",mid+u-.055,0,-2.6,.11,2.55,.11);
  }
  const a:Point=[-.65,10.6,-.65],b:Point=[L+.65,10.6,-.65];
  const c:Point=[L+.65,10.6,D+.65],d:Point=[-.65,10.6,D+.65];
  const l:Point=[D/2,14.8,D/2],r:Point=[L-D/2,14.8,D/2];
  box("belt",-.65,10.39,-.65,L+1.3,.21,D+1.3);
  const u=(L+1.3)/3.2,v=(D+1.3)/3.2;
  for(const p of [[a,b,r,l],[c,d,l,r]]) face("emerald",p,[[0,0],[u,0],[u-v/2,2],[v/2,2]]);
  for(const p of [[b,c,r],[d,a,l]]) face("emerald",p,[[0,0],[v,0],[v/2,2]]);
}
