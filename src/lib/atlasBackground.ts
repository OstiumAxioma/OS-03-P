import { Color, Matrix3, Vector3 } from "three/webgpu";

// Undo Three r178's ACESFilmicToneMapping for the clear colour only. The
// exposure control should change the contents of the glass, not the page.
const toDisplay = new Matrix3().set(
  1.60475, -0.53108, -0.07367,
  -0.10208, 1.10813, -0.00605,
  -0.00327, -0.07276, 1.07602
).invert();
const toScene = new Matrix3().set(
  0.59719, 0.35458, 0.04823,
  0.076, 0.90834, 0.01566,
  0.0284, 0.13383, 0.83777
).invert();

function unmap(value: number) {
  const y = Math.max(0, Math.min(1, value));
  const a = 1 - 0.983729 * y;
  const b = 0.0245786 - 0.432951 * 0.983729 * y;
  const c = -0.000090537 - 0.238081 * y;
  return (Math.sqrt(b * b - 4 * a * c) - b) / (2 * a);
}

export function atlasBackground(css: string, exposure: number, dark: boolean) {
  const color = new Color(css);
  if (dark) color.convertLinearToSRGB().multiplyScalar(0.03).convertSRGBToLinear();
  const v = new Vector3(color.r, color.g, color.b).applyMatrix3(toDisplay);
  v.set(unmap(v.x), unmap(v.y), unmap(v.z)).applyMatrix3(toScene).multiplyScalar(0.6 / exposure);
  return color.setRGB(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z));
}
