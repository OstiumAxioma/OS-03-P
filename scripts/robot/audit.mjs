import {buildRig} from "./rig.mjs";
import * as A from "../../src/features/robot/anatomy/audit.mjs";
import * as TA from "../../src/features/robot/anatomy/turn-audit.mjs";
const {T,R,P,out,reach,sweep} = buildRig();
console.log(out.report.parts, "solids", out.report.layers);
A.settle(R,P);
A.auditOrExit(R,P);
TA.orbitOrExit(T,R,P,{
  sweep:{at:sweep,from:-37,to:24,frame:0.3},
  clips:[{name:"probe",at:reach,from:0,to:Math.PI*2,frame:1/60}],
  quick:process.argv.includes("--quick"),
  only:process.argv.find(entry=>entry.startsWith("--only="))?.slice(7).split(",") ?? null
});
