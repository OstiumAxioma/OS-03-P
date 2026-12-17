import * as THREE from "three/webgpu";
import { block, part, pin } from "./assembly";
import { screw, type Contact } from "./hardware";
import { junction, rails } from "./layout";
import { markings } from "./markings";
import type { Materials } from "./materials";

// Project the master paths on their own part, so the GPU handles occlusion
// when the camera moves. The ruling only modulates the surface underneath.
export function engraving(group: THREE.Group, mark: keyof typeof markings, w: number, h: number,
  x: number, y: number, z: number) {
  const canvas = document.createElement("canvas");
  const strip = mark === "scale";
  canvas.width = 1024;
  canvas.height = strip ? 96 : 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(1024 / 500, 1024 / 500);
  if (strip) {
    ctx.fillStyle = "#cedce3";
    ctx.fillRect(0, 0, 500, 47);
  }
  ctx.strokeStyle = "#14212c";
  ctx.lineWidth = strip ? 2.65 : mark === "plate" ? 1.65 : 3.8;
  ctx.stroke(new Path2D(markings[mark]));
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  const ink = new THREE.MeshBasicNodeMaterial({
    map, opacity: strip ? 1 : mark === "plate" ? 0.54 : 0.96, transparent: !strip, depthWrite: false
  });
  const layer = part(group, new THREE.PlaneGeometry(w, h), ink, x, y, z);
  layer.renderOrder = 3;
  return layer;
}

const offset = 0.188;
const gap = 0.548;
function ways(group: THREE.Group, m: Materials, length: number) {
  for (const x of [-offset, offset]) {
    block(group, m.chassis, 0.122, 0.026, length, x, 0.158, 0);
    block(group, m.steel, 0.085, 0.034, length, x, 0.188, 0, 0.012);
  }
}

function straight(g: THREE.Group, m: Materials, contact: Contact, length: number) {
  contact(g, 0.68, length, 0, 0);
  block(g, m.black, 0.458, 0.035, length, 0, 0.0175, 0);
  block(g, m.chassis, 0.592, 0.11, length, 0, 0.09, 0);
  block(g, m.graphite, 0.236, 0.013, length, 0, 0.1515, 0);
  block(g, m.silver, 0.132, 0.009, length, 0, 0.1625, 0);
  ways(g, m, length);
  const divisions = Math.max(1, Math.round(length / 1.36));
  const span = length / divisions;
  for (let i = 0; i < divisions; i++) {
    const z = i * span - length / 2;
    const scale = engraving(g, "scale", span, 0.122, 0, 0.169, z + span / 2);
    scale.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  }
  const joints = Math.max(2, Math.round(length / 0.84));
  for (const side of [-1, 1]) {
    for (let i = 0; i < joints; ++i) {
      const span = length / joints;
      const z = (i + 0.5) * span - length / 2;
      block(g, m.silver, 0.012, 0.082, span - 0.016, side * 0.302, 0.09, z);
      pin(g, m.graphite, 0.033, 0.017, side * 0.302, 0.09, z).rotation.z = Math.PI / 2;
      pin(g, m.steel, 0.026, 0.018, side * 0.303, 0.09, z, 6).rotation.z = Math.PI / 2;
      pin(g, m.black, 0.01, 0.02, side * 0.304, 0.09, z, 6).rotation.z = Math.PI / 2;
    }
  }
}

export function track(m: Materials, contact: Contact) {
  const group = new THREE.Group();
  group.position.set(junction.x, 0, junction.z);
  for (const rail of rails) {
    const length = rail.length - gap - 0.124;
    if (length <= 0) continue;
    const g = new THREE.Group();
    g.position.set(rail.x - junction.x, 0, rail.z - junction.z);
    g.rotation.y = Math.atan2(rail.dx, rail.dz);
    g.translateZ(gap + length / 2);
    group.add(g);
    straight(g, m, contact, length);
  }
  contact(group, 1.2, 1.2, 0, 0);
  block(group, m.graphite, 1.09, 0.081, 1.09, 0, 0.049, 0);
  pin(group, m.steel, 0.544, 0.027, 0, 0.103, 0, 80);
  const bridge = new THREE.Group();
  bridge.userData.dynamic = true;
  group.add(bridge);
  pin(bridge, m.chassis, 0.532, 0.0285, 0, 0.13075, 0, 80);
  // Guide ends remain inside the radius of the turntable during a switch.
  ways(bridge, m, 0.91);
  for (const x of [-0.458, 0.458]) for (const z of [-0.458, 0.458]) {
    block(group, m.cast, 0.162, 0.045, 0.162, x, 0.112, z);
    screw(group, m, x, 0.135, z);
  }
  return { group, bridge };
}
