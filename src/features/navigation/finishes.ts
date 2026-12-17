import * as THREE from "three/webgpu";
import { bumpMap, float, materialColor, positionLocal, texture, uv, vec2 } from "three/tsl";

function tile(size: number, data: Uint8Array) {
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Store tool marks, sand-cast grain and the fibre weave in separate channels.
// Mip filtering lets these resolve into continuous highlights in the wide shot.
function workshop() {
  const n = 512;
  const data = new Uint8Array(n * n * 4);
  const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));
  let state = 721;
  function grain() {
    state = state * 16807 % 2147483647;
    return state / 2147483647 - 0.5;
  }
  const rows = Array.from({ length: n }, () => grain());
  for (let j = 0; j < n; ++j) {
    const depth = rows[j] * 0.4 + rows[j >> 1] * 0.23 + rows[j >> 3] * 0.14;
    const phase = grain() * Math.PI * 2;
    const bite = grain();
    for (let i = 0; i < n; ++i) {
      const k = (j * n + i) * 4;
      const u = i / n, v = j / n;
      const stroke = Math.sin(phase + 2 * Math.PI * u) * bite;
      data[k] = byte(0.5 + depth + stroke * 0.44 + 0.14 * grain());
      data[k + 1] = byte(0.5 + grain() * 0.66 + grain() * 0.34);
      const a = 8 * (u + v), b = 8 * (u - v);
      const thread = (Math.floor(a) + Math.floor(b)) & 1 ? a : b;
      const crown = Math.sin(Math.PI * (thread - Math.floor(thread)));
      const twist = Math.cos(8 * Math.PI * thread);
      data[k + 2] = byte(0.1 + 0.75 * crown + 0.095 * twist + 0.08 * grain());
      data[k + 3] = 255;
    }
  }
  return tile(n, data);
}

export function finishes() {
  const stock = workshop();
  // Position in the machined part, not screen UVs. The grain moves with the
  // rigid body and stays at the same pitch across a seam or a large bevel.
  const p = positionLocal;
  const sheet = vec2(p.x.add(p.z.mul(0.41)), p.z.add(p.y)).mul(0.61);
  const grit = vec2(p.x.add(p.z.mul(0.74)), p.y.add(p.z.mul(0.68))).mul(1.63);

  function surface<T extends THREE.MeshStandardNodeMaterial>(
    material: T, pattern: "brushed" | "bored" | "cast" | "woven",
    contrast: number, variation: number, height: number
  ) {
    const coords = pattern === "bored" ? uv().mul(vec2(2, 0.96))
      : pattern === "woven" ? uv().mul(vec2(7, 1))
      : pattern === "cast" ? grit : sheet;
    const t = texture(stock, coords);
    const relief = pattern === "woven" ? t.b : pattern === "cast" ? t.g : t.r;
    const detail = relief.sub(0.5);
    material.colorNode = materialColor.mul(detail.mul(contrast).add(1));
    material.roughnessNode = float(material.roughness).sub(detail.mul(variation)).clamp(0.13, 0.9);
    material.normalNode = bumpMap(relief, float(height));
    // Keep the shared map reachable for disposal through the material.
    material.bumpMap = stock;
    return material;
  }
  return surface;
}
