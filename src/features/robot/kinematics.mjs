// All lengths are mm and angular inputs/outputs are degrees. The UR5e link
// spacing is uniformly scaled to the bench. The probe is a separate adapter.
const scale = 0.8;
export const arm = {
  pivot: [-330, 41 - 133.3 * scale, 54 + 162.5 * scale],
  upper: 425 * scale, lower: 392.2 * scale,
  offset: 133.3 * scale, drop: 99.7 * scale, flange: 99.6 * scale,
  wrist: 99.6 * scale + 96
};
export const joint = [240, 41, 268];
export const view = { width: 1310, height: 1050, azimuth: 66, elevation: 23, origin: [655, 770] };
export const rad = Math.PI / 180;
export const rest = { x: 144, y: 41, z: 324, pitch: -28, heading: 0, twist: 0 };

const { sin, cos, hypot, atan2 } = Math;
const { pivot:[cx,cy,cz], upper:a, lower:b, offset, drop, wrist:length } = arm;

// Invert a tool frame. First remove the end effector, then intersect the
// offset wrist plane with the vertical axis of the base. Choose elbow up.
export function solve({ x,y,z, pitch, heading=0, twist=0 }) {
  const tilt=pitch*rad, angle=heading*rad;
  const tx=cos(angle)*cos(tilt), ty=sin(angle)*cos(tilt), tz=sin(tilt);
  const dx=x-cx-length*tx, dy=y-cy-length*ty;
  const ray=hypot(dx,dy);
  if(ray<offset) return null;
  const base=atan2(dy,dx)-Math.asin(offset/ray);
  const forward=tx*cos(base)+ty*sin(base), side=ty*cos(base)-tx*sin(base);
  const p=atan2(tz,forward);
  const bend=atan2(side,hypot(forward,tz));
  const u=Math.sqrt(ray*ray-offset*offset)-drop*sin(p);
  const v=z-cz-length*tz+drop*cos(p);
  const k=(u*u+v*v-a*a-b*b)/(2*a*b);
  if(!Number.isFinite(k)||Math.abs(k)>1) return null;
  const elbow=-Math.acos(k);
  const shoulder=atan2(v,u)-atan2(b*sin(elbow),a+b*cos(elbow));
  // Roll compensates for the changing wrist normal. A zero twist keeps
  // the slot transverse to the planned surface as the guide is moved.
  const normal=sin(angle-base)*sin(p);
  const tangent=cos(angle-base)*cos(bend)+sin(angle-base)*cos(p)*sin(bend);
  return {base:base/rad, shoulder:shoulder/rad, elbow:elbow/rad,
    wrist:(p-shoulder-elbow)/rad, bend:bend/rad, roll:twist+atan2(normal,tangent)/rad};
}

export function frameOf(q) {
  const s=q.shoulder*rad, e=s+q.elbow*rad, p=e+q.wrist*rad;
  const h=q.base*rad, j=q.bend*rad, r=q.roll*rad;
  const u=a*cos(s)+b*cos(e)+drop*sin(p);
  const v=a*sin(s)+b*sin(e)-drop*cos(p);
  const world=(x,y,z)=>[x*cos(h)-y*sin(h), x*sin(h)+y*cos(h),z];
  const axis=world(cos(p)*cos(j),sin(j),sin(p)*cos(j));
  const lateral=world(-cos(p)*sin(j),cos(j),-sin(p)*sin(j));
  const normal=world(-sin(p),0,cos(p));
  const across=lateral.map((n,i)=>n*cos(r)+normal[i]*sin(r));
  const point=world(u,offset,v).map((n,i)=>n+arm.pivot[i]+length*axis[i]);
  return { point,axis,across };
}

export const home=solve(rest);
export function pose(target,spin) {
  const q=solve(target);
  if(!q)return null;
  return { spin, base:q.base-home.base, shoulder:q.shoulder-home.shoulder, elbow:q.elbow-home.elbow,
    wrist:q.wrist-home.wrist, bend:q.bend-home.bend, roll:q.roll-home.roll };
}
