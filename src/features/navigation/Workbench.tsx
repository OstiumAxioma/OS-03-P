"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSceneTransition } from "@/features/transition/SceneTransition";
import { ids, stations, type Navigation, type Station } from "./layout";
import css from "./Workbench.module.css";

const copy = {
  robot: {
    title: "Knee Robotics",
    label: "Planning & navigation",
    text: "Matching a knee reconstructed from CT to a tracked model brings the implant plan and the robot into the same coordinate system.",
    skills: "C++   /   VTK   /   PCL"
  },
  brain: {
    title: "Fiber Atlas",
    label: "Neurosurgical visualization",
    text: "A study of spatial orientation in the brain. The colored paths are an illustrative model of white matter, inspired by my work on MRI registration and navigation.",
    skills: "3D imaging   /   Registration"
  },
  cube: {
    title: "SDF Geometry",
    label: "Real-time Boolean operations",
    text: "Three perpendicular bores meet inside this block. Rotate it to see where the cuts intersect, a simple example of the geometry behind my volume sculpting work.",
    skills: "CUDA   /   C++   /   VTK"
  }
};
type Panel = "index" | "profile" | null;

export default function Workbench() {
  const transition = useSceneTransition();
  const stage = useRef<HTMLDivElement>(null);
  const api = useRef<Navigation | null>(null);
  const requested = useRef<Station | null>(null);
  const [focus, setFocus] = useState<Station | null>(null);
  const [hover, setHover] = useState<Station | "cart" | null>(null);
  const [drag, setDrag] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  function navigate(id: Station | null) {
    requested.current = id;
    setPanel(null);
    if (api.current) api.current.go(id);
    else setFocus(id);
  }

  useEffect(() => {
    const abort = new AbortController();
    async function init() {
      try {
        const { mountScene } = await import("./scene");
        if (abort.signal.aborted || !stage.current) return;
        const scene = await mountScene(stage.current, {
          onFocus: id => { requested.current = id; setFocus(id); },
          onAtlas: () => transition.navigate("/atlas"),
          onDrag: setDrag,
          onHover: setHover
        }, abort.signal);
        if (!scene) return;
        if (abort.signal.aborted) { scene.dispose(); return; }
        api.current = scene;
        if (requested.current) scene.go(requested.current);
        setStatus("ready");
        transition.present("/", scene.capture);
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error("Unable to display the workbench", error);
          setStatus("fallback");
          transition.present("/", () => null);
        }
      }
    }
    void init();
    return () => {
      abort.abort();
      api.current?.dispose();
      api.current = null;
    };
  }, [transition]);

  useEffect(() => {
    const keys: Record<string, Station | null> = {
      ArrowLeft: "robot", ArrowUp: "brain", ArrowRight: "cube", ArrowDown: null,
      "1": "robot", "2": "brain", "3": "cube", Home: null
    };
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (e.key === "Escape") {
        if (panel) setPanel(null);
        else navigate(null);
      } else if (e.key === "Enter" && focus === "robot" && !panel) {
        if (e.defaultPrevented || e.isComposing || e.shiftKey) return;
        if (e.target instanceof Element && e.target.closest("a, button, input, select, textarea, [contenteditable]")) return;
        e.preventDefault();
        transition.navigate("/robot");
      } else if (e.key === "4") {
        transition.navigate("/atlas");
      } else if (Object.hasOwn(keys, e.key)) {
        e.preventDefault();
        navigate(keys[e.key]);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [focus, panel, transition]);

  function openAtlas(event: { preventDefault: () => void }) {
    event.preventDefault();
    transition.navigate("/atlas");
  }

  const active = focus ?? (hover !== "cart" && hover);
  const project = focus && copy[focus];
  const fallback = status === "fallback";
  const hint = panel ? "Zhong Yun" : focus === "robot" ? (fallback ? "Enter to open" : "Drag to rotate · Enter to open") :
    fallback ? "Explore via Index" : status === "loading" ? "Assembling the workbench" :
    focus ? "Drag to rotate" : drag ? "Release near a station" :
    hover === "cart" ? "Drag to move · Tap for Slice Atlas" :
    active ? "Explore " + stations[active].name : "Move the carriage";

  return (
    <main lang="en" className={css.shell} data-scene={status} data-station={focus ?? "home"}>
      <div className={css.stage} ref={stage} role="group"
        aria-label="3D workbench. Drag the carriage to a station or use left, up and right arrow keys. Escape returns home." />
      <header className={css.bar}>
        <button className={css.wordmark} onClick={() => navigate(null)} aria-label="Zhong Yun home">ZY / 01</button>
        <nav aria-label="Main">
          <button aria-expanded={panel === "index"} onClick={() => setPanel(panel === "index" ? null : "index")}>Index</button>
          <button aria-expanded={panel === "profile"} onClick={() => setPanel(panel === "profile" ? null : "profile")}>Profile</button>
        </nav>
      </header>
      {!focus && !panel &&
        <div className={css.name}>
          <h1 data-ascii-heading>Zhong Yun</h1><p>Medical imaging &amp; 3D graphics</p>
        </div>}
      {focus && project && !panel &&
        <section className={css.detail} key={focus} aria-live="polite">
          <div className={css.eyebrow}>ZY / {stations[focus].number} &nbsp; {project.label}</div>
          <h1 data-ascii-heading>{project.title}</h1>
          <p>{project.text}</p>
          <small>{project.skills}</small>
          <div className={css.actions}>
            <button onClick={() => navigate(null)}>← Workbench</button>
            {focus === "robot" && <Link className={css.launch} href="/robot" aria-keyshortcuts="Enter" onNavigate={event => {
              event.preventDefault();
              transition.navigate("/robot");
            }}>Open interactive demo ↗</Link>}
            {focus === "brain" && <Link href="/atlas" onNavigate={openAtlas}>Slice viewer ↗</Link>}
            {focus === "cube" && <a href="https://github.com/OstiumAxioma/VTK_Qt_SDF" target="_blank" rel="noreferrer">Source ↗</a>}
          </div>
        </section>}
      {(panel || (fallback && !focus)) &&
        <div className={css.overlay}>
          {panel && <button className={css.scrim} aria-label="Close" onClick={() => setPanel(null)} />}
          <section key={panel} className={css.sheet}>
            {panel === "profile" ? <>
              <h2>Zhong Yun</h2>
              <p>I build tools for seeing and working in three dimensions. I started in architecture and urban data, then moved into C++ software for medical imaging and robotics.</p>
              <div className={css.actions}>
                <a href="https://github.com/OstiumAxioma" target="_blank" rel="noreferrer">GitHub ↗</a>
                <a href="https://linkedin.com/in/zhong-yun" target="_blank" rel="noreferrer">LinkedIn ↗</a>
              </div>
            </> : <>
              <h2>Index</h2>
              {fallback && <p>3D is unavailable. Choose a project below.</p>}
              <div className={css.list}>
                {ids.map(id => <button key={id} onClick={() => navigate(id)}>
                  <small>{stations[id].number}</small>{stations[id].name}<span>↗</span>
                </button>)}
                <Link href="/atlas" onNavigate={openAtlas}><small>04</small>Medical Slice Atlas<span>↗</span></Link>
              </div>
            </>}
            {panel && <button className={css.close} onClick={() => setPanel(null)}>Close ×</button>}
          </section>
        </div>}
      <footer className={css.bar}>
        <div className={css.hint} aria-live="polite">{hint}</div>
        <button className={css.counter} aria-label="Open project index" onClick={() => setPanel("index")}>
          {active ? stations[active].number : hover === "cart" ? "04" : "01"} <span>—</span> 04
        </button>
      </footer>
    </main>
  );
}
