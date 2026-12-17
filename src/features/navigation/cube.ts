import * as THREE from "three/webgpu";
import { part, pin } from "./assembly";
import type { Materials } from "./materials";

const HALF = 0.775;
const BORE = 0.638;
const EDGE = 0.026;
const LIP = 0.021;
const BLEND = 0.012;
const TAU = Math.PI * 2;

// Each face is swept from the inside out. The three cuts meet on true
// elliptical intersection curves, independent of the zoom level.
function drilledBlock() {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  const rotation = new THREE.Quaternion();
  const forward = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const start = () => positions.length / 3;

  // Face islands are planar. Inside each bore U wraps once around the
  // spindle, V measures axial distance for circumferential tool marks.
  function vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number,
                  shade = 1, u = x, t = y) {
    v.set(x, y, z).applyQuaternion(rotation);
    positions.push(v.x, v.y, v.z);
    v.set(nx, ny, nz).applyQuaternion(rotation);
    normals.push(v.x, v.y, v.z);
    colors.push(shade, shade, shade);
    uv.push(u, t);
  }

  function grid(first: number, spans: number, reverse = false) {
    const stride = (start() - first) / (spans + 1);
    for (let i = 0; i < spans; i++) {
      const a = first + (reverse ? i + 1 : i) * stride;
      const b = first + (reverse ? i : i + 1) * stride;
      for (let j = 0; j < stride - 1; j++) {
        indices.push(a + j, a + j + 1, b + j + 1, a + j, b + j + 1, b + j);
      }
    }
  }

  // At a three-way junction the rolling cutter leaves a small spherical
  // triangle. This face owns the patch between the adjacent bisectors.
  const steps = 4;
  function junction(sx: number, sy: number) {
    const first = start();
    const k = (BORE + BLEND) * Math.SQRT1_2;
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps; j++) {
        const a = i / steps, b = j / steps;
        n.set(-sx * (1 + b), -sy * (1 + a), -a - b).normalize();
        const x = sx * k + BLEND * n.x;
        const y = sy * k + BLEND * n.y;
        const z = k + BLEND * n.z;
        const u = (Math.atan2(y, x) / TAU + 1) % 1;
        vertex(x, y, z, n.x, n.y, n.z, 0.56, u, z);
      }
    }
    grid(first, steps, sx !== sy);
  }

  // Split the sweep at every diagonal, where the second cylinder changes.
  // Extra samples at the end of each octant resolve the outer corner blend.
  const octants = Array.from({ length: 8 }, (_, octant) =>
    Array.from({ length: 21 }, (_, i) => {
      const t = octant % 2 === 0 ? i : 20 - i;
      const end = Math.PI / 4;
      const angle = t <= 16 ? (end - 0.02) * t / 16 : end - (20 - t) * 0.005;
      const a = octant * end + (octant % 2 === 0 ? angle : end - angle);
      return { x: Math.cos(a), y: Math.sin(a), u: a / TAU };
    })
  );
  const rays = octants.flatMap(row => row.slice(0, -1));
  const core = HALF - EDGE;
  const clamp = (a: number) => Math.min(core, Math.max(-core, a));

  function bore() {
    for (const row of octants) {
      const first = start();
      const alongX = Math.abs(row[1].x) > Math.abs(row[1].y);
      for (const { x, y, u } of row) {
        const dominant = Math.max(Math.abs(x), Math.abs(y));
        const radius = BORE + BLEND;
        const inner = radius * dominant;
        const outer = HALF - LIP;
        // The centre of the fillet follows the intersection of two
        // expanded cylinders. Sweep from their bisector to the bore wall.
        for (let i = steps; i >= 0; i--) {
          const s = i / steps;
          n.set(-x * (alongX ? 1 : 1 + s), -y * (alongX ? 1 + s : 1), -dominant * s).normalize();
          const z = inner + BLEND * n.z;
          vertex(x * radius + BLEND * n.x, y * radius + BLEND * n.y,
            z, n.x, n.y, n.z, 0.39 + 0.24 * dominant, u, z);
        }
        const mid = (inner + outer) / 2;
        vertex(x * BORE, y * BORE, mid, -x, -y, 0, 0.77, u, mid);

        // A narrow 45° cut with radiused transitions on both shoulders.
        const round = 0.006;
        for (const side of [0, 1]) {
          for (let i = 0; i <= 2; i++) {
            const a = (side * 2 + i) * Math.PI / 8;
            const c = Math.cos(a), s = Math.sin(a);
            const offset = side * (LIP - round);
            const r = BORE + offset + round * (1 - c);
            const z = outer + offset + round * s;
            vertex(x * r, y * r, z, -x * c, -y * c, s, 1 - 0.11 * c, u, z);
          }
        }
      }
      grid(first, row.length - 1);
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) junction(x, y);
  }

  // Recessed locating holes on the assembly faces. Each includes a short
  // lead-in, a cylindrical bore, and the conical floor left by the drill.
  function pilot(cx: number, cy: number) {
    const points: THREE.Vector2[] = [];
    const tip = start();
    vertex(cx, cy, HALF - 0.045, 0, 0, 1, 0.018);
    const first = start();
    const count = 20;
    for (let i = 0; i <= count; i++) {
      const x = Math.cos(i * TAU / count), y = Math.sin(i * TAU / count);
      const point = new THREE.Vector2(cx + x * 0.026, cy + y * 0.026);
      if (i < count) points.push(point);
      if (i > 0) indices.push(tip, start() - 3, start());
      vertex(cx + x * 0.017, cy + y * 0.017, HALF - 0.036, -x, -y, 0, 0.04);
      vertex(cx + x * 0.017, cy + y * 0.017, HALF - 0.009, -x, -y, 0, 0.21);
      vertex(point.x, point.y, HALF, -x * 0.6, -y * 0.6, 0.8, 0.94);
    }
    grid(first, count);
    return points;
  }

  function facePlate(face: number, axis: number) {
    const cutouts = [rays.map(({ x, y }) => new THREE.Vector2(x * (BORE + LIP), y * (BORE + LIP)))];
    if (face === 2 && axis === 1) {
      for (const x of [-0.689, 0.689]) for (const y of [-0.689, 0.689]) cutouts.push(pilot(x, y));
    } else if (face === 0) {
      for (const x of [-0.58, 0.58]) cutouts.push(pilot(x, -0.689));
    }
    const square = [
      new THREE.Vector2(-core, -core), new THREE.Vector2(core, -core),
      new THREE.Vector2(core, core), new THREE.Vector2(-core, core)
    ];
    const first = start();
    for (const polygon of [square, ...cutouts]) {
      for (const p of polygon) vertex(p.x, p.y, HALF, 0, 0, 1);
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(square, cutouts)) {
      indices.push(first + a, first + b, first + c);
    }

    // Offset an inset box along closest-point normals. At the last ring
    // both neighbouring faces yield identical positions and normals.
    const edge = start();
    for (const { x, y } of [...rays, rays[0]]) {
      for (let i = 0; i <= 4; i++) {
        const r = (core + EDGE * Math.tan(i * Math.PI / 16)) / Math.max(Math.abs(x), Math.abs(y));
        const a = clamp(r * x), b = clamp(r * y);
        n.set(r * x - a, r * y - b, EDGE).normalize();
        vertex(a + EDGE * n.x, b + EDGE * n.y, core + EDGE * n.z, n.x, n.y, n.z);
      }
    }
    grid(edge, rays.length);
  }

  for (const axis of [1, -1]) {
    for (let face = 0; face < 3; face++) {
      rotation.setFromUnitVectors(forward, v.set(0, 0, 0).setComponent(face, axis));
      bore();
      facePlate(face, axis);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

type Profile = [radius: number, y: number][];

// A closed profile turns around the vertical spindle. The shoulders of a
// spacer touch the next part, leaving its grooves open to the studio light.
function turned(parent: THREE.Group, finish: THREE.Material, profile: Profile, x = 0, z = 0, sides = 36) {
  const section = [...profile, profile[0]].map(([r, y]) => new THREE.Vector2(r, y));
  part(parent, new THREE.LatheGeometry(section, sides), finish, x, 0, z);
}

function milled(parent: THREE.Group, finish: THREE.Material, shape: THREE.Shape,
                x: number, y: number, z: number, height: number, bevel: number) {
  const solid = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 3, curveSegments: 14
  });
  solid.rotateX(-Math.PI / 2);
  part(parent, solid, finish, x, y + bevel, z);
}

function support(g: THREE.Group, m: Materials, x: number, z: number) {
  pin(g, m.black, 0.099, 0.012, x, 0.006, z, 32);
  turned(g, m.steel, [
    [0.091, 0.012], [0.096, 0.016], [0.096, 0.022], [0.09, 0.027],
    [0.075, 0.027], [0.069, 0.033], [0.069, 0.095], [0.074, 0.1],
    [0.085, 0.1], [0.089, 0.104], [0.089, 0.114], [0.084, 0.12],
    [0.046, 0.12], [0.046, 0.012]
  ], x, z);

  // The through-bolt runs from the bottom flange to a recessed hex socket.
  pin(g, m.cast, 0.045, 0.169, x, 0.0965, z, 24);
  turned(g, m.graphite, [[0.09, 0.165], [0.09, 0.17], [0.05, 0.17], [0.05, 0.165]], x, z);
  turned(g, m.steel, [
    [0.086, 0.17], [0.086, 0.176], [0.081, 0.181], [0.046, 0.181], [0.046, 0.17]
  ], x, z);
  const head = new THREE.Shape();
  head.absarc(0, 0, 0.061, 0, TAU, false);
  const socket = new THREE.Path();
  // The perimeter bevel grows inward on the socket's six flats.
  const hexRadius = 0.028 + 0.004 / Math.cos(Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const a = -i * TAU / 6;
    const u = hexRadius * Math.cos(a), v = hexRadius * Math.sin(a);
    if (i === 0) socket.moveTo(u, v);
    else socket.lineTo(u, v);
  }
  socket.closePath();
  head.holes.push(socket);
  milled(g, m.silver, head, x, 0.181, z, 0.056, 0.004);
  pin(g, m.graphite, 0.0278, 0.032, x, 0.197, z, 6).rotation.y = Math.PI / 6;
}

function cradle(g: THREE.Group, rotor: THREE.Group, m: Materials) {
  const plate = new THREE.Shape();
  const corner = 0.895;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const x = i === 0 || i === 3 ? corner : -corner;
    const z = i < 2 ? corner : -corner;
    plate.absarc(x, z, 0.109, a, a + Math.PI / 2, false);
    const hole = new THREE.Path();
    hole.absarc(x, z, 0.052, 0, TAU, true);
    plate.holes.push(hole);
    support(g, m, x, -z);
  }
  plate.closePath();
  milled(g, m.silver, plate, 0, 0.12, 0, 0.045, 0.006);

  // Only the race and its polished retaining rim turn. The four cap screws
  // are outside the entire sweep, even when a corner passes a mounting post.
  pin(g, m.graphite, 0.796, 0.017, 0, 0.1735, 0, 96);
  turned(rotor, m.copper, [
    [0.813, 0.182], [0.823, 0.188], [0.823, 0.195], [0.817, 0.197],
    [0.817, 0.201], [0.823, 0.203], [0.823, 0.211], [0.817, 0.217],
    [0.585, 0.217], [0.579, 0.212], [0.579, 0.182]
  ], 0, 0, 96);
  pin(rotor, m.cast, 0.579, 0.023, 0, 0.1935, 0, 96);
  pin(rotor, m.silver, 0.566, 0.008, 0, 0.209, 0, 96);
}

export function createCube(m: Materials) {
  const group = new THREE.Group();
  const rotor = new THREE.Group();
  rotor.userData.dynamic = true;
  group.add(rotor);
  cradle(group, rotor, m);
  part(rotor, drilledBlock(), m.billet, 0, 0.217 + HALF, 0);

  function update(time: number, activity: number) {
    rotor.rotation.y = -0.065 - activity * (0.22 + Math.sin(time * 1.15) * 0.045);
  }
  update(0, 0);
  return { group, update };
}
