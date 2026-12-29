import { mapNormalizedToTissue } from "./medicalVolume";
import { basePath } from "./sitePath";
import type { StudyKind, StudyPayload } from "./studyTypes";

export type ExampleCredit = {
  title: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
};

type ExampleManifest = ExampleCredit & Pick<StudyPayload, "dimensions" | "spacing"> & {
  sourceIndices: number[];
  sourceType: StudyKind;
  data: string;
};

function encodeTexture(bytes: Uint8Array): string {
  let binary = "";
  // Limit argument counts even for the four-channel diffuse texture.
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

export async function loadExampleStudy(signal: AbortSignal): Promise<StudyPayload & { credit: ExampleCredit }> {
  const root = `${basePath}/examples/mri/`;
  const manifest = await fetch(root + "study.json", { signal });
  if (!manifest.ok) throw new Error(`MR metadata unavailable (${manifest.status})`);
  const { dimensions, spacing, sourceIndices, data, title, sourceUrl, license, licenseUrl, sourceType }: ExampleManifest = await manifest.json();
  const [width, height, totalSlices] = dimensions;
  if (data !== "axial.bin" || dimensions.length !== 3 || spacing.length !== 3 ||
      dimensions.some(n => !Number.isSafeInteger(n) || n <= 0) ||
      spacing.some(n => !Number.isFinite(n) || n <= 0) || !sourceIndices.length ||
      sourceIndices.some((i, k) => !Number.isSafeInteger(i) || i < 0 || i >= totalSlices || (k > 0 && i <= sourceIndices[k - 1])) ||
      sourceType !== "nifti" || !sourceUrl?.startsWith("https://github.com/neurodata/neuroparc/") ||
      licenseUrl !== "NOTICE.txt") {
    throw new Error("Invalid MR example metadata");
  }
  const response = await fetch(root + data, { signal });
  if (!response.ok) throw new Error(`MR slices unavailable (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const planeSize = width * height;
  if (bytes.length !== planeSize * sourceIndices.length) throw new Error("Invalid MR slice length");

  // The file already follows the viewer's bottom-up texture convention.
  // The published 8-bit samples are already normalized to a common window.
  const tissue = Array.from({ length: 256 }, (_, value) => mapNormalizedToTissue(value / 255));
  const diffuse = new Uint8Array(planeSize * 4);
  const thickness = new Uint8Array(planeSize);
  const roughness = new Uint8Array(planeSize);
  const slices = sourceIndices.map((sourceIndex, slice) => {
    const offset = slice * planeSize;
    for (let i = 0; i < planeSize; i++) {
      const sample = tissue[bytes[offset + i]];
      diffuse.set(sample.color, 4 * i);
      diffuse[4 * i + 3] = sample.alpha;
      roughness[i] = sample.roughness;
      thickness[i] = sample.thickness;
    }
    return {
      sourceIndex, width, height,
      roughnessBase64: encodeTexture(roughness),
      diffuseBase64: encodeTexture(diffuse),
      thicknessBase64: encodeTexture(thickness)
    };
  });
  return {
    sourceType,
    modality: "MR",
    intensityMapping: "normalized",
    dimensions, spacing, totalSlices, slices,
    credit: { title, sourceUrl, license, licenseUrl: root + licenseUrl }
  };
}
