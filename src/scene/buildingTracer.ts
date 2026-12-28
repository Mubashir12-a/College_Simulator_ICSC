import * as T from "three";
import {boundary,measure,type Point} from "./calibrator";
import {disposeLayer} from "./gridFloor";
import type {BuildingEntry} from "../types/mapData";

export function buildingTracer(scene:T.Scene, update:(count:number,area:number)=>void){
  const points:Point[]=[];
  const group=new T.Group();
  scene.add(group);
  function draw(){
    while(group.children.length) disposeLayer(group.children[0]!);
    const preview=boundary(points);
    preview.position.y=.02;
    group.add(preview);
    update(points.length,measure(points).area);
  }
  function add(point:Point){
    if(points.some(([x,z])=>Math.hypot(point[0]-x,point[1]-z)<.001)) return;
    points.push(point);
    draw();
  }
  function undo(){points.pop();draw()}
  function clear(){points.length=0;draw()}
  function footprint():BuildingEntry["footprint"]|undefined{
    if(points.length<3 || measure(points).area<1e-6) return;
    return [points[0]!,points[1]!,points[2]!,...points.slice(3)];
  }
  return {group,points,add,undo,clear,footprint,draw};
}
