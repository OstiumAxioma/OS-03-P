"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import { useSceneTransition } from "@/features/transition/SceneTransition";
import { steps } from "./workflow";
import { mountWorkflow } from "./live";
import css from "./RobotWorkflow.module.css";

const Drawing = memo(function Drawing({svg}:{svg:string}) {
  return <div className={css.stage} dangerouslySetInnerHTML={{__html:svg}}/>;
});
const number=(index:number)=>String(index+1).padStart(2,"0");
type Props = {model:unknown;drawing:string;ink:string};

export default function RobotWorkflow({model,drawing,ink}:Props) {
  const transition=useSceneTransition();
  const [step,setStep]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [failed,setFailed]=useState(false);
  const view=useRef<HTMLDivElement>(null);
  const display=useRef<HTMLOutputElement>(null);
  const api=useRef<ReturnType<typeof mountWorkflow>|null>(null);
  useEffect(()=>{
    try {
      const control=mountWorkflow(view.current!,display.current!,model,{
        stage:setStep,play:setPlaying,present:frame=>transition.present("/robot",frame)
      });
      api.current=control;
      return ()=>{control.destroy();api.current=null;};
    }catch(error){
      console.error("Unable to mount the robotic workflow",error);
      setFailed(true);
      transition.present("/robot",()=>null);
    }
  },[transition,model]);
  const current=steps[step];
  return <main className={css.page} data-scene="robot">
    <style>{ink}</style>
    <aside className={css.chapter}>
      <Link className={css.back} href="/" onNavigate={e=>{e.preventDefault();transition.navigate("/");}}>
        <svg width="19" height="12" viewBox="0 0 19 12" fill="none" stroke="currentColor"><path d="M1 6h17M6 1 1 6l5 5"/></svg>Workbench
      </Link>
      <div className={css.copy}>
        <h1 data-ascii-heading>Knee Robotics</h1>
        <p>膝关节置换规划与导航</p>
        <nav aria-label="操作流程">
          {steps.map((entry,i)=><div key={entry.title} className={css.item} data-current={step===i}>
            <button aria-current={step===i?"step":undefined} type="button" onClick={()=>api.current?.select(i)}>
              <span>{number(i)}</span>{entry.name}
            </button>
            <div className={css.description} aria-hidden={step!==i}><div><p>{entry.body}</p></div></div>
          </div>)}
        </nav>
      </div>
      <footer>模拟数据 · 仅供软件流程演示</footer>
    </aside>
    <section className={css.plate+" iso"} data-theme="light" aria-label="交互式机器人图解">
      <header><span>Fig {step+1}</span><span>{current.title}</span></header>
      <div ref={view} className={css.viewport} data-viewport="" tabIndex={0} role="application"
        aria-label="拖动空白处旋转，滚轮缩放，Shift 拖动平移。数字 1 到 6 选步骤，方向键调节，空格操作，Esc 恢复视角。">
        <Drawing svg={drawing}/>
      </div>
      <div className={css.controls}>
        <button className={css.play} onClick={()=>api.current?.toggle()} aria-pressed={playing}>
          <i/>{playing?"暂停演示":"播放演示"}
        </button>
        <span>{failed?"交互图未能启动，请刷新页面。":current.hint}</span>
        <output ref={display} aria-live="off"/>
      </div>
    </section>
    <div className={css.legend}>
      <span>拖动旋转　滚轮缩放　Shift + 拖动平移</span>
      <button onClick={()=>api.current?.focus()} aria-label="切换关节特写">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor"><path d="M1 6V1h5m4 0h5v5m0 4v5h-5m-4 0H1v-5"/><circle cx="8" cy="8" r="2"/></svg>关节特写
      </button>
      <button onClick={()=>api.current?.reset()}><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor"><path d="M2 6a6 6 0 1 1 .8 6M2 1v5h5"/></svg>重置</button>
    </div>
  </main>;
}
