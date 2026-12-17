import * as THREE from "three/webgpu";
import { block, part, pin } from "./assembly";
import { outline } from "./deck";
import type { Materials } from "./materials";

type Point = [x: number, y: number, z: number];
type Band = [Point, Point][];

// Each row spans the two sides of a machined strip. Only the original
// turned surface gets radial normals, keeping its long reflections intact.
function strip(g: THREE.Group, material: THREE.Material, rows: Band, turned = false) {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const row of rows) {
    const i = positions.length / 3;
    for (const p of row) {
      positions.push(...p);
      if (turned) {
        const radius = Math.hypot(p[1], p[2]);
        normals.push(0, p[1] / radius, p[2] / radius);
      }
    }
    if (i > 0) indices.push(i - 2, i, i + 1, i - 2, i + 1, i - 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  if (turned) geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  else geo.computeVertexNormals();
  part(g, geo, material, 0, 0, 0);
}

function barrel(parent: THREE.Group, m: Materials) {
  const g = new THREE.Group();
  // Clock the milled flat towards the observer, above the polished flank.
  g.rotation.x = 0.245;
  parent.add(g);
  const r = 0.112, half = 0.358, width = 0.046;
  const angle = Math.asin(width / r);
  const flank: Band = [], left: Band = [], right: Band = [], floor: Band = [];
  for (let i = 0; i <= 72; i++) {
    const a = angle + (Math.PI * 2 - angle * 2) * i / 72;
    const y = r * Math.cos(a), z = r * Math.sin(a);
    flank.push([[-half, y, z], [half, y, z]]);
  }
  // The asymmetric pocket ends at the diagonal cam face. Its boundary
  // follows the curved stock, then steps down to a flat, inset floor.
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, z = (2 * t - 1) * width;
    const y = Math.sqrt(r * r - z * z);
    const trim = i === 0 || i === 16 ? 0.008 : 0;
    const a = -0.018 - 0.154 * t + trim, b = 0.308 - trim;
    left.push([[-half, y, z], [a, y, z]]);
    right.push([[b, y, z], [half, y, z]]);
    floor.push([[a + 0.01, 0.086, z * 0.89], [b - 0.006, 0.086, z * 0.89]]);
  }
  for (const rows of [flank, left, right]) strip(g, m.copper, rows, true);
  const lip = [...left.map(row => row[1]), ...right.map(row => row[0]).reverse()];
  const bottom = [...floor.map(row => row[0]), ...floor.map(row => row[1]).reverse()];
  const bevel: Band = [], wall: Band = [];
  for (let i = 0; i <= lip.length; i++) {
    const a = lip[i % lip.length], b = bottom[i % lip.length];
    const shoulder: Point = [a[0] * 0.25 + b[0] * 0.75, a[1] - 0.004, a[2] * 0.93];
    bevel.push([a, shoulder]);
    wall.push([shoulder, b]);
  }
  strip(g, m.copper, bevel);
  strip(g, m.bronze, wall);
  strip(g, m.bronze, floor);
}

function plate(g: THREE.Group, mat: THREE.Material, shape: THREE.Shape, x: number, y: number, z: number, h: number) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  part(g, geo.rotateX(-Math.PI / 2), mat, x, y, z);
}

// The cap's two diagonal cuts expose its dark gasket around the central screw.
function cheek(g: THREE.Group, m: Materials, x: number) {
  plate(g, m.chassis, outline(0, 0, 0.132, 0.258, 0.019), x, -0.122, -0.012, 0.211);
  plate(g, m.graphite, outline(0, 0, 0.14, 0.14, 0.015), x, 0.089, 0.044, 0.008);
  const cap = outline(0, 0, 0.135, 0.135, 0.015);
  for (const a of [1, 3, 5, 7]) {
    const points = outline(0.05, 0, 0.04, 0.012, 0.003).getPoints().reverse();
    for (const p of points) p.rotateAround(new THREE.Vector2(), a * Math.PI / 4);
    cap.holes.push(new THREE.Path(points));
  }
  plate(g, m.chassis, cap, x, 0.097, 0.044, 0.011);
  pin(g, m.steel, 0.023, 0.005, x, 0.1105, 0.044);
  pin(g, m.graphite, 0.012, 0.002, x, 0.114, 0.044, 6);
  pin(g, m.steel, 0.026, 0.005, x, 0.0915, -0.09);
  pin(g, m.graphite, 0.013, 0.002, x, 0.095, -0.09, 6);
}

// The carrier and the three docking receivers share this rigid assembly.
export function lock(parent: THREE.Group, m: Materials, y: number, z: number, scale = 1) {
  const g = new THREE.Group();
  g.position.set(0, y, z);
  g.scale.setScalar(scale);
  parent.add(g);
  barrel(g, m);

  // A recessed copper bed carries the fixed tongue below the barrel.
  const frame = outline(0, 0, 1.114, 0.33, 0.027);
  frame.holes.push(new THREE.Path(outline(0, 0.03, 0.807, 0.235, 0.019).getPoints().reverse()));
  plate(g, m.graphite, outline(0, 0, 1.114, 0.33, 0.027), 0, -0.141, 0.022, 0.008);
  plate(g, m.chassis, frame, 0, -0.133, 0.022, 0.011);
  plate(g, m.bronze, outline(0, 0, 0.803, 0.231, 0.017), 0, -0.133, 0.052, 0.006);
  plate(g, m.copper, outline(0, 0, 0.789, 0.217, 0.014), 0, -0.127, 0.052, 0.004);

  for (const side of [-1, 1]) {
    const axle = (mat: THREE.Material, start: number, end: number, radius: number, sides = 48) => {
      pin(g, mat, radius, end - start, side * (start + end) / 2, 0, 0, sides).rotation.z = Math.PI / 2;
    };
    const shoulder = new THREE.CylinderGeometry(0.108, 0.112, 0.011, 88);
    part(g, shoulder, m.copper, side * 0.3635, 0, 0).rotation.z = -side * Math.PI / 2;
    axle(m.bronze, 0.369, 0.376, 0.105);
    axle(m.steel, 0.376, 0.397, 0.116);
    axle(m.graphite, 0.397, 0.404, 0.109);
    axle(m.silver, 0.404, 0.416, 0.118);
    axle(m.black, 0.416, 0.424, 0.114);
    cheek(g, m, side * 0.49);
    axle(m.steel, 0.556, 0.565, 0.072);
    axle(m.graphite, 0.565, 0.571, 0.063);
    axle(m.silver, 0.571, 0.595, 0.057, 6);
    axle(m.black, 0.595, 0.598, 0.027, 6);
    block(g, m.steel, 0.079, 0.009, 0.019, side * 0.49, -0.1175, 0.15);
  }
}
