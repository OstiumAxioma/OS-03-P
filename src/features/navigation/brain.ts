import * as THREE from "three/webgpu";
import { vertexColor } from "three/tsl";
import { block, part, pin } from "./assembly";
import type { Materials } from "./materials";

const { sin, cos, sqrt, abs, exp, PI } = Math;
const tau = PI * 2;
const sq = (n: number) => n * n;
type Point = [number, number, number];

// Shared topology for the folded shell and the streamlines. Columns wrap around
// the long axis without duplicating a seam or splitting its vertex normals.
function joinRings(index: number[], start: number, rows: number, columns: number) {
  for (let i = 0; i < rows; i++) {
    const base = start + i * columns;
    for (let j = 0; j < columns; j++) {
      const a = base + j;
      const b = base + (j + 1) % columns;
      index.push(a, b, a + columns, a + columns, b, b + columns);
    }
  }
}

// A stylized sagittal specimen for the navigation miniature only. The fourth
// component records how deeply the surface folds into the cast resin.
function brainCast() {
  const positions: number[] = [];
  const folds: number[] = [];
  const index: number[] = [];

  function surface(
    rows: number, columns: number,
    section: (t: number, angle: number) => [number, number, number, number],
  ) {
    joinRings(index, folds.length, rows, columns);
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < columns; j++) {
        const [x, y, z, depth] = section(i / rows, tau * j / columns);
        positions.push(x, y, z);
        folds.push(depth);
      }
    }
  }

  surface(152, 156, (t, angle) => {
    const u = -cos(PI * t);
    const radius = sin(PI * t) ** 0.88;
    const x = 1.16 * u;
    const top = 0.91 + 0.075 * u;
    // Frontal ledge, temporal pole and the bed for the cerebellum.
    const bottom = -0.42 + 0.2 * exp(-sq((x + 0.63) / 0.28))
      - 0.15 * exp(-sq((x + 0.19) / 0.25)) + 0.12 * u;
    const y = radius * (top + bottom + (top - bottom) * cos(angle)) * 0.5 + 0.025 * u;
    const z = radius * 0.8 * sin(angle);
    const lateral = abs(z);
    const cleft = exp(-sq(z / 0.061)) * Math.max(0, cos(angle));
    const sylvian = exp(-sq((y - 0.16 * x - 0.035 * sin(8 * x)) / 0.049))
      * exp(-sq((x + 0.18) / 0.57)) * lateral;
    const central = exp(-sq((x - 0.23 * y + 0.054 * sin(9 * y + 7 * lateral)) / 0.047))
      * THREE.MathUtils.smoothstep(y, 0.04, 0.28);
    const pattern =
      sin(12 * x + 1.7 * sin(5 * y + 2 * z) + 1.1 * sin(7 * z - 4 * y)) +
      0.82 * sin(14 * z + 2.3 * sin(4 * x - 5 * y)) +
      0.78 * sin(14 * y + 1.8 * cos(5 * x - 2 * z)) + 0.22 * cos(21 * x + 15 * y);
    // Broad crowns and narrow grooves survive the zoom from atlas to desk.
    // The anterior folds curve down to meet the lateral fissure.
    const crown = exp(-sq((y - 0.58) / 0.34));
    const arc = sin(11 * x - 2 * y + 0.67 * sin(9 * y + 3 * lateral));
    const groove = exp(-2.7 * sq(pattern));
    const fold = Math.max(cleft, central, sylvian, 0.92 * groove, crown * exp(-6 * sq(arc)));
    const inset = 0.096 * fold + 0.063 * sylvian + 0.024 * central - 0.016;
    return [
      x - inset * u,
      y - radius * (inset * cos(angle) + 0.14 * cleft),
      z - radius * inset * sin(angle),
      fold,
    ];
  });

  // Fine transverse folia distinguish the hindbrain from the cerebral lobes.
  surface(56, 84, (t, angle) => {
    const u = -cos(PI * t);
    const h = sin(PI * t) * cos(angle);
    const fold = sq(cos(17 * h + 1.8 * u + 0.65 * sin(8 * u)));
    const radius = 1 - 0.075 * fold;
    return [
      0.565 + 0.439 * u * radius,
      -0.484 + 0.31 * h * radius + 0.086 * u,
      0.48 * sin(PI * t) * sin(angle) * radius,
      0.71 * fold,
    ];
  });

  surface(32, 32, (t, angle) => {
    const r = (0.086 + 0.097 * exp(-sq((t - 0.39) / 0.23))) *
      sqrt(1 - sq(Math.max(0, (t - 0.9) * 10)));
    return [0.035 + 0.25 * t + r * cos(angle), -0.21 - 0.71 * t, r * sin(angle), 0.1];
  });

  const shell = new THREE.BufferGeometry();
  shell.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  shell.setIndex(index);
  shell.computeVertexNormals();

  // Leave the centre clear to see the bundles. Give the edges and sulci a
  // little extra optical density so the specimen reads on a white background.
  const normals = shell.getAttribute("normal");
  const tint: number[] = [];
  folds.forEach((depth, i) => {
    const rim = sq(1 - abs(normals.getZ(i)));
    const value = 0.99 - 0.53 * depth - 0.36 * rim;
    tint.push(value, value, value, Math.min(1, 0.155 + depth * 0.42 + rim * 0.57));
  });
  shell.setAttribute("color", new THREE.Float32BufferAttribute(tint, 4));
  return shell;
}

// Synthetic bundles with a shared trajectory and fanning terminations. One
// indexed mesh keeps all the fibres in a single draw call.
function streamlines() {
  const positions: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const steps = 28;
  const sides = 4;
  const tangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();

  function bundle(count: number, width: number, path: (u: number, v: number) => Point[]) {
    for (let i = 0; i < count; i++) {
      // A deterministic sunflower disk distributes the cross section evenly.
      const a = 2.399963 * i;
      const r = sqrt((i + 0.5) / count);
      const knots = path(r * cos(a), r * sin(a)).map(p => new THREE.Vector3(...p));
      const points = new THREE.CatmullRomCurve3(knots).getPoints(steps);
      const radius = width * (0.91 + 0.17 * sin(3.1 * a));
      const gain = 0.82 + 0.18 * cos(1.6 * a);
      joinRings(index, positions.length / 3, steps, sides);
      // Parallel transport the cross section to keep curves free of twists.
      up.set(0, 0, 1);
      points.forEach((p, k) => {
        tangent.subVectors(points[Math.min(k + 1, steps)], points[Math.max(k - 1, 0)]).normalize();
        right.crossVectors(up, tangent).normalize();
        up.crossVectors(tangent, right);
        // In this side view Z is left/right, X anterior/posterior and Y superior.
        const lr = sq(tangent.z), ap = sq(tangent.x), si = sq(tangent.y);
        const red = gain * (1.35 * lr + 0.034 * si + 0.008);
        const green = gain * (0.70 * ap + 0.094 * si + 0.009);
        const blue = gain * (1.14 * si + 0.094 * lr + 0.042 * ap + 0.016);
        const size = radius * (0.17 + 0.83 * THREE.MathUtils.smoothstep(Math.min(k, steps - k), 0, 4));
        for (let j = 0; j < sides; j++) {
          const angle = tau * j / sides;
          radial.copy(right).multiplyScalar(cos(angle)).addScaledVector(up, sin(angle));
          positions.push(p.x + size * radial.x, p.y + size * radial.y, p.z + size * radial.z);
          normals.push(radial.x, radial.y, radial.z);
          colors.push(red, green, blue);
        }
      });
    }
  }

  // Callosal arch across the hemispheres.
  bundle(96, 0.0076, (u, v) => {
    const x = 0.86 * u - 0.04;
    const crown = 0.71 - 0.27 * sq(u) + 0.072 * v;
    const depth = 0.31 + 0.16 * v;
    return [
      [x, crown, -depth], [0.81 * x, 0.37 + 0.13 * v, -0.29],
      [0.62 * x, 0.25 + 0.098 * v - 0.08 * sq(u), 0],
      [0.81 * x, 0.37 + 0.13 * v, 0.29], [x, crown, depth],
    ];
  });
  // Projection fibres fan from the brainstem into the corona radiata.
  bundle(84, 0.0075, (u, v) => [
    [0.25 + 0.054 * u, -0.82, 0.056 * v],
    [0.12 + 0.075 * u, -0.49, 0.04 + 0.081 * v],
    [0.06 + 0.08 * u, -0.13, 0.12 + 0.055 * v],
    [-0.01 + 0.18 * u, 0.08, 0.39 + 0.09 * v],
    [-0.044 + 0.38 * u, 0.34, 0.47 + 0.128 * v],
    [-0.055 + 0.658 * u, 0.71 - 0.19 * sq(u) - 0.06 * v, 0.246 + 0.16 * v],
  ]);
  // A pair of shorter commissural fans turns out of the midline towards the
  // frontal and occipital poles. Preserve the red transverse portions.
  for (const s of [-1, 1]) {
    bundle(53, 0.0063, (u, v) => [
      [s * (0.88 + 0.08 * v), 0.189 + 0.22 * u, -0.26],
      [s * (0.463 + 0.1 * v), 0.12 + 0.11 * u, -0.28],
      [s * (0.351 + 0.08 * v), 0.142 + 0.12 * u, 0],
      [s * (0.366 + 0.11 * v), 0.162 + 0.135 * u, 0.38],
      [s * (0.505 + 0.15 * v), 0.174 + 0.232 * u, 0.49],
      [s * (0.913 - 0.119 * u + 0.055 * v), 0.19 + 0.305 * u, 0.216 + 0.11 * v],
    ]);
  }
  // The ascending limbs tuck under the long green arch in the lateral view.
  bundle(56, 0.0068, (u, v) => [
    [0.24 + 0.061 * u, -0.623 + 0.043 * v, 0.18],
    [0.222 + 0.093 * u, -0.261 + 0.038 * v, 0.241],
    [0.15 + 0.122 * u, -0.056 + 0.036 * v, 0.377],
    [0.11 + 0.158 * u, 0.117 + 0.049 * v, 0.554],
    [0.186 + 0.179 * u, 0.369, 0.421 + 0.083 * v],
    [0.315 + 0.41 * u, 0.712 - 0.22 * sq(u), 0.186 + 0.095 * v],
  ]);
  // Long association fibres. Keep a clear opening below the arch.
  bundle(46, 0.0073, (u, v) => [
    [-1.012 + 0.04 * v, 0.054 + 0.16 * u, 0.18 + 0.12 * v],
    [-0.68, 0.084 + 0.065 * u, 0.42 + 0.065 * v],
    [-0.39, 0.266 + 0.053 * u, 0.563 + 0.045 * v],
    [-0.02, 0.338 + 0.044 * u, 0.655 + 0.042 * v],
    [0.296, 0.262 + 0.055 * u, 0.602 + 0.041 * v],
    [0.47, 0.197 + 0.066 * u, 0.388 + 0.054 * v],
    [0.7, 0.079 + 0.066 * u, 0.41 + 0.07 * v],
    [1.015, 0.036 + 0.14 * u, 0.143 + 0.108 * v],
  ]);
  bundle(25, 0.0054, (u, v) => [
    [-0.91, 0.161 + 0.2 * u, 0.23 + 0.134 * v],
    [-0.43, 0.285 + 0.055 * u, 0.419 + 0.047 * v],
    [0.19, 0.308 + 0.047 * u, 0.481 + 0.043 * v],
    [0.525 + 0.043 * u, 0.094, 0.463 + 0.049 * v],
    [0.46 + 0.055 * u, -0.11, 0.314 + 0.056 * v],
    [0.15, -0.188 - 0.06 * u, 0.206 + 0.071 * v],
    [-0.245, -0.33 - 0.105 * u, 0.093 + 0.163 * v],
  ]);
  bundle(35, 0.0064, (u, v) => [
    [0.061, -0.327 + 0.073 * u, 0.123 + 0.053 * v],
    [0.259, -0.135 + 0.042 * u, 0.405 + 0.048 * v],
    [0.511, 0.015 + 0.04 * u, 0.534 + 0.038 * v],
    [0.758, 0.066 + 0.09 * u, 0.413 + 0.069 * v],
    [0.946, 0.089 + 0.2 * u, 0.203 + 0.12 * v],
  ]);
  // Pontine fibres run transversely into the folded hindbrain.
  bundle(26, 0.0049, (u, v) => [
    [0.114 + 0.036 * u, -0.452 + 0.075 * v, -0.113],
    [0.189 + 0.054 * u, -0.447 + 0.061 * v, 0.089],
    [0.312 + 0.041 * u, -0.417 + 0.055 * v, 0.245],
    [0.459 + 0.11 * u, -0.404 + 0.098 * v, 0.104],
    [0.68 + 0.182 * u, -0.492 + 0.206 * v, -0.149 + 0.092 * u],
  ]);

  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  mesh.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  mesh.setIndex(index);
  return mesh;
}

// All metal parts share the same datum. Fasteners sit on a machined washer,
// with the socket opening proud enough to survive the overview camera.
function fastener(g: THREE.Group, m: Materials, x: number, y: number, z: number, r: number, forward = false) {
  const washer = pin(g, m.steel, r, 0.012, x, y, z, 16);
  const socket = pin(g, m.graphite, 0.48 * r, 0.015, x, y, z, 6);
  if (forward) washer.rotation.x = socket.rotation.x = PI / 2;
}

function bezel(parent: THREE.Group, material: THREE.Material, inner: number, outer: number, h: number, y: number) {
  const b = Math.min(0.011, h * 0.25, (outer - inner) * 0.23);
  const profile = [
    [outer, -h / 2 + b], [outer, h / 2 - b], [outer - b, h / 2], [inner + b, h / 2],
    [inner, h / 2 - b], [inner, -h / 2 + b], [inner + b, -h / 2], [outer - b, -h / 2], [outer, -h / 2 + b],
  ].map(([r, height]) => new THREE.Vector2(r, height));
  part(parent, new THREE.LatheGeometry(profile, outer > 1 ? 128 : 80), material, 0, y, 0);
}

function gusset(g: THREE.Group, m: Materials, x: number) {
  // The shoe and through-cut web brace each front upright against the sole.
  block(g, m.graphite, 0.232, 0.026, 0.536, x, 0.013, 0.146, 0.012);
  block(g, m.silver, 0.262, 0.067, 0.54, x, 0.06, 0.15, 0.023);
  block(g, m.cast, 0.176, 0.054, 0.381, x, 0.12, 0.074, 0.015);
  fastener(g, m, x, 0.096, 0.343, 0.045);
  pin(g, m.cast, 0.071, 0.157, x, 0.571, -0.3, 20);
  pin(g, m.steel, 0.076, 0.022, x, 0.659, -0.3, 20);
  const web = new THREE.Shape();
  web.moveTo(-0.207, 0.152);
  web.lineTo(0.237, 0.152);
  web.quadraticCurveTo(0.281, 0.152, 0.24, 0.196);
  web.lineTo(-0.18, 0.61);
  web.quadraticCurveTo(-0.212, 0.643, -0.242, 0.627);
  web.lineTo(-0.242, 0.201);
  web.quadraticCurveTo(-0.242, 0.152, -0.207, 0.152);
  const opening = new THREE.Path();
  opening.moveTo(-0.129, 0.224);
  opening.quadraticCurveTo(-0.169, 0.224, -0.169, 0.266);
  opening.lineTo(-0.169, 0.452);
  opening.quadraticCurveTo(-0.169, 0.502, -0.129, 0.462);
  opening.lineTo(0.063, 0.265);
  opening.quadraticCurveTo(0.104, 0.224, 0.052, 0.224);
  opening.lineTo(-0.129, 0.224);
  web.holes.push(opening);
  const geometry = new THREE.ExtrudeGeometry(web, {
    depth: 0.073, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 5,
  });
  part(g, geometry, m.cast, x + 0.0365, 0, 0).rotation.y = -PI / 2;
  for (const [z, y] of [[-0.201, 0.565], [0.151, 0.183]]) {
    pin(g, m.steel, 0.03, 0.102, x, y, z, 16).rotation.z = PI / 2;
    pin(g, m.graphite, 0.014, 0.106, x, y, z, 6).rotation.z = PI / 2;
  }
}

function calibrationRing(equipment: THREE.Group, m: Materials) {
  const frame = new THREE.Group();
  frame.position.set(0, 1.66, -0.5);
  equipment.add(frame);
  const hoop = new THREE.Group();
  hoop.rotation.x = PI / 2;
  frame.add(hoop);

  // The narrow black gasket separates the front and rear milled plates.
  // The diffuser projects beyond both lips, so its face is visible edge-on.
  bezel(hoop, m.steel, 1.471, 1.614, 0.12, -0.068);
  bezel(hoop, m.graphite, 1.482, 1.612, 0.016, 0);
  bezel(hoop, m.silver, 1.471, 1.614, 0.12, 0.068);
  bezel(hoop, m.cast, 1.456, 1.471, 0.206, 0);
  bezel(hoop, m.light, 1.431, 1.456, 0.116, 0.013);
  const filament = new THREE.MeshStandardNodeMaterial({
    color: 0xffebe2, emissive: 0xff8750, emissiveIntensity: 2.4,
  });
  bezel(hoop, filament, 1.426, 1.431, 0.052, 0.013);
  bezel(hoop, m.steel, 1.443, 1.456, 0.022, 0.082);
  bezel(hoop, m.steel, 1.443, 1.456, 0.022, -0.056);
  for (let i = 0; i < 120; i++) {
    if (i % 30 === 0) continue;
    const a = tau * i / 120;
    const length = i % 5 === 0 ? 0.049 : 0.021;
    const radius = 1.482 + length * 0.5;
    block(frame, i % 5 ? m.cast : m.graphite, 0.006, length, 0.002,
      -sin(a) * radius, cos(a) * radius, 0.128).rotation.z = a;
    if (i % 10 === 0) fastener(frame, m, -sin(a) * 1.57, cos(a) * 1.57, 0.131, 0.022, true);
  }
  for (const a of [0, PI / 2, -PI / 2]) {
    const collar = new THREE.Group();
    collar.rotation.z = a;
    frame.add(collar);
    for (const sign of [1, -1]) {
      block(collar, m.cast, 0.196, 0.263, 0.061, 0, 1.543, sign * 0.158, 0.012);
      block(collar, m.silver, 0.193, 0.051, 0.257, 0, 1.539 + sign * 0.1, 0, 0.006);
    }
    for (const y of [1.477, 1.61]) fastener(collar, m, 0, y, 0.192, 0.033, true);
    fastener(collar, m, 0, 1.668, 0, 0.034);
    block(collar, m.graphite, 0.087, 0.007, 0.092, 0, 1.41, 0, 0.003);
    block(collar, m.light, 0.05, 0.008, 0.051, 0, 1.404, 0, 0.003);
  }

  // Short central saddle and two pairs of turned support rods. At the top,
  // the transverse shoulder bolt passes through both forks and the hoop.
  block(equipment, m.graphite, 0.534, 0.048, 0.43, 0, 0.024, -0.5, 0.013);
  for (const s of [-1, 1]) {
    const x = s * 1.28;
    gusset(equipment, m, x);
    block(equipment, m.graphite, 0.414, 0.023, 0.749, x, 0.0115, -0.5, 0.011);
    block(equipment, m.silver, 0.426, 0.071, 0.758, x, 0.058, -0.5, 0.027);
    for (const z of [-0.7, -0.3]) {
      pin(equipment, m.cast, 0.106, 0.092, x, 0.14, z, 24);
      pin(equipment, m.steel, 0.086, 0.048, x, 0.21, z, 8);
      pin(equipment, m.graphite, 0.064, 0.018, x, 0.242, z, 16);
      pin(equipment, m.steel, 0.045, 0.485, x, 0.493, z, 24);
      pin(equipment, m.silver, 0.059, 0.053, x, 0.712, z, 16);
      block(equipment, m.cast, 0.152, 0.169, 0.144, x, 0.806, z, 0.033);
      fastener(equipment, m, x, 0.811, z + 0.074, 0.046, true);
    }
    for (const dx of [-0.147, 0.147]) for (const dz of [-0.308, 0.308]) {
      fastener(equipment, m, x + dx, 0.097, -0.5 + dz, 0.029);
    }
  }
}

// The electronics enclosure hangs off the right rail of the table. Its
// outer wall is built around a recessed louver panel rather than a decal.
function controller(g: THREE.Group, m: Materials) {
  const box = new THREE.Group();
  box.position.set(2.25, 0, -0.24);
  g.add(box);
  for (const z of [-0.5, 0.5]) {
    block(box, m.cast, 0.334, 0.095, 0.211, -0.372, 0.0475, z, 0.019);
    fastener(box, m, -0.442, 0.098, z, 0.034);
  }
  block(box, m.cast, 0.438, 0.493, 1.434, -0.005, -0.047, 0, 0.039);
  block(box, m.graphite, 0.424, 0.021, 1.4, 0, 0.206, 0, 0.009);
  block(box, m.silver, 0.457, 0.059, 1.449, 0, 0.245, 0, 0.018);
  block(box, m.steel, 0.436, 0.029, 1.424, 0, -0.301, 0, 0.011);
  // Stepped inspection hatch on the electronics cover and two recessed latches.
  block(box, m.graphite, 0.35, 0.012, 1.089, 0, 0.277, 0, 0.005);
  block(box, m.cast, 0.326, 0.021, 1.066, 0, 0.291, 0, 0.009);
  pin(box, m.steel, 0.115, 0.008, 0, 0.304, -0.249, 32);
  pin(box, m.graphite, 0.091, 0.011, 0, 0.309, -0.249, 32);
  pin(box, m.silver, 0.08, 0.015, 0, 0.314, -0.249, 8);
  block(box, m.graphite, 0.089, 0.002, 0.017, 0, 0.322, -0.249);
  for (const end of [-0.466, 0.466]) {
    block(box, m.graphite, 0.152, 0.012, 0.061, 0, 0.303, end, 0.005);
    block(box, m.steel, 0.114, 0.019, 0.031, 0, 0.316, end, 0.007);
  }
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) fastener(box, m, side * 0.144, 0.278, s * 0.643, 0.031);
    block(box, m.silver, 0.051, 0.465, 0.144, 0.229, -0.045, s * 0.629, 0.012);
    block(box, m.silver, 0.046, 0.085, 1.117, 0.23, -0.045 + s * 0.19, 0);
    for (const y of [-0.211, 0.121]) {
      pin(box, m.graphite, 0.019, 0.01, 0.253, y, s * 0.63, 6).rotation.z = PI / 2;
    }
  }
  block(box, m.black, 0.008, 0.297, 1.114, 0.216, -0.045, 0);
  for (let i = 1; i <= 13; ++i) {
    block(box, m.silver, 0.044, 0.299, 0.038, 0.237, -0.045, 0.08 * (i - 7)).rotation.y = 0.19;
  }
  block(box, m.graphite, 0.335, 0.193, 0.03, 0, 0.067, 0.721, 0.011);
  block(box, m.black, 0.187, 0.047, 0.014, -0.065, -0.134, 0.721, 0.007);
  block(box, m.light, 0.074, 0.016, 0.014, -0.097, -0.134, 0.727, 0.003);

  // Two separate moulded plugs return to feed-throughs on the base. Offset the
  // outer lead so the boots, bends and straight runs stay apart.
  for (let i = 0; i < 2; i++) {
    const x = 2.171 + i * 0.158;
    const socket = 1.37 + i * 0.203;
    const z = 0.648 + i * 0.171;
    pin(g, m.steel, 0.073, 0.053, x, 0.067, 0.522, 8).rotation.x = PI / 2;
    pin(g, m.black, 0.057, 0.111, x, 0.067, 0.601, 20).rotation.x = PI / 2;
    pin(g, i ? m.silver : m.orange, 0.059, 0.023, x, 0.067, 0.597, 20).rotation.x = PI / 2;
    pin(g, m.cast, 0.092, 0.088, socket, 0.044, z, 8);
    pin(g, m.steel, 0.07, 0.113, socket, 0.141, z, 24);
    pin(g, m.black, 0.053, 0.055, socket, 0.224, z, 16);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.067, 0.655), new THREE.Vector3(x, 0.073, 0.756 + 0.169 * i),
      new THREE.Vector3(x - 0.123, 0.169, 0.89 + 0.179 * i),
      new THREE.Vector3(socket + 0.28, 0.382, z + 0.187),
      new THREE.Vector3(socket + 0.089, 0.399, z + 0.051),
      new THREE.Vector3(socket, 0.328, z), new THREE.Vector3(socket, 0.25, z),
    ]);
    part(g, new THREE.TubeGeometry(curve, 26, 0.028, 8), m.black, 0, 0, 0);
  }
}

function turntable(equipment: THREE.Group, m: Materials) {
  const stage = new THREE.Group();
  stage.position.set(0.203, 0, 0.49);
  equipment.add(stage);
  pin(stage, m.graphite, 0.326, 0.047, 0, 0.0235, 0, 48);
  pin(stage, m.copper, 0.262, 0.193, 0, 0.1435, 0, 48);
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + PI / 4;
    const x = 0.62 * sin(a), z = 0.62 * cos(a);
    block(stage, m.silver, 0.255, 0.07, 0.255, x, 0.035, z, 0.023);
    pin(stage, m.copper, 0.085, 0.173, x, 0.156, z, 24);
    pin(stage, m.graphite, 0.101, 0.016, x, 0.231, z, 24);
    pin(stage, m.silver, 0.095, 0.024, x, 0.211, z, 8);
  }
  pin(stage, m.cast, 0.729, 0.064, 0, 0.271, 0, 72);
  pin(stage, m.graphite, 0.709, 0.024, 0, 0.315, 0, 72);
  const rotor = new THREE.Group();
  rotor.userData.dynamic = true;
  stage.add(rotor);
  pin(rotor, m.silver, 0.806, 0.116, 0, 0.385, 0, 80);
  bezel(rotor, m.steel, 0.7, 0.788, 0.019, 0.4525);
  bezel(rotor, m.graphite, 0.686, 0.696, 0.006, 0.446);
  pin(rotor, m.silver, 0.671, 0.009, 0, 0.4475, 0, 80);
  for (let i = 0; i < 12; i++) {
    fastener(rotor, m, 0.746 * sin(i * PI / 6), 0.465, 0.746 * cos(i * PI / 6), 0.024);
  }
  // A bearing cover in the centre and the three collets supporting the cast.
  pin(rotor, m.steel, 0.123, 0.064, 0, 0.484, 0, 32);
  pin(rotor, m.graphite, 0.084, 0.009, 0, 0.52, 0, 32);
  pin(rotor, m.cast, 0.067, 0.042, 0, 0.546, 0, 8);
  for (const [x, z, height] of [[-0.55, -0.159, 1.684], [0.26, 0.045, 1.112], [0.536, -0.095, 1.262]]) {
    pin(rotor, m.silver, 0.091, 0.086, x, 0.495, z, 20);
    pin(rotor, m.graphite, 0.069, 0.014, x, 0.545, z, 16);
    pin(rotor, m.steel, 0.059, 0.043, x, 0.573, z, 8);
    pin(rotor, m.steel, 0.016, height - 0.593, x, (height + 0.593) / 2, z, 16);
    pin(rotor, m.silver, 0.038, 0.044, x, height, z, 16);
    pin(rotor, m.graphite, 0.032, 0.009, x, height + 0.025, z, 16);
  }
  return rotor;
}

export function createBrain(m: Materials) {
  const group = new THREE.Group();
  const equipment = new THREE.Group();
  equipment.rotation.y = 0.19;
  group.add(equipment);
  calibrationRing(equipment, m);
  controller(group, m);
  const specimen = turntable(equipment, m);

  const resin = m.specimen;
  resin.vertexColors = true;
  part(specimen, brainCast(), resin, 0, 2.0, -0.15).rotation.x = -0.225;
  const fibre = new THREE.MeshStandardNodeMaterial({
    vertexColors: true, roughness: 0.405, metalness: 0.04, depthWrite: false,
  });
  // Low internal illumination keeps the direction code readable where the
  // bundles cast shadows on one another. The specular highlights stay lit by
  // the same studio as the ring and table.
  fibre.emissiveNode = vertexColor().rgb.mul(0.63);
  const tracks = part(specimen, streamlines(), fibre, 0, 2.0, -0.15);
  // Draw after the opaque fittings but before the translucent cast. Keep the
  // strand silhouettes out of the depth-based technical drawing pass.
  tracks.renderOrder = 1;
  tracks.rotation.x = -0.225;
  tracks.raycast = () => {}; // Pick the enclosing shell, not 100k fibre faces.

  function update(time: number, activity: number) {
    specimen.rotation.y = activity * (0.19 + 0.045 * sin(1.6 * time));
    resin.opacity = 0.91 - activity * 0.22;
  }
  update(0, 0);
  return { group, update };
}
