export const junction = { x: 0, z: 1.75 };
export const homeView = { azimuth: 0.505, elevation: 0.527 };
export const curvature = 0.041;
export const top = 0.44;
export const stations = {
  robot: { x: -5.24, z: junction.z, w: 3.9, d: 2.65, dx: -1, dz: 0, number: "01", name: "Knee Robotics" },
  brain: { x: junction.x, z: -5.55, w: 4.05, d: 2.9, dx: 0, dz: -1, number: "02", name: "Fiber Atlas" },
  cube: { x: 5.45, z: junction.z, w: 2.65, d: 2.45, dx: 1, dz: 0, number: "03", name: "SDF Geometry" }
} as const;

export type Station = keyof typeof stations;
export const ids = Object.keys(stations) as Station[];

export type Footprint = { x: number; z: number; w: number; d: number };
type Axis = { dx: 1 | -1; dz: 0 } | { dx: 0; dz: 1 | -1 };
export type Rail = Axis & { x: number; z: number; length: number };

// Full path from the switch centre to the edge of the receiving station.
export function railTo(s: Footprint & Axis): Rail {
  const { dx, dz } = s;
  const length = (s.x - junction.x) * dx + (s.z - junction.z) * dz - (dx ? s.w : s.d) / 2;
  return { ...junction, dx, dz, length } as Rail;
}

const byStation = Object.fromEntries(ids.map(id => [id, railTo(stations[id])])) as Record<Station, Rail>;
export const rails = Object.values(byStation);

export function travel(id: Station) {
  return Math.max(0, byStation[id].length - 0.77);
}

export type Navigation = {
  go: (station: Station | null) => void;
  capture: () => HTMLCanvasElement;
  dispose: () => void;
};
export type Events = {
  onAtlas: () => void;
  onFocus: (station: Station | null) => void;
  onHover: (station: Station | "cart" | null) => void;
  onDrag: (moving: boolean) => void;
};
