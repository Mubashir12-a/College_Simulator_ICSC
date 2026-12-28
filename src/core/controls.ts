import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const PAN_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

export interface StageControls {
  controls: OrbitControls;
  clearKeys: () => void;
  update: (deltaSeconds: number) => void;
  dispose: () => void;
}

/**
 * Sets up damped OrbitControls plus smooth WASD / Arrow-key panning
 * constrained to the horizontal XZ plane and scaled by camera height.
 */
export function createControls(
  camera: THREE.PerspectiveCamera,
  domElement: HTMLElement,
): StageControls {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minDistance = 20;
  controls.maxDistance = 900;
  controls.target.set(0, 0, 0);
  controls.update();

  const pressedKeys = new Set<string>();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDelta = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const isTextInputFocused = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) {
      return false;
    }
    const tag = target.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      target.isContentEditable
    );
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (!controls.enabled || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (isTextInputFocused(event.target)) {
      return;
    }
    if (PAN_KEYS.has(event.code)) {
      pressedKeys.add(event.code);
      if (event.code.startsWith("Arrow")) {
        event.preventDefault();
      }
    }
  };

  const handleKeyUp = (event: KeyboardEvent): void => {
    pressedKeys.delete(event.code);
  };

  const handleBlur = (): void => {
    pressedKeys.clear();
  };

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", handleBlur);

  const update = (deltaSeconds: number): void => {
    if (pressedKeys.size > 0) {
      const moveForward =
        (pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp") ? 1 : 0) -
        (pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown") ? 1 : 0);
      const moveRight =
        (pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight") ? 1 : 0) -
        (pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft") ? 1 : 0);

      if (moveForward !== 0 || moveRight !== 0) {
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() < 1e-6) {
          forward.set(0, 0, -1);
        } else {
          forward.normalize();
        }

        right.crossVectors(forward, up).normalize();

        moveDelta
          .set(0, 0, 0)
          .addScaledVector(forward, moveForward)
          .addScaledVector(right, moveRight);

        if (moveDelta.lengthSq() > 1) {
          moveDelta.normalize();
        }

        // Scale pan speed smoothly by camera height above the ground plane.
        const height = Math.max(camera.position.y, 10);
        const speed = Math.min(Math.max(height * 0.9, 18), 420);
        const distance = speed * deltaSeconds;

        moveDelta.multiplyScalar(distance);
        camera.position.add(moveDelta);
        controls.target.add(moveDelta);
      }
    }

    controls.update();
  };

  const dispose = (): void => {
    window.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("keyup", handleKeyUp);
    window.removeEventListener("blur", handleBlur);
    controls.dispose();
  };

  return { controls, clearKeys:handleBlur, update, dispose };
}
