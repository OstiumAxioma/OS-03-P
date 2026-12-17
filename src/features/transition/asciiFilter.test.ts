import { expect, it } from "vitest";
import { density } from "./asciiFilter";

it("ignores small scanline variations and retains the silhouette on dark and light paper", () => {
  for (const base of [12, 224]) {
    const direction = base < 128 ? 1 : -1;
    const pixel = (delta: number) => density(base + delta * direction, base, base, [base, base, base]);
    expect(pixel(6)).toBe(0);
    expect(pixel(60)).toBeGreaterThan(0);
    expect(pixel(200)).toBeGreaterThan(pixel(60));
  }
});
