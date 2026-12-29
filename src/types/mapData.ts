export const categories = ["academic","admin","landmark","facility","hostel","sports"] as const;
export type Corner = [number, number];
export interface BuildingEntry {
  id: string;
  name: string;
  category: typeof categories[number];
  footprint: [Corner, Corner, Corner, ...Corner[]];
  heightM: number;
  floors: number;
  renderMode: "greybox" | "pbr" | "glb";
  facadePreset?: "north_quad_west" | "west_red_brick_two_story" | "library_mgmt_veranda" | "library_itss_block" | "ne_white_garden_block" | "ne_sports_green_strip" | "north_heritage_block" | "library_memorial" | "east_cream_two_tier" | "east_rcc_skeleton" | "south_grey_modern" | "south_cream_dormer" | "south_west_h_roof";
  glbPath?: string;
  notes?: string;
}
export interface MapData {
  version: 1;
  units: "meters";
  buildings: BuildingEntry[];
}
