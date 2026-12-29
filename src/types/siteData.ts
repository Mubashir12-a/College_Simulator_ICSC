export type SitePoint = [number,number];
export type Kind = "road" | "footpath" | "tree_box" | "plinth" | "lawn";
export interface SiteFeature {
  id:string;
  name:string;
  kind:Kind;
  shapeMode:"polygon" | "ribbon";
  points:SitePoint[];
  widthM?:number;
  elevationM:number;
  curbHeightM?:number;
}
export interface SiteData {
  version:11;
  units:"meters";
  features:SiteFeature[];
}
export const levels:Record<Kind,number>={road:.3,footpath:.52,tree_box:.35,plinth:.9,lawn:.3};
export const defaultWidth=(kind:Kind)=>kind==="road"?6:1.3;
