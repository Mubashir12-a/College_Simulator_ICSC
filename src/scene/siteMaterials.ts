import * as T from "three";

export function siteMaterials(anisotropy:number){
  let seed=137;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function surface(base:string, meters:number, grain:number, blocks=false,grass=false,west=false){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle=base;
    ctx.fillRect(0,0,512,512);
    if(blocks){
      for(let y=0;y<512;y+=32) for(let x=0;x<512;x+=64){
        const start=x-(y%64?32:0);
        const tone=Math.floor(random()*24)+153;
        if(west){
          const red=((x/64+y/32)%4)<2;
          ctx.fillStyle=red?"#a35e48":"#ada9a0";
          ctx.fillRect(start+1,y+1,62,30);ctx.fillRect(start+513,y+1,62,30);
          continue;
        }
        ctx.fillStyle=`rgb(${tone+4},${tone+3},${tone})`;
        for(const u of [start,start+512]) ctx.fillRect(u+1,y+1,62,30);
      }
    }
    // Wrap mottling across both tile seams.
    for(let i=0;i<1100;i++){
      const x=random()*512,y=random()*512,r=random()*18+1;
      ctx.fillStyle=random()<.5?"#301e0a0d":"#fff7cb0c";
      for(const u of [x-512,x,x+512]) for(const v of [y-512,y,y+512]){
        if(u+r<0||v+r<0||u-r>512||v-r>512) continue;
        ctx.beginPath();ctx.arc(u,v,r,0,Math.PI*2);ctx.fill();
      }
    }
    const image=ctx.getImageData(0,0,512,512);
    for(let i=0;i<image.data.length;i+=4){
      const noise=(random()-.5)*grain;
      for(let c=0;c<3;c++) image.data[i+c]+=noise;
    }
    ctx.putImageData(image,0,0);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(8,anisotropy);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.setScalar(1/meters);
    return new T.MeshStandardMaterial({map,roughness:grass ? .94 : .91,metalness:0});
  }
  const materials={
    road:surface("#686a69",4,44), footpath:surface("#696c6a",3.2,24,true),
    lawn:surface("#849559",7,54,false,true), tree_box:surface("#927458",3,44),
    plinth:surface("#bcb6aa",4,23),
    gardenPath:surface("#77503e",3,20,true),
    westBrick:surface("#655c53",2.6,34,true,false,true),
    marker:new T.MeshBasicMaterial({color:0xf2d79e})
  };
  materials.gardenPath.color.set(0xb78b73);
  return {materials,dispose(){
    for(const m of Object.values(materials)){m.map?.dispose();m.dispose()}
  }};
}
export type Materials=ReturnType<typeof siteMaterials>["materials"];
