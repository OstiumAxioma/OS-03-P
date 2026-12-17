import * as THREE from "three/webgpu";
import { block as makeBlock, part as meshPart } from "./assembly";
import type { Materials } from "./materials";

type Point = [number, number, number];
type Parent = THREE.Group;

const turn = Math.PI * 2;
const shoulderX = -1.07;
const shoulderY = 0.91;
const upperLength = 1.2;
const lowerLength = 0.83;
const stylusLength = 0.61;
const ballRadius = 0.021;
const ballCenter = stylusLength - ballRadius;
const kneeX = 1.15;
const planeHeight = 1.26;
const plateThickness = 0.016;
const landingX = -0.376;
const benchYaw = 0.23;

function mount(parent: Parent, name: string, x: number, y: number, z: number, dynamic = false) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(x, y, z);
  if (dynamic) part.userData.dynamic = true;
  parent.add(part);
  return part;
}

function mesh(parent: Parent, material: THREE.Material, geometry: THREE.BufferGeometry, at: Point) {
  return meshPart(parent, geometry, material, ...at);
}

function block(parent: Parent, mat: THREE.Material, at: Point, size: Point, bevel = 0) {
  return makeBlock(parent, mat, ...size, ...at, bevel);
}

function drum(
  parent: Parent, mat: THREE.Material, at: Point, radius: number, depth: number,
  axis: "x" | "y" | "z" = "y", topRadius = radius, sides = radius > 0.1 ? 40 : 16
) {
  const part = mesh(parent, mat, new THREE.CylinderGeometry(topRadius, radius, depth, sides), at);
  if (axis === "x") part.rotation.z = -Math.PI / 2;
  if (axis === "z") part.rotation.x = Math.PI / 2;
  return part;
}

// Turned profiles are given as [radius, axial position] from the mounting face.
function turned(parent: Parent, mat: THREE.Material, at: Point, axis: "x" | "y" | "z", profile: [number, number][]) {
  const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48);
  const body = mesh(parent, mat, g, at);
  if (axis === "x") body.rotation.z = -Math.PI / 2;
  if (axis === "z") body.rotation.x = Math.PI / 2;
  return body;
}

// The straight legs and both quarter-turns are tangent. A clip, if present,
// takes the place of the middle section, so no wire emerges through its wall.
function arch(
  p: Parent, material: THREE.Material, left: number, right: number, start: number, end: number,
  top: number, z: number, bend: number, radius: number, clip = 0
) {
  const mid = (left + right) / 2;
  const k = 0.55228475 * bend;
  const v = (x: number, y: number) => new THREE.Vector3(x, y, z);
  const path = new THREE.CurvePath<THREE.Vector3>();
  const tail = clip ? new THREE.CurvePath<THREE.Vector3>() : path;
  path.add(new THREE.LineCurve3(v(left, start), v(left, top - bend)));
  path.add(new THREE.CubicBezierCurve3(v(left, top - bend), v(left, top - bend + k),
    v(left + bend - k, top), v(left + bend, top)));
  path.add(new THREE.LineCurve3(v(left + bend, top), v(clip ? mid - clip : right - bend, top)));
  if (clip) tail.add(new THREE.LineCurve3(v(mid + clip, top), v(right - bend, top)));
  tail.add(new THREE.CubicBezierCurve3(v(right - bend, top), v(right - bend + k, top),
    v(right, top - bend + k), v(right, top - bend)));
  tail.add(new THREE.LineCurve3(v(right, top - bend), v(right, end)));
  mesh(p, material, new THREE.TubeGeometry(path, clip ? 28 : 56, radius, 12), [0, 0, 0]);
  if (clip) mesh(p, material, new THREE.TubeGeometry(tail, 28, radius, 12), [0, 0, 0]);
}

function gland(p: Parent, m: Materials, x: number, y: number, z: number) {
  drum(p, m.black, [x, y + 0.006, z], 0.047, 0.012);
  drum(p, m.steel, [x, y + 0.026, z], 0.045, 0.028, "y", 0.045, 6);
  drum(p, m.silver, [x, y + 0.047, z], 0.036, 0.014);
  drum(p, m.graphite, [x, y + 0.062, z], 0.033, 0.016, "y", 0.029);
  drum(p, m.orange, [x, y + 0.079, z], 0.027, 0.018, "y", 0.023);
  return y + 0.088;
}

// A two-tone, socket-head fastener seated on a forward or upward facing surface.
function bolt(parent: Parent, m: Materials, [x, y, z]: Point, axis: "y" | "z", r = 0.019) {
  const offset = (s: number): Point => [x, y + (axis === "y" ? s : 0), z + (axis === "z" ? s : 0)];
  drum(parent, m.graphite, offset(0.001), r * 1.14, 0.002, axis);
  drum(parent, m.steel, offset(0.005), r, 0.006, axis, r * 0.86);
  drum(parent, m.black, offset(0.0085), r * 0.48, 0.001, axis, r * 0.48, 6);
}

function pedestal(parent: Parent, m: Materials) {
  const base = mount(parent, "Rotary table", shoulderX, 0, 0);
  drum(base, m.black, [0, 0.012, 0], 0.415, 0.024);
  turned(base, m.steel, [0, 0, 0], "y", [
    [0.41, 0.024], [0.431, 0.024], [0.442, 0.035], [0.442, 0.045],
    [0.442, 0.096], [0.441, 0.104], [0.432, 0.115], [0.424, 0.118], [0, 0.118]
  ]);
  for (let i = 0; i < 8; ++i) {
    const a = turn * i / 8;
    bolt(base, m, [0.371 * Math.sin(a), 0.118, 0.371 * Math.cos(a)], "y", 0.024);
  }
  drum(base, m.graphite, [0, 0.125, 0], 0.331, 0.014);
  turned(base, m.ivory, [0, 0, 0], "y", [
    [0.325, 0.132], [0.33, 0.143], [0.33, 0.166], [0.326, 0.174], [0.304, 0.186],
    [0.299, 0.196], [0.298, 0.284], [0.294, 0.296], [0.247, 0.329], [0.24, 0.34], [0, 0.34]
  ]);
  drum(base, m.copper, [0, 0.358, 0], 0.244, 0.036);
  drum(base, m.black, [0, 0.386, 0], 0.231, 0.02);
  drum(base, m.silver, [0, 0.411, 0], 0.236, 0.03);
  block(base, m.chassis, [0, 0.516, 0], [0.351, 0.18, 0.332], 0.041);
  block(base, m.graphite, [0, 0.531, 0.167], [0.228, 0.075, 0.012], 0.006);
  block(base, m.orange, [-0.055, 0.531, 0.175], [0.078, 0.024, 0.004]);
  for (let i = 0; i < 5; ++i) {
    block(base, m.silver, [0.012 + 0.019 * i, 0.531, 0.175], [0.009, 0.032, 0.004]);
  }
  for (const side of [-1, 1]) {
    bolt(base, m, [side * 0.11, 0.231, 0.278], "z");
    block(base, m.silver, [side * 0.133, 0.508, 0.166], [0.018, 0.104, 0.012], 0.005);
  }
  const yoke = mount(base, "Shoulder clevis", 0, shoulderY, 0);
  yoke.rotation.z = Math.PI / 2;
  fork(yoke, m, 0.243, 0.341);

  // Parallel, separately terminated power and return harnesses.
  const feed = mount(base, "Motor loom", 0, 0, 0);
  feed.rotation.z = Math.PI / 2;
  block(feed, m.cast, [0.235, 0.296, 0], [0.114, 0.042, 0.247], 0.009);
  for (const z of [-0.057, 0.057]) {
    const low = gland(feed, m, 0.235, 0.317, z);
    const high = gland(feed, m, 0.522, 0.1755, z);
    arch(feed, m.braid, 0.235, 0.522, low, high, z < 0 ? 0.519 : 0.58, z, 0.097, 0.024);
    drum(feed, m.black, [0.522, 0.358, z], 0.025, 0.022);
  }
}

// Each joint has a pair of cheeks on the upstream link. The hub belongs
// to the downstream link. The mating faces rotate in place at z = ±0.52r.
function fork(p: Parent, m: Materials, r: number, stem: number) {
  const cheek = new THREE.Shape();
  cheek.moveTo(-stem, -0.51 * r);
  cheek.bezierCurveTo(-0.87 * r, -0.51 * r, -0.8 * r, -0.93 * r, 0, -0.93 * r);
  cheek.absarc(0, 0, 0.93 * r, -Math.PI / 2, Math.PI / 2, false);
  cheek.bezierCurveTo(-0.8 * r, 0.93 * r, -0.87 * r, 0.51 * r, -stem, 0.51 * r);
  cheek.closePath();
  const edge = r * 0.065;
  for (const side of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(cheek, {
      depth: r * 0.34 - 2 * edge, bevelThickness: edge,
      bevelSize: edge, bevelSegments: 3, curveSegments: 14
    });
    mesh(p, m.ivory, g, [0, 0, r * (side === 1 ? 0.52 : -0.86) + edge]);
    drum(p, m.graphite, [0, 0, side * 0.884 * r], 0.816 * r, 0.048 * r, "z");
    drum(p, m.steel, [0, 0, side * 0.952 * r], 0.79 * r, 0.088 * r, "z");
  }
  drum(p, m.cast, [-0.002, 0, -1.07 * r], 0.64 * r, 0.148 * r, "z", 0.737 * r);
  turned(p, m.silver, [0, 0, 0], "z", [
    [0.77 * r, 0.996 * r], [0.77 * r, 1.032 * r], [0.767 * r, 1.042 * r],
    [0.685 * r, 1.118 * r], [0.65 * r, 1.126 * r], [0, 1.126 * r]
  ]);
  drum(p, m.graphite, [0, 0, 1.131 * r], 0.373 * r, 0.01 * r, "z");
  drum(p, m.copper, [0, 0, 1.153 * r], 0.35 * r, 0.034 * r, "z", 0.33 * r);
  drum(p, m.cast, [0, 0, 1.174 * r], 0.272 * r, 0.008 * r, "z");
  for (let i = 0; i < 5; ++i) {
    const a = (i + 0.25) * turn / 5;
    bolt(p, m, [Math.cos(a) * r * 0.538, Math.sin(a) * r * 0.538, r * 1.126], "z", r * 0.082);
  }
  block(p, m.black, [0, r * 0.813, r * 0.865], [r * 0.061, r * 0.105, 0.01]);
}

function bearing(part: Parent, m: Materials, r: number) {
  drum(part, m.cast, [0, 0, 0], 0.894 * r, r * 0.9, "z");
  for (const side of [-1, 1]) {
    drum(part, m.graphite, [0, 0, side * r * 0.485], r * 0.835, r * 0.07, "z");
  }
}

function link(part: Parent, m: Materials, length: number, from: number, to: number) {
  const start = from * 0.69;
  const end = length - to * 0.93;
  const center = (start + end) / 2;
  const height = from * 1.23;
  const depth = from * 0.89;
  bearing(part, m, from);
  const yoke = mount(part, "End fork", length, 0, 0);
  fork(yoke, m, to, 1.59 * to);
  block(part, m.ivory, [center, 0, 0], [end - start, height, depth], 0.046);
  const rear = length - 1.59 * to;
  const front = from * 1.05;
  const width = rear - front - 0.04;
  const middle = (rear + front) / 2;
  block(part, m.graphite, [middle, 0, depth / 2], [width, height * 0.662, 0.012], 0.006);
  block(part, m.ivory, [middle, 0, depth / 2 + 0.013], [width - 0.012, height * 0.612, 0.03], 0.014);
  for (const side of [-1, 1]) {
    block(part, m.cast, [rear - 0.003, 0, side * 0.614 * to], [to * 0.23, 0.97 * to, 0.418 * to], 0.012);
    bolt(part, m, [middle + side * (width / 2 - 0.048), 0, depth / 2 + 0.028], "z", 0.016);
    block(part, m.chassis, [middle, -0.367 * height, side * 0.479 * depth],
      [width * 0.92, 0.012, 0.018]);
  }

  // An optical registration target on the upper arm. Its asymmetric pattern
  // also makes the link's rotation legible in a close-up.
  if (length === upperLength) {
    const face = depth / 2 + 0.028;
    block(part, m.black, [middle, 0, face + 0.007], [0.123, 0.123, 0.014], 0.006);
    for (const [i, j] of [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1]]) {
      block(part, m.ivory, [middle + i * 0.03, j * 0.03, face + 0.015], [0.028, 0.028, 0.002]);
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      block(part, m.graphite, [middle + 0.026 * i, 0, depth / 2 + 0.029], [0.01, 0.055, 0.002]);
    }
  }

  const left = from + 0.069;
  const right = length - to - 0.069;
  const rise = height / 2;
  const crest = rise + 0.178;
  const clip = (left + right) / 2;
  arch(part, m.braid, left, right, gland(part, m, left, rise, 0),
    gland(part, m, right, rise, 0), crest, 0, 0.08, 0.023, 0.034);
  block(part, m.cast, [clip, rise + 0.073, 0], [0.043, 0.146, 0.047], 0.008);
  drum(part, m.graphite, [clip, crest, 0], 0.035, 0.068, "x");
  drum(part, m.steel, [clip, crest, 0], 0.037, 0.035, "x");
  bolt(part, m, [clip, rise + 0.111, 0.0235], "z", 0.012);
}

function stylus(part: Parent, m: Materials) {
  bearing(part, m, 0.146);
  block(part, m.ivory, [0.149, 0, 0], [0.132, 0.174, 0.13], 0.024);
  turned(part, m.cast, [0, 0, 0], "x", [
    [0, 0.215], [0.098, 0.215], [0.105, 0.222], [0.105, 0.249],
    [0.103, 0.254], [0.086, 0.267], [0, 0.267]
  ]);
  drum(part, m.graphite, [0.277, 0, 0], 0.085, 0.02, "x");
  drum(part, m.steel, [0.302, 0, 0], 0.086, 0.03, "x", 0.079);
  drum(part, m.graphite, [0.357, 0, 0], 0.068, 0.08, "x");
  for (let i = 0; i < 18; i++) {
    const a = i * turn / 18;
    drum(part, m.steel, [0.357, Math.sin(a) * 0.068, Math.cos(a) * 0.068], 0.005, 0.079, "x", 0.005, 6);
  }
  drum(part, m.orange, [0.404, 0, 0], 0.071, 0.014, "x");
  drum(part, m.black, [0.432, 0, 0], 0.061, 0.042, "x", 0.034);
  const end = ballCenter - Math.sqrt(ballRadius ** 2 - 0.012 ** 2);
  drum(part, m.steel, [(0.453 + end) / 2, 0, 0], 0.018, end - 0.453, "x", 0.012);
  mesh(part, m.orange, new THREE.SphereGeometry(ballRadius, 18, 12), [ballCenter, 0, 0]);
}

// Illustration of a knee phantom. The profile runs from bottom to top and
// stores [height, half-width, half-depth]. Shape the notch in the same skin.
function boneSurface(profile: Point[], femur: boolean) {
  const curve = new THREE.CatmullRomCurve3(profile.map(p => new THREE.Vector3(...p)));
  const rows = curve.getPoints(72);
  const sides = 72;
  const positions: number[] = [];
  const colors: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  rows.forEach(({ x: y, y: width, z: depth }, row) => {
    for (let i = 0; i < sides; ++i) {
      const a = i * turn / sides;
      const joint = femur ? 1 - THREE.MathUtils.smoothstep(y, 1.332, 1.69)
        : THREE.MathUtils.smoothstep(y, 1.03, 1.218);
      const anterior = Math.max(0, Math.sin(a));
      const x = width * Math.cos(a);
      const z = depth * Math.sin(a);
      const central = Math.exp(-(((x - 0.014) / 0.082) ** 2));
      const ridge = central * joint;
      const bow = Math.sin((y - planeHeight) * 3.52);
      const crest = !femur ? 0.033 * anterior ** 7 * Math.exp(-(((y - 0.947) / 0.17) ** 2)) : 0;
      const fluting = 1 + 0.027 * Math.sin(3 * a + 2 * y) + joint * 0.014 * Math.sin(7 * a + 11 * y);
      const groove = femur ? 0.31 - 0.095 * anterior : 0.12;
      positions.push(
        x * fluting - 0.032 * bow + joint * 0.016,
        y + ridge * (femur ? 0.122 : 0.019) + joint * 0.034 * x,
        z * fluting * (1 - ridge * groove) + 0.026 * bow + crest
      );
      // Mark the cartilage on the existing skin, without a second intersecting shell.
      const edge = femur ? 1.461 + 0.077 * central + 0.052 * anterior - y : y - 1.188 - 0.012 * Math.cos(3 * a);
      const cartilage = THREE.MathUtils.smoothstep(edge, -0.012, 0.012);
      const grain = 0.012 * Math.sin(33 * a + 8 * y) + 0.025 * Math.cos(19 * a + 3 * y);
      const shade = 0.965 - ridge * 0.18 - 0.19 * Math.exp(-((edge / 0.016) ** 2)) + grain;
      colors.push(shade * (1 - 0.34 * cartilage), shade * (0.974 - 0.16 * cartilage), shade * (0.932 + 0.047 * cartilage));
      uv.push(i / sides, row / (rows.length - 1));
      if (row === 0) continue;
      const here = row * sides + i;
      const next = row * sides + (i + 1) % sides;
      indices.push(here - sides, here, next, here - sides, next, next - sides);
    }
  });
  const surface = new THREE.BufferGeometry();
  surface.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  surface.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  surface.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  return surface;
}

function vise(knee: Parent, m: Materials) {
  block(knee, m.graphite, [0, 0.031, -0.024], [0.87, 0.062, 0.615], 0.022);
  block(knee, m.silver, [0, 0.089, -0.024], [0.903, 0.054, 0.646], 0.021);
  block(knee, m.graphite, [0, 0.142, 0], [0.674, 0.052, 0.354], 0.012);
  block(knee, m.chassis, [0, 0.195, 0], [0.68, 0.054, 0.361], 0.009);
  block(knee, m.black, [0, 0.23, 0], [0.335, 0.016, 0.29], 0.006);
  for (const side of [-1, 1]) {
    for (const z of [-0.275, 0.224]) bolt(knee, m, [side * 0.383, 0.116, z], "y", 0.026);
    block(knee, m.steel, [side * 0.192, 0.337, 0], [0.132, 0.23, 0.292], 0.02);
    block(knee, m.black, [side * 0.115, 0.358, 0], [0.027, 0.16, 0.222], 0.008);
    for (const y of [0.272, 0.399]) bolt(knee, m, [side * 0.192, y, 0.146], "z", 0.018);
    for (const z of [-0.106, 0.106]) {
      block(knee, m.cast, [side * 0.298, 0.28, z], [0.068, 0.116, 0.05], 0.009);
      bolt(knee, m, [side * 0.298, 0.338, z], "y", 0.016);
    }
  }
  drum(knee, m.graphite, [0.374, 0.352, 0], 0.035, 0.232, "x");
  for (let i = 0; i < 10; ++i) {
    drum(knee, m.steel, [0.27 + 0.021 * i, 0.352, 0], 0.043, 0.013, "x", 0.038);
  }
  drum(knee, m.copper, [0.505, 0.352, 0], 0.086, 0.062, "x");
  for (let i = 0; i < 24; i++) {
    const a = i * turn / 24;
    drum(knee, m.cast, [0.505, 0.352 + 0.086 * Math.sin(a), 0.086 * Math.cos(a)], 0.005, 0.054, "x", 0.005, 6);
  }
}

function phantom(parent: Parent, m: Materials) {
  const knee = mount(parent, "Knee phantom and planning plane", kneeX, 0, 0);
  vise(knee, m);
  for (const side of [-1, 1]) {
    const x = side * 0.488;
    drum(knee, m.steel, [x, 1.217, -0.266], 0.021, 2.032);
    block(knee, m.graphite, [side * 0.469, planeHeight, -0.266], [0.112, 0.077, 0.102], 0.009);
    bolt(knee, m, [side * 0.469, planeHeight, -0.215], "z", 0.017);
    for (const y of [0.197, 2.233]) {
      block(knee, m.chassis, [x, y, -0.266], [0.118, 0.161, 0.136], 0.016);
      block(knee, m.graphite, [x, y, -0.196], [0.093, 0.102, 0.018], 0.006);
      bolt(knee, m, [x, y, -0.187], "z", 0.021);
      drum(knee, m.graphite, [x, y + (y < 1 ? 0.094 : -0.094), -0.266], 0.035, 0.028);
    }
    bolt(knee, m, [x, 2.314, -0.266], "y");
  }
  for (const y of [0.197, 2.233]) {
    block(knee, m.chassis, [0, y, -0.266], [0.858, 0.107, 0.111], 0.012);
    block(knee, m.silver, [0, y + 0.058, -0.266], [0.827, 0.011, 0.084], 0.005);
    block(knee, m.graphite, [0, y, -0.209], [0.771, 0.021, 0.004]);
    for (const side of [-1, 1]) bolt(knee, m, [side * 0.389, y, -0.21], "z", 0.017);
  }
  block(knee, m.cast, [0, 0.129, -0.266], [0.569, 0.027, 0.117], 0.006);
  block(knee, m.cast, [0, 2.233, -0.122], [0.199, 0.096, 0.222], 0.009);
  drum(knee, m.steel, [0, 2.233, 0], 0.16, 0.107);
  drum(knee, m.graphite, [0, 2.166, 0], 0.148, 0.027);
  drum(knee, m.cast, [0, 2.312, 0], 0.069, 0.052, "y", 0.069, 6);
  bolt(knee, m, [0, 2.338, 0], "y", 0.031);
  m.bone.vertexColors = true;
  mesh(knee, m.bone, boneSurface([
    [0.238, 0.107, 0.101], [0.52, 0.106, 0.101], [0.795, 0.133, 0.14],
    [0.931, 0.17, 0.161], [1.022, 0.216, 0.197], [1.119, 0.303, 0.241],
    [1.182, 0.317, 0.238], [1.218, 0.273, 0.21], [1.213, 0.159, 0.122], [1.215, 0, 0]
  ], false), [0, 0, 0]);
  mesh(knee, m.bone, boneSurface([
    [1.33, 0, 0], [1.298, 0.173, 0.098], [1.316, 0.284, 0.193],
    [1.37, 0.348, 0.246], [1.474, 0.364, 0.264], [1.572, 0.308, 0.239],
    [1.693, 0.207, 0.178], [1.834, 0.149, 0.135], [2.03, 0.122, 0.108], [2.156, 0.115, 0.105]
  ], true), [0, 0, 0]);
  block(knee, m.resin, [0, planeHeight, 0.054], [0.875, plateThickness, 0.643], 0.006);
  block(knee, m.orange, [0, planeHeight, 0.379], [0.875, plateThickness, 0.008]);
  block(knee, m.orange, [-0.439, planeHeight, 0.054], [0.008, plateThickness, 0.643]);
  mesh(knee, m.orange, new THREE.TorusGeometry(0.038, 0.004, 6, 24),
    [landingX, planeHeight + plateThickness / 2, 0]).rotation.x = Math.PI / 2;
}

function toolRack(parent: Parent, m: Materials) {
  const rack = mount(parent, "Probe sleeves", 0.027, 0, 0.759);
  block(rack, m.graphite, [0, 0.042, 0], [0.783, 0.084, 0.228], 0.019);
  block(rack, m.silver, [0, 0.106, 0], [0.768, 0.044, 0.211], 0.012);
  block(rack, m.cast, [0, 0.049, 0.116], [0.592, 0.042, 0.012], 0.004);
  for (const x of [-0.346, 0.346]) {
    for (const z of [-0.063, 0.063]) bolt(rack, m, [x, 0.128, z], "y", 0.015);
  }
  for (let i = 0; i < 5; ++i) {
    const x = (i - 2) * 0.127;
    const h = 0.136 + 0.034 * i;
    drum(rack, m.graphite, [x, 0.131, 0], 0.049, 0.009);
    drum(rack, m.silver, [x, 0.135 + h / 2, 0], 0.032, h);
    drum(rack, m.steel, [x, 0.158, 0], 0.038, 0.019);
    drum(rack, m.graphite, [x, 0.107 + h, 0], 0.033, 0.011);
    drum(rack, m.steel, [x, 0.149 + h, 0], 0.039, 0.028);
    drum(rack, m.black, [x, 0.164 + h, 0], 0.022, 0.003);
  }

  const tray = mount(parent, "Guide pins", 1.006, 0, 0.807);
  block(tray, m.graphite, [0, 0.018, 0], [0.886, 0.036, 0.471], 0.013);
  block(tray, m.chassis, [0, 0.042, 0], [0.852, 0.012, 0.441], 0.005);
  for (const side of [-1, 1]) {
    block(tray, m.silver, [side * 0.182, 0.065, 0], [0.038, 0.034, 0.391], 0.007);
    for (const z of [-0.181, 0.181]) bolt(tray, m, [side * 0.379, 0.048, z], "y", 0.013);
  }
  for (let i = 0; i < 5; ++i) {
    const z = (i - 2) * 0.08;
    const span = 0.514 + i * 0.038;
    drum(tray, m.steel, [0, 0.094, z], 0.012, span, "x");
    drum(tray, m.silver, [-span / 2 - 0.023, 0.094, z], 0.001, 0.046, "x", 0.012);
    drum(tray, m.silver, [span / 2 + 0.016, 0.094, z], 0.024, 0.032, "x");
  }
}

function grabRails(parent: Parent, m: Materials) {
  // These handles follow the two edges of the platform, not the yaw of the arm.
  const deck = mount(parent, "Carry handles", 0, 0, 0);
  deck.rotation.y = -benchYaw;
  for (const side of [-1, 1]) {
    const handle = mount(deck, "Tubular grip", -side * 0.957, 0, side * 1.121);
    for (const x of [-0.523, 0.523]) {
      block(handle, m.graphite, [x, 0.011, 0], [0.119, 0.022, 0.191], 0.009);
      block(handle, m.cast, [x, 0.031, 0], [0.106, 0.018, 0.178], 0.007);
      for (const z of [-0.064, 0.064]) bolt(handle, m, [x, 0.04, z], "y", 0.012);
      drum(handle, m.steel, [x, 0.056, 0], 0.047, 0.032, "y", 0.041);
      drum(handle, m.black, [x, 0.077, 0], 0.032, 0.01);
    }
    arch(handle, m.steel, -0.523, 0.523, 0.082, 0.082, 0.251, 0, 0.075, 0.026);
  }
}

export function createRobot(m: Materials) {
  const group = new THREE.Group();
  group.name = "Knee robotics";
  group.rotation.y = benchYaw;
  pedestal(group, m);
  phantom(group, m);
  toolRack(group, m);
  grabRails(group, m);
  const upper = mount(group, "Shoulder", shoulderX, shoulderY, 0, true);
  const lower = mount(upper, "Elbow", upperLength, 0, 0, true);
  const wrist = mount(lower, "Probe", lowerLength, 0, 0, true);
  link(upper, m, upperLength, 0.243, 0.204);
  link(lower, m, lowerLength, 0.204, 0.146);
  stylus(wrist, m);

  // Solve the elevated-elbow branch in the arm's XY plane. Only the target
  // moves, preserving link lengths and keeping the spherical tip on the guide.
  function update(time: number, activity: number) {
    const t = THREE.MathUtils.clamp(activity, 0, 1);
    const angle = -0.42 - 0.133 * t;
    const tx = THREE.MathUtils.lerp(0.565, kneeX + landingX, t);
    const ty = THREE.MathUtils.lerp(1.563 + 0.017 * Math.sin(time * 1.32), planeHeight + plateThickness / 2 + ballRadius, t);
    const dx = tx - shoulderX - ballCenter * Math.cos(angle);
    const dy = ty - shoulderY - ballCenter * Math.sin(angle);
    const cosine = (dx * dx + dy * dy - upperLength ** 2 - lowerLength ** 2)
      / (2 * upperLength * lowerLength);
    const elbow = -Math.acos(THREE.MathUtils.clamp(cosine, -1, 1));
    const shoulder = Math.atan2(dy, dx) - Math.atan2(lowerLength * Math.sin(elbow),
      upperLength + lowerLength * Math.cos(elbow));
    upper.rotation.z = shoulder;
    lower.rotation.z = elbow;
    wrist.rotation.z = angle - shoulder - elbow;
  }
  update(0, 0);
  return { group, update };
}
