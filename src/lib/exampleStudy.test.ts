import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { loadExampleStudy } from "./exampleStudy";
import { basePath } from "./sitePath";

const directory = "public/examples/mri/";
const manifest = readFileSync(directory + "study.json", "utf8");
const pixels = readFileSync(directory + "axial.bin");

function mockStudy(bytes: Uint8Array) {
  const root = basePath + "/examples/mri/";
  vi.stubGlobal("fetch", async (url: string) => {
    if (url === root + "study.json") return new Response(manifest);
    if (url === root + "axial.bin") return new Response(Uint8Array.from(bytes));
    throw new Error("Unexpected example asset " + url);
  });
  return loadExampleStudy(new AbortController().signal);
}

afterEach(() => { vi.unstubAllGlobals(); });

it("loads the published template in axial order with transparent background and grayscale tissue", async () => {
  const study = await mockStudy(pixels);
  expect(study.dimensions).toEqual([182, 218, 182]);
  expect(study.spacing).toEqual([1, 1, 1]);
  expect(study.slices.map(s => s.sourceIndex)).toEqual(Array.from({ length: 13 }, (_, i) => 40 + i * 8));
  expect(study.credit.licenseUrl).toBe(basePath + "/examples/mri/NOTICE.txt");
  for (const slice of study.slices) {
    const rgba = Buffer.from(slice.diffuseBase64, "base64");
    expect(rgba.length).toBe(slice.width * slice.height * 4);
    expect([...rgba.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
    const offset = rgba.findIndex((v, i) => i % 4 === 0 && v > 40 && v < 230);
    expect(offset).toBeGreaterThan(0);
    const gray = rgba[offset];
    expect([...rgba.subarray(offset, offset + 4)]).toEqual([gray, gray, gray, 255]);
  }
});

it("rejects a truncated sample before preparing any textures", async () => {
  await expect(mockStudy(pixels.subarray(0, -1))).rejects.toThrow("Invalid MR slice length");
});
