import * as THREE from "three/webgpu";
import { observeSceneBackground } from "@/lib/sceneTheme";
import { lightStudio, tabletop } from "./studio";
import { drawing } from "./drawing";
import { batch, block, disposeTree } from "./assembly";
import { createBrain } from "./brain";
import { bindControls } from "./controls";
import { createCube } from "./cube";
import { floorArray } from "./floorArray";
import { makeContact, stand } from "./hardware";
import { track } from "./guides";
import { carriage } from "./carriage";
import { homeView, ids, junction, stations, top, type Events, type Navigation, type Station } from "./layout";
import { createMaterials } from "./materials";
import { createRobot } from "./robot";

function bench(scene: THREE.Scene) {
  const m = createMaterials();
  const contact = makeContact();
  const targets = new Map<THREE.Object3D, Station | "cart">();
  const exhibits = { robot: createRobot(m), brain: createBrain(m), cube: createCube(m) };
  const fixtures = ids.map(id => {
    const exhibit = exhibits[id];
    const base = stand(id, m, contact);
    if (id === "robot") {
      contact(exhibit.group, 1.08, 1.08, -1.07, 0);
      contact(exhibit.group, 0.9, 0.65, 1.15, 0);
      contact(exhibit.group, 0.89, 0.47, 1.006, 0.807);
      contact(exhibit.group, 0.82, 0.28, 0.027, 0.76);
    } else if (id === "brain") {
      contact(exhibit.group, 1.62, 1.19, 0.07, 0.39);
      contact(exhibit.group, 0.52, 0.78, -1.34, -0.21);
      contact(exhibit.group, 0.52, 0.78, 1.17, -0.68);
    } else {
      contact(exhibit.group, 2.23, 2.23, 0, 0);
      contact(exhibit.group, 1.8, 1.8, 0, 0, 0.168);
    }
    exhibit.group.position.y = top;
    exhibit.group.userData.dynamic = true;
    base.group.add(exhibit.group);
    base.group.position.set(stations[id].x, 0, stations[id].z);
    scene.add(base.group);
    batch(base.group);
    exhibit.group.traverse(o => {
      if (o instanceof THREE.Mesh && !o.material.transparent) o.layers.enable(1);
    });
    targets.set(base.group, id);
    return { id, base, exhibit, activity: 0 };
  });
  const cart = carriage(m, contact);
  const floor = floorArray(m);
  const { group: rails, bridge } = track(m, contact);
  cart.group.position.set(junction.x, 0, junction.z);
  batch(cart.group);
  batch(rails);
  scene.add(cart.group, rails, floor.group);
  targets.set(cart.group, "cart");

  // Restrained registration marks on the studio floor.
  const cross = new THREE.Group();
  const ink = new THREE.MeshBasicNodeMaterial({ color: 0x9eb6c2 });
  for (const [x, z] of [[-6.8, 3.56], [-3.35, -1.2], [-2.72, -6.41], [2.5, -6.41], [6.9, -0.12], [2.43, 3.55]]) {
    block(cross, ink, 0.25, 0.001, 0.008, x, 0.006, z);
    block(cross, ink, 0.008, 0.001, 0.25, x, 0.006, z);
  }
  batch(cross);
  scene.add(cross);
  scene.traverse(o => {
    if (o instanceof THREE.Mesh && !o.material.transparent) {
      o.castShadow = o.receiveShadow = true;
    }
  });
  return { fixtures, cart, targets, rails, bridge, cross, floor, deck: m.deck };
}

const mix = THREE.MathUtils.lerp;
const direction = new THREE.Vector3();
const aim = new THREE.Vector3();
const detail = new THREE.Vector3();
function compose(camera: THREE.OrthographicCamera, aspect: number, state: ReturnType<ReturnType<typeof bindControls>["step"]>) {
  const { focus, yaw, elevation, branch, zoom } = state;
  const mobile = aspect < 0.88;
  const azimuth = (mobile ? 0.64 : homeView.azimuth) + yaw;
  const lift = (mobile ? 0.7 : homeView.elevation) + elevation - focus * (mobile ? 0.31 : 0.12);
  const span = Math.max(mobile ? 14.95 : 15.18, aspect * 9.9);
  const close = Math.max(branch === "cube" ? 4.2 : 5.75, aspect * (branch === "brain" ? 6.12 : 5.27));
  const width = mix(span, close / zoom, focus);
  const height = width / aspect;
  const station = stations[branch];
  aim.set(mobile ? -1.02 : -0.91, 1.57, 0);
  detail.set(station.x, branch === "brain" ? 1.68 : 1.25, station.z);
  aim.lerp(detail, focus);
  direction.setFromSphericalCoords(25, Math.PI / 2 - lift, azimuth);
  camera.position.copy(aim).add(direction);
  camera.lookAt(aim);
  const offset = mobile ? 0 : focus * 0.155;
  const drop = mobile ? mix(0.066, 0.102, focus) : 0;
  camera.left = -(0.5 + offset) * width;
  camera.right = (0.5 - offset) * width;
  camera.top = (0.5 + drop) * height;
  camera.bottom = (drop - 0.5) * height;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export async function mountScene(mount: HTMLElement, events: Events, signal: AbortSignal): Promise<Navigation | null> {
  const renderer = new THREE.WebGPURenderer({ antialias: false, alpha: false });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 70);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = renderer.domElement;
  canvas.style.width = canvas.style.height = "100%";
  const observer = new ResizeObserver(resize);
  let aspect = 1;
  let reflection: ReturnType<typeof tabletop> | undefined;
  let composite: ReturnType<typeof drawing> | undefined;
  let env: THREE.RenderTarget | undefined;
  let controls: ReturnType<typeof bindControls> | undefined;
  let frame = 0;
  let disposed = false;
  let invalidate = () => {};
  let stopTheme: (() => void) | undefined;
  function resize() {
    const { clientWidth: w, clientHeight: h } = mount;
    if (!w || !h) return;
    aspect = w / h;
    const density = Math.min(2, Math.sqrt(4600000 / (w * h)));
    const ratio = Math.min(Math.max(window.devicePixelRatio, 1.85), Math.max(1, density));
    // All depth taps and the CRT buffer must share the same integer pixel grid.
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    invalidate();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    reduced.removeEventListener("change", invalidate);
    document.removeEventListener("visibilitychange", invalidate);
    observer.disconnect();
    stopTheme?.();
    controls?.dispose();
    canvas.remove();
    disposeTree(scene);
    reflection?.dispose();
    composite?.dispose();
    env?.dispose();
    if (renderer.hasInitialized()) renderer.dispose();
  }
  try {
    await renderer.init();
    if (signal.aborted) { dispose(); return null; }
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;
    resize();
    const { fixtures, cart, targets, rails, bridge, cross, floor, deck } = bench(scene);
    env = await lightStudio(renderer, scene);
    if (signal.aborted) { dispose(); return null; }
    reflection = tabletop(renderer, scene, camera, deck, top);
    composite = drawing(renderer, scene, camera);
    invalidate = () => {
      if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(draw);
    };
    stopTheme = observeSceneBackground(color => {
      composite?.setBackground(color);
      invalidate();
    });
    reduced.addEventListener("change", invalidate);
    document.addEventListener("visibilitychange", invalidate);
    controls = bindControls(canvas, camera, targets, events, invalidate, floor.aim);
    const input = controls;
    let time = 0;
    let last = 0;
    function draw(now: number) {
      if (disposed) return;
      frame = 0;
      if (document.hidden) { last = 0; return; }
      const dt = last ? Math.min(0.065, (now - last) / 1000) : 1 / 60;
      last = now;
      const still = reduced.matches;
      if (!still) time += dt;
      const state = input.step(dt, still);
      const { pos, focus, branch, progress, hover } = state;
      const retract = THREE.MathUtils.smoothstep(focus, 0.05, 0.84);
      cart.shoe.rotation.y = bridge.rotation.y = state.bridgeYaw;
      cart.group.position.set(pos.x, -retract * 2.28, pos.z);
      cart.holder.rotation.z = hover === "cart" && !still ? 0.014 * Math.sin(time * 4) : 0;
      const wave = floor.update(dt, still, retract);
      let animating = wave || !state.settled || (!still && hover === "cart");
      for (const f of fixtures) {
        const target = Math.max(hover === f.id ? 0.7 : 0, f.id === branch ? THREE.MathUtils.smoothstep(progress, 0.34, 1) : 0);
        f.activity = still ? target : mix(f.activity, target, 1 - Math.exp(-dt * 7));
        if (Math.abs(target - f.activity) < 0.001) f.activity = target;
        if (!still && (f.activity !== target || (target > 0 && f.id !== "robot"))) animating = true;
        f.base.illuminate(f.activity);
        f.exhibit.update(time, f.activity);
        f.base.group.position.y = f.id === branch ? 0 : -retract * 3.88;
        f.base.group.visible = f.id === branch || retract < 1;
      }
      rails.position.y = -retract * 0.29;
      rails.visible = cart.group.visible = cross.visible = retract < 1;
      compose(camera, aspect, state);
      reflection?.render();
      composite?.render();
      if (animating) invalidate();
      else last = 0;
    }
    canvas.setAttribute("aria-hidden", "true");
    mount.appendChild(canvas);
    observer.observe(mount);
    draw(performance.now());
    return {
      go: input.go, dispose,
      capture() {
        // A WebGL fallback canvas may have discarded the last presented frame.
        if (!disposed) composite?.render();
        return canvas;
      }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
