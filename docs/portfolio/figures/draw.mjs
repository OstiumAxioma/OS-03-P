/**
 * Six Figure studies of a small, fictional planning bench. The index table
 * carries the same knee model through reconstruction, templating, point
 * registration, gap assessment, guidance and comparison with the plan.
 * These are static illustrations, with no patient data or measured results.
 *
 * Bill of parts, before geometry
 *   Bench   4 foot pads, 4 cups, chassis, lid, perimeter groove, 4 corner
 *           sockets, 2 rails, 4 stops, 4 stop screws, rule, index mark.
 *   Fixture pedestal, graduated ring, turntable, 6 countersunk holes, socket,
 *           collet, 2 clamp jaws, upright, head, cap, tibia, fibula, femur.
 *   CT      panel, bezel, glass, stem, shoe, louvers, scan sections, wheel.
 *   Plan    femoral shell, tibial tray and bearing, sizing samples on nests.
 *   Pose    stereo bar, lenses, gantry, landmark samples, tracked stylus.
 *   Gap     contact paddles, racks, independent dials, hubs, pins and knobs.
 *   Arm     turret, yoke, upper arm, elbow, forearm, wrist, tool, guide face.
 *   Verify  reference seat, pointer and paired orthographic contour display.
 *
 * Generation requires Node 20.10+ and the Anatomy kit. Set ANATOMY_HOME to
 * the directory containing kit/iso-kit.mjs if installed elsewhere.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'

const home = process.env.ANATOMY_HOME || join(homedir(), '.codex', 'skills', 'anatomy')
const kit = await import(pathToFileURL(join(home, 'kit', 'iso-kit.mjs')))


const width = 660, height = 520
const camera = { origin: [330, 389], scale: 2.0 / Math.sqrt(1.6), azimuth: 63, elevation: 21 }
const project = (x,y,z) => kit.iso([x,y,z], camera).map(n => Number(n.toFixed(2)))
const block = (x,y,w,d,r=2) => ({x:x-w/2,y:y-d/2,w,d,r})
const accent = '#ef5c24'
const ink = '#171a1d', graphite = '#43474a', mid = '#84898b', pale = '#b9bdbe', paper = '#fff'
const chrome = 'url(#metal)', black = 'url(#black)', bone = 'url(#bone)', shell = 'url(#shell)'
const repeat = (n, f) => Array.from({length:n},(_,i) => f(i)).join('')
const each = (items,f) => items.map(f).join('')
const fix = v => +v.toFixed(2)
const polar = (r,a) => [fix(r*Math.cos(a*Math.PI/180)),fix(r*Math.sin(a*Math.PI/180))]
const gradient = (name, colors, dir='') => `<linearGradient id="${name}" ${dir}>${each(colors,(c,i) =>
  `<stop offset="${fix(i/(colors.length-1))}" stop-color="${c}"/>`)}</linearGradient>`
const defs = `<defs>
  ${gradient('bone',['#c4c6c5','#f2f2ef','#fffffc','#f6f6f4','#e4e5e3','#ced0ce','#a5a8a7'])}
  ${gradient('metal',['#74797b','#e4e6e6','#fff','#dedfde','#919698','#606468','#d9dada'])}
  ${gradient('black',['#44484a','#616568','#282c30','#121315','#3d4044'])}
  ${gradient('shell',['#fdfefd','#f6f7f6','#dee0de','#b9bdc0'],'x1="15%" x2="77%" y2="96%"')}
  ${gradient('steel',['#494c51','#c6c9cd','#f3f4f5','#676b70','#292b2e','#92979b','#ddd','#464951'],'x1="0%" x2="95%" y2="50%"')}
  <radialGradient id="orb" cx="32%" cy="22%" r="78%"><stop stop-color="#fff"/><stop offset=".35" stop-color="#e4e6e4"/><stop offset=".84" stop-color="#8b9194"/><stop offset="1" stop-color="#4c5052"/></radialGradient>
  <filter id="fog" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="8"/></filter>
  <pattern id="porous" width="4" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-9)">
    <circle cx="1" cy="1" r=".26" fill="#666"/><circle cx="2.9" cy="2.45" r=".36" fill="#666"/>
  </pattern>
</defs>`

// Project planar motifs onto their host surfaces. Organic outlines use their
// own anterior projection so that both condyles remain legible at small sizes.
const group = (matrix,body,extra='') => `<g transform="${matrix}" ${extra}>${body}</g>`
const move = (x,y,body,scale=1) => group(`translate(${x} ${y}) scale(${scale})`,body)
const turn = (degrees,body) => group(`rotate(${degrees})`,body)
const face = (x,y,z,b) => group(kit.sideMatrix([x,y],z,camera,'left'),b)
const top = (x,y,z,b) => group(kit.topMatrix([x,y],z,camera,'x'),b)
const front = (x,y,z,b) => move(...project(x,y,z),b,2.0)
const shape = (kind,attr,fill,stroke,weight,extra='') =>
  `<${kind} ${attr} fill="${fill}" stroke="${stroke}" stroke-width="${weight}" ${extra}/>`
const path = (d,f='none',s=graphite,w=.55,extra) => shape('path',`d="${d}"`,f,s,w,extra)
const oval = (x,y,rx,ry,f,s=graphite,w=.55) => shape('ellipse',`cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"`,f,s,w)
const dot = (x,y,r,f,s='none',w=.45) => oval(x,y,r,r,f,s,w)
const rect = (x,y,w,d,r,f,s=graphite,t=.52) => shape('rect',`x="${x}" y="${y}" width="${w}" height="${d}" rx="${r}"`,f,s,t)
const soft = d => path(d,'none',mid,.32,'opacity=".68"')
const shade = (d,opacity=.35) => path(d,mid,'none',0,`opacity="${opacity}"`)
const texture = d => path(d,'url(#porous)','none',0,'opacity=".42"')
const line = (d,tone='lo') => kit.lineSvg(d,{tone})
const slab = (x,y,w,d,z,h,r=2,tone='mid',b=.6) =>
  kit.solidSvg(kit.slabOf(block(x,y,w,d,r),z,h,camera,6,Math.min(h/3,b)),{tone,crease:'lo'})
const round = (x,y,r,z,h,tone='mid',b=.45) =>
  kit.solidSvg(kit.cylinder(x,y,r,z,h,camera,48,Math.min(h/3,b)),{tone,crease:'lo'})
const ring = (x,y,r,z,tone='mid') => line(kit.ring(x,y,r,z,camera,52),tone)
const inset = (x,y,w,d,z,r=2,tone='lo') => line(kit.planOutline(block(x,y,w,d,r),z,camera),tone)
const bolt = (x,y,r=1.6) => move(x,y,dot(0,0,r,'#ededec',mid,.34)+
  path(kit.pathOf(Array.from({length:6},(_,i)=>polar(r*.55,i*60)),true),graphite,'none'))
const anchor = (x,y,z,w,d,r=1.6) => top(x,y,z,each([-1,1],i=>each([-1,1],j=>bolt(i*w/2,j*d/2,r))))
const index = (x,y,z,w,h=7) => {
  const ticks=kit.topTicks(x-w/2+4,x+w/2-4,4,5,y-h/2,z+.65,[h*.36,h*.7],camera)
  return slab(x,y,w,h,z,.65,.75,'lo',0)+line(ticks.minor,'mid')+line(ticks.major,'hi')
}
const bezel = (x,y,z,r,h) => round(x,y,r,z,h,'hi')+
  line(kit.knurl(x,y,r,z+.3,z+h-.3,Math.round(r*5),camera,.12),'mid')+
  ring(x,y,r-1.5,z+h,'mid')+ring(x,y,r-2.4,z+h,'lo')
function bench(){
  const bed=block(0,0,252,120,11)
  return `<path d="${kit.haloOf(bed,-17,10,camera)}" fill="#252b31" opacity=".14" filter="url(#fog)"/>`+
    each(kit.corners(bed,13),([x,y])=>round(x,y,7,-17,3)+round(x,y,6,-14,3))+
    slab(0,0,250,118,-11,4,10,'mid',1)+slab(0,0,252,120,-7,7,11,'mid',1.1)+
    inset(0,0,244,112,0,8)+anchor(0,0,0,232,100,2.2)+
    each([-43,38],y=>slab(0,y,216,5,0,1,1,'lo')+inset(0,y,215,1,1,.5,'mid')+
      each([-106,106],x=>slab(x,y,7,8,1,2,1,'mid')+top(x,y,3,bolt(0,0))))+
    index(-17,50,0,178)+top(90,50,0,rect(-12,-3.25,24,6.5,1,'#eceeec',pale)+
      bolt(-9.5,0,1.2)+bolt(9.5,0,1.2)+repeat(3,i=>rect(-6,i*1.3-1.5,[12,9,11][i],.57,0,mid,'none')))+
    face(-83,60,-4,repeat(15,i=>rect(i*3,-1.25,1.25,2.5,.6,mid,'none')))+
    face(71,60,-4,rect(-5,-1.25,10,2.5,.6,graphite,'none')+rect(9,-1.1,4,2.2,1,mid,'none'))
}
function socket(x){
  const ticks=kit.radialTicks(x,0,37,72,6,6,[2,4],camera)
  return round(x,0,39,0,3)+round(x,0,38,3,3)+ring(x,0,37,6)+
    line(ticks.minor,'mid')+line(ticks.major,'hi')+round(x,0,31,6,2.5)+
    ring(x,0,29,8.5,'lo')+top(x,0,8.5,repeat(6,i=>bolt(...polar(26,i*60+10))))+
    round(x,0,19,8.5,4,'mid')+bezel(x,0,12.5,17,6)+round(x,0,12,18.5,3,'hi')
}
// A slim back stay captures the top of the physical teaching model.
function stay(x,lift){
  const h=151+lift
  return slab(x,-29,16,9,8.5,5,1)+slab(x,-29,10,7,13.5,h-13.5)+
    slab(x,-29,14,10,h-7,8,2)+slab(x,-15,10,30,h+1,4,1)+
    round(x,0,11,h-2,7)+ring(x,0,8,h+5)+top(x,0,h+5,bolt(0,0,3.2))
}


// Posterolateral silhouettes. The dark parts in the plan are the implant
// templates, kept separate from the cut surface and both bone contours.
function tibia(cut){
  return path('M-24 14 Q-32 13 -33 20 C-33 23 -29 25 -28 30 L-24 61 Q-21 63 -18 60 L-22 30 Q-23 24 -18 21Z',bone)+
    soft('M-31 21Q-25 22 -25 30L-21 60')+
    path('M-31 6 Q-30 15 -24 18 C-17 25 -13 28 -12 37 L-10 58 Q-7 62 8 60 L10 38 C11 23 17 21 24 18 Q30 16 30 6 Z',bone,graphite,.62)+
    shade('M-31 6 Q-30 15 -24 18 C-17 25 -13 28 -12 37 L-10 58 Q-8 61 -6 59 L-8 34 Q-7 24 -13 20 Q-11 15 2 14 L23 13 L29 7Z')+
    shade('M5 58 Q6 33 11 26 Q14 21 20 15 Q7 18 5 25 Q0 30 5 58Z',.19)+
    soft('M-27 12 Q-24 15 -16 17 T-9 27 M-3 54 Q-7 36 -5 28 Q-4 22 -8 19 M9 44 Q9 28 15 23 M25 14 Q18 16 14 20')+
    texture('M-27 11 Q-25 16 -12 21 L-9 28 Q-6 23 2 19 Q21 17 27 10Z')+
    path('M-31 6 C-31 1 -20 0 -11 2 Q-6 3 -3 0 Q0 -2 4 1 C10 4 24 -1 29 4 C35 13 10 13 2 12 C-4 11 -26 15 -31 6Z',cut?'#c8cacc':'#e8e8e5')+
    (cut?texture('M-29 6 C-26 0 -10 6 0 2 C10 4 23 0 28 6 Q27 12 4 11 Q-28 14 -29 6Z'):
      path('M-27 6 Q-23 2 -9 5 Q-4 7 -12 9 Q-27 10 -27 6 M8 5 Q22 2 26 6 Q26 9 17 9 Q6 9 8 5Z',shell,pale,.38))
}
function femur(){
  return path('M-15 -63 L5 -63 C4 -47 6 -35 13 -29 Q18 -24 24 -23 C31 -21 33 -15 30 -10 C30 0 20 5 10 1 C3 0 7 -9 1 -10 C-4 -11 -5 -6 -10 -3 C-16 1 -29 -2 -31 -8 C-35 -16 -29 -25 -25 -28 C-19 -34 -14 -43 -15 -63Z',bone,graphite,.68)+
    shade('M-15 -63 C-14 -43 -19 -34 -25 -28 Q-16 -30 -11 -36 Q-9 -45 -11 -63Z',.22)+
    shade('M-30 -10 Q-21 -25 -11 -22 Q-6 -21 -4 -26 Q-3 -22 5 -17 Q11 -14 18 -19 C12 -14 9 -13 8 -9 Q7 -1 18 2 Q7 4 5 -5 Q3 -13 -3 -10 Q-9 -5 -11 -3 C-20 1 -29 -4 -30 -10Z',.37)+
    path('M-31 -11 C-28 -21 -19 -22 -13 -18 C-8 -15 -10 -8 -12 -5 C-20 1 -30 -3 -31 -11Z','url(#orb)',mid,.35)+
    path('M9 -7 C10 -15 18 -18 24 -15 C32 -12 28 -2 23 0 C17 3 8 1 9 -7Z','url(#orb)',mid,.37)+
    soft('M-27 -25 Q-20 -28 -14 -33 Q-10 -37 -8 -49 M-5 -22 Q0 -35 -3 -57 M4 -37 Q8 -23 19 -22 M-25 -16 Q-19 -20 -15 -15 M13 -9 Q16 -14 23 -12 M11 -18 Q8 -19 4 -23 M-21 -24 Q-14 -22 -9 -25')+
    texture('M-27 -24 Q-13 -31 -9 -36 Q0 -31 16 -24 L22 -20 Q10 -15 5 -14 Q-4 -23 -12 -20Z')+
    oval(-5,-62,10,2.4,'#eceeeb',mid,.43)
}
function femoralShell(){
  return path('M-29 -21 Q-19 -22 -15 -28 Q-4 -35 11 -31 C14 -28 16 -22 28 -20 C35 -12 33 3 25 5 Q17 9 9 4 C3 1 7 -10 1 -12 C-6 -13 -6 -5 -10 0 C-18 8 -30 2 -32 -6 Q-35 -13 -29 -21Z','url(#steel)',ink,.7)+
    path('M-28 -21 Q-15 -23 -15 -28 Q-7 -31 3 -31 C-10 -24 -7 -18 -11 -10 C-15 -2 -25 2 -29 -4 Q-33 -15 -28 -21Z',chrome,graphite,.44)+
    path('M10 -29 Q12 -21 20 -19 L28 -18 Q34 -6 25 3 C16 8 9 4 9 -3 Q10 -13 0 -19 Q8 -21 10 -29Z',chrome,graphite,.42)+
    path('M-27 -17 Q-30 -3 -22 -3 M-23 -19 Q-27 -6 -20 -5 M17 -17 Q22 -16 26 -16 Q30 -7 24 0 M12 -23 Q14 -20 17 -19','none',paper,.69)+
    path('M-10 -7 Q0 -23 8 -4 M-11 -24 Q-9 -27 -7 -28','none',ink,.49)
}
function tray(){
  return path('M-31 4 L-31 10 C-27 15 24 17 31 10 L31 5Z',black,ink)+
    path('M-31 4 C-28 -2 -17 2 -8 2 Q0 -4 8 2 C16 3 27 -1 31 5 C30 16 -32 14 -31 4Z',chrome,ink)+
    path('M-26 4 Q-22 0 -10 3 C-5 5 -19 11 -26 4 M10 4 Q19 0 27 5 C27 9 9 9 10 4Z','#f6f6f4',mid,.42)
}
function knee(x,stage){
  const lift=[0,6,14,6,15,20,5][stage]
  const planned=stage===2 || stage===6
  const spots=[[ -22,-13],[-16,-7],[-4,-21],[14,-8],[22,-3],
    [-23,12],[-15,9],[-7,19],[9,15],[23,11]]
  return socket(x)+stay(x-5,lift)+round(x-24,-6,5,8.5,9.5)+front(x,0,85,
    tibia(stage===5 || planned)+(planned ? tray():'')+
    move(0,-lift*.934,femur()+(planned?femoralShell():''))+
    (stage===3?each(spots,([u,v])=>move(u,v-(v<0?lift*.934:0),
       dot(0,0,2.1,paper,ink,.47)+dot(0,0,1.12,ink))):''))+
    each([-1,1],s=>slab(x+s*11.5,3,5,9,18.5,7,1,'mid')+top(x+s*11.5,3,25.5,bolt(0,0,1.2)))
}

function ctSection(t=1,edge=paper){
  const frame = 'M-39 1 C-41 -19 -20 -30 -4 -28 C21 -31 38 -20 39 -2 C43 17 25 27 7 28 C-6 30 -37 27 -39 1Z'
  const condyle = 'M-29 -3 C-29 -14 -16 -18 -8 -14 Q0 -11 7 -14 C21 -18 29 -10 29 -3 C30 11 24 17 17 18 C3 20 9 5 1 3 C-8 1 -4 18 -16 17 C-25 17 -30 8 -29 -3Z'
  return path(frame,'#40454b','#a2a5a4',.48)+
    move(0,0,path(frame,'#6b7073','none'),.89)+
    path('M-35 0 Q-26 12 -22 19 Q-32 19 -35 0 M-4 9 Q-1 14 3 9 Q10 27 -3 23Z','#373b40','none')+
    move(0,0,path(condyle,'#c3c6c5',edge,1.55)+move(0,0,path(condyle,'#85898e','none')+texture(condyle),.87),t)+
    path('M-10 -20 Q-1 -27 9 -21 Q3 -15 0 -17 Q-9 -15 -10 -20Z','#aeb1b4',paper,1.15)+
    dot(-1,13,1.9,'#979b9e')+dot(4,13.5,1.4,mid)
}
function monitor(x,view){
  const y=-26
  return slab(x,y-6,54,24,0,4,3)+anchor(x,y-6,4,46,16,1)+slab(x,y-6,22,8,4,43,2)+
    slab(x,y-4,116,8,43,99,3,'hi',1)+slab(x,y+.6,114,1.2,44,97,1,'mid')+
    face(x,y+1.2,92.5,
      rect(-55,-46,110,90,2,ink,ink)+rect(-53,-44,106,86,1,'#23272b',graphite,.5)+view+
      repeat(8,i=>rect(-51+i*2.3,45.5,.64,1,0,pale,'none'))+dot(49,45.7,.8,ink))+
    top(x,y-4,142,repeat(23,i=>rect(-41+2.55*i,-1.5,1,3,.5,mid,'none'))+bolt(53,0,1.4))
}
function reconstruct(){
  const view=move(-8,-2,ctSection(1,accent),.98)+
    path('M-8 -44V-34M-8 31V42M-53 -2H-49M32 -2H35M35 -44V42','none','#ddd',.46)+
    repeat(3,i=>move(44,-27+i*26,rect(-8,-11,16,22,1,'#17191a',i===1?paper:graphite,.63)+move(0,0,ctSection(.8+i*.09),.18)))+
    repeat(6,i=>rect(-49+i*4,36,2.6,1,0,i<4?paper:mid,'none'))
  return monitor(-61,view)+knee(61,1)+
    slab(-59,9,106,45,0,4,3)+anchor(-59,9,4,97,37,1.4)+
    each([-9,-1,7,15,23],(y,i)=>slab(-77,y,49,1.8,4,35,1,'mid',.2)+
      face(-77,y+.9,22,rect(-23,-16,46,31,.9,'#292d30',ink,.38)+move(0,-.5,ctSection(.8+i*.05),.49)))+
    slab(-77,27,56,4,4,5,1)+top(-77,27,9,each([-24,24],x=>bolt(x,0,1.15)))+
    bezel(-28,10,4,14,8)+round(-28,10,10,12,1.8)+top(-28,10,13.8,path('M0 0 L6 -8','none',ink,1)+dot(0,0,1,ink))
}


function sizing(){
  // A main template seats on the model. Two smaller representative sizes
  // stand on separate nests, with the paired bearing directly in front.
  const nests = each([23,86],(x,i)=>{
    const size=[.68,.86][i]
    return slab(x,-9,58,40,0,5,3)+anchor(x,-9,5,50,32,1.25)+
      round(x,-9,19,5,3)+round(x,-9,6,8,69)+round(x,-9,9,77,4)+
      front(x,-9,76,move(0,0,femoralShell(),size))+
      slab(x,21,58,19,0,4,2)+front(x,21,14,move(0,0,tray(),size))
  })
  // Exchangeable template clamp, on a ruled upright.
  return slab(-104,0,17,49,0,5,2)+anchor(-104,0,5,11,42,1.1)+
    slab(-104,0,12,9,5,126,1)+face(-104,4.5,131,repeat(31,i=>path(`M-6 ${i*4+2}h${i%5?4:8}`,'none',mid,.42)))+
    each([78,107],z=>slab(-104,0,17,14,z,8,1)+slab(-83,0,25,6,z+2,3,1,'hi')+
      (z===78 ? face(-83,3,z+3.5,rect(5,-1.5,7.5,3,.35,accent,'none')):'')+
      face(-104,7,z+4,dot(0,0,2.6,chrome,graphite)+bolt(0,0,1.25)))+
    knee(-42,2)+nests
}
function lens(){
  return dot(0,0,10,'#d5d7d5',graphite)+dot(0,0,8.3,ink)+
    repeat(14,i=>dot(...polar(6.8,i*360/14),.59,paper))+dot(0,0,5,'#303438',pale,.35)+
    dot(0,0,3,ink,mid)+dot(-1.45,-1.7,1.2,paper)+dot(1,.9,.7,mid)
}
function trackedTip(){
  const shaft=path('M0 0 L20 -2 L27 -1.4 V1.4 L20 2Z',chrome,ink)+
    rect(20,-3.2,7,6.4,.75,shell)+rect(26,-4.8,60,9.6,3,black,ink)+
    repeat(10,i=>path(`M${31+i*1.9} -4.7v9.4`,'none',pale,.36))+
    rect(53,-6,8,12,1,chrome)+rect(77,-5.5,5,11,1,shell)+
    dot(0,0,2.1,accent,ink,.46)+dot(0,0,3.9,'none',accent,.62)
  const fiducials=path('M56 -5 L35 -24 L38 -28 L55 -22 L69 -35 L73 -30 L60 -17 L80 -16 L81 -11 L61 -12 L59 -5Z',shell,ink)+
    each([[36,-26],[71,-34],[82,-14]],([a,b])=>dot(a,b,5,'url(#orb)',ink,.65)+dot(a-1.7,b-1.8,1.05,paper))
  return turn(-30,shaft+fiducials)
}
function registration(){
  const x=-88,y=-14
  return slab(x,y,32,35,0,4,3)+anchor(x,y,4,24,27)+bezel(x,y,4,12,6)+
    round(x,y,5,10,93)+round(x,y,7,103,10)+round(x,y,6,113,12)+
    slab(x,y,81,15,125,27,4,'hi')+
    face(x,y+7.5,138.5,rect(-39,-11.5,78,23,6,'#dde0df',mid)+each([-26,26],u=>move(u,0,lens()))+
      rect(-10,-4,20,8,2,black)+dot(-5,0,1.1,paper)+dot(5,0,1.1,pale))+
    knee(-4,3)+front(-4,0,85,move(22,-8.6,trackedTip()))+
    slab(85,0,42,41,0,4,3)+anchor(85,0,4,35,34,1.3)+
    each([-11,11],v=>slab(85,v,23,6,4,5,1)+each([-8,8],u=>slab(85+u,v,5,6,9,7,1)))
}
function dial(angle){
  return dot(0,0,23,chrome,graphite,.65)+dot(0,0,21,ink,ink)+dot(0,0,19,paper,graphite)+
    dot(0,0,17.8,'none',pale)+repeat(60,i=>turn(i*6,path(`M0 -17.8v${i%5?2:4}`,'none',i%5?mid:ink,i%5?.4:.85)))+
    turn(angle,path('M-.4 -16.5 L.5 -16.5 L1.4 4 L-1.4 4Z',ink,'none'))+
    dot(0,0,2.7,ink)+dot(0,0,1,chrome)+each([-6,6],u=>bolt(u,7,.95))
}
function assess(){
  const x=-47
  return knee(x,4)+front(x,0,85,
    each([-14,14],(u,i)=>move(u,0,
      move(0,i?0:-2.5,path('M-10 -12 Q-3 -14 11 -11 L11 -9 L-10 -9Z',black,ink))+
      path('M-11 0 L11 1 L11 4 L-11 3Z',black,ink)+rect(-3,i?-9:-11.5,6,i?9:11.5,1,i?chrome:accent)+
      path(i?'M0 -5L23 -2':'M0 -5L18 -2L27 -3','none',graphite,2.5)+dot(0,-5,2,ink)))+
    rect(37,-8,9,15,1,shell)+rect(45,-5,7,7,1,chrome))+
    slab(57,0,107,61,0,5,4)+anchor(57,0,5,98,52,1.5)+
    each([29,85],(u,i)=>round(u,-10,13,5,6)+round(u,-10,7,11,54)+
      each([17,20,56,59],z=>line(kit.sideArc(u,-10,7,z,camera),'lo'))+
      round(u,-10,10,65,7)+round(u,-10,5,72,21)+
      slab(u,-10,16,12,93,12,2)+face(u,-4,117,dial(i?23:-18))+
      bezel(u,14,5,11,9)+round(u,14,8,14,2.5)+top(u,14,16.5,turn(i?23:-18,path('M0 0 V-8','none',ink,.9)+dot(0,0,.95,ink))))+
    slab(57,-5,73,10,64,8,1)+face(57,0,68,each([-28,28],u=>bolt(u,0,2)))+
    slab(9,-5,19,10,64,8,1)+slab(6,-5,7,6,72,21,1)+
    slab(6,-5,11,10,90,7,1)+face(6,0,93.5,bolt(0,0,1.7))
}


function joint(x,y,r){
  return move(x,y,dot(1.8,-2,18,'#b3b6b8',ink)+dot(0,0,18,shell,ink,.77)+
    dot(0,0,15.4,black,ink,.62)+dot(0,0,13,'#e8eaea',graphite)+
    repeat(8,i=>bolt(...polar(10.55,i*45),1.05))+dot(0,0,7.9,'none',mid,.33)+
    dot(0,0,6.4,paper,mid,.53)+dot(0,0,4.5,'#d8dbda',pale,.33),r/18)
}
function link(x,y,u,v,r){
  const d=fix(Math.hypot(u-x,v-y)), h=fix(r*.8)
  const body=`M0 ${-r} H12 L${d-13} ${-h} H${d} V${h} H${d-13} L12 ${r} H0Z`
  return move(x,y,turn(fix(Math.atan2(v-y,u-x)*180/Math.PI),
    move(1,-3,path(body,'#b6babb',graphite))+path(body,shell,ink,.74)+
    path(`M9 ${fix(-r+3)} L${d-12} ${fix(-h+3)} M9 ${fix(r-3)} L${d-12} ${fix(h-3)}`,'none',mid,.35)+
    rect(18,-4,d-34,8,4,'#e3e6e7',pale,.36)+
    each([21,d-19],q=>bolt(q,0,1.3))))
}
function guide(){
  const arm = link(0,0,12,-82,16)+joint(0,0,20)+
    link(12,-82,-29,-142,13)+joint(12,-82,17)+
    link(-29,-142,-56.55,-86.71,11)+joint(-29,-142,14)+
    move(-56.55,-86.71,turn(-7,
      rect(-14,-10,19,28,5,shell,ink)+rect(-29,8,30,14,3,black,ink)+
      repeat(5,i=>rect(-23+i*2.45,9,.6,12,.3,mid,'none'))+
      rect(-34,8,6,14,1,chrome,ink)+rect(-40,11,6,8,1,black,ink)))+
    joint(-56.55,-86.71,12)
  return knee(-59,5)+slab(84,0,67,66,0,5,6)+anchor(84,0,5,54,54,2)+
    round(84,0,30,5,4,'hi')+round(84,0,28,9,6)+round(84,0,26,15,4,'hi')+
    round(84,0,21,19,13)+ring(84,0,18,32)+
    front(84,0,42,arm)+
    front(-59,0,85,path('M-12 -5 L25 -7 L34 -5 L34 -2 L-12 -2 Z',black,ink,.62)+
      path('M-12 -2 L-10 -1 L-8 -2 L-6 -1 L-4 -2 L-2 -1 L0 -2 L2 -1 L4 -2 L6 -1 L8 -2','none',ink,.58)+
      rect(21,-8,9,8,1,accent,ink))
}
function compare(){
  const slice = color => path('M-11 -36 L5 -36 Q4 -24 11 -18 Q21 -12 16 -3 Q11 2 4 -5 Q-1 -9 -4 -4 Q-14 1 -17 -7 Q-20 -13 -13 -20 Q-8 -25 -11 -36Z M-16 2 L17 2 Q18 7 12 11 Q6 14 6 36 H-5 Q-5 17 -11 11 Q-17 8 -16 2Z','#565b5e','#f5f7fa',.67)+
    path('M-15 -11 Q-15 -5 -8 -5 Q0 -13 7 -6 Q14 -3 15 -10 M-16 6 H16','none',pale,.55)+
    path('M-20 0 H20 M0 -40 V40','none','#b7babc',.35)+
    path('M-17 -12 L-16 -5 Q-12 0 -4 -6 Q0 -10 7 -5 Q15 1 17 -11 M-17 2 L17 2 M-14 4 H15','none',color,1.32)
  const view=move(-25,-1,slice(paper),.89)+move(25,-1,turn(4,slice(accent)),.89)+
    path('M0 -44V42','none',mid,.45)+repeat(5,i=>rect(-48+i*4,36,3,.9,0,mid,'none'))
  return monitor(48,view)+knee(-62,6)+
    slab(-104,8,17,37,0,4,3)+anchor(-104,8,4,11,28,1.3)+round(-104,8,6,4,5)+
    round(-104,8,3.5,9,74)+slab(-104,8,13,11,83,10,1)+slab(-91,8,13,4,86,4,1,'hi')+
    round(-104,8,3.5,93,16)+bezel(-104,8,109,5.5,5)+
    face(-104,13.5,88,bolt(0,0,2))+
    slab(56,10,101,35,0,4,3)+anchor(56,10,4,92,26,1.3)+
    top(49,10,4,rect(-33,-11,66,22,2,'#e7eae9',mid)+
      repeat(3,j=>repeat(11,i=>rect(-31+i*5.68,-9+j*6.2,5,5,.6,paper,mid,.32))))+
    bezel(92,10,4,9,4)+top(92,10,8,bolt(0,0,1.5))
}

// A reduced palette keeps the files portable to SVG renderers lacking CSS
// variable support. The kit supplies extrusion, four-tone faces and edges.
const styles = `<style>
  .iso-fill {fill:#f6f7f6}
  .iso-top {fill:#fff}
  .iso-shade[data-shade="0"] {fill:#b8bcbd}
  .iso-shade[data-shade="1"] {fill:#c9ccce}
  .iso-shade[data-shade="2"] {fill:#dfe1e0}
  .iso-shade[data-shade="3"] {fill:#eff0ef}
  .iso-line {stroke:#a1a6a8;fill:none;stroke-width:.87}
  .iso-line[data-tone="faint"] {stroke:#cbcfd0}
  .iso-line[data-tone="lo"] {stroke:#9da1a3}
  .iso-line[data-tone="mid"] {stroke:#5a6064}
  .iso-line[data-tone="hi"] {stroke:#25292d;stroke-width:1.1}
</style>`
const figures = [
  ['CT 切片与膝关节骨模型重建',reconstruct],
  ['股骨与胫骨假体模板规划',sizing],
  ['双目跟踪与两块骨模型的配准采点',registration],
  ['关节内外侧间隙的示意对照',assess],
  ['机械臂引导工具对齐规划切面',guide],
  ['假体轮廓与规划参考的对照',compare],
]
for(const [i,[label,draw]] of figures.entries()){
  const body = styles+defs+`<rect width="${width}" height="${height}" fill="white"/>`+
    `<g stroke-linejoin="round" stroke-linecap="round">${bench()}${draw()}</g>`
  const svg = kit.figureSvg({width,height,label,body}).replace('<svg ',`<svg width="${width}" height="${height}" `)
  writeFileSync(new URL(`0${i+1}.svg`,import.meta.url),svg)
}
