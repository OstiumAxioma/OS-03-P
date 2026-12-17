// Assembly order, joint centres and interfaces: docs/portfolio/ROBOT.md.
// Only the server constructs the separating planes and detailed face drawings.
import { turning } from "../../src/features/robot/anatomy/turn-build.mjs";
import * as A from "../../src/features/robot/anatomy/audit.mjs";
import * as G from "../../src/features/robot/anatomy/lathe.mjs";
import { view, arm, joint, rad, home, pose, rest } from "../../src/features/robot/kinematics.mjs";
import { tracker } from "./tracker.mjs";

const X = [1,0,0], Y = [0,1,0], Z = [0,0,1], down = [0,0,-1];
const vertical = (x, y) => G.frameOf([x,y,0], Z, X, Y);
const front = p => G.frameOf(p, Y, X, down);
const dir = a => [Math.cos(a*rad), 0, Math.sin(a*rad)];
const advance = (p, axis, t) => G.add3(p, G.mul3(axis,t));
const n = x => +x.toFixed(2);
const repeat = (count, fn) => Array.from({length:count}, (_,i)=>fn(i)).join("");
const ring = (x,y,r,tone="lo") => `<circle class="iso-line" data-tone="${tone}" cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
const slot = (x,y,w,h,r=1,t="lo") => `<rect class="iso-line" data-tone="${t}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const screw = (x,y,r=3.5) => ring(x,y,r) + `<path fill="#767678" d="M${repeat(6,i=>n(x+r*.48*Math.cos(i*Math.PI/3))+" "+n(y+r*.48*Math.sin(i*Math.PI/3))+" ")}Z"/>`;
const dial = (r,count,mark) => ring(0,0,r) + repeat(count,i=>
  `<path class="iso-line" data-tone="${i%5?"lo":"mid"}" transform="rotate(${n(i*360/count)})" d="M0 ${-r}v${n(i%5?mark*.48:mark)}"/>`);
const line = (d,t="lo") => `<path class="iso-line" data-tone="${t}" d="${d}"/>`;

export function buildRig(verify = false) {
  const P = { azimuth:view.azimuth, elevation:view.elevation, origin:view.origin, scale:1/Math.sqrt(1.6) };
  const R = A.recorder(P);
  const T = turning(P,{recorder:R});
  const bench = T.group("spin",{turn:{pivot:[0,0],range:[-37,24]}});
  T.layer("station");
  T.stack(["station"]);
  const plate = (group,name,x,y,w,d,z,h,r,tone="mid",seams=[]) =>
    T.prism({name, group, plan:{x:x-w/2,y:y-d/2,w,d,r},z,h,steps:6,bevel:1.2,tone,details:{seams}});
  const cylinder = (group,name,F,s0,s1,r,tone="mid",details={}) =>
    T.round({name, group, F,s0,s1,r,tone,details});
  const face = (part,F,s,svg,side=1) => T.plane({part, o:advance(F.o,F.a,s),u:F.u,v:F.v,normal:G.mul3(F.a,side),svg});
  const bed = vertical(0,0);
  for(const x of [-422,422]) for(const y of [-167,167]) {
    const foot = vertical(x,y), key = "bed."+x+"."+y;
    const pad = cylinder(bench,key+".rubber",foot,-54,-46,25,"lo");
    pad.shapes[0].ground = true;
    cylinder(bench,key+".shoe",foot,-46,-36,[24,21],"lo",{seams:[-43]});
    cylinder(bench,key+".thread",foot,-36,-28,12,"lo",{seams:[-33,-31]});
  }
  plate(bench,"bed.chassis",0,0,944,422,-28,21,4,"lo");
  const table = plate(bench,"bed.cover",0,0,950,428,-7,7,4);
  face(table,bed,0,slot(-463,-202,926,404,2,"faint")+
    [-1,1].map(side=>[-1,1].map(end=>screw(side*450,end*188,4.2)).join("")).join("")+
    slot(-400,181,800,10,1) + repeat(157,i=>line(`M${-390+i*5} 191v-${i%10?i%5?3:5:8}`,i%10?"lo":"mid")));
  // A recessed, inclined console. Its display is a real plane of the bezel.
  plate(bench,"console.shoe",-47,101,198,101,0,7,6,"lo");
  T.prism({name:"console.cradle",group:bench,F:G.frameOf([-47,0,0],X,Y,Z),
    polygon:[[66,7],[128,7],[128,32.5],[66,79]],s0:-74,s1:74,bevel:1.2,tone:"lo"});
  const consoleFrame = G.frameOf([-47,102,67], [0,.6,.8], X, [0,.8,-.6]);
  const consoleBox = T.prism({name:"console.panel",group:bench,F:consoleFrame,polygon:[[-133,-76],[133,-76],[133,76],[-133,76]],round:2,s0:-12,s1:0,bevel:1,tone:"mid"});
  face(consoleBox,consoleFrame,0, slot(-124,-67,226,134,3,"mid")+slot(-121,-64,220,128,2,"lo")+
    `<g data-console="" transform="translate(-11 0)"></g>` +
    ring(116,47,6,"mid"));

  const [kx,ky] = joint;
  const knee = vertical(kx,ky);
  const shoe = plate(bench,"socket.plate",kx,ky,182,154,0,11,7,"mid",[4]);
  face(shoe,knee,11,[-1,1].map(i=>screw(76*i,-63,5)+screw(76*i,63,5)).join("")+ring(0,0,74));
  const disk = cylinder(bench,"socket.dial",knee,11,22,71,"mid",{seams:[14]});
  face(disk,knee,22,dial(68,60,6));
  cylinder(bench,"socket.shoulder",knee,22,30,[50,45],"mid");
  cylinder(bench,"socket.stem",knee,30,59,[34,24],"mid",{seams:[33,54]});
  cylinder(bench,"socket.seal",knee,59,62,24,"hi");
  cylinder(bench,"socket.grip",knee,62,79,28,"mid",{seams:[65,76]});
  cylinder(bench,"socket.jaw",knee,79,90,[23,20],"mid",{seams:[86]});
  tracker(T,bench,G);

  const [ax,ay] = arm.pivot, tower=vertical(ax,ay);
  const anchor=plate(bench,"pedestal.foot",ax,ay,174,162,0,11,3);
  face(anchor,tower,11,[-1,1].map(i=>screw(73*i,-67,5)+screw(73*i,67,5)).join(""));
  cylinder(bench,"pedestal.taper",tower,11,24,[75,65]);
  cylinder(bench,"pedestal.body",tower,24,54,65);
  cylinder(bench,"base.stator",tower,54,86,54,"hi");
  const base = T.group("base",{parent:bench,turn:{pivot:[ax,ay],range:[-18,18]}});
  cylinder(base,"base.bearing",tower,86,90,50);
  cylinder(base,"base.rotor",tower,90,115,54,"hi");
  cylinder(base,"base.neck",tower,115,155,[41,33],"hi");

  // Each link is one uninterrupted circular tube. Mill a single flat in a
  // joint housing for the tube so their surfaces meet instead of intersecting.
  function housing(group,name,F,s0,s1,r,flat) {
    const a=Math.acos(flat/r);
    const polygon=Array.from({length:49},(_,i)=>{
      const t=a+(Math.PI-a)*i/24;
      return [r*Math.cos(t),r*Math.sin(t)];
    });
    return T.prism({name,group,F,s0,s1,polygon,tone:"hi",bevel:0});
  }
  const pivot=(name,parent,point,axis=[0,-1,0])=>T.group(name,{parent,hinge:{point,axis,range:[-90,90]}});
  const {pivot:A0, offset, drop} = arm;
  const B0=advance(A0,dir(home.shoulder),arm.upper);
  const C0=advance(B0,dir(home.shoulder+home.elbow),arm.lower);
  const toolAxis=dir(rest.pitch), normal=dir(rest.pitch+90);
  const C1=advance(C0,Y,offset);
  const D=advance(C1,normal,-drop);
  const upper=pivot("shoulder",base,A0);
  const fore=pivot("elbow",upper,B0);
  const wrist=pivot("wrist",fore,C0);
  const bend=pivot("bend",wrist,D,normal);
  const roll=pivot("roll",bend,D,toolAxis);
  const endFace=(p,angle)=>G.frameOf(p,Y,dir(angle),dir(angle-90));
  const rim=(part,name,p,at,r,sign=1)=>{
    const F=G.frameOf(p,[0,sign,0],X,[0,0,-sign]);
    cylinder(part,name,F,at,at+3,[r,r-2],"mid");
  };
  // J2 and J3 use parallel, offset bearings. Their seams are functional.
  housing(base,"shoulder.stator",endFace(A0,-90),-38,48,46,29);
  rim(base,"shoulder.blind",A0,38,40,-1);
  cylinder(upper,"shoulder.bearing",front(A0),48,offset-43,38);
  housing(upper,"shoulder.rotor",endFace(A0,home.shoulder),offset-43,offset+43,45,29);
  rim(upper,"shoulder.cap",A0,offset+43,40);
  const upperF=G.frameAlong(advance(A0,Y,offset),dir(home.shoulder));
  cylinder(upper,"arm.tube",upperF,29,arm.upper-25,29,"hi");
  housing(upper,"elbow.stator",endFace(B0,home.shoulder+180),offset-43,offset+43,41,25);
  rim(upper,"elbow.cap",B0,offset+43,36);
  cylinder(fore,"elbow.bearing",front(B0),38,offset-43,33);
  const foreAngle=home.shoulder+home.elbow;
  housing(fore,"elbow.rotor",endFace(B0,foreAngle),-38,38,39,25);
  rim(fore,"elbow.blind",B0,38,33,-1);
  cylinder(fore,"forearm.tube",G.frameAlong(B0,dir(foreAngle)),25,arm.lower-20,24,"hi");
  housing(fore,"wrist.stator",endFace(C0,foreAngle+180),-34,37,34,20);
  rim(fore,"wrist.blind",C0,34,29,-1);

  // Three independent wrist axes: pitch about C, swivel along the short
  // offset C1–D, then spindle roll about the tool's own centreline.
  cylinder(wrist,"wrist.bearing",front(C0),37,offset-31,26);
  housing(wrist,"wrist.rotor",endFace(C0,rest.pitch-90),offset-31,offset+31,32,19);
  rim(wrist,"wrist.cap",C0,offset+31,27);
  const transverse=G.frameOf(D,normal,toolAxis,Y);
  cylinder(wrist,"swivel.stator",transverse,37,drop-19,23,"hi");
  cylinder(bend,"swivel.bearing",transverse,30,37,21);
  housing(bend,"swivel.rotor",transverse,-28,30,30,18);
  cylinder(bend,"swivel.cap",transverse,-31,-28,[24,26]);
  const spindle=G.frameOf(D,toolAxis,Y,normal);
  cylinder(bend,"spindle.stator",spindle,18,57,22,"hi");
  cylinder(roll,"spindle.bearing",spindle,57,61,20);
  cylinder(roll,"spindle.flange",spindle,61,arm.flange,23,"hi");
  cylinder(roll,"tool.sleeve",spindle,arm.flange,101,[18,12],"hi");
  // The two wrench flats on the collet show spindle roll at close range.
  const flatArc = sign=>Array.from({length:17},(_,i)=>{
    const angle=(i-8)*Math.asin(.8)/8;
    return [sign*10*Math.cos(angle),sign*10*Math.sin(angle)];
  });
  T.prism({group:roll,name:"tool.collet",F:spindle,s0:101,s1:112,
    polygon:[...flatArc(1),...flatArc(-1)],tone:"mid",bevel:0});
  cylinder(roll,"tool.shaft",spindle,112,arm.wrist-7,3,"hi");
  cylinder(roll,"tool.contact",spindle,arm.wrist-7,arm.wrist,[3,1],"hi");
  const sweep = angle=> pose(rest,angle);
  const reach = t=>pose({ x: 158 + 58*Math.sin(t), y: 41+33*Math.sin(2*t), z:275+93*Math.cos(t),pitch:-15-19*Math.cos(t),heading:13*Math.cos(t),twist:24*Math.sin(t)},16*Math.cos(t));
  const poses=()=>[...Array.from({length:62},(_,i)=>sweep(i-37)),...Array.from({length:91},(_,i)=>reach(i*Math.PI/45))];
  const out=T.build({statics:R.items,poses,verify});
  const svg=out.layerSvg("station",{width:view.width,height:view.height});
  return {R,T,P,out,svg,sweep,reach};
}
