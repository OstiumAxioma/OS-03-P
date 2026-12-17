import { describe, expect, it } from "vitest";

import { floorLayout, pitch, type FloorSite } from "./floorLayout";
import { junction, railTo, type Rail } from "./layout";

const east: Rail = { ...junction, dx: 1, dz: 0, length: 24 * pitch };
const west: Rail = { ...junction, dx: -1, dz: 0, length: 18 * pitch };
const coordinates = (sites: FloorSite[]) => sites.map(({ x, z }) => [x, z]).sort();

describe("floorLayout", () => {
  it("varies the row widths while keeping placement independent of station order", () => {
    const sites = floorLayout([east, west], []);
    expect(coordinates(sites)).toEqual(coordinates(floorLayout([west, east], [])));
    const counts = new Map<number, number>();
    for (const { x, z } of sites) {
      if (z > junction.z) counts.set(x, (counts.get(x) ?? 0) + 1);
    }
    expect([...counts.values()]).toContain(1);
    expect(Math.max(...counts.values())).toBeGreaterThan(2);
  });

  it("omits tiles when a path has no usable span outside the junction", () => {
    expect(floorLayout([{ ...west, length: pitch }], [])).toEqual([]);
  });

  it("adds and removes the strips belonging to a branch", () => {
    const both = floorLayout([east, west], []);
    const remaining = floorLayout([east], []);
    expect(both.some(s => s.x < junction.x)).toBe(true);
    expect(coordinates(remaining)).toEqual(coordinates(both.filter(s => s.x > junction.x)));
    expect(floorLayout([], [])).toEqual([]);
  });

  const directions = [{ dx: 1, dz: 0 }, { dx: -1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 0, dz: -1 }] as const;
  for (const direction of directions) {
    const { dx, dz } = direction;
    it(`extends both sides towards the near edge of a station in direction (${dx}, ${dz})`, () => {
      const stand = { ...direction, w: 2, d: 3, x: junction.x + dx * 10, z: junction.z + dz * 10 };
      const path = railTo(stand);
      expect(path.length).toBeCloseTo(10 - (dx ? stand.w : stand.d) / 2);
      const along = (s: FloorSite) => dx * (s.x - junction.x) + dz * (s.z - junction.z);
      const across = (s: FloorSite) => dx * (s.z - junction.z) - dz * (s.x - junction.x);
      const short = { ...path, length: path.length / 2 };
      const sites = floorLayout([path], [stand]);
      const initial = floorLayout([short], [stand]);
      expect(initial.some(s => across(s) < 0)).toBe(true);
      expect(initial.some(s => across(s) > 0)).toBe(true);
      expect(initial.every(s => along(s) > 0 && along(s) < short.length)).toBe(true);
      for (const side of [-1, 1]) {
        expect(sites.some(s => side * across(s) > 0 && along(s) > short.length)).toBe(true);
      }
      expect(sites.every(s => along(s) + pitch / 2 <= path.length)).toBe(true);
    });
  }

  it("keeps the whole tile clear even when only its edge overlaps a stand", () => {
    const before = floorLayout([east], []);
    const site = before[Math.floor(before.length / 2)];
    const stand = { x: site.x + pitch * 0.7, z: site.z, w: pitch, d: pitch };
    const after = floorLayout([east], [stand]);
    expect(after.length).toBeGreaterThan(0);
    expect(after.length).toBeLessThan(before.length);
    expect(after.every(s => Math.abs(s.x - stand.x) >= pitch || Math.abs(s.z - stand.z) >= pitch)).toBe(true);
  });

  it("leaves room for the moving carriage on both axes at a crossing", () => {
    const cross: Rail = { x: junction.x + 12 * pitch, z: junction.z - 12 * pitch, dx: 0, dz: 1, length: 24 * pitch };
    const sites = floorLayout([east, cross], []);
    expect(sites.some(s => s.x > cross.x)).toBe(true);
    expect(sites.some(s => s.x < cross.x)).toBe(true);
    // The cover and front latch do not turn with the runner.
    expect(sites.every(s => Math.abs(s.x - cross.x) >= 0.60 + pitch / 2)).toBe(true);
    expect(sites.every(s => Math.abs(s.z - junction.z) >= 0.735 + pitch / 2)).toBe(true);
  });

  it("merges overlapping strips and links exactly the adjacent cardinal neighbours", () => {
    const overlap = { ...east, x: east.x + 2 * pitch, length: east.length - 2 * pitch };
    const sites = floorLayout([overlap, east], []);
    expect(coordinates(sites)).toEqual(coordinates(floorLayout([east], [])));
    expect(sites.some(s => s.neighbours.length > 0)).toBe(true);
    for (const s of sites) {
      const adjacent = sites.flatMap((other, i) =>
        Math.abs(Math.hypot(s.x - other.x, s.z - other.z) - pitch) < 1e-8 ? [i] : []);
      expect([...s.neighbours].sort((a, b) => a - b)).toEqual(adjacent);
    }
  });
});
