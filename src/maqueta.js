import {
  AmbientLight, BackSide, Color, DirectionalLight, FogExp2, HemisphereLight, Mesh, ShaderMaterial, SphereGeometry,
  MeshStandardMaterial, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gunzipSync } from 'fflate';
import { createNavigation, landmarks } from './navegacion.js';

const ink = {
  Terreno: '#506848', Arbolado: '#698858', Tronco: '#62432d', 'Río Torres': '#216489',
  Asfalto: '#343e36', Contexto: '#626a56', 'Contexto neutro': '#616957',
  'Concreto de parque': '#d1cbb0', 'Cubiertas indicativas': '#9faf84',
  'Fachadas indicativas': '#a3a581', 'Placas de edificio': '#e9dec2',
  'Puentes y tarimas': '#ccbea0', 'Sendero claro': '#e6d3a7',
  'Suelo y cimentación': '#687a5b', 'Vidrio indicativo': '#526c61',
};

function materialFor(name, phase) {
  const river = name === 'Río Torres';
  const terrain = name === 'Terreno';
  const material = new MeshStandardMaterial({
    color: ink[name] || '#858d71',
    roughness: river ? .32 : .9,
    emissive: river ? '#12344b' : '#000000',
    emissiveIntensity: river ? .26 : 0,
  });
  if (!terrain && !river) return material;
  material.onBeforeCompile = shader => {
    shader.uniforms.waterTime = phase;
    shader.vertexShader = 'varying vec3 groundPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ngroundPoint = position;',
    );
    const finish = river
      ? `
        vec2 point = groundPoint.xz * 36.0;
        float time = waterTime * 0.65;
        vec2 warp = vec2(waterEvolve(point * 0.72, time),
                         waterEvolve(point * 0.72 + vec2(18.4, 7.1), time + 0.37));
        vec2 eddies = point + (warp - 0.5) * 2.2;
        float body = waterEvolve(eddies, time + 0.13);
        float detail = waterEvolve(eddies * 2.8, time + 0.47);
        float footprint = max(length(dFdx(point)), length(dFdy(point)));
        float fine = 1.0 - smoothstep(0.12, 0.42, footprint);
        float surface = mix(body, detail, 0.28 * fine);
        float glint = smoothstep(0.66, 0.88, surface) * (1.0 - smoothstep(0.4, 0.9, footprint));
        diffuseColor.rgb *= 0.78 + 0.40 * surface;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.62, 0.69), glint * 0.42);
      `
      : 'float level = groundPoint.y * 88.0; float edge = abs(fract(level - 0.5) - 0.5); float contour = 1.0 - smoothstep(0.025, 0.025 + fwidth(level) * 1.5, edge); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.68 + vec3(0.025,0.045,0.016), contour * 0.55);';
    shader.fragmentShader = (river ? `
float waterHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float waterNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(waterHash(i), waterHash(i + vec2(1,0)), u.x),
             mix(waterHash(i + vec2(0,1)), waterHash(i + vec2(1,1)), u.x), u.y);
}
float waterEvolve(vec2 p, float time) {
  float stepTime = floor(time);
  return mix(waterNoise(p + stepTime * vec2(14.7, 9.2)),
             waterNoise(p + (stepTime + 1.0) * vec2(14.7, 9.2)),
             smoothstep(0.0, 1.0, fract(time)));
}
` : '') + 'varying vec3 groundPoint;\nuniform float waterTime;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', '#include <color_fragment>\n' + finish,
    );
  };
  material.customProgramCacheKey = () => name;
  return material;
}

const unavailable = async () => { throw new Error('La maqueta 3D requiere WebGL 2.'); };

window.createElRespiroScene = typeof WebGL2RenderingContext === 'undefined' ? unavailable : async function (host, onMarkers) {
  if (!window.elRespiroModel) throw new Error('No se encontró la maqueta.');
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  } catch {
    return unavailable();
  }
  const encoded = window.elRespiroModel;
  const compressed = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  const phase = { value: 0 };
  let model;
  try {
    const bytes = gunzipSync(compressed);
    model = (await new GLTFLoader().parseAsync(bytes.buffer, '')).scene;
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const scene = new Scene();
  const horizon = new Color('#edf8f5');
  const sky = new Mesh(new SphereGeometry(28, 32, 16), new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new Color('#abe3d0') },
      horizon: { value: horizon },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 zenith;
      uniform vec3 horizon;
      varying vec3 direction;
      void main() {
        float height = smoothstep(-0.04, 0.36, normalize(direction).y);
        gl_FragColor = vec4(mix(horizon, zenith, height), 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new FogExp2(horizon, .063);
  scene.add(model, new AmbientLight('#e7ead4', .39), new HemisphereLight('#fbf1cc', '#273e2f', 1.55));
  const sun = new DirectionalLight('#fff1ca', 2.25);
  sun.position.set(-4, 7, 2.2);
  scene.add(sun);
  model.traverse(mesh => {
    if (mesh.isMesh) mesh.material = materialFor(mesh.name.replaceAll('_', ' '), phase);
  });

  const camera = new PerspectiveCamera(42, 1, .045, 42);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.4));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);
  let visible = false;
  let mode = '';
  let drawing = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let previewTurn = 1;

  function positionPreview() {
    const angle = Math.atan2(2.2, 3.05) - (1 - previewTurn) * 1.35;
    const radius = Math.hypot(2.2, 3.05) + (1 - previewTurn) * 1.4;
    camera.position.set(Math.sin(angle) * radius, 1.95 + (1 - previewTurn) * 2.1, Math.cos(angle) * radius);
    camera.lookAt(camera.aspect > 1.15 ? -.27 : .24, .18, .28);
  }

  function draw() {
    if (!visible) return;
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  function frame() {
    if (!visible || drawing) return;
    drawing = true;
    requestAnimationFrame(now => {
      drawing = false;
      if (mode && !reducedMotion.matches) phase.value = now / 1000;
      draw();
      if (mode && !reducedMotion.matches) frame();
    });
  }

  const navigation = createNavigation({ camera, canvas: renderer.domElement, model, draw: frame, onMarkers });

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = mode ? (camera.aspect < .8 ? 72 : 62) : (camera.aspect < .8 ? 56 : 40);
    camera.near = mode ? .004 : .045;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (!mode) {
      positionPreview();
    } else {
      navigation.updateMarkers();
    }
    frame();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  return {
    show(onScreen, turn = 1) {
      visible = onScreen;
      previewTurn = turn;
      if (!mode && visible) positionPreview();
      frame();
    },
    setMode(next) {
      mode = next;
      resize();
      navigation.setMode(next);
    },
    landmarks,
    move: navigation.move,
    stop: navigation.stop,
    goTo: navigation.goTo,
  };
};
