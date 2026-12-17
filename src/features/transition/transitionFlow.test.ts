import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { transitionFlow } from "./transitionFlow";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function setup(reduced = false) {
  const render = vi.fn(), paint = vi.fn(), push = vi.fn();
  const flow = transitionFlow({ render, paint, push, currentPath: () => "/", reduced: () => reduced });
  flow.arrive("/");
  flow.present("/", () => null);
  vi.advanceTimersByTime(610);
  flow.finished("reveal");
  expect(render).toHaveBeenLastCalledWith("idle");
  paint.mockClear();
  return { flow, render, paint, push };
}

it("covers before navigation and ignores repeat input and late frames from the previous page", () => {
  const { flow, paint, render, push } = setup();
  flow.navigate("/atlas");
  flow.navigate("/atlas");
  expect(render).toHaveBeenLastCalledWith("cover");
  expect(paint).toHaveBeenCalledTimes(1);
  expect(push).not.toHaveBeenCalled();
  flow.finished("cover");
  flow.arrive("/atlas");
  flow.present("/", () => null);
  vi.advanceTimersByTime(2000);
  expect(push).toHaveBeenCalledExactlyOnceWith("/atlas");
  expect(render).toHaveBeenLastCalledWith("loading");
  const ready = () => null;
  flow.present("/atlas", ready);
  vi.advanceTimersByTime(610);
  expect(paint).toHaveBeenLastCalledWith(ready);
  expect(render).toHaveBeenLastCalledWith("reveal");
  flow.finished("reveal");
  expect(render).toHaveBeenLastCalledWith("idle");
});

it("keeps a fast history frame, without pushing an extra route", () => {
  const { flow, render, push } = setup();
  flow.arrive("/atlas");
  flow.present("/atlas", () => null);
  expect(render).toHaveBeenLastCalledWith("cover");
  flow.finished("cover");
  vi.advanceTimersByTime(610);
  expect(render).toHaveBeenLastCalledWith("reveal");
  expect(push).not.toHaveBeenCalled();
});

it("does not reveal a stale frame after an interrupted route change", () => {
  const { flow, render, push } = setup();
  flow.navigate("/atlas");
  flow.arrive("/");
  flow.finished("cover");
  flow.present("/atlas", () => null);
  vi.advanceTimersByTime(2000);
  expect(push).not.toHaveBeenCalled();
  expect(render).toHaveBeenLastCalledWith("loading");
  flow.dispose();
  expect(vi.getTimerCount()).toBe(0);
});

it("covers study replacement and waits for the rebuilt renderer, including the error UI", () => {
  const { flow, render } = setup();
  flow.arrive("/atlas");
  flow.finished("cover");
  flow.present("/atlas", () => null);
  vi.advanceTimersByTime(610);
  flow.finished("reveal");
  const update = vi.fn();
  flow.replaceStudy(update);
  expect(update).not.toHaveBeenCalled();
  flow.finished("cover");
  expect(update).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1200);
  expect(render).toHaveBeenLastCalledWith("loading");
  flow.present("/atlas", () => null);
  vi.advanceTimersByTime(610);
  expect(render).toHaveBeenLastCalledWith("reveal");
});

it("skips frame reads under reduced motion and unlocks even on a stalled renderer", () => {
  const { flow, paint, render } = setup(true);
  flow.navigate("/atlas");
  vi.advanceTimersByTime(31000);
  expect(paint).not.toHaveBeenCalled();
  expect(render).toHaveBeenLastCalledWith("idle");
  flow.navigate("/atlas");
  expect(render).toHaveBeenLastCalledWith("cover");
});
