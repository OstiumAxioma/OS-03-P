import { homeView, junction, type Footprint, type Rail } from "./layout";

export const pitch = 0.4;
const firstRow = 3;
const edgeGap = pitch / 2 + 0.22;
const clearance = pitch / 2 + 0.09;
const maxOutwardShift = 4;

export type FloorSite = { x: number; z: number; neighbours: number[] };

// Sample the inner edge of each strip in world grid coordinates. Two different
// wavelengths make the banks taper, break and resume without a random seed.
function rowCount(i: number, j: number) {
  const short = Math.sin(1.05 * i + 0.8 * j + 4.2);
  const long = Math.cos(-0.35 * i + 0.6 * j + 0.2);
  return Math.max(0, Math.round(1.4 + 1.35 * short + 0.85 * long));
}

// Keep the glass clear in the resting composition. This projection is made
// once during construction, so orbiting never rearranges the floor.
function behindPlate(i: number, j: number) {
  const c = Math.cos(homeView.azimuth), s = Math.sin(homeView.azimuth);
  const across = (i * c - j * s) * pitch;
  const behind = -(i * s + j * c) * pitch;
  return Math.abs(across) < 1.06 && behind > 0 && behind * Math.tan(homeView.elevation) < 2.68;
}

// The cover and latch stay in the same orientation when the shoe turns.
// Sweep their envelope along every route, including crossing routes.
function corridor(rail: Rail): Footprint {
  const x = rail.dx * rail.length, z = rail.dz * rail.length;
  return {
    x: rail.x + x / 2, z: rail.z + z / 2,
    w: Math.abs(x) + 2 * 0.65, d: Math.abs(z) + 2 * 0.84
  };
}

export function floorLayout(paths: readonly Rail[], stands: readonly Footprint[]): FloorSite[] {
  const blocked = [...paths.map(corridor), ...stands];
  const sites: FloorSite[] = [];
  const grid = new Map<string, number>();

  function add(i: number, j: number) {
    const key = i + "," + j;
    if (grid.has(key)) return;
    const x = junction.x + i * pitch, z = junction.z + j * pitch;
    if (behindPlate(i, j)) return;
    if (blocked.some(b => Math.abs(x - b.x) < b.w / 2 + clearance
        && Math.abs(z - b.z) < b.d / 2 + clearance)) return;
    const neighbours: number[] = [];
    for (const [u, v] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) {
      const other = grid.get(u + "," + v);
      if (other === undefined) continue;
      neighbours.push(other);
      sites[other].neighbours.push(sites.length);
    }
    grid.set(key, sites.length);
    sites.push({ x, z, neighbours });
  }

  // Sample only the strips beside the rails. A common grid merges shared
  // corners and makes the spring links independent of rail insertion order.
  for (const path of paths) {
    const i = Math.round((path.x - junction.x) / pitch);
    const j = Math.round((path.z - junction.z) / pitch);
    const end = Math.floor((path.length - edgeGap) / pitch);
    for (let along = firstRow + 1; along <= end; along++) {
      for (const side of [-1, 1]) {
        const di = -path.dz * side, dj = path.dx * side;
        const u = i + path.dx * along + di * firstRow;
        const v = j + path.dz * along + dj * firstRow;
        const count = rowCount(u, v);
        if (!count) continue;
        let offset = 0;
        while (offset < maxOutwardShift && behindPlate(u + di * offset, v + dj * offset)) offset++;
        for (let row = offset; row < offset + count; row++) add(u + di * row, v + dj * row);
      }
    }
  }
  return sites;
}
