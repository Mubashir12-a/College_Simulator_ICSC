import * as T from "three";

export function randomSequence(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

export function landmarkMaterials(anisotropy:number){
  const random=randomSequence(412);
  function tile(base:string,paint:(c:CanvasRenderingContext2D)=>void,alpha=false){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    const c=canvas.getContext("2d")!;
    c.fillStyle=base;
    c.fillRect(0,0,512,512);
    paint(c);
    const texture=new T.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.colorSpace=alpha?T.NoColorSpace:T.SRGBColorSpace;
    texture.anisotropy=Math.min(anisotropy,8);
    return texture;
  }
  function masonry(rows:number,cols:number,brick=false){
    return tile(brick?"#b39781":"#77766c",c=>{
      const w=512/cols,h=512/rows;
      for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
        const k=Math.floor(random()*33);
        c.fillStyle=brick?`rgb(${128+k},${63+k},${43+k})`:`rgb(${151+k},${150+k},${143+k})`;
        for(const x of [i*w-j%2*w/2,i*w-j%2*w/2+512]){
          c.fillRect(x+1,j*h+1,w-2,h-2);

        }
      }
      for(let i=0;i<22000;i++){
        c.fillStyle=random()<.5?"#ffffff19":"#241d191c";
        c.fillRect(random()*512,random()*512,random()*4,1.5);
      }
    });
  }
  const bark=tile("#62594c",c=>{
    for(let i=0;i<2100;i++){
      c.fillStyle=["#49453880","#96897380","#b7aa905e","#686453a0"][i%4];
      c.beginPath();
      c.ellipse(random()*512,random()*512,1+random()*12,3+random()*27,random()*.5-.25,0,Math.PI*2);
      c.fill();
    }
  });
  const leaves=tile("transparent",c=>paintLeaves(c,random));
  const paint=standardPaint();
  function standardPaint(){
    const map=tile("#f1efe6",c=>{
      c.fillStyle="#776f6655";
      for(let i=0;i<2500;i++) c.fillRect(random()*512,random()*512,random()*6,random()*9);
    });
    return new T.MeshStandardMaterial({map,roughness:1,depthWrite:false,
      transparent:true,opacity:.94,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  }
  const sheet=tile("#28513e",c=>{
    for(let x=0;x<512;x+=16){
      c.fillStyle="#37674e";c.fillRect(x,0,6,512);
      c.fillStyle="#193e30";c.fillRect(x+6,0,3,512);
    }
  });
  const standard=(color:number,map:T.Texture|null=null)=>new T.MeshStandardMaterial({color,map,roughness:.9});
  const canopy=standard(0xffffff,leaves);
  canopy.alphaTest=.42;
  canopy.side=T.DoubleSide;
  const concrete=tile("#aaa9a3",c=>{
    for(let i=0;i<21000;i++){
      c.fillStyle=i%2?"#ffffff13":"#423d3515";
      c.fillRect(random()*512,random()*512,random()*4,random()*9);
    }
  });
  function flutes(rough:boolean){
    return tile(rough?"#dedede":"#8d98a1",c=>{
      for(let x=0;x<512;x++){
        const t=Math.sin(x*Math.PI/32);
        c.fillStyle=t>0?"white":"#101a23";
        c.globalAlpha=Math.min(1,Math.abs(t)*1.4)*(rough?.13:.26);
        c.fillRect(x,0,1,512);
      }
      c.globalAlpha=.065;
      for(let i=0;i<2400;i++) c.fillRect(random()*512,random()*512,1,random()*43);
    },rough);
  }
  function inscription(arch:boolean){
    const canvas=document.createElement("canvas");
    canvas.width=1024;canvas.height=192;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle=arch?"#1c7a57":"#191b1d";ctx.fillRect(0,0,1024,192);
    ctx.fillStyle="#ffffff";ctx.textAlign="center";ctx.textBaseline="middle";
    if(arch){
      ctx.fillRect(0,9,1024,4);ctx.fillRect(0,179,1024,4);
      ctx.font="900 128px Arial";
      ctx.fillText("THE ISLAMIA COLLEGE OF SCIENCE & COMMERCE",512,101,997);
    }else{
      ctx.fillStyle="#f4dda1";ctx.direction="rtl";ctx.font="62px serif";
      ctx.fillText("اسلامیہ کالج آف سائنس اینڈ کامرس، سرینگر",512,49,977);
      ctx.direction="ltr";ctx.fillStyle="#ffffff";ctx.font="bold 62px Arial";
      ctx.fillText("ISLAMIA COLLEGE OF SCIENCE AND COMMERCE",512,139,990);
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
    return new T.MeshStandardMaterial({map,roughness:.87,emissiveMap:map,emissive:0x383838});
  }
  const materials={
    sideGate:new T.MeshStandardMaterial({color:0x1b1e22,metalness:.4,roughness:.76}),
    fieldIron:standard(0x1d4e36),gold:standard(0xdfc236),privacy:standard(0x086341),
    core:standard(0x284c20),
    masonry:standard(0xffffff,concrete),pier:standard(0x969691),steel:standard(0x505d68),
    tin:new T.MeshStandardMaterial({map:flutes(false),roughnessMap:flutes(true),
      metalness:.45,roughness:.55,side:T.DoubleSide}),
    bark:standard(0xffffff,bark),canopy,paint,
    stone:standard(0xffffff,masonry(8,4)),brick:standard(0xffffff,masonry(16,6,true)),
    sheet:standard(0xffffff,sheet),iron:standard(0x1f4d36),
    timber:standard(0xc8a77b),boothRoof:standard(0x2d5a45),
    plaster:standard(0xd8c59e),roof:standard(0x2d5a45),recess:standard(0x20312f),
    trim:standard(0xbab7aa),block:standard(0xc4c3bf,masonry(2,5)),
    voussoir:standard(0xffffff,masonry(2,1)),ring:standard(0x466253),
    archSign:inscription(true),granite:inscription(false),
    cutStone:standard(0x929ca6,masonry(7,4)),
    security:new T.MeshStandardMaterial({color:0x1f282c,transparent:true,opacity:.72,depthWrite:false})
  };
  materials.block.map!.repeat.set(1/2.6,1/.61);
  return {materials,dispose(){
    const maps=new Set<T.Texture>();
    for(const m of Object.values(materials)){
      if(m.map) maps.add(m.map);
      if(m.roughnessMap) maps.add(m.roughnessMap);
      if(m.alphaMap) maps.add(m.alphaMap);
      m.dispose();
    }
    maps.forEach(map=>map.dispose());
  }};
}
export type Finish=keyof ReturnType<typeof landmarkMaterials>["materials"];

// Draw the same mineral pattern into both channels with a fixed seed.
export function plazaNotices(anisotropy:number){
  const canvas=document.createElement("canvas");
  canvas.width=512;canvas.height=256;
  const c=canvas.getContext("2d")!,rnd=randomSequence(315);
  c.fillStyle="#1e2122";c.fillRect(0,0,512,256);
  c.fillStyle="#d7d4bb";c.font="bold 19px Georgia";
  c.fillText("NOTICE BOARD",18,26);
  for(const [x,y,w,h,tilt] of [[55,109,64,93,-.08],[129,86,74,84,.06],[185,168,61,96,-.11],
      [272,125,92,121,.03],[367,71,76,53,-.07],[373,173,55,78,.1],[458,128,60,203,-.02]]){
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(w/72,h/100);
    c.fillStyle=x===458?"#c9dbcc":x%2?"#eeeae0":"#d6d5ca";c.fillRect(-36,-50,72,100);
    c.fillStyle="#373e45";c.fillRect(-23,-42,46,5);
    for(let j=0;j<12;j++)c.fillRect(-29,-30+j*6,28+30*rnd(),1.7);
    c.fillStyle="#ab3722";c.fillRect(-2,-49,5,5);
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,anisotropy);
  return new T.MeshStandardMaterial({map,roughness:1});
}

export function seatingMarble(anisotropy:number){
  function texture(rough:boolean){
    const random=randomSequence(7119);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    const c=canvas.getContext("2d")!;
    c.fillStyle=rough?"#d9d9d9":"#181b20";
    c.fillRect(0,0,512,512);
    for(let i=0;i<19;i++){
      let y=random()*512;
      const slope=random()*.86-.43;
      c.beginPath();c.moveTo(0,y);
      for(let x=0;x<=512;x+=4){
        y+=slope*4+random()*5-2.5;
        c.lineTo(x,y);
        if(random()<.065){
          c.lineTo(x+11,y-6);c.lineTo(x+29,y-9);
          c.moveTo(x,y);
        }
      }
      c.strokeStyle=rough?"#ffffff50":"#bac2cf0e";
      c.lineWidth=3+random()*6;c.stroke();
      c.strokeStyle=rough?"#ffffff":"#d2d6db48";
      c.lineWidth=.38+random()*.81;c.stroke();
    }
    for(let i=0;i<8300;i++){
      c.fillStyle=rough?"#ffffff13":"#abb1bc0e";
      c.fillRect(random()*512,random()*512,1.3,1.1);
    }
    c.strokeStyle=rough?"#ffffff":"#090a0d";
    c.lineWidth=1.2;
    for(let x=0;x<512;x+=256)for(let y=0;y<512;y+=128)c.strokeRect(x,y,256,128);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=rough?T.NoColorSpace:T.SRGBColorSpace;
    map.anisotropy=Math.min(8,anisotropy);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.setScalar(1/2.4);
    return map;
  }
  return new T.MeshStandardMaterial({map:texture(false),roughnessMap:texture(true),
    roughness:.28,metalness:.08});
}

export function macadam(anisotropy:number){
  function tile(rough:boolean){
    const c=document.createElement("canvas");c.width=c.height=512;
    const ctx=c.getContext("2d")!,random=randomSequence(208);
    const pixels=ctx.getImageData(0,0,512,512);
    for(let i=0;i<pixels.data.length;i+=4){
      const x=(i/4)%512,y=Math.floor(i/2048);
      const stripe=Math.cos((x+2*Math.sin(y*Math.PI/256))*Math.PI/128);
      const track=Math.pow(Math.max(0,stripe),4);
      const grain=18*(random()-.5)+(random()<.044?random()*38:0);
      const base=40+grain+2*Math.sin((x+y)*Math.PI/64)-3*track;
      const matte=233+grain-29*track;
      pixels.data[i]=rough?matte:base;
      pixels.data[i+1]=rough?matte:base+3;
      pixels.data[i+2]=rough?matte:base+8;
      pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(c);
    map.colorSpace=rough?T.NoColorSpace:T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.setScalar(1/3.6);map.anisotropy=Math.min(8,anisotropy);
    return map;
  }
  return new T.MeshStandardMaterial({map:tile(false),roughnessMap:tile(true),roughness:.8,metalness:.04});
}


export function paintLeaves(c:CanvasRenderingContext2D,random:()=>number){
    // Branchlets taper outwards. Serrations break up the five palmate lobes.
    for(let branch=0;branch<17;branch++){
      c.save();
      c.translate(256,256);
      c.rotate(branch*2.4);
      const length=135+random()*77;
      c.strokeStyle="#6c694a";c.lineWidth=3;
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-length);c.stroke();
      for(let i=0;i<17;i++){
        c.save();
        c.translate((random()-.5)*63,-length*(.16+.84*i/16));
        c.rotate((i%2?1:-1)*random()*1.65);
        const r=18+random()*23;
        c.fillStyle=["#bbb","#ddd","#f3f3ed","#fff"][Math.floor(random()*4)];
        c.beginPath();c.moveTo(0,0);
        for(let j=-2;j<=2;j++){
          const a=j*.84;
          for(const [da,k] of [[-.42,.39],[-.34,.69],[-.21,.58],[-.18,.83],[-.09,.74],[0,1],[.1,.74],[.19,.84],[.21,.6],[.34,.7]]){
            const d=r*k*(1-.14*Math.abs(j));
            c.lineTo(Math.sin(a+da)*d,-Math.cos(a+da)*d);
          }
        }
        c.fill();c.restore();
      }
      c.restore();
    }
}

