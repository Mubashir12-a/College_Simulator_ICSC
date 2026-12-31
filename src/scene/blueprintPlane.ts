import {cutCourt} from "./libraryLawn";
﻿import * as T from "three";
import config from "../data/layoutConfig.json";

export async function blueprintPlane(renderer: T.WebGLRenderer) {
  const map = await new T.TextureLoader().loadAsync(config.baseImagePath);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const image: HTMLImageElement = map.image;
  const mesh = new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial({
    map, roughness: .95, metalness: 0, transparent: true, opacity: .55,
    depthWrite: false, depthTest: true, depthFunc: T.LessDepth
  }));
  cutCourt(mesh.material);
  mesh.receiveShadow = true;
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return { mesh, ratio: image.naturalHeight / image.naturalWidth, anisotropy: map.anisotropy };
}

