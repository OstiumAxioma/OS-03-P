import * as THREE from "three/webgpu";
import type { Materials } from "./materials";
import { block, part, pin } from "./assembly";
import { stations, top, type Station } from "./layout";
import { deck, outline } from "./deck";
import { lock } from "./lock";

// Common datum on the floor. The track, foot pads and carrier have separate
// contact prints so the moving shoe doesn't take the rail's shadow with it.
export function makeContact() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 192;
  const c = canvas.getContext("2d")!;
  c.filter = "blur(14px)";
  c.fillStyle = "#142638";
  c.fillRect(35, 32, 186, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicNodeMaterial({ map, transparent: true, opacity: 0.19, depthWrite: false });
  return (p: THREE.Group, w: number, d: number, x: number, z: number, y = 0.006) => {
    const mesh = part(p, new THREE.PlaneGeometry(w * 1.38, d * 1.49), material, x, y, z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = -1;
  };
}
export type Contact = ReturnType<typeof makeContact>;

export function screw(g: THREE.Group, m: Materials, x: number, y: number, z: number) {
  pin(g, m.graphite, 0.05, 0.022, x, y - 0.014, z);
  pin(g, m.steel, 0.044, 0.007, x, y, z);
  pin(g, m.graphite, 0.019, 0.002, x, y + 0.004, z, 6);
}

function tag(g: THREE.Group, title: string, x: number, y: number, z: number, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#e4eff4";
  c.fillRect(0, 0, 512, 96);
  c.fillStyle = "#ff511c";
  c.fillRect(0, 0, 18, 96);
  c.fillStyle = "#101b24";
  c.font = "bold 53px Arial";
  c.fillText(title, 38, 67, 344);
  for (let i = 0; i < 22; i++) c.fillRect(396 + 4.3 * i, 15, i % 3 === 0 ? 4 : 1.8, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  part(g, new THREE.PlaneGeometry(size, size * 96 / 512), new THREE.MeshStandardNodeMaterial({ map: texture }), x, y, z);
}

export function stand(id: Station, m: Materials, contact: Contact) {
  const { w, d, number } = stations[id];
  const g = new THREE.Group();
  contact(g, w, d, 0.06, 0.05);
  for (const x of [w / 2 - 0.24, -w / 2 + 0.24]) {
    for (const z of [d / 2 - 0.24, -d / 2 + 0.24]) {
      contact(g, 0.39, 0.39, x, z);
      pin(g, m.black, 0.126, 0.054, x, 0.027, z);
      pin(g, m.steel, 0.093, 0.082, x, 0.095, z);
      pin(g, m.chassis, 0.118, 0.037, x, 0.084, z, 6);
      pin(g, m.silver, 0.143, 0.036, x, 0.133, z);
      screw(g, m, x, top, z);
    }
  }
  function casing(material: THREE.Material, inset: number, y: number, h: number) {
    const shell = new THREE.ExtrudeGeometry(outline(0, 0, w - inset, d - inset, 0.085), {
      depth: h, bevelEnabled: false
    });
    part(g, shell.rotateX(-Math.PI / 2), material, 0, y, 0);
  }
  casing(m.graphite, 0.124, 0.15, 0.077);
  casing(m.chassis, 0.042, 0.227, 0.142);
  casing(m.silver, 0, 0.369, 0.019);
  casing(m.graphite, 0.025, 0.388, 0.01);
  deck(g, m, id);
  for (const sign of [-1, 1]) {
    // Recessed side rails and their two square retainers.
    const run = d * 0.24;
    for (const side of [-1, 1]) {
      const z = side * (d / 2 - 0.205 - run / 2);
      block(g, m.graphite, 0.012, 0.072, run, sign * (w / 2 - 0.019), 0.3, z);
      block(g, m.cast, 0.022, 0.035, run - 0.068, sign * (w / 2 - 0.02), 0.3, z);
      for (const stop of [-1, 1]) {
        block(g, m.steel, 0.033, 0.099, 0.049, sign * (w / 2 - 0.014), 0.3, z + stop * run / 2);
      }
    }
  }
  const offset = id === "brain" ? -1.02 : -w / 2 + 0.66;
  tag(g, "ZY  /  " + number, offset, 0.3, d / 2 - 0.019, 0.66);
  for (let i = 0; i < 10; i++) {
    block(g, m.black, 0.021, 0.078, 0.005, w / 2 - 0.74 + 0.052 * i, 0.3, d / 2 - 0.021, 0.002);
  }
  const lampMat = new THREE.MeshStandardNodeMaterial({color: 0xff8728, emissive: 0xff6716});
  const lampX = w / 2 - 0.93;
  block(g, m.black, 0.15, 0.08, 0.015, lampX, 0.3, d / 2 - 0.021, 0.007);
  block(g, lampMat, 0.094, 0.036, 0.019, lampX, 0.3, d / 2 - 0.021, 0.009);
  // Each socket covers the last few millimetres of its rail.
  const socket = new THREE.Group();
  socket.position.set(-stations[id].dx * w / 2, 0, -stations[id].dz * d / 2);
  socket.rotation.y = Math.atan2(-stations[id].dx, -stations[id].dz);
  g.add(socket);
  block(socket, m.graphite, 0.591, 0.19, 0.184, 0, 0.12, 0.038);
  block(socket, m.chassis, 0.591, 0.026, 0.206, 0, 0.228, 0.057);
  for (const x of [-0.353, 0.353]) {
    block(socket, m.silver, 0.115, 0.219, 0.194, x, 0.145, 0.084);
    screw(socket, m, x, 0.264, 0.083);
  }
  lock(socket, m, 0.241 + 0.141 * 0.49, 0.066, 0.49);
  return { group: g, illuminate(amount: number) { lampMat.emissiveIntensity = 0.08 + amount * 2; } };
}
