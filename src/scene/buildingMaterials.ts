import {paintLeaves} from "./landmarkMaterials";
﻿import * as T from "three";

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

function paintBlocks(ctx:CanvasRenderingContext2D,random:()=>number){
    for(let row=0;row<12;row++)for(let j=-1;j<5;j++){
      const x=(j+(row%2)*.5)*102.4,y=row*512/12;
      ctx.fillStyle=["#d4d7d9","#e3e5e7","#dadddf"][Math.floor(random()*3)];
      ctx.fillRect(x+1,y+1,100.4,512/12-2);
      ctx.fillStyle="#ffffff88";ctx.fillRect(x+1,y+1,100,1.4);
    }
  }
export function courtyardBlocks(anisotropy:number){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d")!;
  ctx.fillStyle="#646563";ctx.fillRect(0,0,512,512);
  let seed=411;
  paintBlocks(ctx,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.setScalar(1/2.4);
  return new T.MeshStandardMaterial({map,roughness:.92});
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
  function tin(rust:boolean,light=false){
    const map=tile(light?"#bfc3c1":rust?"#9e9c94":"#c6c7c3",14,c=>{
      if(rust) for(let i=0;i<(light?34:260);i++){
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
    for(let y=62;y<512;y+=64)for(let x=65;x<512;x+=64){
      c.save();c.translate(x,y);
      for(let i=0;i<8;i++){
        c.rotate(Math.PI/4);c.beginPath();c.ellipse(0,11,4,10,0,0,2*Math.PI);
        c.strokeStyle=i%2?"#653414":"#d49a58";c.lineWidth=2;c.stroke();
      }
      c.restore();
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
  const lattice=tile("transparent",9,c=>{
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
    thinBrick:mineral(tile("#cebfac",14,c=>{
      const shades=["#c89b77","#a97652","#d8b694","#ba8660","#c09370"];
      for(let row=0;row<40;row++){
        let x=-(row%2)*29;
        while(x<512){
          const w=44+random()*48;
          c.fillStyle=shades[Math.floor(random()*shades.length)];
          c.fillRect(x+.5,row*12.8+.54,w-1,11.72);
          c.fillStyle="#643a2344";c.fillRect(x+.5,row*12.8+.54,w-1,1);
          x+=w;
        }
      }
    })),dado:brick("#8c3128",24),
    slate:mineral(tile("#96a0a8",14,weather)),silver:tin(false),rust:tin(true),
    cedar:mineral(cedar),jaali:new T.MeshStandardMaterial({map:lattice,alphaTest:.36,side:T.DoubleSide,roughness:.55}),soffit:mineral(soffit),
    powder:mineral(tile("#b6c6d1",12,weather)),mint:mineral(tile("#9ecab7",13,weather)),
    capTin:new T.MeshStandardMaterial({map:roof,color:0x998f82,roughness:.62,metalness:.27,side:T.DoubleSide}),
    portal:portalGraphic(maxAnisotropy),
    doorBrass:new T.MeshStandardMaterial({color:0xd6a353,metalness:.65,roughness:.31}),
    granite:new T.MeshStandardMaterial({color:0x14171a,roughness:.24,metalness:.12}),
    lintel:boardMap(1024,256,c=>{
      c.fillStyle="#14171a";c.fillRect(0,0,1024,256);
      c.strokeStyle="#68605b";c.lineWidth=3;c.strokeRect(8,8,1008,240);
      c.fillStyle="#fffdf8";c.textAlign="center";c.textBaseline="middle";
      c.font="bold 62px Arial";c.fillText("IN THE SERVICE OF HUMANITY SINCE 1961",512,78,962);
      c.direction="rtl";c.font="54px 'Noto Nastaliq Urdu', 'Times New Roman', serif";
      c.fillText("اسلامیہ کالج آف سائنس اینڈ کامرس سرینگر",512,164,958);
    })
  };
  const plaster=new T.MeshStandardMaterial({map:tile("#ffffff",11,weather),roughnessMap:rough,roughness:.90});
  // Periodic Voronoi cells make a continuous rubble pattern across tile seams.
  const rubbleTile=(green=false)=>tile("#dfe4e6",10,c=>{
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
      c.fillStyle=green?(t<.5?"#31735f":"#397964"):"#272d30";c.fill();
      c.fillStyle=t<.5?"#00000029":"#ffffff0c";c.fill();
      c.strokeStyle="#dfe4e6";c.lineWidth=1.65;c.stroke();
    }
  });
  const rubble=rubbleTile();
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
  const all={quadPaver:lawnPavers(maxAnisotropy),
    leaf:mineral(tile("#386642",22,weather)),cypress:mineral(tile("#315b39",21,weather)),
    ...materials,...library,...heritage,plaster,
    slidingGateSteel:new T.MeshStandardMaterial({color:0x1a1e22,metalness:.55,roughness:.42,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
    channelSteel:new T.MeshStandardMaterial({color:0x1d2024,metalness:.55,roughness:.45}),
    taupe:mineral(tile("#9c8b7a",23,weather)),
    rubble:mineral(rubble),ivory:mineral(tile("#e6dfd3",13,weather)),
    peach:mineral(tile("#c7a48e",18,weather)),
    pgSign:courtBoard(512,128,["P.G. DEPARTMENT OF MANAGEMENT STUDIES","ISLAMIA COLLEGE OF SCIENCE AND COMMERCE"]),
    departments:courtBoard(256,384,["IT&SS","ACADEMIC BLOCK","DEPARTMENT OF IT","STUDENT SERVICES"]),
    notice:courtBoard(256,128,["WELCOME"],true)
  };
  // Generate these last to preserve the seeded finishes of the original buildings.
  const foundationBlockMat=mineral(tile("#646563",12,ctx=>paintBlocks(ctx,random)));
  foundationBlockMat.map!.repeat.setScalar(1.5); // 2.4 m per tile
  const ochreStoneMat=mineral(tile("#b88c55",28,ctx=>{
    for(let i=0;i<12500;i++){
      const x=random()*512,y=random()*512,r=.4+random()**4*19;
      ctx.fillStyle=["#9f74443c","#7c562c3c","#efca8944"][i%3];
      for(const a of [x,x>256?x-512:x+512])for(const b of [y,y>256?y-512:y+512]){
        if(a+r<0||b+r<0||a-r>512||b-r>512)continue;
        ctx.beginPath();ctx.ellipse(a,b,r,r*.63,.64,0,Math.PI*2);ctx.fill();
      }
    }
  }));
  ochreStoneMat.roughness=.42;
  const deodarVerticalWoodMat=mineral(tile("#8f5d24",12,ctx=>{
    for(let i=0;i<16;i++){
      ctx.fillStyle=["#b37d3b","#a76e30","#bb8847","#af7735"][i%4];
      ctx.fillRect(i*32+2,0,30,512);
      ctx.fillStyle="#e5b673";ctx.fillRect(i*32+2,0,1,512);
      for(let j=0;j<30;j++){
        ctx.fillStyle=j%2?"#602e0e29":"#ffcc8238";
        ctx.fillRect(i*32+3+random()*28,random()*512,.7,25+random()*135);
      }
    }
  }));
  const khatambandCeilingMat=mineral(tile("#a56527",13,ctx=>{
    function carving(x:number,y:number,n:number,r:number,inner=r,angle=0){
      ctx.beginPath();
      for(let i=0;i<n;i++){
        const t=i*Math.PI*2/n+angle,d=i%2?inner:r;
        ctx.lineTo(x+d*Math.cos(t),y+d*Math.sin(t));
      }
      ctx.closePath();
      for(const [width,color] of [[6,"#653812"],[3.5,"#ecbb70"],[1.4,"#8c511d"]] as const){
        ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
      }
    }
    for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
      const x=i*128,y=j*128;
      carving(x,y,8,68.9,68.9,Math.PI/8);
      carving(x,y,16,55,33);carving(x,y,16,36,22);
      carving(x,y,8,14);carving(x+64,y+64,4,32);carving(x+64,y+64,4,21);
    }
  }));
  khatambandCeilingMat.roughness=.55;
  const pavilion={foundationBlockMat,ochreStoneMat,deodarVerticalWoodMat,khatambandCeilingMat,
    soffitLamp:new T.MeshStandardMaterial({color:0xfff5da,emissive:0xfff4d6,emissiveIntensity:.7})};
  const terracotta=mineral(tile("#593c33",14,c=>{
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const x=i*64,y=j*64;
      c.fillStyle=["#8f4538","#a45444","#974739","#a24c3d"][Math.floor(random()*4)];
      c.fillRect(x+1,y+1,62,62);
      c.fillStyle="#ffcc9e66";c.fillRect(x+1,y+1,62,1);
      c.fillRect(x+1,y+1,1,62);
    }
    weather(c);
  }));
  terracotta.map!.repeat.setScalar(1/3.04);
  const tactile=mineral(tile("#d9b23a",12,c=>{
    c.strokeStyle="#795920";c.lineWidth=8;c.strokeRect(0,0,512,512);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const x=i*62+39,y=j*62+39;
      for(const [dy,color] of [[3,"#997622"],[-2,"#ffdc69"],[0,"#dfb739"]] as const){
        c.fillStyle=color;c.beginPath();c.arc(x,y+dy,16,0,2*Math.PI);c.fill();
      }
    }
  }));
  tactile.polygonOffset=true;tactile.polygonOffsetFactor=-1;tactile.polygonOffsetUnits=-2;tactile.depthWrite=false;
  const basalt=mineral(tile("#23272c",22,c=>{
    for(let i=0;i<8500;i++){
      c.fillStyle=i%2?"#e2ecff38":"#1113188f";c.fillRect(random()*512,random()*512,1+random()*2,1.5);
    }
  }));
  basalt.roughness=.34;basalt.metalness=.08;
  const solar=new T.MeshStandardMaterial({roughness:.22,metalness:.45,map:tile("#aeb8be",5,c=>{
    c.fillStyle="#bac6ce";c.fillRect(0,0,512,512);
    for(let i=0;i<6;i++)for(let j=0;j<10;j++){
      const x=10+i*82,y=6+j*50;
      c.fillStyle=(i+j)%3?"#152944":"#1a304f";c.fillRect(x,y,80,49);
      c.fillStyle="#a7bed67a";
      for(let k=1;k<5;k++)c.fillRect(x+k*16,y,1,49);
    }
  })});
  const ripples=tile("#808080",0,c=>{
    const pixels=c.getImageData(0,0,512,512);
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const x=i*Math.PI/256,y=j*Math.PI/256;
      const value=128+36*Math.sin(13*x+9*y+2*Math.sin(3*y))+23*Math.cos(7*x-23*y+Math.sin(8*x));
      const k=4*(j*512+i);
      pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=value;
    }
    c.putImageData(pixels,0,0);
  },true);
  const water=new T.MeshStandardMaterial({color:0x224a26,roughness:.08,metalness:.25,
    transparent:true,opacity:.88,depthWrite:false,bumpMap:ripples,bumpScale:.035});
  water.onBeforeRender=()=>{ripples.offset.x=(performance.now()*.000022)%1};
  const garden={terracotta,tactile,basalt,solar,water,
    jet:new T.MeshStandardMaterial({color:0xd7ffff,transparent:true,opacity:.45,roughness:.16,depthWrite:false}),
    sandstone:new T.MeshStandardMaterial({map:tile("#d6ceb8",16,weather),roughness:.78}),
    sprigs:new T.MeshStandardMaterial({map:tile("transparent",0,c=>paintLeaves(c,random)),
      alphaTest:.42,side:T.DoubleSide,roughness:.96}),
    blooms:new T.MeshStandardMaterial({roughness:.94})};
  const varnish=new T.MeshStandardMaterial({roughness:.30,metalness:.04,map:tile("#9e6029",10,c=>{
    for(let i=0;i<440;i++){
      const x=random()*512;
      c.strokeStyle=i%3?"#b876386e":"#622e142c";
      c.lineWidth=.5+random()*3;
      c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+9,160,x-8,355,x,512);c.stroke();
    }
  })});
  const wetConcrete=mineral(tile("#56615d",19,c=>{
    weather(c);
    const shade=c.createLinearGradient(0,0,0,512);
    shade.addColorStop(0,"#11262300");shade.addColorStop(1,"#081515bc");
    c.fillStyle=shade;c.fillRect(0,0,512,512);
  }));
  const pondWater=new T.MeshStandardMaterial({color:0x1c4a3e,roughness:.08,metalness:.22,
    transparent:true,opacity:.72,side:T.DoubleSide,bumpMap:ripples,bumpScale:.028});
  pondWater.forceSinglePass=true;
  pondWater.onBeforeRender=water.onBeforeRender;
  const stainless=new T.MeshStandardMaterial({color:0xcfd6dc,roughness:.22,metalness:.86});
  function boardMap(width:number,height:number,draw:Paint){
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    draw(canvas.getContext("2d")!);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(maxAnisotropy,8);
    return new T.MeshStandardMaterial({map,roughness:.64});
  }
  const brownMarbleDadoMat=mineral(tile("#785e50",19,c=>{
    weather(c);
    for(let i=0;i<130;i++){
      let x=random()*1024-256,y=random()*512;
      c.beginPath();c.moveTo(x,y);
      for(let j=0;j<40;j++){x+=random()*13-2;y-=random()*14-3;c.lineTo(x,y)}
      c.strokeStyle=i%5?"#452b211f":"#fbe6c773";c.lineWidth=.4+random()*1.45;c.stroke();
    }
  }));
  brownMarbleDadoMat.roughness=.28;brownMarbleDadoMat.metalness=.06;
  const corridorTileMat=mineral(tile("#a09787",5,c=>{
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      c.fillStyle=(i+j)%3?"#ddd7ca":"#dfd9cd";c.fillRect(i*64+.6,j*64+.6,62.8,62.8);
    }
  }));
  corridorTileMat.map!.repeat.setScalar(1/4.8);corridorTileMat.roughness=.30;
  const whiteMarbleCorridorMat=mineral(tile("#f3f2ef",3,c=>{
    for(let i=0;i<24;i++){
      c.beginPath();
      let x=i*31-220;
      c.moveTo(x,0);
      for(let y=0;y<=512;y+=8){x+=4+6*Math.sin(i+y*.06)+3*Math.sin(y*.71);c.lineTo(x,y)}
      c.strokeStyle="#8d939926";c.lineWidth=i%3?.8:2.4;c.stroke();
    }
  }));
  whiteMarbleCorridorMat.map!.repeat.setScalar(1/3);
  whiteMarbleCorridorMat.roughness=.2;
  const corridorTimberCeilingMat=mineral(tile("#482a1a",13,c=>{
    for(let i=0;i<32;i++){
      c.fillStyle=["#754b2c","#674225","#5e3a20"][i%3];c.fillRect(i*16+1,0,15,512);
      c.fillStyle="#ba885974";c.fillRect(i*16+1,0,1,512);
      for(let j=0;j<20;j++)c.fillRect(i*16+random()*15,random()*512,.42,random()*127);
    }
  }));
  corridorTimberCeilingMat.roughness=.55;
  const corridorWindowMat=boardMap(512,512,c=>{
    c.fillStyle="#263b36";c.fillRect(0,0,512,512);
    function lite(x:number,y:number,w:number,h:number){
      c.fillStyle="#162522";c.fillRect(x-6,y-6,w+12,h+12);
      c.fillStyle="#65706e";c.fillRect(x,y,w,h);
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.strokeStyle="#202924";c.lineWidth=2;
      for(let u=x-h;u<x+w+h;u+=41)for(const sign of [-1,1]){
        c.beginPath();c.moveTo(u,y);c.lineTo(u+sign*h*.73,y+h);c.stroke();
      }
      c.restore();
    }
    lite(20,16,472,85);
    for(const x of [22,268]){
      lite(x,132,222,251);
      c.strokeStyle="#14231e";c.lineWidth=6;c.strokeRect(x,406,222,85);
    }
  });
  const clockJaaliPanelMat=boardMap(512,384,c=>{
    c.fillStyle="#633617";c.fillRect(0,0,512,384);
    c.strokeStyle="#cf9152";c.lineWidth=4;
    for(let i=-384;i<920;i+=20)for(const sign of [-1,1]){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+sign*384,384);c.stroke();
    }
    c.fillStyle="#ad7137";c.fillRect(85,0,342,332);
    c.fillStyle="#eee2c7";c.fillRect(98,10,316,309);
    c.translate(256,164);
    for(const [r,color] of [[109,"#482414"],[100,"#f1e6ca"]] as const){
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=color;c.fill();
    }
    c.fillStyle="#31251c";
    for(let i=0;i<60;i++){c.fillRect(-1.8,-96,3.6,i%5?5:13);c.rotate(Math.PI/30)}
    c.lineWidth=8;c.strokeStyle="#201a15";c.beginPath();c.moveTo(-46,-26);c.lineTo(0,0);c.lineTo(61,-38);c.stroke();
  });
  // Stylized busts stand in for portraits unavailable in the reference.
  const legacyPortraitsMat=boardMap(1024,192,c=>{
    c.fillStyle="#412813";c.fillRect(0,0,1024,192);
    for(let i=0;i<12;i++){
      const x=43+85*i;
      c.fillStyle="#171513";c.fillRect(x-41,5,82,182);
      c.fillStyle=i%2?"#b6a998":"#918779";c.fillRect(x-36,12,72,167);
      const oval=(u:number,v:number,w:number,h:number,color:string)=>{
        c.fillStyle=color;c.beginPath();c.ellipse(x+u,v,w,h,0,0,Math.PI*2);c.fill();
      };
      oval(0,145,35,31,"#333131");oval(0,126,10,16,"#ded4bf");
      oval(0,73,23,47,i%3?"#38342d":"#ddd0b8");
      oval(i%3-1,85,19+i%3,36,i%2?"#c5a889":"#ae907a");
      for(const sign of [-1,1])oval(sign*9,78,4,3,"#30271f");
      oval(0,101,8,i%3?2:6,"#584537");
      c.fillStyle="#dec08c";c.fillRect(x-23,180,46,5);
    }
  });
  const directions=boardMap(768,256,c=>{
    c.textAlign="center";c.font="bold 18px Arial";
    ["PRINCIPAL","POST GRADUATE|DEPARTMENT OF COMMERCE","DEPT. OF ZOOLOGY","DEPT. OF BOTANY","OFFICE / ADMIN","MAIN COURTYARD"].forEach((title,i)=>{
      c.save();c.translate(i%3*256,Math.floor(i/3)*128);
      c.fillStyle="#1f3c88";c.fillRect(0,0,256,128);c.strokeStyle="white";c.lineWidth=2;c.strokeRect(6,6,244,116);
      c.fillStyle="white";title.split("|").forEach((line,j)=>c.fillText(line,128,(i===1?35:58)+j*27,225));
      c.fillStyle="#ffd139";c.font="bold 46px Arial";c.fillText(i?"\u2192":"\u2190",128,105);c.restore();
    });
  });
  const foyerWoodPanelMat=new T.MeshStandardMaterial({
    roughness:.44,metalness:.04,map:tile("#6f4420",9,ctx=>{
      for(let i=0;i<8;i++){
        const x=i*64;
        ctx.fillStyle=["#85522b","#8f5e32","#794923","#89582d"][i%4];
        ctx.fillRect(x+2,0,61,512);
        ctx.fillStyle="#fadb9266";ctx.fillRect(x+3,0,1,512);
        ctx.fillStyle="#39200fcc";ctx.fillRect(x,0,2,512);
        for(let j=0;j<45;j++){
          const u=x+6+54*random();
          ctx.beginPath();
          for(let y=0;y<=512;y+=4)ctx.lineTo(u+2*Math.sin(y*Math.PI/128+i+u*.1)+random(),y);
          ctx.strokeStyle=j%3?"#34150026":"#ffd89232";ctx.lineWidth=.55;ctx.stroke();
        }
      }
    })
  });
  foyerWoodPanelMat.map!.repeat.set(2,1.5);
  const displayGlass=new T.MeshStandardMaterial({color:0xcbe4ea,transparent:true,opacity:.14,roughness:.12,depthWrite:false});
  // Use a single small color strip for all the shelf objects.
  const colors=document.createElement("canvas");colors.width=64;colors.height=8;
  const ctx=colors.getContext("2d")!;
  ["#e3ac43","#c8d2dc","#592e1a","#893a33","#203f64","#33604b","#e3d2a8","#312120"].forEach((v,i)=>{
    ctx.fillStyle=v;ctx.fillRect(8*i,0,8,8);
  });
  const swatches=new T.CanvasTexture(colors);swatches.colorSpace=T.SRGBColorSpace;
  const memorabilia=new T.MeshStandardMaterial({map:swatches,metalness:.48,roughness:.35});
  const corridor={foyerWoodPanelMat,displayGlass,memorabilia,whiteMarbleCorridorMat,brownMarbleDadoMat,corridorTileMat,corridorTimberCeilingMat,corridorWindowMat,
    clockJaaliPanelMat,legacyPortraitsMat,directions,
    ochreStripe:new T.MeshStandardMaterial({color:0xc99c3e,roughness:.31}),
    verandaRail:new T.MeshStandardMaterial({color:0x2c6e5c,roughness:.46,metalness:.24}),
    verandaCurb:new T.MeshStandardMaterial({color:0x9ab2bf,roughness:.81})};
  const academicHardware=new T.MeshStandardMaterial({roughness:.72});
  const academicLED=new T.MeshStandardMaterial({emissive:0xfff8e8,emissiveIntensity:.86});
  const academicGlass=new T.MeshStandardMaterial({color:0x426479,transparent:true,opacity:.38,roughness:.17,metalness:.18,depthWrite:false});
  const northeast={
    greenStoneStripMat:mineral(rubbleTile(true)),
    neRoof:tin(true,true),
    sportsGreyPlasterMat:mineral(tile("#c9cec8",9)),
    neWhitePlasterMat:mineral(tile("#eef0ed",7)),
    sportsWhiteWindowMat:boardMap(512,512,c=>{
      c.fillStyle="#fafaf4";c.fillRect(0,0,512,512);
      const glass=c.createLinearGradient(0,0,0,512);
      glass.addColorStop(0,"#687f85");glass.addColorStop(1,"#23333b");
      c.fillStyle=glass;
      for(let i=0;i<4;i++){
        c.fillRect(14+124*i,16,112,118);
        c.fillRect(14+124*i,150,112,346);
      }
    }),
    score:boardMap(512,320,c=>{
      c.fillStyle="#1d4234";c.fillRect(0,0,512,320);
      c.strokeStyle=c.fillStyle="#f5f5e9";c.lineWidth=3;c.strokeRect(6,6,500,308);
      c.font="bold 26px Arial";c.fillText("DEPTT. OF PHYSICAL EDUCATION (ICSC)",16,42,480);
      c.font="bold 32px Arial";
      ["TOTAL","OVERS","LAST WICKET FELL","BATSMAN ON","TARGET"].forEach((label,i)=>{
        const y=56+50*i;
        c.fillRect(8,y,496,2);c.fillRect(351,y,2,50);c.fillText(label,18,y+37,320);
      });
    }),
    botanical:boardMap(512,128,c=>{
      c.fillStyle="#154839";c.fillRect(0,0,512,128);
      c.fillStyle="white";c.font="bold 84px Arial";c.textAlign="center";
      c.fillText("BOTANICAL GARDEN",256,96,486);
    })
  };
  const palette={...northeast,academicHardware,academicLED,academicGlass,...corridor,...all,...pavilion,...garden,varnish,wetConcrete,pondWater,stainless};
  for(const material of Object.values(palette)) material.vertexColors=true;
  for(const m of [palette.slidingGateSteel,academicHardware,academicLED,varnish,stainless,tactile,solar,garden.sprigs,garden.blooms,garden.jet,garden.sandstone])m.vertexColors=false;
  return {materials:palette,dispose(){
    const textures=new Set<T.Texture>();
    for(const m of Object.values(palette)){
      if(m.map) textures.add(m.map);
      if(m.roughnessMap) textures.add(m.roughnessMap);
      m.dispose();
    }
    ripples.dispose();
    for(const map of textures) map.dispose();
  }};
}
export type BuildingPalette=ReturnType<typeof buildingMaterials>["materials"];
export type Finish=keyof BuildingPalette;
// The arch follows the facade profile. The plaque and seal share the unused lower strip.
function portalGraphic(anisotropy:number){
  const canvas=document.createElement("canvas");
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext("2d")!;
  c.scale(1,.5);
  const ink="#14171a";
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
  // The vertical plaque and round seal occupy the unused bottom of the atlas.
  c.save();c.translate(200,872);
  c.fillStyle="#236340";c.fillRect(-49,-145,98,290);
  c.strokeStyle="#ffd078";c.lineWidth=5;c.strokeRect(-46,-142,92,284);
  c.fillStyle="#ffe291";c.beginPath();c.arc(0,-86,29,0,2*Math.PI);c.fill();
  c.font="bold 18px Arial";c.fillText("ISLAMIA",0,-26);c.fillText("COLLEGE",0,2);
  c.fillText("1961",0,56);c.restore();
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
  return new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.24,metalness:.12,emissiveMap:map,emissive:0x333333});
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
