/**
 * Anatomy · Figure. One cutaway teaching model, not patient anatomy.
 * The bowed femoral shaft turns on the transverse condylar axis. Its two
 * bearing surfaces roll above a fixed plateau. The camera, CT contours,
 * pointer samples and two gap readings use the same lofted surfaces.
 *
 * Landmarks and parts, distal femur
 *   cut cortex, marrow opening, anterior bow, medial shaft, lateral shaft,
 *   supracondylar flare, medial ridge, lateral ridge, popliteal hollow,
 *   two epicondyles, two posterior rolls, two inferior bearing surfaces,
 *   intercondylar fossa, trochlear groove, medial and lateral trochlear lips.
 * Proximal tibia
 *   medial and lateral plateaus, paired articular depressions, two spines,
 *   intercondylar saddle, lateral and medial rims, tuberosity, anterior
 *   crest, oblique line, medial and posterior faces, shaft bow, cut cortex.
 * Fibula
 *   apex, head, articular facet, neck, ridge, anterior face, cut shaft.
 */
type Point = [x: number, y: number, z: number];

type Ring = [z: number, radiusX: number, radiusY: number, x: number, y: number];
type Plane = [x: number, y: number];
type Bone = "femur" | "tibia" | "fibula";
const rad = Math.PI / 180, sides = 64;
const gauss = (v: number) => Math.exp(-v * v);
function smooth(a: number, b: number, t: number) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Profiles run inferior to superior. Fine changes of section at the joint
// are sampled more often than the long, gently bowed diaphyses.
const profiles: Record<Bone, Ring[]> = {
  femur: [
    [4.3, 0, 0, 0, -7], [4.5, 14, 6, 0, -7], [5.4, 23, 12, 0, -7],
    [7.8, 29, 18, 0, -6], [12.8, 34, 24.5, 0, -5], [20, 36.5, 29, 0, -3],
    [28, 38.5, 31, -0.5, -2], [34, 38, 30, -0.5, -1], [41, 34, 27, -1, 0],
    [51, 28, 22, -2, 1], [63, 22, 18, -3, 2], [79, 17, 15.6, -4, 3.5],
    [101, 14.7, 14.5, -4.8, 4.8], [126, 13.5, 13.4, -4.2, 4.4],
    [154, 12.9, 13.1, -2, 2.4], [178, 13, 13, 0, 0]
  ],
  tibia: [
    [-178, 12.4, 13.1, 0, 0], [-150, 12.7, 13.5, 1.1, -1.2],
    [-121, 13, 14.3, 1.7, -1.5], [-98, 13.7, 15.3, 1.1, -1.1],
    [-74, 15, 16, 0.7, 0], [-57, 17.4, 17.8, 0, 1.4],
    [-43, 21.5, 19, 0, 1.6], [-34, 27, 19.4, 0.4, 0.4],
    [-25, 33.2, 21.1, 0.8, -0.6], [-18, 36.7, 23.1, 0.7, -1.7],
    [-11, 38, 24.1, 0.3, -2], [-7, 37.1, 23.6, 0.2, -2],
    [-5, 34.8, 21.5, 0, -2], [-4.6, 29, 18, 0, -2],
    [-4.4, 19, 12, 0, -2], [-4.2, 9, 6, 0, -2], [-4.1, 0, 0, 0, -2]
  ],
  fibula: [
    [-146, 4.6, 5, -28, -8], [-115, 4.8, 5.2, -29, -9],
    [-81, 5.1, 5.6, -31.8, -11], [-53, 5, 5.2, -34, -12.8],
    [-41, 6, 6.8, -34.7, -13.4], [-34, 8.2, 8.4, -34.4, -14],
    [-29, 8, 8.2, -34.6, -14], [-25, 5.6, 5.3, -36, -15],
    [-22, 2.5, 2.4, -37, -16], [-21, 0, 0, -37, -16]
  ]
};

function surface(bone: Bone, [z0, w, d, cx, cy]: Ring, a: number): Point {
  const c = Math.cos(a), s = Math.sin(a);
  let x = w * c, y = d * s, z = z0;
  if (bone === "femur") {
    const joint = 1 - smooth(11, 58, z);
    const notch = gauss((x - 0.7) / 9.2) * joint;
    const rear = smooth(7, -13, y + cy);
    const crest = gauss((z - 32) / 6) * c ** 6;
    x *= 1 + 0.034 * crest - 0.014 * Math.cos(3 * a) * joint;
    // A deeper fossa posteriorly and a shallower anterior patellar groove.
    y *= 1 - (0.23 + 0.49 * rear) * notch;
    y += w * 0.045 * joint * (1 - c * c) * gauss((x + 16) / 8);
    z += notch * (12.4 + 7.6 * rear) + joint * x * 0.022;
  } else if (bone === "tibia") {
    const proximal = smooth(-60, -13, z);
    const ridge = Math.max(0, s) ** 14 * (1 - smooth(-45, -12, z)) * smooth(-178, -137, z);
    const spines = gauss((Math.abs(x) - 5.4) / 3.4) * gauss(y / 6);
    const basin = gauss((Math.abs(x) - 20) / 10.8) * gauss(y / 14);
    x *= 1 + 0.058 * proximal * Math.sin(3 * a);
    y *= 1 - proximal * gauss(x / 10) * (s < 0 ? 0.36 : 0.14);
    y += ridge * (3.2 + 4.8 * gauss((z + 42) / 13));
    z += smooth(-12, -5, z) * (3.1 * spines - 1.52 * basin + 0.018 * x + 0.036 * y);
  } else {
    const flute = Math.cos(3 * a + z * 0.021) * 0.075;
    x *= 1 + flute;
    y *= 1 + flute;
  }
  return [x + cx, y + cy, z];
}

// Cubic interpolation across successive sections, clamped at the two saw cuts.
function section(bone: Bone, at: number): Ring {
  const profile = profiles[bone];
  const i = Math.min(Math.floor(at), profile.length - 2), t = at - i;
  const a = profile[Math.max(0, i - 1)], b = profile[i];
  const c = profile[i + 1], d = profile[Math.min(profile.length - 1, i + 2)];
  return b.map((v, k) => {
    const p = (c[k] - a[k]) / 2, q = (d[k] - v) / 2;
    return v + t * (p + t * (3 * (c[k] - v) - 2 * p - q + t * (2 * (v - c[k]) + p + q)));
  }) as Ring;
}

// Hinge through the posterior condyles. The distal surface stays above the
// plateau as the proximal clamp swings backwards.
export function femurPoint(x: number, y: number, z: number, flexion = 0): Point {
  const c = Math.cos(flexion * rad), s = Math.sin(flexion * rad);
  return [x, -7 + (y + 7) * c - (z - 24) * s, 24 + (y + 7) * s + (z - 24) * c];
}

function loft(bone: Bone) {
  const points: Point[] = [], normals: Point[] = [], faces: number[] = [];
  const rows = (profiles[bone].length - 1) * 3;
  for (let i = 0; i <= rows; i++) {
    const ring = section(bone, i / 3);
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      points.push(surface(bone, ring, j * Math.PI * 2 / sides));
      normals.push([0, 0, 0]);
      if (i) faces.push(a - sides, b - sides, a, a, b - sides, b);
    }
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = points[faces[i]], b = points[faces[i + 1]], c = points[faces[i + 2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    for (let j = i; j < i + 3; j++) {
      const n = normals[faces[j]];
      n[0] += uy * vz - uz * vy;
      n[1] += uz * vx - ux * vz;
      n[2] += ux * vy - uy * vx;
    }
  }
  for (const n of normals) {
    const len = Math.hypot(...n) || 1;
    n[0] /= len; n[1] /= len; n[2] /= len;
  }
  const end = bone === "femur" ? 1 : -1;
  const start = end === 1 ? rows * sides : 0;
  const center = points.length;
  const cut = profiles[bone][end === 1 ? profiles[bone].length - 1 : 0];
  points.push([cut[3], cut[4], cut[0]]);
  normals.push([0, 0, end]);
  for (let j = 0; j < sides; j++) {
    points.push(points[start + j]);
    normals.push([0, 0, end]);
    faces.push(center, center + 1 + j, center + 1 + (j + end + sides) % sides);
  }
  return { bone, points, normals, faces };
}
const models = (["femur", "tibia", "fibula"] as const).map(loft);


function contours(z: number, model: typeof models[number]) {
  // Adjacent triangles share a unique edge index. Nudge the sampling
  // plane off a vertex so both neighbours agree at an exact profile height.
  z = z === 178 ? z - 1e-6 : z + 1e-6;
  const { points, faces } = model;
  const vertices = new Map<number, Plane>();
  const links = new Map<number, number[]>();
  for (let i = 0; i < faces.length; i += 3) {
    let from = -1;
    for (let j = 0; j < 3; j++) {
      const a = faces[i + j], b = faces[i + (j + 1) % 3];
      const p = points[a], q = points[b];
      if ((p[2] < z) === (q[2] < z)) continue;
      const id = Math.min(a, b) * points.length + Math.max(a, b);
      if (!vertices.has(id)) {
        const t = (z - p[2]) / (q[2] - p[2]);
        vertices.set(id, [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
        links.set(id, []);
      }
      if (from === -1) from = id;
      else {
        links.get(id)!.push(from);
        links.get(from)!.push(id);
      }
    }
  }
  const loops: Plane[][] = [];
  for (let id of links.keys()) {
    const path: Plane[] = [];
    while (links.has(id)) {
      path.push(vertices.get(id)!);
      const [a, b] = links.get(id)!;
      links.delete(id);
      id = links.has(a) ? a : b;
    }
    if (path.length > 2) loops.push(path);
  }
  return loops;
}
const fix = (x: number) => Math.round(x * 100) / 100;
const xy = ([x, y]: Plane) => `${fix(x)} ${fix(y)}`;

/** Axial model coordinates in millimetres, independent of the viewing pose. */
export function boneSection(z: number): string {
  return models.flatMap(model => contours(z, model)).map(loop => `M${loop.map(xy).join("L")}Z`).join("");
}

/** Most distant contact along a radial probe, measured in the unbent CT. */
export function bonePoint(z: number, bearing: number, flexion = 0): Point {
  const dx = Math.cos(rad * bearing), dy = Math.sin(rad * bearing);
  let best = -Infinity, x = 0, y = 0, fallback = -Infinity;
  for (const loop of contours(z, models[z >= 0 ? 0 : 1])) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      const ax = dx * a[1] - dy * a[0], bx = dx * b[1] - dy * b[0];
      const ahead = dx * a[0] + dy * a[1];
      // A ray between the two condyles may miss both. Retain the closest
      // forward-facing vertex on the bearing instead of sampling the void.
      if (best < 0 && ahead - Math.abs(ax) * 2 > fallback) {
        fallback = ahead - Math.abs(ax) * 2;
        [x, y] = a;
      }
      if (ax * bx > 0 || ax === bx) continue;
      const t = ax / (ax - bx);
      const d = ahead + t * (dx * b[0] + dy * b[1] - ahead);
      if (d >= 0 && d > best) {
        best = d;
        x = dx * d; y = dy * d;
      }
    }
  }
  return z >= 0 ? femurPoint(x, y, z, flexion) : [x, y, z];
}

function gapSurface(index: number, flexion: number, x: number) {
  const { points, faces } = models[index];
  const c = Math.cos(rad * flexion), s = Math.sin(rad * flexion);
  let result = index === 0 ? Infinity : -Infinity;
  // Intersect the y = -6 vertical line with the posed triangles directly.
  for (let i = 0; i < faces.length; i += 3) {
    const a = points[faces[i]], b = points[faces[i + 1]], d = points[faces[i + 2]];
    if (x < Math.min(a[0], b[0], d[0]) || x > Math.max(a[0], b[0], d[0])) continue;
    const bx = b[0] - a[0], dx = d[0] - a[0], px = x - a[0];
    const by = (b[1] - a[1]) * c - (b[2] - a[2]) * s;
    const dy = (d[1] - a[1]) * c - (d[2] - a[2]) * s;
    const py = 1 - (a[1] + 7) * c + (a[2] - 24) * s;
    const det = bx * dy - by * dx;
    if (Math.abs(det) < 1e-9) continue;
    const u = (px * dy - py * dx) / det, v = (bx * py - by * px) / det;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = a[1] * (1 - u - v) + b[1] * u + d[1] * v;
    const z = a[2] * (1 - u - v) + b[2] * u + d[2] * v;
    const hit = 24 + (y + 7) * s + (z - 24) * c;
    result = index === 0 ? Math.min(result, hit) : Math.max(result, hit);
  }
  return result;
}

const samples = [-20, 20];
export const plateau = samples.map(x => gapSurface(1, 0, x));
export function gapPair(flexion: number): [number, number] {
  return [gapSurface(0, flexion, samples[0]) - plateau[0], gapSurface(0, flexion, samples[1]) - plateau[1]];
}


// Resolve occlusion once per view, then trace the four ink boundaries into
// closed, smoothed SVG contours. No bitmap or per-triangle SVG is shipped.
const density = 2;
type Vertex = [x: number, y: number, depth: number, light: number];
type Edges = Map<number, number[]>;
function traceBands(pixels: Uint8Array, stride: number) {
  const bands: Edges[] = Array.from({ length: 12 }, () => new Map());
  function link(a: number, b: number, high: number, low: number) {
    if (!high) return;
    const start = (high - 1) & ~3;
    for (let k = high - 1; k >= start && k >= low; k--) {
      const list = bands[k].get(a);
      if (list) list.push(b);
      else bands[k].set(a, [b]);
    }
  }
  function border(a: number, b: number, left: number, right: number) {
    const same = ((left - 1) >> 2) === ((right - 1) >> 2);
    link(a, b, left, same ? right : 0);
    link(b, a, right, same ? left : 0);
  }
  for (let i = stride; i < pixels.length; i++) {
    if (pixels[i] !== pixels[i - 1]) border(i + stride, i, pixels[i], pixels[i - 1]);
    if (pixels[i] !== pixels[i - stride]) border(i, i + 1, pixels[i], pixels[i - stride]);
  }
  return bands;
}

function outline(edges: Edges, stride: number, left: number, top: number) {
  let path = "";
  for (const first of edges.keys()) {
    while (edges.has(first)) {
      const loop: number[] = [];
      let p = first;
      do {
        loop.push(p);
        const next = edges.get(p)!;
        if (!next) break;
        if (next.length === 1) edges.delete(p);
        p = next.pop()!;
      } while (p !== first);
      if (loop.length < 9) continue;
      const count = Math.max(4, Math.round(loop.length / 4));
      const curve: Plane[] = [];
      for (let i = 0; i < count; i++) {
        let x = 0, y = 0;
        const anchor = Math.round(i * loop.length / count);
        for (let j = -2; j <= 2; j++) {
          const v = loop[(loop.length + anchor + j) % loop.length];
          x += v % stride;
          y += Math.floor(v / stride);
        }
        curve.push([left + x / (5 * density), top + y / (5 * density)]);
      }
      // Discard near-collinear samples on the long shafts. Keep dense
      // control points where the silhouette turns through a condyle.
      const controls: Plane[] = [];
      for (let i = 0; i < count;) {
        const [x, y] = curve[i];
        controls.push(curve[i]);
        let j = i + 1;
        while (count > 9 && j < Math.min(count - 1, i + 5)) {
          const dx = curve[j + 1][0] - x, dy = curve[j + 1][1] - y;
          const limit = 0.22 ** 2 * (dx * dx + dy * dy);
          let k = i + 1;
          while (k <= j && ((curve[k][0] - x) * dy - (curve[k][1] - y) * dx) ** 2 <= limit) k++;
          if (k <= j) break;
          j++;
        }
        i = j;
      }
      const middle = (i: number) => {
        const a = controls[i], b = controls[(i + 1) % controls.length];
        return xy([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]);
      };
      path += "M" + middle(controls.length - 1) + "Q";
      for (let i = 0; i < controls.length; i++) path += xy(controls[i]) + " " + middle(i) + " ";
      path += "Z";
    }
  }
  return path;
}

export function kneeSvg(azimuth = 66, elevation = 23, flexion = 0): string {
  const sa = Math.sin(rad * azimuth), ca = Math.cos(rad * azimuth);
  const se = Math.sin(rad * elevation), ce = Math.cos(rad * elevation);
  function view(x: number, y: number, z: number): Point {
    const h = x * ca + y * sa;
    return [x * sa - y * ca, h * se - z * ce, h * ce + z * se];
  }
  const c = Math.cos(rad * flexion), s = Math.sin(rad * flexion);
  const project = (bone: Bone, p: Point) => bone === "femur"
    ? view(p[0], -7 + (p[1] + 7) * c - (p[2] - 24) * s, 24 + (p[1] + 7) * s + (p[2] - 24) * c)
    : view(...p);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const vertices = models.map(({bone, points, normals}) => points.map((p, i): Vertex => {
    const [x, y, depth] = project(bone, p);
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
    const [nx, ny, nz] = normals[i];
    const normal = bone === "femur" ? view(nx, ny * c - nz * s, ny * s + nz * c) : view(nx, ny, nz);
    const recess = bone === "femur" ? gauss(p[0] / 9) * (1 - smooth(21, 48, p[2])) * 0.26 : 0;
    const light = -0.39 * normal[0] - 0.48 * normal[1] + 0.77 * normal[2] - recess;
    return [x, y, depth, light];
  }));
  left = Math.floor(left) - 2;
  top = Math.floor(top) - 2;
  const width = Math.ceil((right - left + 2) * density);
  const height = Math.ceil((bottom - top + 2) * density);
  const zBuffer = new Float32Array(width * height).fill(-Infinity);
  const pixels = new Uint8Array(width * height);
  models.forEach(({faces}, id) => {
    const mesh = vertices[id];
    for (const p of mesh) {
      p[0] = (p[0] - left) * density;
      p[1] = (p[1] - top) * density;
    }
    for (let i = 0; i < faces.length; i += 3) {
      const a = mesh[faces[i]], b = mesh[faces[i + 1]], d = mesh[faces[i + 2]];
      const bx = b[0] - a[0], by = b[1] - a[1];
      const dx = d[0] - a[0], dy = d[1] - a[1];
      const det = bx * dy - by * dx;
      if (det <= 1e-8) continue;
      const xmin = Math.floor(Math.min(a[0], b[0], d[0])), xmax = Math.max(a[0], b[0], d[0]);
      const ymin = Math.floor(Math.min(a[1], b[1], d[1])), ymax = Math.max(a[1], b[1], d[1]);
      for (let y = ymin; y < ymax; y++) {
        const py = y + 0.5 - a[1];
        for (let x = xmin; x < xmax; x++) {
          const px = x + 0.5 - a[0];
          const u = (px * dy - py * dx) / det, v = (py * bx - px * by) / det;
          if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
          const depth = a[2] + u * (b[2] - a[2]) + v * (d[2] - a[2]);
          const k = y * width + x;
          if (depth <= zBuffer[k]) continue;
          zBuffer[k] = depth;
          const shade = a[3] + u * (b[3] - a[3]) + v * (d[3] - a[3]);
          pixels[k] = id * 4 + (shade < 0.22 ? 1 : shade < 0.56 ? 2 : shade < 0.81 ? 3 : 4);
        }
      }
    }
  });
  const contours = traceBands(pixels, width).map(edges => outline(edges, width, left, top));
  const tones = ["#bec0b9", "#d8dad3", "#eeeee7", "#fffef9"];
  const layers = tones.map((tone, i) =>
    `<path fill="${tone}" stroke="${tone}" stroke-opacity=".35" stroke-width=".72" d="${contours[i]}${contours[i + 4]}${contours[i + 8]}"/>`).join("");
  const border = `<path d="${contours[0]}${contours[4]}${contours[8]}" fill="none" stroke="#53564f" stroke-width=".6" vector-effect="non-scaling-stroke"/>`;
  const visible = (p: Point) => {
    const x = Math.floor((p[0] - left) * density), y = Math.floor((p[1] - top) * density);
    const depth = zBuffer[y * width + x];
    return Number.isFinite(depth) && p[2] > depth - 1.15;
  };
  return `<g fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round">${layers}${relief(project, visible)}${border}</g>`;
}


// Surface linework is anchored in section/azimuth coordinates, so ridges
// turn with the model and disappear behind the visible skin at a grazing view.
type Mark = { bone: Bone; points: Point[]; ink: number };
function landmarks() {
  const marks: Mark[] = [];
  function curve(bone: Bone, ink: number, length: number, locate: (t: number) => Plane) {
    const points: Point[] = [];
    for (let i = 0; i <= length; i++) {
      const [h, angle] = locate(i / length);
      points.push(surface(bone, section(bone, h), angle * rad));
    }
    marks.push({bone, points, ink});
  }
  // Femoral trochlear lips, facets and flaring ridges.
  curve("femur", 2, 132, t => [5.8 - 1.7 * Math.cos(t * 4 * Math.PI) - 1.1 * gauss((t - 0.25) / 0.048), t * 360]);
  for (const side of [-1, 1]) {
    curve("femur", 1, 56, t => [5.2 + 5.7 * t, 90 + side * (13 + 26 * t - 8 * Math.sin(Math.PI * t))]);
    curve("femur", 1, 60, t => [6.5 + 5 * t, 90 + side * (78 - 24 * t + 7 * Math.sin(t * Math.PI))]);
    curve("femur", 0, 52, t => [5.4 + 3.5 * t, 90 + side * (35 + 26 * t)]);
    curve("femur", 1, 32, t => [4.3 + 0.35 * Math.sin(t * Math.PI), 90 + side * (16 + 36 * t)]);
    curve("femur", 0, 48, t => [6.8 + 1.05 * Math.cos(t * Math.PI), 90 + side * (76 + 10 * Math.sin(t * Math.PI))]);
  }
  curve("femur", 0, 86, t => [9 + t * 5.9, 81 - 4 * Math.sin(t * Math.PI * 1.25)]);
  curve("femur", 0, 64, t => [10.3 + t * 3.1, 105 + 4 * Math.sin(t * 4)]);
  // Tibial rim, plateau depressions, paired spines, tuberosity and shaft.
  curve("tibia", 2, 128, t => [11.25 + 0.23 * Math.sin(4 * Math.PI * t), t * 360]);
  for (const side of [-1, 1]) {
    curve("tibia", 1, 80, t => [13.75 + 1.25 * Math.cos(t * Math.PI * 2), (side > 0 ? 0 : 180) + 43 * Math.sin(t * Math.PI * 2)]);
    curve("tibia", 0, 72, t => [8.6 + t * 2.1, 90 + side * (9 + 64 * t)]);
    curve("tibia", 1, 78, t => [1.2 + t * 6.1, 90 + side * (6 + 8 * Math.sin(t * Math.PI) + 10 * t ** 6)]);
    curve("tibia", 0, 50, t => [5.6 + 3.5 * t, 90 + side * (25 + 24 * t)]);
  }
  curve("tibia", 1, 38, t => [5.3 + 1.1 * Math.sin(t * Math.PI), 72 + 35 * t]);
  curve("fibula", 1, 77, t => [0.15 + 5.6 * t, 83 + 17 * Math.sin(t * 3)]);
  curve("fibula", 0, 49, t => [3.8 + 3.7 * t, 112 + 5 * Math.sin(t * 4)]);
  const end = profiles.femur[profiles.femur.length - 1];
  for (const scale of [1, 0.64]) {
    marks.push({bone: "femur", ink: 1, points: Array.from({length: 65}, (_, j) => {
      const [x, y, z] = surface("femur", end, j * Math.PI / 32);
      const radius = scale === 1 ? scale : scale + 0.026 * Math.sin(j * 0.38);
      return [x * radius, y * radius, z];
    })});
  }
  // Short cortical marks follow the flare, fading into the long shaft.
  for (const bone of ["femur", "tibia"] as const) {
    for (let i = 0; i < 74; i++) {
      const h = 7.1 + 2.5 * ((i * 0.618034) % 1);
      const a = (i * 71.4) % 210 - 10;
      curve(bone, 0, 1, t => [h + t * (0.036 + 0.07 * (i % 4) / 3), a + t * Math.sin(i * 9)]);
    }
  }
  return marks;
}
const marks = landmarks();

function relief(project: (bone: Bone, p: Point) => Point, visible: (p: Point) => boolean) {
  const paths = ["", "", ""];
  for (const {bone, points, ink} of marks) {
    let pen = false;
    for (const point of points) {
      const p = project(bone, point);
      if (!visible(p)) {
        pen = false;
        continue;
      }
      paths[ink] += (pen ? "L" : "M") + fix(p[0]) + " " + fix(p[1]);
      pen = true;
    }
  }
  return paths.map((d, i) =>
    `<path d="${d}" stroke="#66685f" stroke-opacity="${[0.36, 0.56, 0.74][i]}" fill="none" stroke-width="${[0.42, 0.49, 0.57][i]}" vector-effect="non-scaling-stroke"/>`).join("");
}
