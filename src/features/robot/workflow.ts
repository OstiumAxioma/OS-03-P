import { joint, rad, rest, type Point, type Tip } from "./kinematics.mjs";
import { bonePoint, gapPair } from "./knee";

export const steps = [
  { name:"CT 骨重建", title:"CT RECONSTRUCTION",
    body:"上下移动断层，观察股骨和胫骨的截面。在台面屏幕上对照同一层的模拟影像和分割结果。",
    hint:"上下拖动橙色断层 · 点击屏幕切换骨区" },
  { name:"假体规划", title:"IMPLANT PLANNING",
    body:"调整胫骨托的高度和倾角。橙色计划面会保留到导板对位和最终核验。",
    hint:"上下拖动胫骨托调高度 · 左右拖动调倾角" },
  { name:"空间配准", title:"POINT REGISTRATION",
    body:"让探针依次接触模型上的对应点。股骨和胫骨各采集五点后，屏幕上的两组轮廓会逐渐重合。",
    hint:"点击橙色标点采集 · 也可按空格逐点采集" },
  { name:"间隙评估", title:"GAP ASSESSMENT",
    body:"屈伸股骨，比较两个取样位置的骨面间距。屏幕上的两列读数来自模型表面。",
    hint:"左右拖动股骨屈伸 · 双击空白复位视角" },
  { name:"导板引导", title:"GUIDE ALIGNMENT",
    body:"移动机械臂末端，使导板贴近规划面。松手后保留当前姿态，供下一步对照。",
    hint:"上下拖动导板调位置 · 左右调角度 · 点击对齐" },
  { name:"平面核验", title:"PLANE VERIFICATION",
    body:"用平面探针核验导板位置。将灰色模拟结果与橙色计划面叠合，比较高度差和夹角。",
    hint:"拖动探针展开或叠合两平面 · 点击步骤可回看" }
] as const;

export type Controls = {
  slice:number; region:number; depth:number; tilt:number; picked:number;
  flexion:number; lift:number; slope:number; spread:number;
};
export const initial:Controls = {
  slice:32, region:1, depth:-15, tilt:2, picked:0, flexion:19, lift:16, slope:-4, spread:0
};
export const points = [[60,147],[38,110],[23,151],[15,103],[29,178],[-18,167],[-13,111],[-34,136],[-58,116],[-77,157]]
  .map(([z,bearing])=>bonePoint(z,bearing));
export const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
export const format=(v:number)=> (Math.abs(v)<.05 ? "0.0":v.toFixed(1));
export const guideZ=(v:Controls)=>v.depth+v.lift;
export const guideTilt=(v:Controls)=>v.tilt+v.slope;
export const axisPoint=([x,y,z]:Point):Point=>[x+joint[0],y+joint[1],z+joint[2]];

export function operate(step:number, from:Controls, dx:number, dy:number):Controls {
  const c = {...from};
  if(step===0)c.slice=clamp(from.slice-dy,-146,146);
  if(step===1){
    c.depth=clamp(from.depth-dy*.12,-27,-9);
    c.tilt=clamp(from.tilt+dx*.075,-8,8);
    // A revised plan must not silently move the recorded guide.
    c.lift=guideZ(from)-c.depth;
    c.slope=guideTilt(from)-c.tilt;
  }
  if(step===3)c.flexion=clamp(from.flexion+dx*.22+dy*.06,0,45);
  if(step===4){
    c.lift=clamp(guideZ(from)-dy*.22,-40,16)-c.depth;
    c.slope=clamp(guideTilt(from)+dx*.08,-14,14)-c.tilt;
    if(Math.abs(c.lift)<1)c.lift=0;
    if(Math.abs(c.slope)<.55)c.slope=0;
  }
  if(step===5)c.spread=clamp(from.spread-dy*.55+dx*.24,0,80);
  return c;
}

// This is a rehearsal of point acquisition, not a registration accuracy claim.
export function toolTarget(step:number,c:Controls): Tip {
  if(step===2){
    const i = Math.min(9, c.picked);
    const p = points[i], [x,y,z] = axisPoint(p);
    return {x:x-(c.picked===10 ? 60:0),y,z,pitch:-13,heading:-19+p[0]*.35,twist:12-i*3};
  }
  if(step===4||step===5){
    const pitch=guideTilt(c);
    return {x:joint[0]-52,y:joint[1]+17,z:joint[2]+guideZ(c)-52*Math.tan(pitch*rad)+(step===5?c.spread:0),pitch,heading:0,twist:0};
  }
  if(step===1)return {x:165,y:52,z:joint[2]+c.depth+38,pitch:-22,heading:-7,twist:0};
  if(step===3)return {x:80,y:34,z:305,pitch:-38,heading:6,twist:-10};
  return {...rest,z:rest.z+c.slice*.24,heading:-5+c.slice*.04,twist:c.slice*.14};
}

export function readings(step:number,c:Controls,gaps=gapPair(c.flexion)){
  switch(step) {
    case 0:return `Z ${c.slice>0?"+":""}${format(c.slice)} mm`;
    case 1:return `Z ${format(c.depth)} mm  ·  ${format(c.tilt)}°`;
    case 2:return c.picked>=10?"10 / 10   ·   轮廓叠合":`股骨 ${Math.min(5,c.picked)}/5   ·   胫骨 ${Math.max(0,c.picked-5)}/5`;
    case 3:return `${format(c.flexion)}°   ·   ${format(gaps[0])} / ${format(gaps[1])} mm`;
    default:return `ΔZ ${format(c.lift)} mm   ·   Δθ ${format(Math.abs(c.slope))}°${step===5&&c.spread>.15?"  ·  展开":""}`;
  }
}
