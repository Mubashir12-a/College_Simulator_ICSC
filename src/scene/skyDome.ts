import * as T from "three";

export function skyDome(){
  const geometry=new T.SphereGeometry(900,24,16);
  const positions=geometry.getAttribute("position");
  const colors=new T.BufferAttribute(new Float32Array(positions.count*3),3);
  const horizon=new T.Color("#e4edf5"), zenith=new T.Color("#8ab4dc");
  const color=new T.Color();
  for(let i=0;i<positions.count;i++){
    color.lerpColors(horizon,zenith,Math.sqrt(Math.max(0,positions.getY(i)/900)));
    colors.setXYZ(i,color.r,color.g,color.b);
  }
  geometry.setAttribute("color",colors);
  const sky=new T.Mesh(geometry,new T.MeshBasicMaterial({
    vertexColors:true,side:T.BackSide,depthWrite:false,fog:false
  }));
  sky.renderOrder=-10;
  return sky;
}
