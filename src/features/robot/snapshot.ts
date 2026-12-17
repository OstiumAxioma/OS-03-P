import { ISO_CSS } from "./anatomy/iso-kit.mjs";
import { TURN_CSS } from "./anatomy/turn.mjs";

const ns = "http://www.w3.org/2000/svg";

/** Capture the local anatomy drawing in CSS pixels for the ASCII sampler. */
export async function sceneSnapshot(svg: SVGSVGElement): Promise<HTMLCanvasElement | null> {
  let url: string | undefined;
  try {
    const width = window.innerWidth, height = window.innerHeight;
    const paper = getComputedStyle(svg.closest("main") ?? document.body).backgroundColor;
    const rect = svg.getBoundingClientRect();
    const clip = svg.closest("[data-viewport]")?.getBoundingClientRect() ?? rect;
    if (!width || !height || !rect.width || !rect.height || !clip.width || !clip.height) return null;

    // Only the app's self-contained geometry belongs in the image.
    if (svg.querySelector("script, style, foreignObject, image, feImage, iframe, object, embed")) return null;
    const frame = document.createElementNS(ns, "svg");
    frame.setAttribute("width", String(width));
    frame.setAttribute("height", String(height));
    frame.setAttribute("class", "iso");
    frame.setAttribute("data-theme", "light");
    const style = document.createElementNS(ns, "style");
    style.textContent = ISO_CSS + "\n" + TURN_CSS + "\n*{animation:none!important;transition:none!important}";

    // Bake the exact screen transform into a group. Chromium sizes a nested
    // SVG image differently from the inline, aspect-fitted original.
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const drawing = document.createElementNS(ns, "g");
    drawing.setAttribute("class", "iso-svg iso-live");
    const { a, b, c, d, e, f } = matrix;
    drawing.setAttribute("transform", `matrix(${a} ${b} ${c} ${d} ${e} ${f})`);
    for (const child of svg.children) drawing.append(child.cloneNode(true));
    frame.append(style, drawing);

    const source = new XMLSerializer().serializeToString(frame);
    // A local gradient or filter may be serialized as url(#id) or url("#id").
    if (/\s(?:on\w+|src)\s*=|\bhref\s*=\s*"(?!#)|\burl\((?!\s*(?:&quot;|["'])?#)|@import/i.test(source)) return null;
    url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    canvas.style.backgroundColor = paper;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, width, height);
    ctx.beginPath();
    ctx.rect(clip.left, clip.top, clip.width, clip.height);
    ctx.clip();
    ctx.drawImage(image, 0, 0, width, height);
    return canvas;
  } catch {
    return null;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
