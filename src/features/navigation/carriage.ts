import * as THREE from "three/webgpu";
import { block, part, pin } from "./assembly";
import { outline } from "./deck";
import { engraving } from "./guides";
import { screw, type Contact } from "./hardware";
import { lock } from "./lock";
import type { Materials } from "./materials";

// Four low-friction pads slide on the two steel ways. The lower shoe rotates
// with the short bridge. A thrust bearing isolates the specimen above it.
function runner(parent: THREE.Group, m: Materials) {
  const shoe = new THREE.Group();
  shoe.userData.dynamic = true;
  parent.add(shoe);
  for (const side of [-1, 1]) {
    for (const z of [-0.229, 0.229]) {
      const x = side * 0.188;
      block(shoe, m.black, 0.118, 0.018, 0.23, x, 0.214, z);
      block(shoe, m.cast, 0.17, 0.058, 0.239, x, 0.252, z);
      for (const lip of [-1, 1]) {
        block(shoe, m.graphite, 0.024, 0.048, 0.223, x + lip * 0.061, 0.199, z);
      }
    }
    block(shoe, m.chassis, 0.043, 0.071, 0.697, side * 0.295, 0.245, 0);
  }
  block(shoe, m.chassis, 0.647, 0.039, 0.727, 0, 0.3, 0);
  pin(shoe, m.steel, 0.312, 0.027, 0, 0.333, 0, 56);
  pin(parent, m.graphite, 0.305, 0.011, 0, 0.352, 0, 56);
  return shoe;
}

function cassette(g: THREE.Group, m: Materials) {
  const clamp = new THREE.Group();
  clamp.rotation.y = 1.22;
  clamp.position.y = 0.58;
  g.add(clamp);
  block(clamp, m.graphite, 1.048, 0.034, 0.211, 0, 0.017, 0);
  for (const side of [-1, 1]) {
    block(clamp, m.black, 1.07, 0.093, 0.017, 0, 0.08, side * 0.065);
    block(clamp, m.chassis, 1.098, 0.107, 0.045, 0, 0.087, side * 0.096);
    for (const x of [-0.44, 0.44]) {
      pin(clamp, m.steel, 0.033, 0.018, x, 0.091, side * 0.127, 6).rotation.x = Math.PI / 2;
    }
  }
  const holder = new THREE.Group();
  holder.userData.dynamic = true;
  holder.position.y = 0.034;
  clamp.add(holder);
  const glass = new THREE.ExtrudeGeometry(outline(0, 0, 1.594, 1.65, 0.054),
    { depth: 0.1, bevelSegments: 1, bevelSize: 0.006, bevelThickness: 0.006 });
  part(holder, glass, m.resin, 0, 0.831, -0.05);
  // The exposed resin edge sits between two stainless corner saddles.
  block(holder, m.steel, 1.5, 0.014, 0.074, 0, 1.668, 0);
  block(holder, m.steel, 1.5, 0.014, 0.074, 0, -0.007, 0);
  engraving(holder, "plate", 1.6, 1.66, 0, 0.831, 0.057);
  for (const s of [-1, 1]) {
    const x = s * 0.711;
    block(holder, m.steel, 0.023, 1.558, 0.106, s * 0.813, 0.831, 0);
    for (const y of [0.094, 1.568]) {
      block(holder, m.chassis, 0.176, 0.129, 0.051, s * 0.743, y, -0.078);
      pin(holder, m.graphite, 0.057, 0.129, x, y, 0, 32).rotation.x = Math.PI / 2;
      pin(holder, m.silver, 0.044, 0.022, x, y, 0.075).rotation.x = Math.PI / 2;
      pin(holder, m.graphite, 0.018, 0.003, x, y, 0.087, 6).rotation.x = Math.PI / 2;
    }
  }
  return holder;
}

export function carriage(m: Materials, contact: Contact) {
  const group = new THREE.Group();
  contact(group, 1.13, 0.96, 0, 0);
  const shoe = runner(group, m);
  const cover = new THREE.ExtrudeGeometry(outline(0, 0, 1.162, 0.81, 0.068),
    { depth: 0.108, bevelEnabled: false });
  part(group, cover.rotateX(-Math.PI / 2), m.ivory, 0, 0.3575, 0);
  for (const x of [-0.493, 0.493]) for (const z of [-0.30, 0.118]) screw(group, m, x, 0.466, z);
  pin(group, m.graphite, 0.362, 0.034, 0, 0.4825, 0, 64);
  pin(group, m.chassis, 0.321, 0.034, 0, 0.5165, 0, 64);
  pin(group, m.cast, 0.347, 0.0465, 0, 0.55675, 0, 64);
  engraving(group, "index", 0.777, 0.777, 0, 0.581, 0).rotation.x = -Math.PI / 2;
  // The return under the cover supports the latch clear of the rotating shoe.
  block(group, m.graphite, 1.014, 0.0345, 0.072, 0, 0.34025, 0.369);
  lock(group, m, 0.464, 0.548);
  const holder = cassette(group, m);
  return { group, holder, shoe };
}
