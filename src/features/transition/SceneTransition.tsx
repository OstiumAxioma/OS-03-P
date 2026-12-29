"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { scenePath } from "@/lib/sitePath";
import { captureCharacters } from "./asciiFilter";
import { spinLifeStar } from "./lifeStar";
import { transitionFlow, type Phase } from "./transitionFlow";
import css from "./SceneTransition.module.css";

type Transition = Pick<ReturnType<typeof transitionFlow>, "navigate" | "present" | "replaceStudy">;
const Context = createContext<Transition | null>(null);

export function useSceneTransition() {
  const transition = useContext(Context);
  if (!transition) throw new Error("SceneTransition must wrap the scene.");
  return transition;
}

function LifeStar() {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = host.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const size = () => Math.ceil(root.clientWidth * Math.min(2, devicePixelRatio));
    let worker: Worker | undefined;
    let stop: (() => void) | undefined;
    function clear() {
      if (worker) {
        worker.onerror = null;
        worker.terminate();
        worker = undefined;
      }
      stop?.();
      stop = undefined;
    }
    function mount(allowWorker: boolean) {
      clear();
      // A transferred canvas cannot be reused after a Strict Mode remount.
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size();
      root.replaceChildren(canvas);
      if (allowWorker && !reduced.matches && "transferControlToOffscreen" in canvas && typeof Worker !== "undefined") {
        try {
          worker = new Worker(new URL("./lifeStar.worker.ts", import.meta.url), { type: "module" });
          worker.onerror = () => mount(false);
          const screen = canvas.transferControlToOffscreen();
          worker.postMessage({ canvas: screen, size: size() }, [screen]);
          return;
        } catch {
          mount(false);
          return;
        }
      }
      stop = spinLifeStar(canvas, reduced.matches);
    }
    function resize() {
      if (worker) worker.postMessage({ size: size() });
      else mount(false);
    }
    const restart = () => mount(true);
    restart();
    window.addEventListener("resize", resize);
    reduced.addEventListener("change", restart);
    return () => {
      clear();
      window.removeEventListener("resize", resize);
      reduced.removeEventListener("change", restart);
    };
  }, []);
  return <div className={css.star} ref={host} aria-hidden="true" />;
}

// One persistent cover spans the scene routes. Only the renderer that owns
// the destination can reveal it, after an actual frame (or its error UI).
export default function SceneTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = scenePath(usePathname());
  const layer = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const transition = useMemo(() => transitionFlow({
    reduced: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    currentPath: () => scenePath(location.pathname),
    push: path => router.push(path),
    render: next => {
      if (next === "idle" && layer.current) layer.current.width = 0;
      setPhase(next);
    },
    paint(source, path) {
      const canvas = layer.current;
      if (!canvas) return;
      try {
        captureCharacters(canvas, source?.() ?? null, path);
      } catch (error) {
        // Canvas readback may be blocked by the browser's privacy settings.
        canvas.width = 0;
        console.warn("ASCII frame unavailable", error);
      }
    }
  }), [router]);

  useLayoutEffect(() => () => transition.dispose(), [transition]);
  useLayoutEffect(() => transition.arrive(pathname), [pathname, transition]);
  useLayoutEffect(() => {
    // History traversal bypasses Link.onNavigate. Sample before unmount.
    const pop = () => transition.arrive(scenePath(location.pathname));
    window.addEventListener("popstate", pop, true);
    return () => window.removeEventListener("popstate", pop, true);
  }, [transition]);

  return <Context.Provider value={transition}>
    <div inert={phase !== "idle"} aria-busy={phase !== "idle"}>{children}</div>
    <div className={css.screen} data-transition={phase} role="status" aria-label="加载中" hidden={phase === "idle"}>
      <div className={css.paper} onAnimationEnd={() => transition.finished(phase)}
        style={{ backgroundColor: pathname === "/robot" ? "var(--robot-paper)" : undefined, transition: "background-color 220ms ease" }} />
      <canvas className={css.filter} ref={layer} aria-hidden="true" />
      {phase !== "idle" && <LifeStar />}
    </div>
  </Context.Provider>;
}
