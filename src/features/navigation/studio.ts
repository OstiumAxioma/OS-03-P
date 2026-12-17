import * as THREE from "three/webgpu";
import { texture, screenUV, nodeObject, float, output, vec4 } from "three/tsl";

// Linear radiance of a photographic sweep. Narrow flags give the cylindrical
// fittings a dark edge between the two long strips of reflected light.
function studioMap() {
  const w = 1024, h = w / 2;
  const pixels = new Uint16Array(w * h * 4);
  const half = THREE.DataUtils.toHalfFloat;
  const ramp = THREE.MathUtils.smoothstep;
  function panel(u: number, v: number, width: number, height: number, feather: number) {
    return (1 - ramp(Math.abs(u), width - feather, width + feather))
         * (1 - ramp(Math.abs(v), height - feather, height + feather));
  }
  for (let j = 0; j < h; j++) {
    const latitude = Math.PI * ((j + 0.5) / h - 0.5);
    const y = Math.sin(latitude);
    const r = Math.cos(latitude);
    for (let i = 0; i < w; i++) {
      const longitude = 2 * Math.PI * ((i + 0.5) / w - 0.5);
      const x = Math.cos(longitude) * r, z = Math.sin(longitude) * r;
      const floor = ramp(-y, 0.05, 0.78);
      const ceiling = ramp(y, 0.28, 1);
      const grey = 0.045 + 0.91 * floor + 0.49 * ceiling;
      const key = x < 0 ? panel(z + 0.23 * y, y - 0.57, 0.55, 0.29, 0.11) * 3.7 : 0;
      const strip = x > 0 ? panel(z + 0.12, y - 0.23, 0.102, 0.75, 0.025) * 4.5 : 0;
      const rear = z < 0 ? panel(x + 0.25, y - 0.65 + 0.29 * x, 0.72, 0.26, 0.12) * 2.45 : 0;
      const front = z > 0 ? panel(x + 0.53, y + 0.03, 0.13, 0.66, 0.07) * 1.8 : 0;
      const fill = z > 0 ? panel(x - 0.18, y - 0.26, 0.32, 0.52, 0.16) * 0.92 : 0;
      const bounce = grey + front + fill + key + rear;
      const k = 4 * (j * w + i);
      pixels[k] = half(bounce * 0.978 + strip * 0.916);
      pixels[k + 1] = half(bounce + strip);
      pixels[k + 2] = half(bounce * 1.017 + strip * 1.085);
      pixels[k + 3] = half(1);
    }
  }
  const map = new THREE.DataTexture(pixels, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  map.mapping = THREE.EquirectangularReflectionMapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export async function lightStudio(renderer: THREE.WebGPURenderer, scene: THREE.Scene) {
  const generator = new THREE.PMREMGenerator(renderer);
  const source = studioMap();
  let env: THREE.RenderTarget;
  try {
    // The r178 typings only declare the scene overload.
    const maps = generator as THREE.PMREMGenerator & {
      fromEquirectangularAsync(texture: THREE.Texture): Promise<THREE.RenderTarget>;
    };
    env = await maps.fromEquirectangularAsync(source);
  } finally {
    source.dispose();
    generator.dispose();
  }
  scene.environment = env.texture;
  scene.environmentIntensity = 0.57;
  const key = new THREE.DirectionalLight(0xf8fcff, 1.92);
  key.position.set(-6, 12, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00014;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 13;
  key.shadow.blurSamples = 12;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.1, far: 32 });
  key.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(0xeaf5ff, 1.04);
  rim.position.set(1.8, 3.5, -7);
  scene.add(key, rim);
  // Real background radiance behind the transmitting pieces, including when
  // other workstations slide out of the shot through the floor.
  // The neutral sweep supplies light and shadows. Reserve zero alpha in
  // the intermediate colour pass for tinting the floor in display space.
  const sweep = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color().setScalar(0.71), roughness: 0.91, envMap: env.texture, envMapIntensity: 0.255 });
  sweep.outputNode = vec4(output.rgb, 0);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), sweep);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  return env;
}

// All three worktops share a datum. A single low-resolution reflection sees
// only the instruments on layer 1, never the worktops or their own reflections.
export function tabletop(renderer: THREE.WebGPURenderer, scene: THREE.Scene,
  camera: THREE.OrthographicCamera, deck: THREE.MeshStandardNodeMaterial, height: number) {
  const target = new THREE.RenderTarget(1, 1, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter
  });
  const reflected = texture(target.texture, screenUV.flipY()).level(float(2.05));
  deck.colorNode = nodeObject(deck.colorNode!).mul(reflected.rgb.mul(0.5).add(0.5));
  const mirror = new THREE.OrthographicCamera();
  const dir = new THREE.Vector3();
  const size = new THREE.Vector2();
  const white = new THREE.Color(0xffffff);
  const bounce = new THREE.HemisphereLight(0xf5faff, 0xcddae1, 0.85);
  bounce.layers.set(1);
  scene.add(bounce);
  return {
    render() {
      renderer.getDrawingBufferSize(size);
      target.setSize(Math.round(size.x * 0.42), Math.round(size.y * 0.42));
      mirror.copy(camera, false);
      mirror.layers.set(1);
      mirror.position.y = 2 * height - camera.position.y;
      camera.getWorldDirection(dir);
      dir.y = -dir.y;
      mirror.lookAt(dir.add(mirror.position));
      mirror.top = -camera.bottom;
      mirror.bottom = -camera.top;
      mirror.updateProjectionMatrix();
      const old = scene.background;
      scene.background = white;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      renderer.setRenderTarget(null);
      scene.background = old;
    },
    dispose: () => target.dispose()
  };
}
