import * as T from "three";

// One palette per building manager. UVs on opaque walls are in metres.
export function lawnPavers(anisotropy:number){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const c=canvas.getContext("2d")!;
  c.fillStyle="#95776c";c.fillRect(0,0,512,512);
  for(let i=0;i<8;i++) for(let j=0;j<8;j++){
    const x=64*i,y=64*j;
    c.fillStyle=["#c89c92","#cea295","#c89988","#c59990"][(i*3+j+i*j)%4];
    c.fillRect(x+1,y+1,62,62);
    c.strokeStyle="#89534a55";c.strokeRect(x+7,y+7,50,50);
    c.fillStyle="#ffdfcb42";c.fillRect(x+2,y+2,59,2);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.setScalar(1/3.2);
  return new T.MeshStandardMaterial({map,roughness:.91});
}

export function buildingMaterials(maxAnisotropy:number){
  let seed=406;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  type Paint=(ctx:CanvasRenderingContext2D)=>void;
  function tile(color:string,grain:number,paint?:Paint,linear=false){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle=color;
    ctx.fillRect(0,0,512,512);
    paint?.(ctx);
    const pixels=ctx.getImageData(0,0,512,512);
    for(let i=0;i<pixels.data.length;i+=4){
      const n=(random()-.5)*grain;
      for(let c=0;c<3;c++) pixels.data[i+c]+=n;
    }
    ctx.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(canvas);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=Math.min(maxAnisotropy,8);
    map.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;
    return map;
  }
  const weather:Paint=c=>{
    for(let i=0;i<2300;i++){
      const x=random()*512,y=random()*512,r=random()*16;
      c.fillStyle=i%2?"#70543808":"#ffffff0b";
      for(const u of [x,x>256?x-512:x+512]) for(const v of [y,y>256?y-512:y+512]){
        if(u+r<0||v+r<0||u-r>512||v-r>512) continue;
        c.beginPath();c.arc(u,v,r,0,Math.PI*2);c.fill();
      }
    }
  };
  const concrete=tile("#aaa69d",32,c=>{
    weather(c);
    for(let y=0;y<512;y+=32){
      c.fillStyle=y%64?"#53473517":"#faf6e614";
      c.fillRect(0,y,512,32);
      c.fillStyle="#504b4252";
      c.fillRect(0,y,512,1);
      for(let i=0;i<64;i++) c.fillRect(random()*512,y+random()*32,random()*72,.45);
    }
    c.fillStyle="#423b3388";
    for(let x=32;x<512;x+=128) for(let y=48;y<512;y+=128){
      c.beginPath();c.arc(x,y,1.8,0,Math.PI*2);c.fill();
    }
  });
  const roof=tile("#ffffff",7,c=>{
    for(let x=0;x<512;x+=64){
      c.fillStyle="#12292c88";c.fillRect(x,0,3,512);
      c.fillStyle="#12292c29";c.fillRect(x+3,0,3,512);
    }
  });
  const glass=tile("#192936",5,c=>{
    const sky=c.createLinearGradient(0,0,0,512);
    sky.addColorStop(0,"#627682");sky.addColorStop(.47,"#374654");
    sky.addColorStop(.54,"#26333b");sky.addColorStop(1,"#17212a");
    c.fillStyle=sky;c.fillRect(0,0,512,512);
    for(let x=0;x<512;x+=8){
      c.fillStyle=x<95||x>405?"#d8cab628":"#090e1822";
      c.fillRect(x,0,4+random()*4,512);
    }
    c.fillStyle="#11192577";c.fillRect(0,0,512,24);c.fillRect(0,0,16,512);
  });
  const rough=tile("#ededed",23,weather,true);
  const mineral=(map:T.Texture)=>new T.MeshStandardMaterial({map,roughnessMap:rough,roughness:.96});
  const metal=(color:number)=>new T.MeshStandardMaterial({color,map:roof,roughness:.53,metalness:.26,side:T.DoubleSide});
  const board=document.createElement("canvas");
  board.width=1024;board.height=128;
  const c=board.getContext("2d")!;
  c.fillStyle="#185a49";c.fillRect(0,0,1024,128);
  c.strokeStyle=c.fillStyle="white";c.lineWidth=4;c.strokeRect(6,6,1012,116);
  c.beginPath();c.arc(62,64,34,0,Math.PI*2);c.stroke();
  c.font="bold 46px Arial";c.textBaseline="middle";
  c.fillText("✦",42,66);c.fillText("MOULANA RASOOL SHAH MEMORIAL LIBRARY",116,66,880);
  const sign=new T.CanvasTexture(board);
  sign.colorSpace=T.SRGBColorSpace;sign.anisotropy=Math.min(8,maxAnisotropy);
  const materials={
    cream:mineral(tile("#efe3ca",13,weather)),
    grey:mineral(tile("#dbe0e4",11,weather)),
    stone:mineral(tile("#c2a378",19,weather)),
    rcc:mineral(concrete),
    teal:metal(0x2d5e55),
    glass:new T.MeshStandardMaterial({map:glass,roughness:.22,metalness:.12,
      emissive:0x101b23,emissiveIntensity:.45}),
    frame:new T.MeshStandardMaterial({color:0x272e32,roughness:.54}),
    fascia:new T.MeshStandardMaterial({color:0xf5f1e6,roughness:.81}),
    clay:new T.MeshStandardMaterial({color:0x96534a,roughness:.88}),
    shadow:new T.MeshStandardMaterial({color:0x484746,roughness:.98}),
    timber:mineral(tile("#8a6042",15,c=>{
      for(let x=0;x<512;x+=16){
        c.fillStyle=random()<.5?"#361b1140":"#f6c68c26";
        c.fillRect(x,0,16,512);
        c.fillStyle="#311b14a8";c.fillRect(x,0,1.3,512);
        c.fillStyle="#ffdda666";c.fillRect(x+1.3,0,.7,512);
        for(let i=0;i<60;i++){
          c.fillStyle=i%2?"#ffce991c":"#280f091c";
          c.fillRect(x+random()*16,random()*512,.8,25+random()*120);
        }
      }
    })),
    bronze:new T.MeshStandardMaterial({roughness:.74,metalness:.16,map:tile("#b38255",6,c=>{
      for(let x=0;x<512;x+=128) for(let y=0;y<512;y+=128){
        c.fillStyle=random()<.5?"#ffe3b80c":"#4827170e";
        c.fillRect(x,y,128,128);
        c.fillStyle="#37271ca6";c.fillRect(x,y,1.8,128);c.fillRect(x,y,128,1.8);
        c.fillStyle="#f2c59880";c.fillRect(x+2,y+2,1,126);
      }
    })})
  };
  const library={
    azure:new T.MeshStandardMaterial({color:0x3d93a8,roughness:.78}),
    stucco:new T.MeshStandardMaterial({map:tile("#cbb57d",47,c=>{
      weather(c);
      for(let i=0;i<21000;i++){
        c.fillStyle=i%2?"#40291055":"#fff6ca66";
        c.fillRect(random()*512,random()*512,1.7,1.5);
      }
    }),roughness:.93}),
    belt:new T.MeshStandardMaterial({map:tile("#6d473a",35,weather),roughness:.9}),
    emerald:new T.MeshStandardMaterial({map:roof,color:0x2a7859,roughness:.52,metalness:.32,side:T.DoubleSide}),
    board:new T.MeshStandardMaterial({map:sign,roughness:.72,emissiveMap:sign,emissive:0x555555}),
    canopy:new T.MeshStandardMaterial({color:0xe6bc60,transparent:true,opacity:.73,
      depthWrite:false,side:T.DoubleSide,roughness:.55,forceSinglePass:true})
  };
  function brick(color:string,rows:number){
    return mineral(tile(color,28,c=>{
      const h=512/rows,w=h*3;
      for(let j=0;j<rows;j++){
        for(let x=-(j%2)*w/2;x<512;x+=w){
          c.fillStyle=random()<.5?"#45180924":"#ffe7bb27";
          c.fillRect(x,j*h,w,h);
          c.strokeStyle="#edd8bd88";c.lineWidth=1.4;c.strokeRect(x,j*h,w,h);
        }
      }
      weather(c);
    }));
  }
  function tin(rust:boolean){
    const map=tile(rust?"#9e9c94":"#c6c7c3",14,c=>{
      if(rust) for(let i=0;i<260;i++){
        const x=random()*512,y=random()*512;
        c.fillStyle=i%2?"#91432a65":"#67332441";
        for(let j=0;j<10;j++) c.fillRect(x+random()*23,y+random()*26,random()*6,random()*58);
      }
      for(let i=0;i<512;i++){
        const k=Math.sin(i*Math.PI/8);
        c.fillStyle=k>0?"#ffffff":"#262525";c.globalAlpha=.27*Math.abs(k);
        c.fillRect(i,0,1,512);
      }
      c.globalAlpha=1;
    });
    return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:rust ? .78:.51,metalness:.3});
  }
  const cedar=tile("#a76a39",13,c=>{
    for(let i=0;i<3600;i++){
      c.fillStyle=i%2?"#fdde9e30":"#42220f38";
      c.fillRect(random()*512,random()*512,1,random()*110);
    }
    for(const y of [0,256]) for(let i=0;i<5;i++){
      c.lineWidth=5;c.strokeStyle=i%2?"#c89358":"#65341c";
      const d=10+i*6;c.strokeRect(d,y+d,512-2*d,256-2*d);
    }
    for(let y=64;y<480;y+=128) for(let x=65;x<480;x+=64){
      c.strokeStyle="#70371eaa";c.lineWidth=3;
      c.beginPath();c.ellipse(x,y,17,29,.65,0,Math.PI*2);c.stroke();
    }
  });
  const lattice=tile("#32231e",9,c=>{
    for(let i=-512;i<=1024;i+=32) for(const dir of [-1,1]){
      c.strokeStyle=dir===1?"#bb8049":"#946039";c.lineWidth=5;
      c.beginPath();c.moveTo(i,0);c.lineTo(i+dir*512,512);c.stroke();
    }
  });
  const soffit=tile("#603a24",18,c=>{
    for(let x=0;x<512;x+=32){
      c.fillStyle="#351f16";c.fillRect(x,0,2,512);
      c.strokeStyle="#d29861";c.lineWidth=2;
      for(let y=0;y<512;y+=64){
        c.beginPath();c.arc(x+16,y+29,14,0,Math.PI);c.stroke();
      }
    }
  });
  const heritage={
    thinBrick:brick("#b47c5c",48),dado:brick("#8c3128",24),
    slate:mineral(tile("#96a0a8",14,weather)),silver:tin(false),rust:tin(true),
    cedar:mineral(cedar),jaali:mineral(lattice),soffit:mineral(soffit),
    powder:mineral(tile("#b6c6d1",12,weather)),mint:mineral(tile("#9ecab7",13,weather)),
    capTin:new T.MeshStandardMaterial({map:roof,color:0x998f82,roughness:.62,metalness:.27,side:T.DoubleSide}),
    portal:portalGraphic(maxAnisotropy)
  };
  const plaster=new T.MeshStandardMaterial({map:tile("#ffffff",11,weather),roughnessMap:rough,roughness:.90});
  // Periodic Voronoi cells make a continuous rubble pattern across tile seams.
  const rubble=tile("#dfe4e6",10,c=>{
    const n=12,step=512/n;
    const seeds=Array.from({length:n*n},()=>[.13+.74*random(),.13+.74*random(),random()]);
    const seed=(i:number,j:number)=>seeds[((j+n)%n)*n+(i+n)%n];
    for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++){
      const [u,v,t]=seed(i,j),x=i+u,y=j+v;
      let cell=[[-2,-2],[2,-2],[2,2],[-2,2]];
      for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
        if(a===i&&b===j)continue;
        const [l,m]=seed(a,b),dx=a+l-x,dy=b+m-y;
        const side=([p,q]:number[])=>p*dx+q*dy-(dx*dx+dy*dy)/2;
        const clipped:number[][]=[];
        cell.forEach((p,k)=>{
          const q=cell[(k+1)%cell.length],h=side(p),g=side(q);
          if(h<=0)clipped.push(p);
          if((h<=0)!==(g<=0))clipped.push(p.map((z,r)=>z+(q[r]-z)*h/(h-g)));
        });
        cell=clipped;
      }
      c.beginPath();
      for(const [a,b] of cell)c.lineTo((x+a)*step,(y+b)*step);
      c.closePath();
      c.fillStyle="#272d30";c.fill();
      c.fillStyle=t<.5?"#00000029":"#ffffff0c";c.fill();
      c.strokeStyle="#dfe4e6";c.lineWidth=1.65;c.stroke();
    }
  });
  function courtBoard(w:number,h:number,labels:string[],led=false){
    const canvas=document.createElement("canvas");
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext("2d")!,row=h/labels.length;
    c.textAlign="center";c.textBaseline="middle";
    labels.forEach((label,i)=>{
      const y=i*row;
      c.fillStyle=led?"#121416":w===512?"#e6dac1":i<2?"#115b41":"#136570";
      c.fillRect(0,y,w,row);
      c.strokeStyle=w===512?"#534334":"#d9ddc4";c.lineWidth=2;
      c.strokeRect(5,y+5,w-10,row-10);
      c.fillStyle=led?"#b4392c":w===512?"#312d29":"#fffbe6";
      c.font="bold "+(w===512?(i?23:33):led?31:i?24:46)+"px Arial";
      c.fillText(label,w/2,y+row*.53,w-24);
    });
    if(led){
      c.fillStyle="#131313";
      for(let i=0;i<w;i+=4)c.fillRect(i,0,1,h);
      for(let i=0;i<h;i+=4)c.fillRect(0,i,w,1);
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(maxAnisotropy,8);
    return new T.MeshStandardMaterial({map,roughness:.8});
  }
  const all={...materials,...library,...heritage,plaster,
    channelSteel:new T.MeshStandardMaterial({color:0x1d2024,metalness:.55,roughness:.45}),
    taupe:mineral(tile("#9c8b7a",23,weather)),
    rubble:mineral(rubble),ivory:mineral(tile("#e6dfd3",13,weather)),
    peach:mineral(tile("#c7a48e",18,weather)),
    pgSign:courtBoard(512,128,["P.G. DEPARTMENT OF MANAGEMENT STUDIES","ISLAMIA COLLEGE OF SCIENCE AND COMMERCE"]),
    departments:courtBoard(256,384,["IT&SS","ACADEMIC BLOCK","DEPARTMENT OF IT","STUDENT SERVICES"]),
    notice:courtBoard(256,128,["WELCOME"],true)
  };
  for(const material of Object.values(all)) material.vertexColors=true;
  return {materials:all,dispose(){
    const textures=new Set<T.Texture>();
    for(const m of Object.values(all)){
      if(m.map) textures.add(m.map);
      if(m.roughnessMap) textures.add(m.roughnessMap);
      m.dispose();
    }
    for(const map of textures) map.dispose();
  }};
}
export type BuildingPalette=ReturnType<typeof buildingMaterials>["materials"];
export type Finish=keyof BuildingPalette;
// One atlas: 704 px for the pointed arch, 144 for the lintel and 176 for the seal.
function portalGraphic(anisotropy:number){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=1024;
  const c=canvas.getContext("2d")!;
  const ink="#222122";
  // Arc length sampling keeps the inscription spacing consistent up both legs.
  const path:{x:number;y:number;s:number}[]=[];
  function add(x:number,y:number){
    const p=path.at(-1);
    path.push({x,y,s:p?p.s+Math.hypot(x-p.x,y-p.y):0});
  }
  add(85,704);add(85,496);
  for(let i=0;i<=400;i++){
    const t=Math.abs(i-200)/200;
    add(512+Math.sign(i-200)*427*(2*t-t*t),58+145*t+293*t*t);
  }
  add(939,704);
  c.beginPath();for(const p of path)c.lineTo(p.x,p.y);
  c.lineJoin="round";c.lineWidth=78;c.strokeStyle=ink;c.stroke();
  const title="ISLAMIA COLLEGE OF SCIENCE AND COMMERCE SRINAGAR";
  c.fillStyle="#fff5d9";c.font="bold 39px Arial";
  c.textAlign="center";c.textBaseline="middle";
  const length=path.at(-1)!.s;
  for(let i=0;i<title.length;i++){
    const s=45+(length-90)*(i+.5)/title.length;
    const j=path.findIndex(p=>p.s>=s),a=path[j-1],b=path[j],t=(s-a.s)/(b.s-a.s);
    c.save();c.translate(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
    c.rotate(Math.atan2(b.y-a.y,b.x-a.x));c.fillText(title[i],0,1);c.restore();
  }
  c.fillStyle=ink;c.fillRect(0,704,1024,144);
  c.fillStyle="#fff8e9";c.font="bold 48px Arial";c.fillText("IN THE SERVICE OF HUMANITY SINCE 1961",512,749,976);
  c.font="36px serif";c.direction="rtl";c.fillText("۱۹۶۱ سے انسانیت کی خدمت میں",512,810);
  c.direction="ltr";
  c.translate(512,936);c.strokeStyle="#efd582";c.lineWidth=4;
  c.fillStyle="#12563b";c.beginPath();c.arc(0,0,84,0,Math.PI*2);c.fill();c.stroke();
  c.beginPath();c.arc(0,0,73,0,Math.PI*2);c.stroke();
  for(const sign of [-1,1]){
    c.beginPath();c.moveTo(0,24);c.lineTo(sign*39,10);c.lineTo(sign*39,-27);c.lineTo(0,-14);c.closePath();c.stroke();
    for(let i=0;i<7;i++){
      c.beginPath();c.ellipse(sign*(48+i),30-i*10,3,6,sign*.55,0,Math.PI*2);c.fillStyle="#efd582";c.fill();
    }
  }
  c.font="bold 22px Arial";c.fillText("1961",0,46);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
  return new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.94,emissiveMap:map,emissive:0x555555});
}
export function plazaSigns(anisotropy:number){
  function sign(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
    const canvas=document.createElement("canvas");
    canvas.width=w;canvas.height=h;
    paint(canvas.getContext("2d")!);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(anisotropy,8);
    return new T.MeshStandardMaterial({map,roughness:.8,emissiveMap:map,emissive:0x454545});
  }
  const welcome=sign(512,320,c=>{
    const navy="#13294d",gold="#d4983d";
    c.fillStyle="#f6f0df";c.fillRect(0,0,512,320);
    c.fillStyle=navy;c.fillRect(0,268,512,52);
    c.strokeStyle=gold;c.lineWidth=5;c.strokeRect(7,7,498,306);
    c.fillStyle="#175744";c.beginPath();c.arc(57,57,35,0,Math.PI*2);c.fill();c.stroke();
    c.strokeStyle="#faf3c9";c.lineWidth=2;
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(57,65);c.lineTo(57+s*18,59);c.lineTo(57+s*18,40);
      c.lineTo(57,46);c.closePath();c.stroke();
    }
    c.textAlign="center";c.fillStyle="white";c.font="bold 10px Arial";c.fillText("1961",57,78);
    c.fillStyle=navy;c.font="bold 32px Georgia";c.fillText("ISLAMIA COLLEGE",294,51);
    c.font="bold 16px Arial";c.fillText("OF SCIENCE & COMMERCE, SRINAGAR",294,77,374);
    c.font="italic 82px Georgia";c.fillText("Welcome",256,173);
    for(const s of [-1,1]){
      c.fillStyle=gold;c.beginPath();c.moveTo(256+s*163,204);c.lineTo(256+s*236,204);
      c.lineTo(256+s*216,224);c.lineTo(256+s*236,245);c.lineTo(256+s*163,245);c.fill();
    }
    c.fillStyle=gold;c.fillRect(70,190,372,49);
    c.fillStyle=navy;c.fillRect(74,194,364,41);
    c.fillStyle="#ffdf94";c.font="bold 21px Georgia";c.fillText("Islamia College",256,222);
    c.fillStyle="white";c.font="bold 14px Arial";c.fillText("IN THE SERVICE OF HUMANITY SINCE 1961",256,295);
  });
  const directory=sign(256,384,c=>{
    c.fillStyle="#104d3c";c.fillRect(0,0,256,384);
    c.lineWidth=3;c.strokeStyle="#e5d284";c.strokeRect(6,6,244,372);
    c.textAlign="center";c.fillStyle="#fee398";c.font="bold 26px Georgia";c.fillText("DIRECTORY",128,48);
    c.textAlign="left";c.font="bold 19px Arial";
    const lines=["←   Memorial Library","→   Zoology","→   Main Entrance","→   Science Wing","→   Sports Office","↓    Playing Field"];
    lines.forEach((line,i)=>{
      c.fillStyle="#b9d6c3";c.fillRect(19,68+49*i,218,1);
      c.fillStyle="#fffdeb";c.fillText(line,24,100+49*i,212);
    });
  });
  return {welcome,directory};
}
