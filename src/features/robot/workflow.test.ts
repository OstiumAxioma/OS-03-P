import { expect, it } from "vitest";
import { buildRig } from "../../../scripts/robot/rig.mjs";
import { TURN } from "./anatomy/turn.mjs";
import { projector } from "./drawing";
import { frameOf, joint, pose, rad, rest, solve, view, type Tip } from "./kinematics.mjs";
import { gapPair } from "./knee";
import { axisPoint, guideTilt, guideZ, initial, operate, points, steps, toolTarget } from "./workflow";

function close(actual:number[], expected:number[], decimals=7) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((v,i)=>expect(v).toBeCloseTo(expected[i],decimals));
}

const contacts = points.map((_,picked)=>toolTarget(2,{...initial,picked}));
const targets:Tip[] = [
  ...contacts, toolTarget(2,{...initial,picked:10}),
  ...steps.flatMap((_,i)=>[-1,1].flatMap(dx=>[-1,1].map(dy=>{
    const moved = operate(i,initial,dx*1000,dy*1000);
    return toolTarget(i,moved);
  })))
];

it("reaches all contact points and control limits with the prescribed tool frame",()=>{
  contacts.forEach(({x,y,z},i)=>close([x,y,z],axisPoint(points[i])));
  for (const target of targets) {
    const q = solve(target);
    expect(q).not.toBeNull();
    const {point,axis,across}=frameOf(q!);
    const {x,y,z}=target;
    const t=target.pitch*rad, h=target.heading*rad, r=target.twist*rad;
    const {sin,cos}=Math;
    close(point,[x,y,z]);
    close(axis,[cos(t)*cos(h),cos(t)*sin(h),sin(t)]);
    close(across,[-sin(h)*cos(r)-cos(h)*sin(t)*sin(r),
      cos(h)*cos(r)-sin(h)*sin(t)*sin(r),cos(t)*sin(r)]);
  }
  expect(solve({...rest,x:1200})).toBeNull();
});

it("keeps the packed Anatomy model and the independently projected points aligned during orbit",()=>{
  const scene=TURN.prepare(buildRig().out.data);
  for(const spin of [-37,0,24]) {
    const P=projector(spin);
    for(const target of targets) {
      const cams=TURN.cams(scene,pose(target,spin)!);
      const tip=TURN.anchor(scene,cams,"roll",[rest.x,rest.y,rest.z],[0,1,0]);
      const projected=P([target.x,target.y,target.z]);
      close(tip.screen,projected.map((c,i)=>c+view.origin[i]),3);
      if(spin===0)close(tip.direction,frameOf(solve(target)!).across,5);
    }
  }
});

it("turns the tool about its own axis without moving the tip",()=>{
  const a=solve(rest)!;
  const b=solve({...rest,twist:45})!;
  expect(Object.keys(a)).toHaveLength(6);
  expect(b).toEqual({...a,roll:a.roll+45});
  close(frameOf(b).point,frameOf(a).point);
  expect(frameOf(b).across).not.toEqual(frameOf(a).across);
});

it("keeps a placed guide fixed when the user edits the plan",()=>{
  const placed=operate(4,initial,45,-12);
  const plan=operate(1,placed,72,85);
  expect(plan.depth).not.toBe(placed.depth);
  expect(guideZ(plan)).toBeCloseTo(guideZ(placed));
  expect(guideTilt(plan)).toBeCloseTo(guideTilt(placed));
  const probe=toolTarget(4,plan);
  expect(probe.z+(joint[0]-probe.x)*Math.tan(probe.pitch*rad)).toBeCloseTo(joint[2]+guideZ(plan));
  const spread=operate(5,plan,100,-100);
  expect(toolTarget(5,spread).z-probe.z).toBeCloseTo(spread.spread);
  expect(spread.lift).toBe(plan.lift);
});

it("samples two separated surfaces through the flexion arc",()=>{
  for(let flex=0;flex<=45;flex++) {
    for(const value of gapPair(flex))expect(value).toBeGreaterThan(0);
  }
  expect(gapPair(0)).not.toEqual(gapPair(45));
});
