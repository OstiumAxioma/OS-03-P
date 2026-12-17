import * as THREE from "three/webgpu";
import { stepSpring, type MotionSpring } from "@/lib/sliceMotion";
import { curvature, ids, junction, stations, travel, type Events, type Station } from "./layout";

type Hit = Station | "cart" | null;
type Grip = { pointer: number; start: THREE.Vector2; offset: THREE.Vector2; yaw: number; elevation: number; hit: Hit; moved: boolean };
const clamp = THREE.MathUtils.clamp;
const origin = new THREE.Vector3(junction.x, 0.28, junction.z);
const spring = (): MotionSpring => ({ value: 0, velocity: 0 });
const dragThreshold = 5;

export function bindControls(canvas: HTMLCanvasElement, camera: THREE.OrthographicCamera,
  targets: Map<THREE.Object3D, Hit>, events: Events, invalidate: () => void,
  aimFloor: (ray: THREE.Ray | null) => boolean) {
  const abort = new AbortController();
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let grip: Grip | null = null;
  let hover: Hit = null;
  let selected: Station | null = null;
  let branch: Station = "brain";
  let destination: Station = "brain";
  let distance = 0;
  let turn = 0;
  let yaw = 0, elevation = 0;
  let zoom = 1;
  const shoe = spring(), orbit = spring(), tilt = spring(), focus = spring(), scale = spring();
  scale.value = 1;
  const pos = new THREE.Vector3();
  const options = { signal: abort.signal };
  function setHover(value: Hit) {
    if (hover !== value) {
      hover = value;
      events.onHover(value);
      invalidate();
    }
    canvas.style.cursor = grip ? "grabbing" : value && value !== "cart" && !selected ? "pointer" : "grab";
  }

  function pick(p: THREE.Vector2) {
    if (selected || focus.value > 0.08) return null;
    pointer.set(p.x / canvas.clientWidth * 2 - 1, 1 - p.y / canvas.clientHeight * 2);
    ray.setFromCamera(pointer, camera);
    for (const hit of ray.intersectObjects(Array.from(targets.keys()), true)) {
      if (hit.object.renderOrder === -1) continue; // Contact shadows are not controls.
      let object: THREE.Object3D | null = hit.object;
      while (object && !targets.has(object)) object = object.parent;
      if (object) return targets.get(object) ?? null;
    }
    return null;
  }
  function coords(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const scale = 1 + curvature * (x * x + y * y - 0.51);
    return new THREE.Vector2((x * scale + 0.5) * rect.width, (y * scale + 0.5) * rect.height);
  }

  function project(p: THREE.Vector3) {
    const q = p.clone().project(camera);
    return new THREE.Vector2(q.x * canvas.clientWidth / 2, -q.y * canvas.clientHeight / 2);
  }
  // Project onto the actual screen-space rail segments. The grab offset
  // remains stable even when grabbing the top of the upright resin plate.
  function slide(delta: THREE.Vector2) {
    const hub = project(origin);
    let best = Infinity;
    for (const id of ids) {
      const s = stations[id];
      const axis = project(origin.clone().add(new THREE.Vector3(s.dx, 0, s.dz))).sub(hub);
      const along = clamp(axis.dot(delta) / axis.lengthSq(), 0, travel(id));
      const score = axis.multiplyScalar(along).distanceTo(delta) + (destination === id ? 0 : 5);
      if (score < best) {
        best = score;
        destination = id;
        distance = along;
      }
    }
  }

  function release() {
    if (!grip) return;
    const id = grip.pointer;
    grip = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    events.onDrag(false);
    setHover(null);
  }
  function go(id: Station | null) {
    invalidate();
    aimFloor(null);
    release();
    distance = id ? travel(id) : 0;
    destination = id ?? branch;
    if (selected && selected !== id) {
      selected = null;
      events.onFocus(null);
    }
    yaw = elevation = 0;
    zoom = 1;
    setHover(null);
  }

  canvas.addEventListener("pointerdown", e => {
    if (grip || !e.isPrimary || e.button !== 0) return;
    const start = coords(e);
    if (aimFloor(null)) invalidate();
    const hit = pick(start);
    grip = { pointer: e.pointerId, hit, start, yaw, elevation, moved: false, offset: project(pos).sub(project(origin)) };
    canvas.setPointerCapture(e.pointerId);
    setHover(hit);
    if (hit === "cart") {
      destination = branch;
      distance = shoe.value;
      shoe.velocity = 0;
      events.onDrag(true);
    }
  }, options);
  canvas.addEventListener("pointermove", e => {
    const p = coords(e);
    if (!grip) {
      if (e.pointerType !== "touch") {
        const hit = pick(p);
        setHover(hit);
        if (aimFloor(hit || selected || focus.value > 0.08 ? null : ray.ray)) invalidate();
      }
      return;
    }
    if (e.pointerId !== grip.pointer) return;
    const delta = p.sub(grip.start);
    if (!grip.moved && delta.length() < dragThreshold) return;
    grip.moved = true;
    invalidate();
    if (grip.hit === "cart") slide(delta.add(grip.offset));
    else {
      const limit = selected ? Math.PI : 0.39;
      yaw = clamp(grip.yaw - delta.x * 3 / canvas.clientWidth, -limit, limit);
      elevation = clamp(grip.elevation + delta.y * 2.3 / canvas.clientHeight, -0.19, selected ? 0.87 : 0.34);
    }
  }, options);
  canvas.addEventListener("pointerup", e => {
    if (!grip || e.pointerId !== grip.pointer) return;
    const { hit, moved } = grip;
    release();
    invalidate();
    if (hit === "cart") {
      if (!moved) { events.onAtlas(); return; }
      if (distance / travel(destination) > 0.72) go(destination);
      else if (distance < 0.31) distance = 0;
    } else if (!moved && hit) go(hit);
    else if (!selected) yaw = elevation = 0;
  }, options);
  function cancel(e: PointerEvent) {
    if (grip?.pointer !== e.pointerId) return;
    release();
    if (!selected) go(null);
  }
  canvas.addEventListener("pointercancel", cancel, options);
  canvas.addEventListener("lostpointercapture", cancel, options);
  function clearHover() {
    if (!grip) setHover(null);
    if (aimFloor(null)) invalidate();
  }
  canvas.addEventListener("pointerleave", clearHover, options);
  window.addEventListener("blur", clearHover, options);
  window.addEventListener("resize", clearHover, options);
  canvas.addEventListener("wheel", e => {
    if (!selected || e.ctrlKey || grip) return;
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.85, 1.8);
    invalidate();
  }, { ...options, passive: false });

  function step(dt: number, reduced: boolean) {
    function ease(state: MotionSpring, target: number, rate: number) {
      if (!reduced) stepSpring(state, target, rate, dt);
      if (reduced || Math.abs(state.value - target) < 0.0001) {
        state.value = target;
        state.velocity = 0;
      }
    }
    // The shoe must fit completely on the rotary bridge. Hold its centre
    // while the captured runner and the bridge turn together through 90°.
    if (branch !== destination && (shoe.value < 0.005 || reduced)) {
      branch = destination;
      shoe.value = shoe.velocity = 0;
    }
    const targetTurn = stations[branch].dx ? 1 : 0;
    turn = reduced ? targetTurn : THREE.MathUtils.clamp(targetTurn, turn - 4 * dt, turn + 4 * dt);
    const aligned = turn === targetTurn;
    ease(shoe, aligned && destination === branch ? distance : 0, grip?.hit === "cart" ? 40 : 10);
    const s = stations[branch];
    pos.set(origin.x + s.dx * shoe.value, origin.y, origin.z + s.dz * shoe.value);
    if (!selected && !grip && destination === branch && distance === travel(branch) && distance - shoe.value < 0.13) {
      selected = branch;
      aimFloor(null);
      setHover(null);
      events.onFocus(branch);
    }
    ease(focus, selected ? 1 : 0, 8);
    ease(orbit, yaw, 13);
    ease(tilt, elevation, 13);
    ease(scale, zoom, 12);
    return {
      bridgeYaw: THREE.MathUtils.smoothstep(turn, 0, 1) * Math.PI / 2,
      pos, branch, progress: shoe.value / travel(branch), hover, focus: focus.value,
      yaw: orbit.value, elevation: tilt.value, zoom: scale.value,
      settled: aligned && destination === branch && [shoe, focus, orbit, tilt, scale].every(v => v.velocity === 0)
    };
  }
  return { go, step, dispose: () => abort.abort() };
}
