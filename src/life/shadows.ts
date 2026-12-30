import * as T from "three";

// One soft contact pass for feet and tyres. The campus-wide sun map covers
// more than 400 metres and cannot resolve these small areas consistently.
export function contacts(parent:T.Group){
  type Patch={p:T.Vector3,width:number,depth:number,heading?:()=>number,owner?:{active:boolean}};
  const patches:Patch[]=[];
  function add(p:T.Vector3,width:number,depth:number,heading?:()=>number,owner?:{active:boolean}){
    patches.push({p,width,depth,heading,owner});
  }
  function batch(){
    const mask=new Uint8Array(64*64*4);
    for(let i=0;i<4096;i++){
      const d=((i%64-31.5)**2+(Math.floor(i/64)-31.5)**2)/1024;
      mask[i*4+3]=Math.max(0,1-d)**2*125;
    }
    const map=new T.DataTexture(mask,64,64);
    map.magFilter=T.LinearFilter;map.needsUpdate=true;
    const mesh=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),
      patches.length);
    mesh.frustumCulled=false;parent.add(mesh);
    const obj=new T.Object3D();
    return {update(camera:T.Vector3,radius:number){
      let count=0;
      for(const {p,width,depth,heading,owner} of patches){
        if(owner&&!owner.active)continue;
        if(camera.distanceToSquared(p)>Math.min(2500,radius*radius))continue;
        obj.position.copy(p);obj.position.y+=.014;
        obj.rotation.y=heading?.()??0;
        obj.scale.set(width,1,depth);obj.updateMatrix();
        mesh.setMatrixAt(count++,obj.matrix);
      }
      mesh.count=count;
      mesh.instanceMatrix.needsUpdate=true;
    },dispose(){
      map.dispose();mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();
    }};
  }
  return {add,batch};
}
export type Contact=ReturnType<typeof contacts>["add"];
