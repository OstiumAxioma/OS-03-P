import { spinLifeStar } from "./lifeStar";

// The main thread can be busy compiling the 3D shaders for several seconds.
// Draw directly into the visible canvas, without waiting for frame messages.
let target: OffscreenCanvas;
self.onmessage = ({ data }: MessageEvent<{ canvas?: OffscreenCanvas; size: number }>) => {
  if (data.canvas) target = data.canvas;
  target.width = target.height = data.size;
  if (data.canvas) spinLifeStar(target, false);
};
