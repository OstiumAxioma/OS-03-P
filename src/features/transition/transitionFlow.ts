const pages = ["/", "/atlas", "/robot"] as const;
export type Page = typeof pages[number];
export type Phase = "cover" | "loading" | "reveal" | "idle";
type Frame = () => HTMLCanvasElement | null;
type Options = {
  render: (phase: Phase) => void;
  paint: (source: Frame | null, path: string) => void;
  push: (path: Page) => void;
  currentPath: () => string;
  reduced: () => boolean;
};

// The page can finish before the cover (history navigation), or long after
// it (GPU initialization). Wait for both before dissolving into the new frame.
export function transitionFlow({ render, paint, push, currentPath, reduced }: Options) {
  let phase: Phase = "loading";
  let target = "";
  let started = 0;
  let source: Frame | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onCovered: (() => void) | undefined;

  function change(next: Phase) {
    clearTimeout(timer);
    phase = next;
    render(next);
    // CSS animationend normally advances the timeline. This also releases
    // the screen if a browser extension disables CSS animations entirely.
    if (next === "cover" || next === "reveal") {
      timer = setTimeout(() => finished(next), reduced() ? 180 : 1000);
    } else if (next === "loading") {
      // A failed route import or stalled GPU must not trap the page in inert.
      timer = setTimeout(() => {
        target = currentPath();
        change("idle");
      }, 30000);
    }
  }

  function revealWhenReady() {
    if (!source || phase !== "loading") return;
    clearTimeout(timer);
    const delay = reduced() ? 0 : Math.max(0, 600 - (performance.now() - started));
    timer = setTimeout(() => {
      if (!reduced()) paint(source, target);
      change("reveal");
    }, delay);
  }

  function finished(completed: Phase) {
    if (completed !== phase) return;
    if (phase === "reveal") {
      change("idle");
    } else if (phase === "cover") {
      const action = onCovered;
      onCovered = undefined;
      started = performance.now();
      change("loading");
      action?.();
      revealWhenReady();
    }
  }

  function cover(path: Page, action?: () => void) {
    if (phase !== "idle") return;
    if (!reduced()) paint(source, target);
    target = path;
    source = null;
    onCovered = action;
    change("cover");
  }

  function arrive(path: string) {
    if (target === path) return;
    const page = pages.find(candidate => candidate === path);
    if (page && phase === "idle") {
      cover(page);
      return;
    }
    onCovered = undefined;
    source = null;
    target = path;
    started = performance.now();
    change(page ? "loading" : "idle");
  }

  return {
    arrive,
    finished,
    navigate(path: Page) {
      if (path !== target) cover(path, () => push(path));
    },
    replaceStudy(update: () => void) {
      if (target !== "/atlas") return;
      if (phase === "idle") cover("/atlas", update);
      else if (phase === "cover") onCovered = update;
      else {
        source = null;
        change("loading");
        update();
      }
    },
    present(path: Page, frame: Frame) {
      // A synchronous child canvas may be ready before the layout's first
      // effect. Never let a late frame retarget an in-flight navigation.
      if (!target && currentPath() === path) arrive(path);
      if (target !== path) return;
      source = frame;
      revealWhenReady();
    },
    dispose() {
      clearTimeout(timer);
      onCovered = undefined;
      source = null;
      target = "";
      phase = "loading";
    }
  };
}
