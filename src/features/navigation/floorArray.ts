import * as THREE from "three/webgpu";
import { batch, block, part } from "./assembly";
import { outline } from "./deck";
import { floorLayout, pitch } from "./floorLayout";
import { rails, stations } from "./layout";
import type { Materials } from "./materials";

const unitPitch = 0.466;
const size = pitch / unitPitch;
const capHeight = 0.201;
const travel = 0.24;

function actuator(m: Materials) {
  const unit = new THREE.Group();
  // The lip seats on the guide at rest. The stem stays engaged at full lift.
  const shell = new THREE.ExtrudeGeometry(outline(0, 0, 0.405, 0.405, 0.027), {
    depth: 0.128, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 1
  });
  part(unit, shell.rotateX(-Math.PI / 2), m.ivory, 0, capHeight - 0.135, 0);
  block(unit, m.graphite, 0.373, 0.025, 0.373, 0, 0.0465, 0);
  block(unit, m.cast, 0.293, 0.29, 0.293, 0, -0.111, 0);
  const ring = new THREE.RingGeometry(0.1215, 0.128, 48);
  part(unit, ring.rotateX(-Math.PI / 2), m.chassis, 0, capHeight + 0.001, 0);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      block(unit, m.chassis, 0.014, 0.002, 0.051, side * 0.166, capHeight, end * 0.137);
    }
    const z = side * 0.211;
    block(unit, m.graphite, 0.304, 0.023, 0.006, 0, capHeight - 0.065, z);
    block(unit, m.cast, 0.269, 0.012, 0.008, 0, capHeight - 0.059, z);
    block(unit, m.chassis, 0.161, 0.025, 0.022, 0, capHeight - 0.099, z);
    for (const end of [-1, 1]) {
      const stay = block(unit, m.chassis, 0.019, 0.102, 0.022, 0.105 * end, capHeight - 0.137, z);
      stay.rotation.z = end * 0.66;
      block(unit, m.chassis, 0.013, 0.045, 0.012, side * 0.208, capHeight - 0.115, end * 0.14);
    }
  }
  batch(unit);
  return unit;
}

export function floorArray(m: Materials) {
  const cells = floorLayout(rails, Object.values(stations)).map(site => ({
    ...site, height: 0, velocity: 0, target: 0, peak: 0
  }));
  const group = new THREE.Group();
  const matrix = new THREE.Matrix4().makeScale(size, size, size);
  function guide(width: number, cut: number, depth: number, material: THREE.Material) {
    const frame = outline(0, 0, width, width, cut);
    frame.holes.push(new THREE.Path(outline(0, 0, 0.303, 0.303, 0).getPoints().reverse()));
    const geo = new THREE.ExtrudeGeometry(frame, { depth, bevelEnabled: false });
    return new THREE.InstancedMesh(geo.rotateX(-Math.PI / 2), material, cells.length);
  }
  const sockets = guide(unitPitch - 0.01, 0.031, 0.012, m.chassis);
  const sleeves = guide(0.345, 0.012, 0.022, m.graphite);
  cells.forEach(({ x, z }, i) => {
    sockets.setMatrixAt(i, matrix.setPosition(x, 0, z));
    sleeves.setMatrixAt(i, matrix.setPosition(x, 0.012 * size, z));
  });
  group.add(sockets, sleeves);
  const instances = actuator(m).children.map(child => {
    const mesh = child as THREE.Mesh;
    mesh.updateMatrix();
    mesh.geometry.applyMatrix4(mesh.matrix);
    const copies = new THREE.InstancedMesh(mesh.geometry, mesh.material, cells.length);
    copies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    copies.frustumCulled = false;
    group.add(copies);
    return copies;
  });

  function positionCaps() {
    cells.forEach((cell, i) => {
      matrix.setPosition(cell.x, cell.height * size, cell.z);
      for (const mesh of instances) mesh.setMatrixAt(i, matrix);
    });
    for (const mesh of instances) mesh.instanceMatrix.needsUpdate = true;
  }
  positionCaps();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -capHeight * size);
  const cursor = new THREE.Vector3();
  let moving = false;
  let lastReduced = false;

  function aim(ray: THREE.Ray | null) {
    // Pick against the rest plane. A rising cap cannot push the pointer onto
    // its neighbour, and the banks are never registered as project links.
    const point = ray?.intersectPlane(plane, cursor);
    let changed = false;
    for (const cell of cells) {
      const distance = point ? Math.hypot(point.x - cell.x, point.z - cell.z) / pitch : Infinity;
      const target = 0.32 * (1 - THREE.MathUtils.smoothstep(distance, 0, 1.8));
      if (cell.target !== target) changed = true;
      cell.target = target;
      // Preserve quick passes that arrive and leave between two draws.
      cell.peak = Math.max(cell.peak, target);
    }
    if (changed) moving = true;
    return changed;
  }

  function update(dt: number, reduced: boolean, retract: number) {
    group.position.y = -retract * (capHeight + travel + 0.01) * size;
    group.visible = retract < 1;
    if (!moving && lastReduced === reduced) return false;
    lastReduced = reduced;
    if (reduced) {
      for (const c of cells) {
        c.height = c.target * 0.12;
        c.velocity = c.peak = 0;
      }
      moving = false;
      positionCaps();
      return false;
    }

    // Coupled damped springs. All velocities use the previous heights, so the
    // wave moves at the same speed along both axes regardless of draw order.
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      moving = false;
      for (const c of cells) {
        let pull = 0;
        for (const j of c.neighbours) pull += cells[j].height - c.height;
        const target = Math.max(c.target, c.peak);
        c.peak = 0;
        const force = 260 * (target - c.height) + 105 * pull - 19 * c.velocity;
        c.velocity += force * h;
        if ((c.height === 0 && c.velocity < 0) || (c.height === travel && c.velocity > 0)) c.velocity = 0;
        else if (Math.abs(c.velocity) > 0.001 || Math.abs(force) > 0.04) moving = true;
      }
      for (const c of cells) {
        c.height = THREE.MathUtils.clamp(c.height + h * c.velocity, 0, travel);
        if (c.height === 0 || c.height === travel) c.velocity = 0;
      }
    }
    positionCaps();
    return moving;
  }
  return { group, aim, update };
}
