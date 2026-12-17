import * as THREE from "three/webgpu";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import {
  dot, float, max, mix, pass, renderOutput, rtt, screenCoordinate,
  screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4
} from "three/tsl";
import { curvature } from "./layout";

export function drawing(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.OrthographicCamera) {
  const beauty = pass(scene, camera, { samples: 0 });
  const surface = beauty.getTextureNode("output");
  const depth = beauty.getTextureNode("depth");
  // Passing null asks r178 to reconstruct the normal from opaque depth.
  const occlusion = ao(depth, null!, camera);
  occlusion.resolutionScale = 0.7;
  occlusion.radius.value = 0.29;
  occlusion.thickness.value = 0.4;
  occlusion.distanceExponent.value = 1.45;
  occlusion.samples.value = 12;
  occlusion.scale.value = 1.3;

  // Depth is linear for the orthographic camera. Compare opposite slopes so
  // inclined plates stay clean. Large steps are silhouettes, smaller ones
  // describe seams and changes in the direction of a machined surface.
  const units = uniform(1);
  const texel = screenSize.reciprocal();
  const dx = vec2(texel.x, 0);
  const dy = vec2(0, texel.y);
  const at = (x: number, y: number) => depth.sample(screenUV.add(texel.mul(vec2(x, y)))).r;
  const xx = at(-1, 0).add(at(1, 0)).sub(at(0, 0).mul(2));
  const yy = at(0, -1).add(at(0, 1)).sub(at(0, 0).mul(2));
  // Ink only the near side of an occluding edge, not both adjacent pixels.
  const step = max(xx, yy).mul(units);
  const seam = smoothstep(0.32, 1.88, step).mul(0.46);
  const silhouette = smoothstep(2.3, 12, step).mul(0.39);
  const contact = mix(1, occlusion.getTextureNode().r, 0.75);
  const sceneColor = renderOutput(vec4(surface.rgb.mul(contact), 1), renderer.toneMapping, renderer.outputColorSpace).rgb;
  const light = dot(sceneColor, vec3(0.253, 0.627, 0.12));
  const chroma = sceneColor.sub(light);
  const ink = vec3(0.08, 0.089, 0.097);
  const mid = vec3(0.43, 0.451, 0.465);
  const paper = vec3(0.939, 0.948, 0.952);
  const shade = mix(ink, mid, smoothstep(0.07, 0.58, light));
  const ground = mix(shade, paper, smoothstep(0.49, 0.991, light));
  // Compress chroma separately from the luminance of the machined highlights.
  const pigment = smoothstep(0.055, 0.21, chroma.length());
  const base = mix(ground, vec3(dot(ground, vec3(0.253, 0.627, 0.12))), pigment);
  const copper = smoothstep(0.16, 0.44, sceneColor.r.sub(sceneColor.g));
  const enamel = base.add(chroma.mul(mix(0.22, 0.60, pigment).add(copper.mul(0.16)))).clamp(0.045, 1);
  const background = uniform(new THREE.Vector3());
  const floorLight = dot(enamel, vec3(0.253, 0.627, 0.12)).div(0.891);
  const tinted = mix(background.mul(floorLight), enamel, surface.a);
  const plate = rtt(vec4(mix(tinted, ink, seam.add(silhouette)), 1), null, null, { type: THREE.UnsignedByteType });

  // Sample the finished plate through a curved screen. A static phosphor mask
  // and sub-pixel registration offset keep the camera still when input stops.
  const p = screenUV.sub(0.5);
  const radius = dot(p, p);
  const q = p.mul(radius.sub(0.51).mul(curvature).add(1)).add(0.5);
  const center = plate.sample(q).rgb;
  const left = plate.sample(q.sub(dx.mul(0.56))).rgb;
  const right = plate.sample(q.add(dx.mul(0.56))).rgb;
  const above = plate.sample(q.sub(dy.mul(0.56))).rgb;
  const below = plate.sample(q.add(dy.mul(0.56))).rgb;
  const signal = center.mul(0.76).add(above.add(below).mul(0.06))
    .add(left.mul(vec3(0.105, 0.06, 0.015))).add(right.mul(vec3(0.015, 0.06, 0.105)));
  const line = screenCoordinate.y.mul(1.81).add(radius.mul(9)).sin().mul(0.018);
  const phase = screenCoordinate.x.mul(1.415).add(screenCoordinate.y.mul(0.062));
  const grille = vec3(phase, phase.add(2.094), phase.add(4.189)).sin().mul(0.012);
  const scan = float(1.013).sub(radius.mul(radius).mul(0.48)).add(line).add(grille);
  const output = new THREE.PostProcessing(renderer);
  output.outputColorTransform = false;
  output.outputNode = vec4(signal.mul(scan), 1);
  const size = new THREE.Vector2();
  return {
    setBackground(css: string) {
      const { r, g, b } = new THREE.Color(css).convertLinearToSRGB();
      background.value.set(r, g, b);
    },
    render() {
      renderer.getDrawingBufferSize(size);
      units.value = (camera.far - camera.near) * size.x / (camera.right - camera.left);
      output.render();
    },
    dispose() {
      output.dispose();
      plate.renderTarget?.dispose();
      plate.dispose();
      occlusion.dispose();
      beauty.dispose();
    }
  };
}
