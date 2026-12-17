// A still of the real composed frame is enough for each dissolve. The small
// sampler is the only CPU readback, and never runs in the normal render loop.
const glyphs = " .:;=+xX8#%@";

export function density(r: number, g: number, b: number, background: ArrayLike<number>, gain = 1, mask = 1) {
  const delta = Math.max(Math.abs(r - background[0] * mask), Math.abs(g - background[1] * mask), Math.abs(b - background[2] * mask));
  const value = Math.sqrt(Math.max(0, (delta * gain - 10) / 182));
  return Math.min(glyphs.length - 1, Math.round(value * (glyphs.length - 1)));
}

export function captureCharacters(layer: HTMLCanvasElement, scene: HTMLCanvasElement | null, path: string) {
  const width = window.innerWidth, height = window.innerHeight;
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio, 2);
  const cols = Math.min(320, Math.ceil(width / 5.8));
  const rows = Math.ceil(height / (width / cols * 1.75));
  const sampler = document.createElement("canvas");
  sampler.width = cols;
  sampler.height = rows;
  const src = sampler.getContext("2d", { willReadFrequently: true });
  const out = layer.getContext("2d");
  if (!src || !out) return;
  layer.width = Math.round(width * ratio);
  layer.height = Math.round(height * ratio);
  const main = scene?.closest("main") ?? document.querySelector("main");
  // The robot's full-page snapshot can be detached from the DOM. During
  // popstate the current main element may already belong to the other page.
  const background = getComputedStyle(main ?? document.body).backgroundColor;
  src.fillStyle = path === "/robot" && scene?.style.backgroundColor ? scene.style.backgroundColor : background;
  src.fillRect(0, 0, cols, rows);
  const paper = src.getImageData(0, 0, 1, 1).data;
  if (scene && scene.width && scene.height) {
    src.imageSmoothingQuality = "high";
    src.drawImage(scene, 0, 0, cols, rows);
  }
  // Only the marked, static display headings are added to the GPU image.
  src.save();
  src.scale(cols / width, rows / height);
  src.textBaseline = "alphabetic";
  for (const heading of main?.querySelectorAll<HTMLElement>("[data-ascii-heading]") ?? []) {
    const box = heading.getBoundingClientRect();
    if (!box.width) continue;
    const css = getComputedStyle(heading);
    src.font = css.fontWeight + " " + css.fontSize + " " + css.fontFamily;
    src.fillStyle = css.color;
    src.letterSpacing = css.letterSpacing;
    const lines = heading.innerText.split("\n");
    const lineHeight = box.height / lines.length;
    const metrics = src.measureText("Hg");
    const baseline = (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    lines.forEach((line, index) => {
      src.fillText(line, box.left, box.top + lineHeight * (index + 0.5) + baseline, box.width);
    });
  }
  src.restore();

  const pixels = src.getImageData(0, 0, cols, rows).data;
  const dx = layer.width / cols, dy = layer.height / rows;
  const dark = paper[1] < 118;
  const crt = path === "/" && main?.dataset.scene === "ready";
  const gain = path === "/atlas" ? 2.25 : 1;
  out.font = "600 " + (dx * 1.68) + "px Consolas, 'Liberation Mono', monospace";
  out.textAlign = "center";
  out.textBaseline = "middle";
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = (row * cols + col) * 4;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      // Only the workbench has a CRT vignette. Boost the low-contrast
      // translucent slices while retaining the robot's fine line weights.
      const radius2 = ((col + 0.5) / cols - 0.5) ** 2 + ((row + 0.5) / rows - 0.5) ** 2;
      const level = crt
        ? density(r, g, b, paper, 1, 1.018 - 0.48 * radius2 ** 2)
        : density(r, g, b, paper, gain);
      if (!level) continue;
      out.fillStyle = dark ? "#ded7fc" : r - b > 58 ? "#ae491e" : b - r > 52 ? "#483880" : "#192331";
      out.globalAlpha = Math.min(1, 0.32 + level * 0.084);
      out.fillText(glyphs[level], (col + 0.5) * dx, (row + 0.5) * dy, dx);
    }
  }
}
