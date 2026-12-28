import { skyDome } from "../scene/skyDome";
import * as THREE from "three";
import { createControls, type StageControls } from "./controls";

const BACKGROUND_HEX = 0xdfe5ec;

export interface Engine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: StageControls;
  setWalk: (update?: (dt:number)=>void)=>void;
  start: () => void;
  dispose: () => void;
}

/**
 * Creates the core Three.js WebGL 2 stage with neutral architectural lighting,
 * an empty flat ground plane, high angled inspection camera, and resize loop.
 */
export function createEngine(container: HTMLElement): Engine {
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND_HEX);

  const camera = new THREE.PerspectiveCamera(45, width / height, 1, 3500);
  camera.position.set(180, 260, 280);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  // Three r188 replaces the removed PCFSoftShadowMap with filtered PCF.
  renderer.shadowMap.type = THREE.PCFShadowMap;

  container.appendChild(renderer.domElement);

  const sun = new THREE.DirectionalLight(0xfffaf1, 1.85);
  sun.position.set(-105, 330, 185);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left:-210, right:210, top:210, bottom:-210, near:10, far:700
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(new THREE.AmbientLight(0xf5f8ff, 1.62), sun);

  const sky=skyDome();
  sky.visible=false;
  scene.add(sky);
  const fog=new THREE.FogExp2(0xdce6f0,0.00042);
  scene.fog=fog;
  let walk:((dt:number)=>void)|undefined;
  function setWalk(update?: (dt:number)=>void){
    walk=update;
    sky.visible=!!walk;
    fog.density=walk ? 0.0012 : 0.00042;
  }

  const controls = createControls(camera, renderer.domElement);

  const handleResize = (): void => {
    const nextWidth = Math.max(container.clientWidth, 1);
    const nextHeight = Math.max(container.clientHeight, 1);
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(nextWidth, nextHeight);
  };

  window.addEventListener("resize", handleResize);

  const timer = new THREE.Timer();
  timer.connect(document);
  let animationFrameId: number | null = null;

  const renderFrame = (timestamp?: number): void => {
    animationFrameId = window.requestAnimationFrame(renderFrame);
    timer.update(timestamp);
    const deltaSeconds = Math.min(timer.getDelta(), 0.1);
    if(walk){
      walk(deltaSeconds);
      sky.position.copy(camera.position);
    }else controls.update(deltaSeconds);
    renderer.render(scene, camera);
  };

  const start = (): void => {
    if (animationFrameId !== null) {
      return;
    }
    timer.reset();
    animationFrameId = window.requestAnimationFrame(renderFrame);
  };

  const dispose = (): void => {
    if (animationFrameId !== null) {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    window.removeEventListener("resize", handleResize);
    timer.dispose();
    controls.dispose();
    sun.shadow.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return { scene, camera, renderer, controls, setWalk, start, dispose };
}
