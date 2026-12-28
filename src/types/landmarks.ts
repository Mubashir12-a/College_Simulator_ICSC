import type { SitePoint } from "./siteData";

interface Placement { x:number; z:number; yawOffsetDeg:number }
export interface LandmarksConfig {
  revision:number;
  sideGate:{stationM:number;openingM:number;swingDeg:number};
  entryBooth:Placement & {widthM:number;lengthM:number;heightM:number;baseM:number};
  mainGate:{x:number;z:number;yawDeg:number;spanM:number; crownM:number; wicketM:number; openDeg:number; spawnDistanceM:number};
  guardCabin:Placement & {widthM:number; lengthM:number; heightM:number; baseM:number; replaceDraftId:string};
  fieldFence:{heightM:number; postSpacingM:number; baseHeightM:number;baseWidthM:number; gateOpenings:{x:number;z:number;widthM:number}[]};
  chinarDefaults:{heightsM:number[]; canopyRadiusM:number[]; trunkRadiusM:number; clusters:number};
  entranceRoadId:string;
  westPathId:string;
}
export type Trunk={x:number;z:number;radius:number};
export type LandmarkColliders={trunks:Trunk[];walls:SitePoint[][];compound?:SitePoint[][];garden?:{walls:SitePoint[][];shrubs:Trunk[]};fence?:{points:SitePoint[];widthM:number}};
