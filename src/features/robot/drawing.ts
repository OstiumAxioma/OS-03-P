import { view, rad, joint, type Point, type Tip } from "./kinematics.mjs";
import { boneSection, femurPoint, kneeSvg, gapPair, plateau } from "./knee";
import { format, guideTilt, guideZ, points, readings, type Controls } from "./workflow";

const heat = "#dc501e";
const gray = "#626365";
type XY = [number, number];
type Project = (p:Point)=>XY;
const num=(n:number)=>+n.toFixed(2);
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const path=(pts:XY[])=>"M"+pts.map(p=>p.map(num).join(" ")).join("L")+"Z";
const circle=([x,y]:XY,r:number,fill:string,stroke:string,width=.65)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
function rod(a:XY,b:XY,size:number) {
  const d=`M${a}L${b}`;
  return `<path d="${d}" fill="none" stroke="#777775" stroke-linecap="round" stroke-width="${size+1.2}"/><path d="${d}" fill="none" stroke="#f7f7f4" stroke-linecap="round" stroke-width="${size}"/>`;
}
export function projector(spin:number) {
  const a=(view.azimuth-spin)*rad,e=view.elevation*rad;
  const sa=Math.sin(a),ca=Math.cos(a),se=Math.sin(e),ce=Math.cos(e);
  return ([x,y,z]:Point):XY=>[x*sa-y*ca,(x*ca+y*sa)*se-z*ce];
}

// Project a moving optical reference frame with a central socket and three
// independently mounted markers. Its mount follows its bone through flexion.
function reference(P:Project,z:number,flex:number){
  const at=(x:number,y:number,dz:number)=>P(z>0?femurPoint(x,y,z+dz,flex):[x,y,z+dz]);
  const hub=at(68,12,0);
  let s=rod(at(6,11,-5),at(45,12,-5),2.9)+rod(at(6,11,5),at(45,12,5),2.9);
  for(const dz of [-5,5]){
    s+=circle(at(6,11,dz),3.6,"#ecece8",gray)+circle(at(6,11,dz),1.65,"#888987",gray);
    s+=rod(at(32,12,dz),at(42,12,dz),5.2);
  }
  s+=rod(at(42,12,-7),at(42,12,7),9)+rod(at(42,12,0),hub,5);
  for(const dz of [-6,6])s+=circle(at(42,12,dz),1.6,gray,gray);
  s+=rod(at(53,12,0),at(58,12,0),7.4);
  s+=circle(at(42,12,0),4,"white",gray)+circle(at(42,12,0),1.6,gray,gray);
  for(const pt of [at(62,11,30),at(101,18,-9),at(52,32,-24)]){
    const t=(r:number):XY=>[hub[0]+r*(pt[0]-hub[0]),hub[1]+r*(pt[1]-hub[1])];
    s+=rod(hub,pt,4.5)+rod(t(.6),t(.84),6.6)+circle(pt,6.6,"url(#kr-ball)",gray)+circle(pt,5.5,"none","#b1b1ac",.4);
  }
  return s+circle(hub,6,"#f8f8f6",gray)+circle(hub,2,"#c7c7c2",gray);
}
function cuttingPlane(P:Project,z:number,tilt:number,r:number,ink:string,fill:string,thickness:number){
  const d=Math.tan(tilt*rad);
  const outline=(h:number)=>path([[-r+8,-37],[r-8,-37],[r,-29],[r,29],[r-8,37],[-r+8,37],[-r,29],[-r,-29]].map(([x,y])=>P([x,y,z+x*d+h])));
  return `<g stroke="${ink}" stroke-width=".8"><path d="${outline(-thickness)}" fill="${fill}" fill-opacity=".19"/><path d="${outline(0)}" fill="${fill}" fill-opacity=".23"/></g>`;
}
function section(P:Project,z:number){
  const a=P([1,0,0]), b=P([0,1,0]), c=P([0,0,z]);
  return `<g transform="matrix(${a} ${b} ${c})" stroke="${heat}" fill="${heat}">
    <rect x="-62" y="-51" width="124" height="102" rx="3" stroke-width=".85" fill-opacity=".12"/>
    <path d="${boneSection(z)}" fill-opacity=".41" stroke-width="1.1" fill-rule="evenodd"/>
    <path d="M-62 51H62" stroke-width="1.6"/></g>`;
}
function implant(P:Project,c:Controls){
  const z=c.depth, tilt=c.tilt;
  const normal=Math.tan(tilt*rad);
  const track = (h:number)=>path(Array.from({length:64},(_,i)=>{
    const a=i*Math.PI/32;
    const x=38*Math.cos(a), y=29*Math.sin(a)*(1-.38*Math.exp(-((x*x)/76))*(i>32?1:0));
    return P([x,y,z+h+x*normal]);
  }));
  return cuttingPlane(P,z,tilt,59,heat,"#fb783d",.45)+
    `<g stroke="${heat}" stroke-width=".85"><path fill="#ef8854" d="${track(-4)}"/><path fill="#ffe2c8" d="${track(0)}"/><path fill="#fff9ed" d="${track(3)}"/></g>`;
}

function operation(P:Project,step:number,c:Controls,tip:Tip,gaps:number[],align:number) {
  const glow=(p:XY,r:number)=>circle(p,r,"url(#kr-light)","none");
  const p=P([tip.x-joint[0],tip.y-joint[1],tip.z-joint[2]]);
  if(step===0)return glow(P([0,0,c.slice]),95)+section(P,c.slice);
  if(step===1)return glow(P([0,0,c.depth]),78)+implant(P,c);
  if(step===2) {
    const sampled=points.slice(0,c.picked).map(pt=>circle(P(pt),2.8,heat,"#fff")).join("");
    if(c.picked===10) return sampled;
    const next=P(points[c.picked]);
    return sampled+glow(next,42)+circle(next,9,"none",heat,1)+circle(next,4,heat,"#fff",1);
  }
  if(step===3)return gaps.map((h,i)=>{
    const x=i===0?-20:20;
    const a=P([x,-6,plateau[i]]), b=P([x,-6,plateau[i]+h]);
    return glow(a,37)+`<path d="M${a}L${b}" stroke="${heat}" stroke-width="2"/>`+circle(a,2.6,heat,"white")+circle(b,2.6,heat,"white");
  }).join("");
  const z=tip.z-joint[2],x=tip.x-joint[0],y=tip.y-joint[1];
  const at=(u:number,v:number,h:number)=>P([x+u,y+v,z+u*Math.tan(tip.pitch*rad)+h]);
  const plate=(w:number,h:number)=>path([at(-3,-w,h),at(12,-w,h),at(12,w,h),at(-3,w,h)]);
  const guide=step===4;
  const w=guide?37:21;
  return cuttingPlane(P,c.depth,c.tilt,50,heat,heat,.6)+glow(p,48)+
    cuttingPlane(P,guideZ(c)+(guide?0:c.spread),guideTilt(c),48,gray,"#666e72",1.2)+
    `<g fill="#e7e7e4" stroke="#444446" stroke-width=".7" opacity="${align}">
      <path d="${plate(w,-3)}"/><path d="${plate(w,1)}" fill="white"/>
      ${guide?lineOnGuide():circle(at(5,0,1),4,"#ddd",gray)}</g>`;
  function lineOnGuide(){
    return `<path d="M${at(5,-27,1)}L${at(5,27,1)}" stroke-width="2.8" stroke-linecap="round"/>`+
      [-32,32].map(i=>circle(at(5,i,1),2.3,"#fff",gray)).join("");
  }
}

// The two views are etched onto the physical display, in its own axes.
function display(step:number,c:Controls,gaps:number[],align:number){
  const z=step===0?c.slice:step===2?points[Math.min(c.picked,9)][2]:c.depth;
  const cut=boneSection(z);
  const contour=(ink:string,fill:string)=>`<path d="${cut}" fill="${fill}" fill-rule="evenodd" stroke="${ink}" stroke-width=".95"/>`;
  const pane=(x:number,body:string)=>`<g transform="translate(${x} -5)">${body}</g>`;
  const cross=`<path d="M-46 0H46M0 -42V42" stroke="#b9b9b5" stroke-width=".5"/>`;
  const frame=`<rect x="-109" y="-63" width="218" height="126" fill="#f2f2ee"/><path d="M0 -54V41M-101 43H101" stroke="#acaca9" stroke-width=".7"/>`;
  const caption=(text:string)=>`<text font-family="Consolas,monospace" font-size="9.5" fill="#5e5f60" text-anchor="middle" y="56">${text}</text>`;
  if(step===0||step===2) {
    const markers=step===2?points.filter(pt=>pt[2]===z).map(([x,y])=>circle([x,y],2.2,heat,"#fff")).join(""):"";
    const axial=`<ellipse rx="46" ry="40" fill="url(#kr-axial)" stroke="#a8a9a7" stroke-width=".6"/>
      <path d="${cut}" fill="#bbbcb8" stroke="#fff" stroke-width="2.5" fill-rule="evenodd"/>
      <path d="${cut}" fill="url(#kr-trabeculae)" stroke="#777874" stroke-width=".46" fill-rule="evenodd"/>`;
    const dx=step===2?(1-align)*8:0;
    return frame+pane(-53,(step===0?axial:cross+contour("#545556","#cacac6"))+markers)+
      pane(53,cross+(step===2?contour("#858585","none"):"")+
        `<g transform="translate(${dx} ${-dx*.75})">${contour(heat,step===0&&c.region?"#f6c4a6":"none")}</g>`)+
      caption(step===0?"AXIAL     /     MASK":"MODEL     /     PROBE");
  }
  if(step===3){
    return frame+gaps.map((v,i)=>pane(i?53:-53,`<rect x="-21" y="-36" width="42" height="72" rx="2" fill="#d8d8d4"/>
      <rect x="-21" y="${36-v*3}" width="42" height="${v*3}" fill="${heat}"/>`)).join("")+caption(gaps.map(format).join(" mm    /    ")+" mm");
  }
  const trace=(z:number,angle:number,ink:string)=>`<path transform="translate(0 ${-z}) rotate(${-angle})" d="M-43 0H43" stroke="${ink}" stroke-width="2"/>`;
  return frame+pane(-53,contour("#747477","#dcdcd7")+trace(0,c.tilt,heat))+
    pane(53,cross+trace(0,c.tilt,heat)+(step>1?trace(c.lift,guideTilt(c),gray):""))+
    caption(step===1?"TRAY      /      AXIS":"PLAN     /     GUIDE");
}
const gradients=`<defs>
  <radialGradient id="kr-axial"><stop stop-color="#cdcdc9"/><stop offset=".89" stop-color="#a4a5a1"/><stop offset=".94" stop-color="#b8b9b4"/><stop offset="1" stop-color="#dadad7"/></radialGradient>
  <pattern id="kr-trabeculae" width="6" height="6" patternUnits="userSpaceOnUse">
    <path d="M0 3 2 4 4 2 6 3M3 0 4 2M2 4 3 6" fill="none" stroke="white" stroke-width=".4" opacity=".62"/>
  </pattern>
  <radialGradient id="kr-ball" cx=".34" cy=".17" r=".87"><stop stop-color="white"/><stop offset=".62" stop-color="#ededea"/><stop offset="1" stop-color="#c0c0bd"/></radialGradient>
  <radialGradient id="kr-light"><stop stop-color="#fb732c" stop-opacity=".46"/><stop offset=".4" stop-color="#ee591e" stop-opacity=".21"/><stop offset="1" stop-color="#ed5c21" stop-opacity="0"/></radialGradient>
  <filter id="kr-shadow" x="-30%" y="-35%" width="160%" height="185%"><feGaussianBlur stdDeviation="13"/></filter>
</defs>`;

export function overlay(svg:SVGSVGElement){
  function layer(prepend=false) {
    const el=document.createElementNS("http://www.w3.org/2000/svg","g");
    if(prepend)svg.prepend(el);else svg.append(el);
    return el;
  }
  const stage=layer(true),knee=layer(),focus=layer();
  const screen=svg.querySelector("[data-console]")!;
  let last=NaN, lastFlex=NaN, gaps=gapPair(0);
  return (step:number,c:Controls,spin:number,tip:Tip,alignment:number)=>{
    const P=projector(spin);
    const flex=step===3?c.flexion:0;
    if(spin!==last || flex!==lastFlex) {
      if(spin!==last){
        const d=path([[-452,-192],[452,-192],[452,192],[-452,192]].map(([x,y])=>P([x,y,-54])));
        stage.innerHTML=gradients+`<path d="${d}" transform="translate(${view.origin})" fill="#696961" opacity=".24" filter="url(#kr-shadow)"/>`;
      }
      const [x,y]=P(joint);
      const transform=`translate(${view.origin[0]+x} ${view.origin[1]+y})`;
      knee.setAttribute("transform",transform);
      focus.setAttribute("transform",transform);
      knee.innerHTML=kneeSvg(view.azimuth-spin,view.elevation,flex)+reference(P,87,flex)+reference(P,-99,0);
      gaps=gapPair(flex);
      last=spin;
      lastFlex=flex;
    }
    focus.innerHTML=operation(P,step,c,tip,gaps,alignment);
    screen.innerHTML=display(step,c,gaps,alignment);
    return readings(step,c,gaps);
  };
}
