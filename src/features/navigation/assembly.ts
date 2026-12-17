import * as THREE from "three/webgpu";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

// The bevel normals in r178 are computed against a unit box. Feeding the
// aspect ratio of a thin plate into that calculation buckles the flat faces.
// Move the eight fillets out to their final corners without scaling the normals.
const fillet = new RoundedBoxGeometry(1, 1, 1, 1, 0.2);
function housing(w: number, h: number, d: number, radius: number) {
  const g = new THREE.BufferGeometry().copy(fillet);
  const { position: p, normal: n } = g.attributes;
  const r = Math.min(0.012, radius * 0.36, w / 4, h / 4, d / 4);
  const a = w / 2 - r, b = h / 2 - r, c = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i,
      Math.sign(p.getX(i)) * a + n.getX(i) * r,
      Math.sign(p.getY(i)) * b + n.getY(i) * r,
      Math.sign(p.getZ(i)) * c + n.getZ(i) * r);
  }
  g.computeVertexNormals(); // Faceted edge breaks on the milled covers.
  return g;
}

export function block(p: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0) {
  return part(p, r ? housing(w, h, d, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z);
}

export function pin(p: THREE.Object3D, m: THREE.Material, r: number, h: number, x: number, y: number, z: number, sides = 24) {
  return part(p, new THREE.CylinderGeometry(r, r, h, sides), m, x, y, z);
}

// A marked hinge starts a new rigid body. Never bake a hinge into its parent.
export function batch(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, THREE.Mesh[]>();
  function collect(parent: THREE.Object3D) {
    for (const child of [...parent.children]) {
      if (child.userData.dynamic) {
        batch(child);
        continue;
      }
      if (child instanceof THREE.Mesh && !Array.isArray(child.material)
          && !child.material.transparent && !(child instanceof THREE.InstancedMesh) && !(child instanceof THREE.SkinnedMesh)
          && child.geometry.hasAttribute("normal") && !child.geometry.hasAttribute("color")
          && child.visible && !child.children.length) {
        const parts = buckets.get(child.material) ?? [];
        parts.push(child);
        buckets.set(child.material, parts);
      } else collect(child);
    }
  }
  collect(root);
  for (const [material, parts] of buckets) {
    if (parts.length < 2) continue;
    const geometries = parts.map(mesh => {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== "position" && attr !== "normal" && attr !== "uv") g.deleteAttribute(attr);
      }
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
    });
    const merged = mergeGeometries(geometries);
    geometries.forEach(g => g.dispose());
    if (!merged) continue;
    for (const mesh of parts) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    root.add(new THREE.Mesh(merged, material));
  }
}

export function disposeTree(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  const textures = new Set<THREE.Texture>();
  root.traverse(node => {
    if (node instanceof THREE.Light) node.dispose();
    if (node instanceof THREE.InstancedMesh) node.dispose();
    if (!(node instanceof THREE.Mesh || node instanceof THREE.Line || node instanceof THREE.Points || node instanceof THREE.Sprite)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if (v instanceof THREE.Texture) textures.add(v);
    m.dispose();
  }
  geometries.forEach(g => g.dispose());
  textures.forEach(t => t.dispose());
}
