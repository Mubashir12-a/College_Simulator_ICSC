import {cutCourt} from "./libraryLawn";
﻿import * as T from "three";

export function layout(width:number, height:number, cell:number) {
  const cols = Math.ceil(width / cell), rows = Math.ceil(height / cell);
  const west = -width/2, north = -height/2;
  function block(blockId:number) {
    if (!Number.isInteger(blockId) || blockId < 1 || blockId > rows*cols) return;
    const row = Math.ceil(blockId/cols), col = (blockId-1)%cols+1;
    const x = west+(col-1)*cell, z = north+(row-1)*cell;
    return { blockId, row, col, centerX:x+cell/2, centerZ:z+cell/2,
      bounds:{west:x, north:z, east:x+cell, south:z+cell} };
  }
  function at(x:number,z:number) {
    const i = Math.floor((x-west)/cell), j = Math.floor((z-north)/cell);
    if (i>=0 && i<cols && j>=0 && j<rows) return block(j*cols+i+1);
  }
  return {width,height,cell,cols,rows,west,north,block,at};
}
export type Grid = ReturnType<typeof layout>;
export type Block = NonNullable<ReturnType<Grid["block"]>>;

export function disposeLayer(root:T.Object3D) {
  root.removeFromParent();
  root.traverse(obj=>{
    if (obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points) {
      obj.geometry.dispose();
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
}

export function gridFloor(g:Grid, anisotropy:number) {
  const {cols,rows,cell,west,north} = g;
  const floor = new T.Mesh(new T.PlaneGeometry(cols*cell,rows*cell),
    new T.MeshStandardMaterial({color:0xe6e9ed,roughness:1,depthWrite:false}));
  cutCourt(floor.material);
  floor.renderOrder=-5;
  floor.receiveShadow=true;
  floor.position.y=-.01;
  floor.rotation.x = -Math.PI/2;
  floor.position.set(west+cols*cell/2,-.01,north+rows*cell/2);
  const lines = new T.Group();
  // Keep at least 25 source pixels per label on dense layouts.
  for(let r=0;r<rows;r+=80) for(let c=0;c<cols;c+=80) {
    const w=Math.min(80,cols-c), h=Math.min(80,rows-r);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=2048;
    const ctx=canvas.getContext("2d")!;
    ctx.scale(2048/w,2048/h);
    function rules(vertical:boolean, step:number, major:boolean) {
      ctx.fillStyle=major?"#102f43cc":"#19344680";
      const thickness=(major?2.55:1.25)*(vertical?w:h)/2048;
      const start=vertical?c:r, length=vertical?w:h;
      for(let m=Math.ceil(start*cell/step)*step;m<=(start+length)*cell;m+=step){
        const p=m/cell-start-thickness/2;
        if(vertical) ctx.fillRect(p,0,thickness,h);
        else ctx.fillRect(0,p,w,thickness);
      }
    }
    for(const vertical of [true,false]){
      rules(vertical,cell,false);
      rules(vertical,50,true);
    }
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.scale(.01,.01);
    ctx.font="bold 37px Arial";
    ctx.fillStyle="#102838";
    ctx.strokeStyle="#ffffffed";
    ctx.lineJoin="round";
    ctx.lineWidth=8.5;
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const id=String((r+j)*cols+c+i+1);
      const x=i*100+50, y=j*100+52;
      if(cell===20) ctx.clearRect(x-45,y-19,90,38);
      ctx.strokeText(id,x,y,84);
      ctx.fillText(id,x,y,84);
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.anisotropy=anisotropy;
    const tile=new T.Mesh(new T.PlaneGeometry(w*cell,h*cell),
      new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:true}));
    cutCourt(tile.material);
    tile.rotation.x=-Math.PI/2;
    tile.position.set(west+(c+w/2)*cell,.02,north+(r+h/2)*cell);
    tile.renderOrder=2;
    lines.add(tile);
  }
  return {floor,lines};
}

