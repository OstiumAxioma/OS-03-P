import * as THREE from "three/webgpu";
import { color, float, reflectVector, smoothstep, vec3 } from "three/tsl";
import { finishes } from "./finishes";

// The optical path and tint vary with the casting. The same mould texture and
// back-scattering response are used on the plate, sensor windows and specimen.
function casting(tint: number, transmission: number, thickness: number, alpha = 1) {
  const transparent = transmission > 0 || alpha < 1;
  const m = new THREE.MeshSSSNodeMaterial({
    color: tint, roughness: 0.445, metalness: 0, ior: 1.46, clearcoat: 0,
    transparent, opacity: alpha, depthWrite: !transparent, transmission, thickness
  });
  m.thicknessColorNode = color(tint);
  m.thicknessPowerNode = float(2.2);
  m.thicknessScaleNode = float(0.62);
  m.thicknessAttenuationNode = float(0.21);
  m.thicknessDistortionNode = float(0.35);
  m.thicknessAmbientNode = float(0.012);
  return m;
}

export function createMaterials() {
  const surface = finishes();
  const finish = (color: number, metalness: number, roughness: number, vertexColors = false) =>
    new THREE.MeshStandardNodeMaterial({ color, metalness, roughness, vertexColors });
  // Two narrow softboxes over the anodised parts. The bands follow reflected
  // light directions, so they sweep across the metal as the camera orbits.
  const copper = surface(finish(0xff790f, 0.92, 0.2), "brushed", 0.17, 0.088, 0.018);
  const v = reflectVector.y.add(reflectVector.x.mul(0.14));
  const lobe = (center: number, edge: number) =>
    smoothstep(edge * 0.23, edge, v.sub(center).abs()).oneMinus();
  const reflection = lobe(0.48, 0.27).mul(4.9).add(lobe(-0.19, 0.13).mul(2.5))
    .add(lobe(0.99, 0.3).mul(1.4)).add(lobe(-0.97, 0.26).mul(0.8));
  copper.envNode = vec3(reflection.add(0.49)).mul(vec3(1, 0.85, 0.79));
  return {
    copper,
    bronze: finish(0xc04d18, 0.75, 0.36),
    ivory: surface(finish(0xf4f8fa, 0.06, 0.41), "cast", 0.06, 0.14, 0.047),
    silver: surface(finish(0xdde4e8, 0.84, 0.322), "brushed", 0.29, 0.162, 0.041),
    deck: surface(finish(0xd0d8de, 0.49, 0.42), "brushed", 0.34, 0.118, 0.035),
    billet: surface(finish(0xecf2f5, 0.91, 0.23, true), "bored", 0.41, 0.24, 0.044),
    steel: surface(finish(0xcfd7de, 0.95, 0.175), "brushed", 0.16, 0.116, 0.023),
    cast: surface(finish(0xb6bec4, 0.61, 0.43), "cast", 0.27, 0.22, 0.125),
    chassis: surface(finish(0x737f89, 0.36, 0.41), "cast", 0.17, 0.13, 0.065),
    graphite: surface(finish(0x39444c, 0.53, 0.36), "cast", 0.12, 0.125, 0.073),
    black: surface(finish(0x1c252c, 0.06, 0.59), "cast", 0.16, 0.13, 0.073),
    orange: finish(0xf56a08, 0.06, 0.42),
    braid: surface(finish(0xef740a, 0, 0.52), "woven", 0.67, 0.31, 0.32),
    resin: surface(casting(0xd2e0e6, 0.72, 0.094, 0.88), "cast", 0.07, 0.11, 0.043),
    specimen: surface(casting(0x9aabb4, 0, 0.23, 0.8), "cast", 0.056, 0.095, 0.035),
    bone: surface(casting(0xf6f6f4, 0, 0.2), "cast", 0.18, 0.12, 0.084),
    light: new THREE.MeshStandardNodeMaterial({ color: 0xffb38a, emissive: 0xff6426, emissiveIntensity: 1.65 })
  };
}

export type Materials = ReturnType<typeof createMaterials>;
