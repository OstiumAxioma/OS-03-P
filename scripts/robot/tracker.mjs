// Optical tracker in mm. The flange, telescopic mast and top mount carry a
// single camera housing. Both optical windows are flush with its front face.
export function tracker(T, group, G) {
  const x = 338, y = -139, z = 664;
  const style = (name) => ({ name: "tracker." + name, group, tone: "mid" });
  const column = (name, w, d, z0, z1) => T.prism({
    ...style(name), z: z0, h: z1 - z0,
    plan: { x: x - w / 2, y: y - d / 2, w, d, r: 1.5 }, steps: 2,
  });

  T.round({
    ...style("flange"), F: G.frameAlong([x, y, 0], [0, 0, 1]),
    s0: 0, s1: 10, r: 48,
  });
  column("mast", 32, 30, 10, 364);
  column("clamp", 36, 34, 364, 380);
  column("slider", 23, 23, 380, 615);
  column("mount", 46, 36, 615, z - 33);

  const beam = column("beam", 330, 48, z - 33, z + 33);
  T.plane({
    part: beam, o: [x, y + 24, z], u: [1, 0, 0], v: [0, 0, -1],
    svg: '<g fill="var(--anatomy-dot)"><circle cx="-117" r="18"/><circle cx="117" r="18"/></g>',
  });
}
