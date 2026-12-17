import { describe, expect, it } from "vitest";
import { SlicePreparation } from "./slicePreparation";

describe("SlicePreparation", () => {
  it("keeps the displayed layout until every requested slice is ready", () => {
    const queue = new SlicePreparation([0, 4]);
    queue.request([0, 2, 4]);
    expect(queue.commit()).toBeNull();
    expect(queue.takeNext()).toBe(2);
    expect(queue.takeNext()).toBeNull();
    queue.complete(2);
    expect(queue.commit()).toEqual([0, 2, 4]);
    expect(queue.commit()).toBeNull();
  });

  it("discards obsolete slider requests and never commits a stale layout", () => {
    const queue = new SlicePreparation([0, 9]);
    queue.request([0, 3, 6, 9]);
    expect(queue.takeNext()).toBe(3);
    queue.request([5]);
    queue.complete(3);
    expect(queue.commit()).toBeNull();
    expect(queue.takeNext()).toBe(5);
    queue.complete(5);
    expect(queue.commit()).toEqual([5]);
    expect(queue.takeNext()).toBeNull();
  });

  it("reuses prepared slices when the slider returns to an earlier count", () => {
    const queue = new SlicePreparation([0, 2, 4]);
    queue.request([2]);
    expect(queue.commit()).toEqual([2]);
    queue.request([0, 2, 4]);
    expect(queue.takeNext()).toBeNull();
    expect(queue.commit()).toEqual([0, 2, 4]);
  });

  it("does not enqueue work when the requested layout has not changed", () => {
    const queue = new SlicePreparation([0, 4]);
    queue.request([0, 4]);
    expect(queue.commit()).toBeNull();
    expect(queue.takeNext()).toBeNull();
  });
});
