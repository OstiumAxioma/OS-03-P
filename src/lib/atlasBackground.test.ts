import { expect, it } from "vitest";
import { Color, Matrix3, Vector3 } from "three/webgpu";
import { atlasBackground } from "./atlasBackground";

// Forward evaluation of Three's ACES fit, applied to the background only.
function display(color: Color, exposure: number) {
  const v = new Vector3(color.r, color.g, color.b).multiplyScalar(exposure / 0.6);
  v.applyMatrix3(new Matrix3().set(
    0.59719, 0.35458, 0.04823,
    0.076, 0.90834, 0.01566,
    0.0284, 0.13383, 0.83777
  ));
  function fit(x: number) {
    return (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * (x + 0.432951)) + 0.238081);
  }
  v.set(fit(v.x), fit(v.y), fit(v.z)).applyMatrix3(new Matrix3().set(
    1.60475, -0.53108, -0.07367,
    -0.10208, 1.10813, -0.00605,
    -0.00327, -0.07276, 1.07602
  ));
  return new Color(v.x, v.y, v.z).getHexString();
}

it.each([0.55, 1.05, 1.65])("keeps display colour fixed at exposure %f", exposure => {
  for (const hex of ["dce2e5", "edd6bc", "7f8ea0"]) {
    expect(display(atlasBackground("#" + hex, exposure, false), exposure)).toBe(hex);
  }
  expect(display(atlasBackground("#dce2e5", exposure, true), exposure)).toBe("070707");
});
