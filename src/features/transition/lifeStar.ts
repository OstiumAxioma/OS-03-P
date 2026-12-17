// Lifefetch's terminal geometry. Each character occupies a 1:2 cell.
const COLS = 50, ROWS = 25;
const LENGTH = 1.08, HALF_WIDTH = 0.235, DEPTH = 0.26;
const CAMERA = 4.8, SCALE = Math.min(ROWS * 0.355, COLS * 0.177);
const STAR = "✷";

type Cell = Readonly<{ glyph: string; background: string; foreground: string }>;
const cell = (glyph: string, background: string, foreground: string): Cell =>
  ({ glyph, background, foreground });

// Allocate the finite terminal palette once, including the five side bands
// at all three lighting levels. Empty cells have no background at all.
const face = ["#f2e5ff", "#dec9fa", "#b295e3"].map(fg => ({
  plus: cell("+", "#412ca1", fg), cross: cell("x", "#412ca1", fg)
}));
const stars = [
  cell(STAR, "#261a58", "#7452a1"), cell(STAR, "#33226f", "#8965b3"),
  cell(STAR, "#422b84", "#a17eca"), cell(STAR, "#533799", "#b998dc"),
  cell(STAR, "#6649ae", "#d0b3ec")
];
const eights = [
  cell("8", "#2b2069", "#7d6db2"), cell("8", "#313e84", "#a197cd"),
  cell("8", "#2a6d99", "#c7c6e1"), cell("8", "#309ab3", "#e4e6f2"),
  cell("8", "#4cbecc", "#f5f6f9")
];
const sides = [
  [40, 29, 99], [50, 51, 131], [35, 103, 161], [35, 151, 191], [66, 186, 208]
].map(base => [0.66, 0.84, 1].map(factor =>
  cell("|", "#" + base.map(c => Math.round(c * factor).toString(16).padStart(2, "0")).join(""), "#0f173c")
));

const axes = Array.from({ length: 6 }, (_, i) => {
  const angle = Math.PI / 2 + i * Math.PI / 3;
  return { angle, u: Math.cos(angle), v: Math.sin(angle) };
});
const delta = Math.atan2(HALF_WIDTH, LENGTH);
const radius = Math.hypot(LENGTH, HALF_WIDTH);
const point = (angle: number, r: number) => ({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
const perimeter = axes.flatMap(({ angle }) => [
  point(angle - delta, radius), point(angle + delta, radius), point(angle + Math.PI / 6, 2 * HALF_WIDTH)
]);
const edges = perimeter.map(({ x, y }, i) => {
  const end = perimeter[(i + 1) % perimeter.length];
  const dx = end.x - x, dy = end.y - y;
  const length = Math.hypot(dx, dy);
  return { x, y, dx, dy, length2: length * length, nx: dy / length, ny: -dx / length };
});
type Edge = typeof edges[number];

function inside(x: number, y: number) {
  for (const { u, v } of axes) {
    const along = x * u + y * v;
    if (along >= 0 && along <= LENGTH && Math.abs(-x * v + y * u) <= HALF_WIDTH) return true;
  }
  return false;
}

function light(nx: number, ny: number, nz: number, c: number, s: number) {
  const dot = (nx * c + nz * s) * -0.5 + ny * 0.55 + (-nx * s + nz * c) * 0.67;
  return Math.max(0, Math.min(1, 0.25 + 0.75 * dot));
}

function rim(edge: Edge, y: number, glow: number) {
  const upper = Math.abs(edge.dy) < 0.001 ? edge.ny > 0 : y > edge.y + edge.dy * 0.5;
  const level = Math.floor(5 * (0.72 * glow + 0.16 + 0.12 * y / LENGTH));
  return (upper ? stars : eights)[Math.min(4, Math.max(0, level))];
}

function faceCell(x: number, y: number, z: number, c: number, s: number) {
  let closest = edges[0], best = Infinity;
  for (const edge of edges) {
    const u = x - edge.x, v = y - edge.y;
    const t = Math.max(0, Math.min(1, (u * edge.dx + v * edge.dy) / edge.length2));
    const a = u - t * edge.dx, b = v - t * edge.dy;
    const distance2 = a * a + b * b;
    if (distance2 < best) {
      closest = edge;
      best = distance2;
    }
  }
  const nz = z > 0 ? 1 : -1;
  if (best < 0.055 ** 2) {
    return rim(closest, y, light(closest.nx * 0.707, closest.ny * 0.707, nz * 0.707, c, s));
  }
  const glow = light(0, 0, nz, c, s);
  const ink = face[glow > 0.7 ? 0 : glow > 0.4 ? 1 : 2];
  return best < 0.095 ** 2 || glow < 0.38 ? ink.cross : ink.plus;
}

// Intersect both caps and all 18 walls. The nearest positive hit also
// resolves the occlusion at each concave junction between arms.
function trace(ox: number, oz: number, dx: number, dy: number, dz: number, c: number, s: number) {
  let nearest = Infinity, z = 0;
  let wall: Edge | undefined;
  if (Math.abs(dz) > 1e-9) {
    for (let cap = -DEPTH; cap <= DEPTH; cap += 2 * DEPTH) {
      const t = (cap - oz) / dz;
      if (t > 0 && t < nearest && inside(ox + t * dx, t * dy)) {
        nearest = t;
        z = cap;
      }
    }
  }
  for (const edge of edges) {
    const cross = dx * edge.dy - dy * edge.dx;
    if (Math.abs(cross) < 1e-9) continue;
    const t = ((edge.x - ox) * edge.dy - edge.y * edge.dx) / cross;
    if (t <= 0 || t >= nearest) continue;
    const depth = oz + t * dz;
    if (Math.abs(depth) > DEPTH) continue;
    const u = ((edge.x - ox) * dy - edge.y * dx) / cross;
    if (u < 0 || u > 1) continue;
    nearest = t;
    z = depth;
    wall = edge;
  }
  if (nearest === Infinity) return null;
  const y = nearest * dy;
  if (!wall) return faceCell(ox + nearest * dx, y, z, c, s);
  const glow = light(wall.nx, wall.ny, 0, c, s);
  const depth = ((c >= 0 ? z : -z) + DEPTH) / (2 * DEPTH);
  if (depth > 0.91) return rim(wall, y, glow);
  return sides[Math.min(4, Math.floor(5 * depth))][Math.min(2, Math.floor(3 * glow))];
}

/** Row-major terminal cells. The projection does not depend on a DOM or clock. */
export function projectLifeStar(elapsedSeconds: number): readonly (Cell | null)[] {
  const angle = 0.5 + 0.75 * elapsedSeconds;
  const c = Math.cos(angle), s = Math.sin(angle);
  const ox = -s * CAMERA, oz = c * CAMERA;
  const cells = new Array<Cell | null>(COLS * ROWS);
  for (let col = 0; col < COLS; col++) {
    const x = (col - COLS / 2) / (SCALE * 2);
    const dx = c * x - ox, dz = s * x - oz;
    for (let row = 0; row < ROWS; row++) {
      const y = ((ROWS - 1) / 2 - row) / SCALE;
      cells[row * COLS + col] = trace(ox, oz, dx, y, dz, c, s);
    }
  }
  return cells;
}

export function drawLifeStar(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, elapsedSeconds: number): void {
  const { width, height } = ctx.canvas;
  if (!width || !height) return;
  const cells = projectLifeStar(elapsedSeconds);
  const unit = Math.min(width / COLS, height / (2 * ROWS));
  const left = width / 2 - (COLS + 1) * unit / 2;
  const top = height / 2 - ROWS * unit;
  ctx.save();
  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  // Join adjacent backgrounds and snap their shared edges to physical pixels.
  for (let row = 0; row < ROWS; row++) {
    const y = Math.round(top + row * 2 * unit);
    const h = Math.round(top + (row + 1) * 2 * unit) - y;
    for (let col = 0; col < COLS;) {
      const bg = cells[row * COLS + col]?.background;
      const x = Math.round(left + col * unit);
      do { col++; } while (col < COLS && cells[row * COLS + col]?.background === bg);
      if (!bg) continue;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, Math.round(left + col * unit) - x, h);
    }
  }
  // Match preview.py's 18 px text and 14 px symbol in a 10 × 20 cell.
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const symbol of [false, true]) {
    ctx.font = symbol
      ? `${1.4 * unit}px "Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", sans-serif`
      : `${1.8 * unit}px Consolas, "Cascadia Mono", Menlo, monospace`;
    for (let i = 0; i < cells.length; i++) {
      const ink = cells[i];
      if (!ink || (ink.glyph === STAR) !== symbol) continue;
      const x = left + (i % COLS + 0.5) * unit;
      const y = top + (Math.floor(i / COLS) * 2 + 1) * unit;
      ctx.fillStyle = ink.foreground;
      ctx.fillText(ink.glyph, x, y, unit);
    }
  }
  ctx.restore();
}

export function spinLifeStar(canvas: HTMLCanvasElement | OffscreenCanvas, still: boolean) {
  // Worker RAF can wait for the main window's frame during a shader build.
  // A separate clock and low-latency canvas keep this tiny display independent.
  const ctx = canvas.getContext("2d", { desynchronized: true });
  if (!ctx) throw new Error("A 2D canvas is required for Lifefetch.");
  const start = performance.now();
  drawLifeStar(ctx, 0);
  if (still) return () => {};
  const timer = setInterval(() => drawLifeStar(ctx, (performance.now() - start) / 1000), 1000 / 30);
  return () => clearInterval(timer);
}
