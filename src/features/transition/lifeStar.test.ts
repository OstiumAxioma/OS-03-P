import { describe, expect, it, vi } from "vitest";
import { drawLifeStar, projectLifeStar } from "./lifeStar";

const atAngle = (angle: number) => projectLifeStar((angle - 0.5) / 0.75);
const index = (column: number, row: number) => row * 50 + column;

describe("Lifefetch Star of Life", () => {
  it("starts at half a radian with the original lit face and a clear margin", () => {
    const frame = projectLifeStar(0);
    expect(frame).toHaveLength(50 * 25);
    expect(frame[index(25, 12)]).toEqual({ glyph: "+", background: "#412ca1", foreground: "#dec9fa" });
    expect(new Set(frame.map(c => c?.glyph))).toEqual(new Set([undefined, "+", "x", "|", "✷", "8"]));
    expect(frame.slice(0, 50).every(c => c === null)).toBe(true);
    expect(frame.slice(-50).every(c => c === null)).toBe(true);
  });

  it("keeps upper and lower bevels distinct after the first rotation", () => {
    const front = atAngle(2 * Math.PI);
    expect(front[index(25, 2)]).toEqual({ glyph: "✷", background: "#6649ae", foreground: "#d0b3ec" });
    expect(front[index(25, 22)]).toEqual({ glyph: "8", background: "#313e84", foreground: "#a197cd" });
    expect(front[index(25, 12)]?.foreground).toBe("#f2e5ff");
    expect(atAngle(0.83)[index(25, 12)]?.glyph).toBe("x");
  });

  it("shows all five consecutive depth bands across a single side wall", () => {
    const side = atAngle(Math.PI / 2 - 0.001);
    // At 50 × 25 the original ray caster hits columns 20–21, 22–23,
    // 24–26, 27–28 and 29 respectively on this wall.
    const stripe = [21, 23, 25, 27, 29].map(col => side[index(col, 6)]);
    expect(stripe.map(c => c?.glyph).join("")).toBe("|||||");
    expect(stripe.map(c => c?.background)).toEqual(["#281d63", "#323383", "#2367a1", "#2397bf", "#42bad0"]);
  });

  it("clears the previous frame and paints only the centered glyphs on a wide canvas", () => {
    const ctx = {
      canvas: { width: 1000, height: 500 },
      save: vi.fn(), restore: vi.fn(), resetTransform: vi.fn(),
      clearRect: vi.fn(), fillRect: vi.fn(), fillText: vi.fn()
    };
    drawLifeStar(ctx as unknown as CanvasRenderingContext2D, 0);
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 1000, 500);
    expect(ctx.fillText).toHaveBeenCalledWith("+", 500, 250, 10);
    expect(ctx.fillText).toHaveBeenCalledTimes(projectLifeStar(0).filter(Boolean).length);
    expect(ctx.fillRect.mock.calls.every(([x, y, w, h]) =>
      x >= 250 && x + w <= 750 && y > 0 && y + h < 500
    )).toBe(true);
    expect(ctx.restore).toHaveBeenCalledOnce();
  });
});
