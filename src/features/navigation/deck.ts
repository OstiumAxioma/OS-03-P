import * as THREE from "three/webgpu";
import { block, part, pin } from "./assembly";
import { stations, top, type Station } from "./layout";
import type { Materials } from "./materials";

const base = top - 0.042;
const bevel = 0.002;

// Work in the bench XZ plane. Straight mitres keep the plate corners crisp
// in the plan view, with a single facet to catch light on the exposed edge.
export function outline(x: number, z: number, w: number, d: number, cut: number) {
  const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2;
  const corners = cut ? [
    [a + cut, c], [b - cut, c], [b, c + cut], [b, e - cut],
    [b - cut, e], [a + cut, e], [a, e - cut], [a, c + cut]
  ] : [[a, c], [b, c], [b, e], [a, e]];
  return new THREE.Shape(corners.map(([u, v]) => new THREE.Vector2(u, -v)));
}

function opening(plate: THREE.Shape, aperture: THREE.Shape) {
  plate.holes.push(new THREE.Path(aperture.getPoints().reverse()));
}

function seat(plate: THREE.Shape, x: number, z: number, radius: number) {
  const hole = new THREE.Path();
  hole.absarc(x, -z, radius, 0, Math.PI * 2, false);
  plate.holes.push(hole);
}

export function deck(g: THREE.Group, m: Materials, id: Station) {
  const { w, d } = stations[id];
  const frame = outline(0, 0, w - 0.036, d - 0.036, 0.078);
  function panel(shape: THREE.Shape) {
    const mesh = new THREE.ExtrudeGeometry(shape, {
      depth: top - base - 2 * bevel,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 10
    });
    mesh.rotateX(-Math.PI / 2);
    part(g, mesh, m.deck, 0, base + bevel, 0);
  }

  // The four outer screws belong to the chassis. The paired extraction
  // slots sit beside those seats, outside the footprint of every fixture.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const z = sz * (d / 2 - 0.24);
    seat(frame, sx * (w / 2 - 0.24), z, 0.056);
    for (const inset of [0.084, 0.132]) {
      const x = sx * (w / 2 - inset);
      opening(frame, outline(x, z, 0.021, 0.144, 0));
      block(g, m.graphite, 0.016, 0.029, 0.139, x, base + 0.0145, z);
    }
  }

  function insert(x: number, z: number, width: number, depth: number, cut: number, fasten = true) {
    // Matching mitres on both sides leave a fine, constant-width reveal.
    const gap = 0.016;
    opening(frame, outline(x, z, width + gap * 2, depth + gap * 2, cut + gap * (2 - Math.SQRT2)));
    const cover = outline(x, z, width, depth, cut);
    if (fasten) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const u = x + sx * (width / 2 - 0.102);
        const v = z + sz * (depth / 2 - 0.102);
        seat(cover, u, v, 0.039);
        pin(g, m.graphite, 0.036, 0.026, u, base + 0.013, v, 20);
        const head = new THREE.CylinderGeometry(0.032, 0.021, 0.013, 20);
        part(g, head, m.steel, u, top - 0.0095, v);
        pin(g, m.graphite, 0.013, 0.002, u, top - 0.002, v, 6);
      }
    }
    panel(cover);
  }

  if (id === "robot") {
    // Separate mounting plates for the shoulder and the knee vise.
    insert(-1.042, 0.244, 1.24, 1.2, 0.115);
    insert(1.11, -0.31, 1.39, 0.992, 0.101);
  } else if (id === "brain") {
    // The stage can be removed independently of the two cable glands.
    insert(0.292, 0.443, 1.57, 1.6, 0.124);
    insert(1.472, 0.733, 0.59, 0.54, 0.057, false);
  } else {
    // Four through-bolts already secure the cube's elevated fixture.
    insert(0, 0, 2.02, 2.13, 0.11, false);
  }
  panel(frame);
}
