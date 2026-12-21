import './styles.css';
import * as THREE from 'three';
import {
  createBrushedMetalMaps,
  createCorridorWallMaterial,
  createGoldenMeltMaterial,
  createPostFxMaterial,
  createSideBySideVideoMaterial,
  createWallShadowMaterial,
} from './shaders.js';
import {
  buildCutoutNamePlate,
  buildJobTitlePlaque,
  buildPortfolioLetters,
} from './letters.js';
import { createComicSequence } from './comic.js';
import { createMonitorSequence } from './monitor.js';
import { createScrollArtifacts } from './artifacts.js';

// Master Timeline (seconds)
const T_COMIC_END = 10.6;        // Comic opening panels (dark red -> gold -> eyes)
const T_EYES_MELT_END = 11.75;   // Eyes melt smoothly into layered monitor shot
const T_MONITOR_END = 14.35;     // ~2.6s glide over shoulder into live screen corridor
const T_FLIGHT_END = 20.6;       // Single smooth cubic spline flight -> title reveal
const T_HOLD_END = 21.6;         // Dramatic hold on red (#D4121A) with light sweep
const T_WALK_END = 28.4;         // Walk in, plate lifts to logo, PORTFOLIO swings shut, job title opens

// Exact colors
const COLOR_BLACK = new THREE.Color('#020203');
const COLOR_RED = new THREE.Color('#D4121A');

// DOM Elements
const canvas = document.getElementById('gl-canvas');
const loaderEl = document.getElementById('loader');
const loaderFill = document.getElementById('loader-fill');
const skipBtn = document.getElementById('skip-btn');
const topNav = document.getElementById('top-nav');
const scrollWorld = document.getElementById('scroll-world');
const scrollCue = document.getElementById('scroll-cue');
const heroUi = document.getElementById('hero-ui');
const replayHint = document.getElementById('replay-hint');
const barTop = document.getElementById('bar-top');
const barBottom = document.getElementById('bar-bottom');
const speedHud = document.getElementById('speed-hud');
const speedCanvas = document.getElementById('speed-canvas');

// Renderer setup
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const getAspect = () => window.innerWidth / Math.max(window.innerHeight, 1);

// Offscreen render targets for:
//  1) Live corridor feed inside the monitor glass window
//  2) Main scene -> Post-FX shader (light rays, radial motion blur, film grain)
//  3) Eyes-to-monitor melt source buffer
let rtWidth = Math.max(640, Math.floor(window.innerWidth * renderer.getPixelRatio()));
let rtHeight = Math.max(360, Math.floor(window.innerHeight * renderer.getPixelRatio()));
const rtOpts = {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
  depthBuffer: true,
};
const rtMain = new THREE.WebGLRenderTarget(rtWidth, rtHeight, rtOpts);
const rtCorridor = new THREE.WebGLRenderTarget(1024, 576, rtOpts);
const rtComic = new THREE.WebGLRenderTarget(1280, 720, rtOpts);
const rtMonitor = new THREE.WebGLRenderTarget(1280, 720, rtOpts);

// Post-FX scene
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = createPostFxMaterial();
postMat.uniforms.uScene.value = rtMain.texture;
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// Dedicated golden melt scene for eyes -> monitor transition
const meltTransScene = new THREE.Scene();
const meltTransMat = createGoldenMeltMaterial();
meltTransScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), meltTransMat));

function easeOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}
function easeInOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Texture & JSON loading helpers
const texLoader = new THREE.TextureLoader();
function loadTex(url, srgb = true) {
  return new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = 4;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
}

async function preloadAll() {
  let done = 0;
  const total = 22;
  const bump = () => {
    done++;
    loaderFill.style.width = `${Math.min(100, Math.round((done / total) * 100))}%`;
  };
  const track = (p) => p.then((v) => { bump(); return v; });

  const [
    comicMe,
    eyes,
    hands,
    headphone,
    coffee,
    cables,
    lastKey,
    monitorBg,
    monitorFg,
    screenMeta,
    walkPath,
  ] = await Promise.all([
    track(loadTex('/assets/comic-me.jpg')),
    track(loadTex('/assets/eyes.jpg')),
    track(loadTex('/assets/hands.jpg')),
    track(loadTex('/assets/headphone.jpg')),
    track(loadTex('/assets/coffee.jpg')),
    track(loadTex('/assets/cables.jpg')),
    track(loadTex('/assets/last-key.jpg')),
    track(loadTex('/assets/monitor-bg.png')),
    track(loadTex('/assets/monitor-fg.png')),
    track(fetch('/assets/monitor-screen.json').then((r) => r.json())),
    track(fetch('/assets/walk-path.json').then((r) => r.json())),
  ]);

  // 8 best typing frames for CLACK!
  const typingPromises = [];
  for (let i = 1; i <= 8; i++) {
    const idx = String(i).padStart(2, '0');
    typingPromises.push(track(loadTex(`/assets/typing-${idx}.jpg`)));
  }
  const typingTextures = await Promise.all(typingPromises);

  // Side-by-side 60fps walk video
  const walkVideo = document.createElement('video');
  walkVideo.src = '/assets/walk-sbs.mp4';
  walkVideo.muted = true;
  walkVideo.playsInline = true;
  walkVideo.preload = 'auto';
  walkVideo.crossOrigin = 'anonymous';
  walkVideo.loop = false;

  await new Promise((resolve) => {
    const onReady = () => {
      walkVideo.removeEventListener('canplaythrough', onReady);
      bump();
      resolve();
    };
    walkVideo.addEventListener('canplaythrough', onReady);
    walkVideo.load();
    // Fallback safety timer in case browser fires loadeddata only
    setTimeout(() => { bump(); resolve(); }, 3500);
  });

  const walkTex = new THREE.VideoTexture(walkVideo);
  walkTex.minFilter = THREE.LinearFilter;
  walkTex.magFilter = THREE.LinearFilter;
  walkTex.colorSpace = THREE.SRGBColorSpace;
  walkTex.generateMipmaps = false;

  return {
    textures: { comicMe, eyes, hands, headphone, coffee, cables, lastKey },
    typingTextures,
    monitorBg,
    monitorFg,
    screenMeta,
    walkVideo,
    walkTex,
    walkPath,
  };
}

/**
 * Builds the main 3D Title + Corridor + Walk stage.
 */
function buildMainStage(assets) {
  const scene = new THREE.Scene();
  scene.background = COLOR_BLACK.clone();

  const camera = new THREE.PerspectiveCamera(44, getAspect(), 0.1, 160);

  // Lighting tuned for bright brushed stainless-steel sheen over crimson studio red
  const hemi = new THREE.HemisphereLight(0xffffff, 0xff5a52, 1.35);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xffffff, 0.85);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff8ee, 2.8);
  keyLight.position.set(4.5, 6.0, 14.0);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffd6d2, 1.45);
  fillLight.position.set(-8.0, 2.5, 11.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.65);
  rimLight.position.set(0.0, 9.0, 6.0);
  scene.add(rimLight);

  // Moving specular sweep light (sweeps across brushed metal when title lands, then follows mouse!)
  const sweepLight = new THREE.PointLight(0xffffff, 78, 48, 1.2);
  sweepLight.position.set(-14, 1.8, 8.2);
  scene.add(sweepLight);

  // Procedural brushed metal textures & PBR material (bright stainless steel!)
  const { map: brushedMap, bumpMap: brushedBump } = createBrushedMetalMaps(1024, 512);
  const metalMat = new THREE.MeshStandardMaterial({
    map: brushedMap,
    bumpMap: brushedBump,
    bumpScale: 0.024,
    metalness: 0.62,
    roughness: 0.28,
    color: new THREE.Color('#f4f6fa'),
    emissive: new THREE.Color('#2a2c32'),
    emissiveIntensity: 0.35,
  });

  // Hero container holding the entire title lockup
  const titleGroup = new THREE.Group();
  scene.add(titleGroup);

  // 1) "CALEB" cutout holes through a tall condensed brushed metal plate
  const plateObj = buildCutoutNamePlate(metalMat, {
    word: 'CALEB',
    letterW: 1.26,
    letterH: 2.65,
    gap: 0.16,
    padX: 0.28,
    padY: 0.24,
    depth: 1.85,
  });
  const plateGroup = plateObj.group;
  plateGroup.position.set(-4.35, 0.0, 0.0);
  titleGroup.add(plateGroup);

  // 2) "PORTFOLIO" in solid tall condensed brushed metal letters of the exact same height beside it
  const portfolioObj = buildPortfolioLetters(metalMat, {
    word: 'PORTFOLIO',
    letterW: 0.90,
    letterH: 3.13,
    gap: 0.12,
    depth: 0.42,
  });
  const portfolioGroup = portfolioObj.group;
  portfolioGroup.position.set(-0.35, 0.0, 0.55);
  titleGroup.add(portfolioGroup);

  // 3) Job title plaque in bold comic-hero chrome lettering, hinged to swing open behind Caleb
  const jobObj = buildJobTitlePlaque(metalMat, brushedMap);
  jobObj.pivot.position.set(-10.85, 0.85, 0.45);
  jobObj.pivot.rotation.y = Math.PI * 0.52; // starts closed edge-on
  jobObj.pivot.visible = false;
  scene.add(jobObj.pivot);

  // 4) Inside-letter corridor gallery walls (placed deep behind the cutout holes of CALEB)
  const picPool = [
    assets.textures.comicMe,
    assets.textures.hands,
    assets.textures.coffee,
    assets.textures.cables,
    assets.textures.lastKey,
    assets.textures.headphone,
    assets.textures.eyes,
  ];

  // Primary hero corridor behind the center letter ('L') so the camera flies straight through it
  const corridorCenter = new THREE.Vector3(
    plateGroup.position.x + plateObj.letterCenters[2].x,
    plateGroup.position.y,
    0.0
  );

  const corW = 2.65;
  const corH = 2.85;
  const corLen = 15.5;
  const corGroup = new THREE.Group();
  corGroup.position.copy(corridorCenter);
  scene.add(corGroup);

  const corMaterials = [];
  const wallDefs = [
    // Far wall: starts bright golden light, dims into crisp picture as camera approaches!
    { pos: [0, 0, -corLen + 0.5], rot: [0, 0, 0], size: [corW, corH], isFar: true, tint: 0xffc65a },
    // Left wall (in shadow until camera rises)
    { pos: [-corW * 0.5, 0, -corLen * 0.5], rot: [0, Math.PI * 0.5, 0], size: [corLen, corH], isFar: false, tint: 0xd4121a },
    // Right wall (in shadow until camera rises)
    { pos: [corW * 0.5, 0, -corLen * 0.5], rot: [0, -Math.PI * 0.5, 0], size: [corLen, corH], isFar: false, tint: 0xff9a36 },
    // Ceiling
    { pos: [0, corH * 0.5, -corLen * 0.5], rot: [Math.PI * 0.5, 0, 0], size: [corW, corLen], isFar: false, tint: 0xd4121a },
  ];

  wallDefs.forEach((wd, i) => {
    const texA = picPool[i % picPool.length];
    const texB = picPool[(i + 2) % picPool.length];
    const mat = createCorridorWallMaterial(texA, texB, wd.tint);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wd.size[0], wd.size[1]), mat);
    mesh.position.set(...wd.pos);
    mesh.rotation.set(...wd.rot);
    corGroup.add(mesh);
    corMaterials.push({ mat, isFar: wd.isFar, texIdxA: i % picPool.length, texIdxB: (i + 2) % picPool.length });
  });

  // Shiny dark floor inside the corridor reflecting the glowing far wall
  const floorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c0b0e'),
    metalness: 0.94,
    roughness: 0.14,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(corW, corLen), floorMat);
  floorMesh.rotation.x = -Math.PI * 0.5;
  floorMesh.position.set(0, -corH * 0.5, -corLen * 0.5);
  corGroup.add(floorMesh);

  // Subtle floor golden bounce light inside corridor
  const corGlowLight = new THREE.PointLight(0xffb84a, 24, 18, 1.5);
  corGlowLight.position.set(0, 0.2, -corLen + 2.2);
  corGroup.add(corGlowLight);

  // Also add recessed picture panels inside the other 4 letters so every hole feels deep & alive
  const sidePanels = [];
  plateObj.letterCenters.forEach((lc, idx) => {
    if (idx === 2) return; // L already has full hero corridor
    const mat = createCorridorWallMaterial(
      picPool[idx % picPool.length],
      picPool[(idx + 3) % picPool.length],
      idx % 2 === 0 ? 0xffb84a : 0xd4121a
    );
    const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(lc.w * 1.15, lc.h * 1.08), mat);
    pMesh.position.set(lc.x, lc.y, -plateObj.depth * 0.56);
    plateGroup.add(pMesh);
    sidePanels.push(mat);
  });

  // 5) Heroic cinematic red backdrop with diagonal volumetric light shafts & drifting embers
  const backdropMat = new THREE.ShaderMaterial({
    uniforms: {
      uRedMix: { value: 0.0 },
      uTime: { value: 0.0 },
      uCenterColor: { value: new THREE.Color('#D4121A') },
      uEdgeColor: { value: new THREE.Color('#380205') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uRedMix;
      uniform float uTime;
      uniform vec3 uCenterColor;
      uniform vec3 uEdgeColor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        float d = length((vUv - vec2(0.52, 0.50)) * vec2(1.45, 1.55));
        vec3 redGrad = mix(uCenterColor * 1.15, uEdgeColor, smoothstep(0.04, 0.94, d));

        // Subtle sweeping volumetric blockbuster light shafts
        float diag1 = pow(max(0.0, sin((vUv.x * 3.8 + vUv.y * 2.2) - uTime * 0.14)), 8.0);
        float diag2 = pow(max(0.0, sin((vUv.x * 2.1 - vUv.y * 3.1) + uTime * 0.10)), 10.0);
        redGrad += vec3(1.0, 0.42, 0.24) * (diag1 * 0.09 + diag2 * 0.06);

        // Faint drifting golden cinema dust / embers
        vec2 grid = vUv * vec2(38.0, 22.0) + vec2(uTime * 0.15, -uTime * 0.28);
        vec2 id = floor(grid);
        vec2 f = fract(grid) - 0.5;
        float rnd = hash(id);
        float ember = smoothstep(0.10, 0.0, length(f)) * step(0.955, rnd);
        redGrad += vec3(1.0, 0.78, 0.36) * ember * 0.55;

        vec3 col = mix(vec3(0.01, 0.01, 0.012), redGrad, uRedMix);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), backdropMat);
  backdrop.position.set(0, 0, -24);
  scene.add(backdrop);

  // 6) Walking Caleb plane (side-by-side color + matte 60fps video) + soft wall shadow
  const walkAspect = assets.walkPath.cropWidth / assets.walkPath.cropHeight;
  const walkH = 7.4;
  const walkW = walkH * walkAspect;

  const walkMat = createSideBySideVideoMaterial(assets.walkTex);
  const walkMesh = new THREE.Mesh(new THREE.PlaneGeometry(walkW, walkH), walkMat);
  walkMesh.position.set(-10.5, -1.05, 3.2);
  walkMesh.visible = false;
  scene.add(walkMesh);

  const shadowMat = createWallShadowMaterial(assets.walkTex);
  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(walkW * 1.08, walkH * 1.08), shadowMat);
  shadowMesh.position.set(-10.1, -1.12, 0.15);
  shadowMesh.visible = false;
  scene.add(shadowMesh);

  // 7) Scroll-linked 3D heroic energy & metallic emblems that pop in & vanish per chapter
  const artifacts = createScrollArtifacts();
  scene.add(artifacts.group);

  // ONE smooth cubic spline for the ENTIRE camera flight (corridor -> rising reveal -> wide title hold)
  const flightPosCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(corridorCenter.x, -0.32, -corLen + 3.2), // Deep inside letter corridor
      new THREE.Vector3(corridorCenter.x, -0.18, -corLen + 7.4), // Flying forward over shiny floor
      new THREE.Vector3(corridorCenter.x + 0.08, 0.02, -3.6),    // Approaching cutout threshold
      new THREE.Vector3(corridorCenter.x + 0.35, 0.28, 3.2),     // Emerging smoothly out of CALEB
      new THREE.Vector3(-0.35, 0.85, 11.2),                      // Rising & tilting back
      new THREE.Vector3(0.0, 0.15, 18.8),                        // Full title readable & locked
    ],
    false,
    'centripetal'
  );

  const flightLookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(corridorCenter.x, -0.15, -corLen - 2.0),
      new THREE.Vector3(corridorCenter.x, -0.08, -corLen - 1.0),
      new THREE.Vector3(corridorCenter.x + 0.1, 0.0, -3.5),
      new THREE.Vector3(-0.4, 0.1, 0.0),
      new THREE.Vector3(-0.15, 0.0, 0.0),
      new THREE.Vector3(0.0, 0.0, 0.0),
    ],
    false,
    'centripetal'
  );

  // Helper to update the 1.5s cross-fade on corridor walls & slow picture drift
  function updateWallCrossfades(clockT) {
    const cycle = 3.2; // switch every 3.2s with 1.5s silky dissolve
    const fadeDur = 1.5;
    corMaterials.forEach((cm, i) => {
      const localT = clockT + i * 0.85;
      const seg = Math.floor(localT / cycle);
      const inSeg = localT - seg * cycle;
      const mix = inSeg > cycle - fadeDur
        ? smoothstep(cycle - fadeDur, cycle, inSeg)
        : 0.0;
      const idxA = (seg + i) % picPool.length;
      const idxB = (seg + i + 1) % picPool.length;
      cm.mat.uniforms.uTexA.value = picPool[idxA];
      cm.mat.uniforms.uTexB.value = picPool[idxB];
      cm.mat.uniforms.uMix.value = mix;
      cm.mat.uniforms.uTime.value = clockT;
    });
    sidePanels.forEach((mat, i) => {
      const localT = clockT + i * 1.1 + 0.4;
      const seg = Math.floor(localT / cycle);
      const inSeg = localT - seg * cycle;
      const mix = inSeg > cycle - fadeDur
        ? smoothstep(cycle - fadeDur, cycle, inSeg)
        : 0.0;
      mat.uniforms.uTexA.value = picPool[(seg + i) % picPool.length];
      mat.uniforms.uTexB.value = picPool[(seg + i + 1) % picPool.length];
      mat.uniforms.uMix.value = mix;
      mat.uniforms.uTime.value = clockT;
    });
  }

  return {
    scene,
    camera,
    titleGroup,
    plateGroup,
    plateObj,
    portfolioGroup,
    portfolioObj,
    jobObj,
    corGroup,
    corMaterials,
    corGlowLight,
    sidePanels,
    backdropMat,
    backdrop,
    sweepLight,
    keyLight,
    walkMesh,
    walkMat,
    shadowMesh,
    shadowMat,
    artifacts,
    flightPosCurve,
    flightLookCurve,
    updateWallCrossfades,
  };
}

/**
 * Draws a crisp diagnostic speed plot of the cubic spline flight (toggle with V).
 */
function drawSpeedProfile(curve, currentU = -1) {
  const ctx = speedCanvas.getContext('2d');
  const w = speedCanvas.width;
  const h = speedCanvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 0, w, h);

  const samples = 120;
  const speeds = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const v = curve.getTangentAt(u).length();
    speeds.push(v);
  }
  const maxS = Math.max(...speeds, 1.0);

  ctx.strokeStyle = 'rgba(255,190,79,0.92)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  speeds.forEach((s, i) => {
    const x = (i / samples) * (w - 20) + 10;
    const y = h - 18 - (s / (maxS * 1.15)) * (h - 32);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  if (currentU >= 0 && currentU <= 1) {
    const cx = currentU * (w - 20) + 10;
    ctx.strokeStyle = '#ff444b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, 8);
    ctx.lineTo(cx, h - 12);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '10px "Space Grotesk", sans-serif';
  ctx.fillText('Constant arc-length speed — never jumps or stops', 10, h - 5);
}

// Application state
let assets = null;
let comicSeq = null;
let monitorSeq = null;
let stage = null;

let masterTime = 0;
let lastPerf = performance.now();
let introFinished = false;
let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.ty = -(e.clientY / window.innerHeight) * 2 + 1;
});

function setLetterbox(openAmount) {
  // openAmount: 0 = widescreen bars closed in, 1 = slid completely away
  const pct = Math.max(0, Math.min(1, openAmount)) * 102;
  barTop.style.transform = `translateY(${-pct}%)`;
  barBottom.style.transform = `translateY(${pct}%)`;
}

function jumpToFinishedState() {
  masterTime = T_WALK_END + 0.5;
  introFinished = true;
  document.body.classList.remove('intro-active');
  scrollWorld.classList.remove('locked');
  skipBtn.classList.add('hidden');
  topNav.classList.add('visible');
  scrollCue.classList.add('visible');
  heroUi.classList.add('visible');
  heroUi.setAttribute('aria-hidden', 'false');
  replayHint.classList.add('visible');
  setLetterbox(1);

  if (assets && assets.walkVideo) {
    assets.walkVideo.pause();
    if (assets.walkVideo.readyState >= 1) {
      assets.walkVideo.currentTime = Math.max(0, assets.walkPath.duration - 0.15);
    }
  }
}

function replayIntro() {
  if (reducedMotion) {
    jumpToFinishedState();
    return;
  }
  masterTime = 0;
  introFinished = false;
  window.scrollTo({ top: 0, behavior: 'instant' });
  document.body.classList.add('intro-active');
  scrollWorld.classList.add('locked');
  skipBtn.classList.remove('hidden');
  topNav.classList.remove('visible');
  scrollCue.classList.remove('visible');
  heroUi.classList.remove('visible');
  heroUi.setAttribute('aria-hidden', 'true');
  replayHint.classList.remove('visible');
  setLetterbox(0);

  if (assets && assets.walkVideo) {
    assets.walkVideo.pause();
    assets.walkVideo.currentTime = 0;
  }
}

// UI Bindings
skipBtn.addEventListener('click', jumpToFinishedState);

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') {
    replayIntro();
  } else if (e.key === 'v' || e.key === 'V') {
    speedHud.hidden = !speedHud.hidden;
    if (!speedHud.hidden && stage) {
      const u = Math.max(0, Math.min(1, (masterTime - T_MONITOR_END) / (T_FLIGHT_END - T_MONITOR_END)));
      drawSpeedProfile(stage.flightPosCurve, u);
    }
  }
});

// Scroll reveal observer for each full-screen chapter
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
      }
    });
  },
  { threshold: 0.16 }
);
document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

document.getElementById('back-top-btn').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

const copyEmailBtn = document.getElementById('copy-email-btn');
const copyStatus = document.getElementById('copy-status');
copyEmailBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('calebsamraj0@gmail.com');
    copyStatus.textContent = 'Copied to clipboard!';
  } catch {
    copyStatus.textContent = 'Email: calebsamraj0@gmail.com';
  }
  setTimeout(() => { copyStatus.textContent = ''; }, 2400);
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  rtWidth = Math.max(640, Math.floor(w * renderer.getPixelRatio()));
  rtHeight = Math.max(360, Math.floor(h * renderer.getPixelRatio()));
  rtMain.setSize(rtWidth, rtHeight);
});

/**
 * Updates the 3D Title + Corridor + Walk stage for any masterTime t.
 */
function updateStage(t, clockT) {
  const aspect = getAspect();
  const isPortrait = aspect < 0.98;
  // Auto-adapt vertical FOV on narrow portrait viewports so 3D title & hero stay framed
  const baseFov = isPortrait ? Math.min(66, 44 + (0.98 - aspect) * 34) : 44;
  stage.camera.fov = baseFov;
  stage.camera.aspect = aspect;
  stage.camera.updateProjectionMatrix();

  // Always animate wall picture cross-fades & slow drift (even while inside monitor glass!)
  stage.updateWallCrossfades(clockT);

  // Determine spline flight progress u ∈ [0, 1]
  // Note: during the monitor glide, the corridor camera is ALREADY MOVING smoothly behind the glass!
  let flightU = 0.0;
  if (t < T_MONITOR_END) {
    // Live moving preview inside monitor glass: gently advances 0.0 -> 0.14
    const preU = Math.max(0, t - T_COMIC_END) / (T_MONITOR_END - T_COMIC_END);
    flightU = Math.min(0.14, preU * 0.14);
  } else if (t <= T_FLIGHT_END) {
    // Seamless velocity-matched continuation along the ONE smooth cubic spline (0.14 -> 1.0)
    const seg = (t - T_MONITOR_END) / (T_FLIGHT_END - T_MONITOR_END);
    flightU = 0.14 + seg * 0.86;
  } else {
    flightU = 1.0;
  }

  // Camera position & look strictly driven by the single CatmullRomCurve3 spline
  const camPos = stage.flightPosCurve.getPointAt(Math.min(0.9999, flightU));
  const camLook = stage.flightLookCurve.getPointAt(Math.min(0.9999, flightU));
  if (isPortrait) {
    // Gently pull camera back along Z as it exits so full horizontal lockup fits portrait mobile
    const pull = smoothstep(0.42, 1.0, flightU);
    camPos.z += pull * 6.8;
  }
  stage.camera.position.copy(camPos);
  stage.camera.lookAt(camLook);

  // Only the far wall is bright like golden light; it dims as we get closer & turns into a picture.
  // Side walls stay in shadow until the camera rises!
  const farGlow = 1.0 - smoothstep(0.05, 0.44, flightU);
  const sideReveal = smoothstep(0.42, 0.82, flightU);
  stage.corMaterials.forEach((cm) => {
    if (cm.isFar) {
      cm.mat.uniforms.uGoldenGlow.value = farGlow * 0.90;
      cm.mat.uniforms.uBrightness.value = 0.92 + 0.15 * farGlow;
    } else {
      cm.mat.uniforms.uGoldenGlow.value = 0.0;
      cm.mat.uniforms.uBrightness.value = 0.16 + sideReveal * 0.82;
    }
  });
  stage.sidePanels.forEach((mat) => {
    mat.uniforms.uBrightness.value = 0.35 + sideReveal * 0.65;
  });
  stage.corGlowLight.intensity = 30 * (0.28 + 0.72 * farGlow);

  // Background turns from black -> radial crimson studio red (#D4121A) as the camera exits
  const redMix = smoothstep(0.56, 0.95, flightU);
  const bgNow = COLOR_BLACK.clone().lerp(COLOR_RED, redMix);
  stage.scene.background = bgNow;
  stage.backdropMat.uniforms.uRedMix.value = redMix;
  stage.backdropMat.uniforms.uTime.value = clockT;

  // Hide corridor floor & back box neatly once the CALEB plate lifts away to become the logo
  const liftStart = T_HOLD_END + 1.05;
  const liftEnd = T_HOLD_END + 2.85;
  const liftP = easeInOutCubic(Math.max(0, Math.min(1, (t - liftStart) / (liftEnd - liftStart))));
  stage.corGroup.visible = liftP < 0.08;

  // Sweep of specular light across the brushed metal when the title lands
  if (t >= T_FLIGHT_END - 1.2 && t < T_HOLD_END + 0.4) {
    const sw = (t - (T_FLIGHT_END - 1.2)) / (T_HOLD_END + 0.4 - (T_FLIGHT_END - 1.2));
    stage.sweepLight.position.set(-13 + sw * 26, 2.2, 7.6);
    stage.sweepLight.intensity = 65;
  } else if (t >= T_WALK_END - 0.5) {
    // After Caleb stops, light on the metal follows the mouse!
    mouse.x += (mouse.tx - mouse.x) * 0.07;
    mouse.y += (mouse.ty - mouse.y) * 0.07;
    stage.sweepLight.position.set(mouse.x * 11.5, mouse.y * 5.2 + 0.6, 8.2);
    stage.sweepLight.intensity = 58;
    stage.keyLight.position.set(4.5 + mouse.x * 4.5, 6.0 + mouse.y * 3.0, 12.0);
    stage.walkMat.uniforms.uLightDir.value.set(mouse.x, mouse.y);
  } else {
    stage.sweepLight.position.set(0, 3.0, 9.0);
    stage.sweepLight.intensity = 28;
  }

  // Name plate CALEB lifts off, shrinks, and becomes the logo in the top-left corner
  const startPlatePos = new THREE.Vector3(-4.35, 0.0, 0.0);
  const logoPos = isPortrait
    ? new THREE.Vector3(-1.35, 6.95, 2.0)
    : new THREE.Vector3(-8.4, 4.15, 2.2);
  stage.plateGroup.position.lerpVectors(startPlatePos, logoPos, liftP);
  const plateScale = isPortrait ? 1.0 - liftP * 0.62 : 1.0 - liftP * 0.66;
  stage.plateGroup.scale.setScalar(plateScale);
  stage.plateGroup.rotation.x = Math.sin(liftP * Math.PI) * -0.18;

  // PORTFOLIO letters swing shut one by one behind Caleb as he walks past
  stage.portfolioObj.pivots.forEach((pivot, i) => {
    const startT = T_HOLD_END + 0.85 + i * 0.14;
    const u = easeInOutCubic(Math.max(0, Math.min(1, (t - startT) / 0.52)));
    pivot.rotation.y = u * Math.PI * 0.52;
    pivot.visible = u < 0.99;
  });

  // Job title plaque swings open in the same brushed metal (auto-centered & scaled on mobile)
  const jobStart = T_HOLD_END + 2.15;
  const jobU = easeOutCubic(Math.max(0, Math.min(1, (t - jobStart) / 0.95)));
  stage.jobObj.pivot.visible = jobU > 0.01;
  stage.jobObj.pivot.rotation.y = (1.0 - jobU) * Math.PI * 0.52;
  if (isPortrait) {
    stage.jobObj.pivot.scale.setScalar(0.56);
    stage.jobObj.pivot.position.set(-3.4, 4.35, 0.65);
  } else {
    stage.jobObj.pivot.scale.setScalar(1.0);
    stage.jobObj.pivot.position.set(-10.85, 0.85, 0.45);
  }

  // Walk video placement & smooth path movement (zero judder!)
  if (t >= T_HOLD_END - 0.15) {
    stage.walkMesh.visible = true;
    stage.shadowMesh.visible = true;

    const walkProgress = Math.max(0, Math.min(1, (t - T_HOLD_END) / (T_WALK_END - T_HOLD_END)));
    const easedWalk = easeOutCubic(walkProgress);

    // Move Caleb cleanly in from the left past the title and stop on the right (or centered on mobile!)
    const xStart = isPortrait ? -7.8 : -11.2;
    const xEnd = isPortrait ? 0.0 : 4.65;
    const wx = xStart + (xEnd - xStart) * easedWalk;
    const wy = isPortrait ? -0.9 : -1.55;
    const wScale = isPortrait ? 0.92 : 1.0;
    stage.walkMesh.scale.setScalar(wScale);
    stage.shadowMesh.scale.setScalar(wScale);
    stage.walkMesh.position.set(wx, wy, 3.2);
    // Soft shadow projected slightly offset on the red wall behind him
    stage.shadowMesh.position.set(wx + 0.48, wy - 0.13, 0.18);

    // Sync video playback cleanly with master timeline
    const targetVidT = Math.min(assets.walkPath.duration - 0.05, Math.max(0, t - T_HOLD_END));
    if (!introFinished && Math.abs(assets.walkVideo.currentTime - targetVidT) > 0.22) {
      assets.walkVideo.currentTime = targetVidT;
    }
    if (!introFinished && assets.walkVideo.paused && walkProgress < 0.99) {
      assets.walkVideo.play().catch(() => {});
    }
    if (walkProgress >= 0.99 && !assets.walkVideo.paused) {
      assets.walkVideo.pause();
    }

    stage.walkMat.uniforms.uOpacity.value = smoothstep(0.0, 0.06, walkProgress);
    stage.shadowMat.uniforms.uOpacity.value = 0.34 * smoothstep(0.0, 0.08, walkProgress);
  } else {
    stage.walkMesh.visible = false;
    stage.shadowMesh.visible = false;
  }

  // Drive 3D scroll-linked heroic emblems (pop in, spin, vanish per chapter!)
  const scrollIndex = window.scrollY / Math.max(window.innerHeight, 1);
  if (introFinished && scrollIndex > 0.08) {
    stage.artifacts.update(scrollIndex, clockT, isPortrait);
    // Gently fade Caleb/plaque back slightly as you scroll into chapters so emblems & cards shine
    const heroFade = Math.max(0.18, 1.0 - scrollIndex * 0.85);
    stage.walkMat.uniforms.uOpacity.value = heroFade;
    stage.shadowMat.uniforms.uOpacity.value = 0.32 * heroFade;
    stage.jobObj.mesh.material.opacity = heroFade;
  } else {
    stage.artifacts.update(-10, clockT, isPortrait);
    if (introFinished) {
      stage.jobObj.mesh.material.opacity = 1.0;
    }
  }

  // Widescreen letterbox bars slide away cleanly when the title lands
  const barsOpen = smoothstep(T_FLIGHT_END - 0.4, T_HOLD_END + 0.3, t);
  setLetterbox(barsOpen);

  // Fade in tagline & two buttons once Caleb stops on the right
  if (t >= T_WALK_END - 0.35 && !introFinished) {
    introFinished = true;
    document.body.classList.remove('intro-active');
    scrollWorld.classList.remove('locked');
    skipBtn.classList.add('hidden');
    topNav.classList.add('visible');
    scrollCue.classList.add('visible');
    heroUi.classList.add('visible');
    heroUi.setAttribute('aria-hidden', 'false');
    replayHint.classList.add('visible');
  }

  // Compute subtle radial blur on fast spline flight moves
  const blur = t >= T_MONITOR_END && t <= T_FLIGHT_END
    ? Math.sin(((t - T_MONITOR_END) / (T_FLIGHT_END - T_MONITOR_END)) * Math.PI) * 0.28
    : 0.0;
  const rays = t >= T_MONITOR_END && t <= T_FLIGHT_END
    ? Math.max(0.0, (1.0 - flightU) * 0.42)
    : 0.05;

  return { flightU, blur, rays };
}

/**
 * Main animation loop.
 */
function renderLoop(now) {
  requestAnimationFrame(renderLoop);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastPerf) / 1000));
  lastPerf = now;

  if (!introFinished) {
    masterTime += dt;
  }
  const t = masterTime;
  const clockT = now * 0.001;
  const aspect = getAspect();

  let postRays = 0.08;
  let postBlur = 0.0;

  if (t < T_COMIC_END) {
    // ACT 1: Comic opening on big page (dark red -> gold, 8 typing frames for CLACK!)
    const info = comicSeq.update(t, aspect);
    postRays = info.rays;
    renderer.setRenderTarget(rtMain);
    renderer.render(comicSeq.scene, comicSeq.camera);
  } else if (t < T_EYES_MELT_END) {
    // ACT 1->2: Eyes melt smoothly into layered monitor shot through golden light
    const m = smoothstep(T_COMIC_END, T_EYES_MELT_END, t);

    // Keep corridor moving live behind the monitor glass!
    updateStage(t, clockT);
    renderer.setRenderTarget(rtCorridor);
    renderer.render(stage.scene, stage.camera);

    comicSeq.update(T_COMIC_END - 0.01, aspect);
    renderer.setRenderTarget(rtComic);
    renderer.render(comicSeq.scene, comicSeq.camera);

    monitorSeq.update(0.0, clockT, aspect);
    renderer.setRenderTarget(rtMonitor);
    renderer.render(monitorSeq.scene, monitorSeq.camera);

    meltTransMat.uniforms.uTexA.value = rtComic.texture;
    meltTransMat.uniforms.uTexB.value = rtMonitor.texture;
    meltTransMat.uniforms.uTexASize.value.set(1280, 720);
    meltTransMat.uniforms.uTexBSize.value.set(1280, 720);
    meltTransMat.uniforms.uMix.value = m;
    meltTransMat.uniforms.uMood.value = 1.0;
    meltTransMat.uniforms.uAspect.value = aspect;
    meltTransMat.uniforms.uTime.value = clockT;
    meltTransMat.uniforms.uFlash.value = Math.sin(m * Math.PI) * 0.16;

    renderer.setRenderTarget(rtMain);
    renderer.render(meltTransScene, postCam);
    postRays = 0.25 + Math.sin(m * Math.PI) * 0.32;
  } else if (t < T_MONITOR_END) {
    // ACT 2: Monitor shot — live corridor moving behind glass, camera glides over shoulder into screen (~2.6s)
    const u = (t - T_EYES_MELT_END) / (T_MONITOR_END - T_EYES_MELT_END);

    updateStage(t, clockT);
    renderer.setRenderTarget(rtCorridor);
    renderer.render(stage.scene, stage.camera);

    const info = monitorSeq.update(u, clockT, aspect);
    postRays = info.rays;
    postBlur = info.blur;

    renderer.setRenderTarget(rtMain);
    renderer.render(monitorSeq.scene, monitorSeq.camera);
  } else {
    // ACT 3 & 4 & 5: Seamless corridor flight -> full title -> red wall -> walk -> mouse light
    const info = updateStage(t, clockT);
    postRays = info.rays;
    postBlur = info.blur;

    renderer.setRenderTarget(rtMain);
    renderer.render(stage.scene, stage.camera);

    if (!speedHud.hidden) {
      drawSpeedProfile(stage.flightPosCurve, info.flightU);
    }
  }

  // Final post-processing pass: soft light rays + radial motion blur + film grain
  postMat.uniforms.uTime.value = clockT;
  postMat.uniforms.uRays.value = postRays;
  postMat.uniforms.uBlur.value = postBlur;
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

/**
 * Boot: preload all assets, build every scene, pre-warm/compile every shader & render
 * every part once before starting so nothing hitches mid-flight!
 */
async function init() {
  try {
    assets = await preloadAll();

    stage = buildMainStage(assets);
    comicSeq = createComicSequence(assets.textures, assets.typingTextures, getAspect());
    monitorSeq = createMonitorSequence(
      assets.monitorBg,
      assets.monitorFg,
      assets.screenMeta,
      rtCorridor.texture
    );

    // Pre-warm compile & render EVERY scene once before starting!
    renderer.compile(comicSeq.scene, comicSeq.camera);
    renderer.compile(monitorSeq.scene, monitorSeq.camera);
    renderer.compile(stage.scene, stage.camera);
    renderer.compile(postScene, postCam);

    comicSeq.update(0.5, getAspect());
    renderer.setRenderTarget(rtMain);
    renderer.render(comicSeq.scene, comicSeq.camera);

    updateStage(T_FLIGHT_END, 0.5);
    renderer.setRenderTarget(rtCorridor);
    renderer.render(stage.scene, stage.camera);

    monitorSeq.update(0.1, 0.5, getAspect());
    renderer.setRenderTarget(rtMain);
    renderer.render(monitorSeq.scene, monitorSeq.camera);

    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);

    // If user prefers reduced motion, jump straight to finished page
    if (reducedMotion) {
      jumpToFinishedState();
    } else {
      masterTime = 0;
      document.body.classList.add('intro-active');
      setLetterbox(0);
    }

    loaderEl.classList.add('hidden');
    lastPerf = performance.now();
    requestAnimationFrame(renderLoop);
  } catch (err) {
    console.error('Initialization failed:', err);
    loaderEl.querySelector('.loader-label').textContent = 'LOAD ERROR — CHECK CONSOLE';
  }
}

init();
