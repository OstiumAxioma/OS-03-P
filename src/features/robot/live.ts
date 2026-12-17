import { TURN } from "./anatomy/turn.mjs";
import { overlay, projector } from "./drawing";
import { axisPoint, clamp, initial, operate, points, steps, toolTarget, type Controls } from "./workflow";
import { joint, pose, view, type Tip } from "./kinematics.mjs";
import { sceneSnapshot } from "./snapshot";

type Callbacks = {
  stage:(step:number)=>void;
  play:(playing:boolean)=>void;
  present:(frame:()=>HTMLCanvasElement|null)=>void;
};
type Drag = { x:number; y:number; spin:number; dx:number; dy:number; controls:Controls;
  kind:"operate"|"rotate"|"pan"; travel:number; unit:number };

export function mountWorkflow(host:HTMLElement, readout:HTMLElement, model:unknown, events:Callbacks){
  const svg=host.querySelector("svg[data-live]") as SVGSVGElement;
  const original=svg.innerHTML;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const motion=TURN.mount(host,model,{onHold:()=>pause()});
  const paint=overlay(svg);
  const abort=new AbortController();
  const opts={signal:abort.signal};
  let active=0, playing=!reduced.matches, drag:Drag|null=null;
  let visible=true, frame=0, last=0, time=-2, dirty=true, hop=0;
  let spin=0, heading=0, align=0;
  let zoom=1, dx=0,dy=0, goal=1, gx=0,gy=0;
  let state={...initial}, target={...state};
  let tip=toolTarget(active,state);
  const keys=Object.keys(state) as (keyof Controls)[];
  let snapshot:HTMLCanvasElement|null=null;
  let saveTimer=0;
  const signal=abort.signal;
  const save=async()=>{
    const canvas=await sceneSnapshot(svg);
    if(signal.aborted)return;
    if(canvas)snapshot=canvas;
  };
  const showroom=()=>!signal.aborted && visible && !document.hidden;
  function request(){
    if(!frame && showroom())frame=requestAnimationFrame(tick);
  }
  function pause(){
    if(!playing)return;
    playing=false;
    events.play(false);
  }
  function change(i:number) {
    active=i;
    drag=null;
    host.style.cursor="grab";
    events.stage(i);
    dirty=true;
    request();
  }
  function select(i:number) {
    pause();
    change(i);
  }
  function fit(){
    heading=0;goal=1;gx=gy=0;
    request();
  }
  function focus(){
    if(goal>1.04) { fit();return; }
    const p=projector(heading)(joint);
    goal=2.3;
    gx=-(p[0]-55)*goal;
    gy=-(p[1]+view.origin[1]-view.height*.5)*goal;
    request();
  }
  function reset() {
    pause();
    fit();
    target={...initial};
    align=0;
    change(0);
  }
  function toggle() {
    if(playing){pause();return;}
    playing=true;
    events.play(true);
    time=-.2;
    request();
  }
  function collect(){
    if(target.picked===points.length) {target.picked=0;align=0;}
    else {target.picked++;hop=1;}
    dirty=true;
    request();
  }
  function tour(dt:number) {
    time+=dt;
    if(time<0)return;
    const duration=[7,6,11,7,7,6][active];
    const u=clamp(time/duration,0,1);
    const wave=Math.sin(u*2*Math.PI), ease=(1-Math.cos(u*Math.PI))*.5;
    if(active===0)target.slice=32+94*wave;
    if(active===1){target.depth=-15+5*wave;target.tilt=2-6*wave;}
    if(active===2){
      const count=Math.min(10,Math.floor(u*12));
      if(count!==target.picked){target.picked=count; hop=1;}
    }
    if(active===3)target.flexion=21-21*Math.cos(u*2*Math.PI);
    if(active===4){target.lift=16*(1-ease);target.slope=-4*(1-ease);}
    if(active===5)target.spread=32*(1-Math.cos(u*2*Math.PI));
    if(u===1) {
      time=0;
      const next=(active+1)%steps.length;
      if(next===0)target={...initial};
      change(next);
    }
  }
  function tick(now:number) {
    frame=0;
    if(!showroom())return;
    const dt=last ? Math.max(.001,Math.min(.05,(now-last)/1000)) : 1/60;
    last=now;
    const previousStage=active;
    if(playing)tour(dt);
    const dirtyStage=active!==previousStage;
    let moving=false;
    const ease=(value:number,next:number,seconds=.095)=>{
      if((reduced.matches&&!playing)||Math.abs(next-value)<.02)return next;
      moving=true;
      return value+(next-value)*(1-Math.exp(-dt/seconds));
    };
    const oldSpin=spin;
    spin=ease(spin,heading);
    zoom=ease(zoom,goal,.13);dx=ease(dx,gx,.13);dy=ease(dy,gy,.13);
    const changed=keys.some(key=>state[key]!==target[key]);
    for(const key of keys)state[key]=key==="picked"||key==="region"?target[key]:ease(state[key],target[key]);
    const end=toolTarget(active,state);
    hop=ease(hop,0,.13);
    const next:Tip={x:ease(tip.x,end.x-43*hop),y:ease(tip.y,end.y),z:ease(tip.z,end.z+19*hop),pitch:ease(tip.pitch,end.pitch),
      heading:ease(tip.heading,end.heading),twist:ease(tip.twist,end.twist)};
    const nextPose=pose(next,spin);
    const armMoving=next.x!==tip.x||next.y!==tip.y||next.z!==tip.z||next.pitch!==tip.pitch||
      next.heading!==tip.heading||next.twist!==tip.twist;
    if(nextPose&&(armMoving||oldSpin!==spin||dirty)){
      motion.set(nextPose);
      tip=next;
    }
    const nextAlign=ease(align,active===2&&state.picked<10?0:1,.29);
    if(changed||oldSpin!==spin||dirty||armMoving||align!==nextAlign){
      align=nextAlign;
      readout.textContent=paint(active,state,spin,tip,align);
    }
    const width=view.width/zoom,height=view.height/zoom;
    svg.setAttribute("viewBox",[(view.width-width)/2-dx/zoom,(view.height-height)/2-dy/zoom,width,height].join(" "));
    dirty=false;
    if(playing&&dirtyStage)void save();
    if(moving||playing||hop>0)request();
    else {
      last=0;
      clearTimeout(saveTimer);
      saveTimer=window.setTimeout(()=>void save(),220);
    }
  }

  const pointer=(event:PointerEvent|MouseEvent)=>{
    const matrix=svg.getScreenCTM()!;
    const {x,y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    const P=projector(spin);
    const [u,v]=P(joint);
    const sx=x-view.origin[0],sy=y-view.origin[1];
    // Match the projected sample at every zoom and orbit angle. A missed
    // click should never advance the registration or block orbiting.
    if(active===2){
      const samples=target.picked===points.length?points:[points[target.picked]];
      const hit=samples.some(point=>{
        const [px,py]=P(axisPoint(point));
        return Math.hypot(sx-px,sy-py)<=Math.max(11,15/matrix.a);
      });
      return {tablet:false,hit,unit:matrix.a};
    }
    const screen=P([-47,102,67]);
    const tablet=Math.abs(sx-screen[0])<133 && Math.abs(sy-screen[1])<69;
    const [tx,ty]=P([tip.x,tip.y,tip.z]);
    const handle=Math.hypot(sx-tx,sy-ty)<98;
    const jointArea=Math.abs(sx-u)<132&&Math.abs(sy-v)<213;
    return {tablet,hit:jointArea||handle||tablet,unit:matrix.a};
  };
  function activate() {
    if(active===0)target.region=1-target.region;
    if(active===2)collect();
    if(active===3)target.flexion=target.flexion>22?0:45;
    if(active===4){target.lift=0;target.slope=0;}
    if(active===5)target.spread=target.spread>10?0:56;
    dirty=true;
    request();
  }
  host.addEventListener("pointerdown",e=>{
    if(e.button===2)return;
    pause();
    host.focus({preventScroll:true});
    const {hit,unit}=pointer(e);
    drag={x:e.clientX,y:e.clientY,spin:heading,dx:gx,dy:gy,controls:{...target},unit,travel:0,
      kind:e.shiftKey||e.button===1?"pan":hit?"operate":"rotate"};
    host.setPointerCapture(e.pointerId);
    host.style.cursor="grabbing";
  },opts);
  host.addEventListener("pointermove",e=>{
    if(!drag){
      const {hit,tablet}=pointer(e);
      host.style.cursor=tablet&&active===0?"pointer":hit?(active===2?"crosshair":active===3?"ew-resize":active===0?"ns-resize":"move"):"grab";
      return;
    }
    const x=(e.clientX-drag.x)/drag.unit, y=(e.clientY-drag.y)/drag.unit;
    drag.travel=Math.max(drag.travel,Math.hypot(x,y));
    if(drag.kind==="rotate")heading=clamp(drag.spin-x*.13,-37,24);
    if(drag.kind==="pan"){
      gx=clamp(drag.dx+x*zoom,-560*goal,560*goal);
      gy=clamp(drag.dy+y*zoom,-420*goal,420*goal);
    }
    if(drag.kind==="operate")target=operate(active,drag.controls,x,y);
    request();
  },opts);
  host.addEventListener("pointerup",event=>{
    if(drag?.kind==="operate"&&drag.travel*drag.unit<5){
      const {hit,tablet}=pointer(event);
      if(hit&&(active!==0||tablet))activate();
    }
    drag=null;host.style.cursor="grab";
  },opts);
  host.addEventListener("lostpointercapture",()=>{drag=null;host.style.cursor="grab";},opts);
  host.addEventListener("dblclick",e=>{if(!pointer(e).hit)fit();},opts);
  host.addEventListener("wheel",e=>{
    e.preventDefault();
    pause();
    const m=svg.getScreenCTM()!;
    const r=svg.getBoundingClientRect();
    const next=clamp(goal*Math.exp(-e.deltaY*.0015),1,5);
    const ratio=next/goal;
    gx=next===1?0:gx*ratio+(1-ratio)*(e.clientX-r.left-r.width*.5)*zoom/m.a;
    gy=next===1?0:gy*ratio+(1-ratio)*(e.clientY-r.top-r.height*.5)*zoom/m.a;
    goal=next;
    request();
  },{...opts,passive:false});
  window.addEventListener("keydown",e=>{
    if(host.closest("[inert]")||e.metaKey||e.altKey||e.ctrlKey)return;
    const k=e.key;
    if(/^[1-6]$/.test(k))select(Number(k)-1);
    else if(k==="Escape"){pause();fit();}
    else if(k===" "||k==="Enter"){
      if((e.target as HTMLElement)?.closest("button,a"))return;
      pause();activate();
    }else if(k.startsWith("Arrow")){
      pause();
      const x=k==="ArrowLeft"?-1:k==="ArrowRight"?1:0,y=k==="ArrowUp"?-1:k==="ArrowDown"?1:0;
      if(e.shiftKey&&x)heading=clamp(heading+x*7,-37,24);
      else if(active===2)target.picked=clamp(target.picked+x-y,0,10);
      else target=operate(active,target,(active===3?x-y:x)*14,y*12);
      request();
    }else return;
    e.preventDefault();
  },opts);
  const visibility=()=>{
    if(showroom()){last=0;request();}
    else{cancelAnimationFrame(frame);frame=0;}
  };
  document.addEventListener("visibilitychange",visibility,opts);
  reduced.addEventListener("change",()=>{pause();request();},opts);
  const observer=new IntersectionObserver(entries=>{visible=entries[entries.length-1].isIntersecting;visibility();});
  observer.observe(host);
  tick(performance.now());
  events.play(playing);
  void save().finally(()=>{if(!signal.aborted)events.present(()=>snapshot);});
  return {select,toggle,reset,focus:()=>{pause();focus();},destroy(){
    abort.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(saveTimer);
    motion.destroy();
    svg.innerHTML=original;
    snapshot=null;
  }};
}
