import * as THREE from 'three';
import { createGoldenMeltMaterial } from './shaders.js';

/**
 * Renders crisp big yellow comic sound words (CLACK!, THUD!, ZAP!, SHIP!)
 * onto a transparent high-DPI canvas texture.
 */
function createComicWordTexture(word, angleDeg = -8) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 380;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.save();
  ctx.translate(c.width * 0.5, c.height * 0.52);
  ctx.rotate((angleDeg * Math.PI) / 180);

  ctx.font = '900 186px "Bangers", Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Hard comic ink offset shadow
  ctx.fillStyle = '#090608';
  ctx.fillText(word, 12, 14);

  // Thick black ink stroke
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#090608';
  ctx.lineJoin = 'round';
  ctx.strokeText(word, 0, 0);

  // Vibrant comic yellow-gold vertical gradient fill
  const grad = ctx.createLinearGradient(0, -90, 0, 80);
  grad.addColorStop(0.0, '#fff27a');
  grad.addColorStop(0.55, '#ffd429');
  grad.addColorStop(1.0, '#ff9c14');
  ctx.fillStyle = grad;
  ctx.fillText(word, 0, 0);

  // Subtle bright inner highlight stroke
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 255, 230, 0.72)';
  ctx.strokeText(word, -2, -2);

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Helper: smooth cubic ease-out
 */
function easeOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Helper: smoothstep
 */
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Builds the comic opening act scene + update(t) controller.
 * Total duration: 11.4 seconds before melting into the monitor shot.
 *
 * Panels:
 *  0: headphone.jpg (dark red mood opening)         0.0 - 2.1s
 *  1: CLACK! (8 typing frames flipbook!)             1.7 - 3.9s
 *  2: THUD! (coffee.jpg)                             3.5 - 5.6s
 *  3: ZAP! (cables.jpg)                              5.2 - 7.3s
 *  4: SHIP! (last-key.jpg)                           6.9 - 9.2s
 *  5: eyes.jpg (moves to golden light -> monitor)    8.8 - 11.6s
 */
export function createComicSequence(textures, typingTextures, aspect) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
  camera.position.z = 5;

  const meltMat = createGoldenMeltMaterial();
  meltMat.uniforms.uAspect.value = aspect;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), meltMat);
  scene.add(quad);

  // Comic word overlay sprites
  const wordDefs = [
    { word: 'CLACK!', start: 2.05, end: 3.65, x: 0.34, y: 0.36, angle: -9, scale: 0.72 },
    { word: 'THUD!',  start: 3.90, end: 5.35, x: -0.36, y: 0.34, angle: 7, scale: 0.70 },
    { word: 'ZAP!',   start: 5.55, end: 7.05, x: 0.36, y: -0.26, angle: -6, scale: 0.74 },
    { word: 'SHIP!',  start: 7.25, end: 8.95, x: -0.32, y: 0.36, angle: -8, scale: 0.76 },
  ];

  const wordSprites = wordDefs.map((def) => {
    const tex = createComicWordTexture(def.word, def.angle);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    const w = 0.88 * def.scale;
    const h = w * (380 / 900);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(def.x, def.y, 1);
    mesh.renderOrder = 10;
    scene.add(mesh);
    return { ...def, mesh, mat };
  });

  // Panel choreography: camera starts CLOSE on a detail and pulls back to the full drawing
  const panels = [
    {
      name: 'headphone',
      tex: textures.headphone,
      size: [1600, 900],
      start: 0.0,
      end: 2.2,
      // Detail on earcup -> pull back to full frame
      from: { cx: 0.56, cy: 0.46, zoom: 1.95, rot: -0.025 },
      to:   { cx: 0.50, cy: 0.50, zoom: 1.04, rot: 0.005 },
      mood: 0.08,
    },
    {
      name: 'clack',
      isTyping: true,
      tex: typingTextures[0] || textures.hands,
      size: [1280, 720],
      start: 1.65,
      end: 4.05,
      // Detail on fingers hitting keys -> full keyboard
      from: { cx: 0.44, cy: 0.42, zoom: 1.75, rot: 0.02 },
      to:   { cx: 0.50, cy: 0.50, zoom: 1.04, rot: -0.006 },
      mood: 0.28,
    },
    {
      name: 'thud',
      tex: textures.coffee,
      size: [1600, 900],
      start: 3.50,
      end: 5.75,
      // Detail on steel tumbler impact splash -> full drawing
      from: { cx: 0.52, cy: 0.36, zoom: 1.88, rot: -0.02 },
      to:   { cx: 0.50, cy: 0.50, zoom: 1.04, rot: 0.004 },
      mood: 0.46,
    },
    {
      name: 'zap',
      tex: textures.cables,
      size: [1600, 900],
      start: 5.20,
      end: 7.45,
      // Detail on lightning spark arc -> full cable snap
      from: { cx: 0.50, cy: 0.50, zoom: 1.92, rot: 0.022 },
      to:   { cx: 0.50, cy: 0.50, zoom: 1.04, rot: -0.005 },
      mood: 0.68,
    },
    {
      name: 'ship',
      tex: textures.lastKey,
      size: [1600, 900],
      start: 6.90,
      end: 9.25,
      // Detail on glowing golden key -> full flying keycaps
      from: { cx: 0.50, cy: 0.30, zoom: 1.85, rot: -0.018 },
      to:   { cx: 0.50, cy: 0.50, zoom: 1.04, rot: 0.004 },
      mood: 0.85,
    },
    {
      name: 'eyes',
      tex: textures.eyes,
      size: [1600, 900],
      start: 8.65,
      end: 11.75,
      // Detail on right eye catchlight -> pull back to full intense eyes
      from: { cx: 0.68, cy: 0.38, zoom: 2.05, rot: 0.012 },
      to:   { cx: 0.50, cy: 0.48, zoom: 1.05, rot: 0.0 },
      mood: 1.0,
    },
  ];

  function samplePanel(panel, t) {
    const u = Math.max(0, Math.min(1, (t - panel.start) / (panel.end - panel.start)));
    const e = easeOutCubic(u);
    const driftX = Math.sin(t * 0.7) * 0.006;
    const driftY = Math.cos(t * 0.55) * 0.005;
    let tex = panel.tex;
    if (panel.isTyping && typingTextures.length > 0) {
      // Rapid flipbook through the 8 best typing frames for CLACK!
      const frameIdx = Math.floor(Math.max(0, t - panel.start) * 11.5) % typingTextures.length;
      tex = typingTextures[frameIdx];
    }
    return {
      tex,
      size: panel.size,
      uv: new THREE.Vector4(
        panel.from.cx + (panel.to.cx - panel.from.cx) * e + driftX,
        panel.from.cy + (panel.to.cy - panel.from.cy) * e + driftY,
        panel.from.zoom + (panel.to.zoom - panel.from.zoom) * e,
        panel.from.rot + (panel.to.rot - panel.from.rot) * e
      ),
      mood: panel.mood,
      progress: u,
    };
  }

  function update(t, aspectNow) {
    meltMat.uniforms.uAspect.value = aspectNow;
    meltMat.uniforms.uTime.value = t;

    // Determine active pair (A -> B golden melt)
    let idxA = 0;
    let idxB = 0;
    let mix = 0.0;

    for (let i = 0; i < panels.length - 1; i++) {
      const cur = panels[i];
      const next = panels[i + 1];
      if (t >= next.start && t <= cur.end) {
        idxA = i;
        idxB = i + 1;
        mix = smoothstep(next.start, cur.end, t);
        break;
      } else if (t > cur.end) {
        idxA = i + 1;
        idxB = i + 1;
        mix = 0.0;
      }
    }

    const sA = samplePanel(panels[idxA], t);
    const sB = samplePanel(panels[idxB], t);

    meltMat.uniforms.uTexA.value = sA.tex;
    meltMat.uniforms.uTexASize.value.set(sA.size[0], sA.size[1]);
    meltMat.uniforms.uUvA.value.copy(sA.uv);

    meltMat.uniforms.uTexB.value = sB.tex;
    meltMat.uniforms.uTexBSize.value.set(sB.size[0], sB.size[1]);
    meltMat.uniforms.uUvB.value.copy(sB.uv);

    meltMat.uniforms.uMix.value = mix;
    meltMat.uniforms.uMood.value = sA.mood + (sB.mood - sA.mood) * mix;
    meltMat.uniforms.uFlash.value = Math.sin(mix * Math.PI) * 0.14;

    // Animate yellow comic sound words with crisp punch pop-in & gentle float
    for (const w of wordSprites) {
      if (t < w.start || t > w.end) {
        w.mat.opacity = 0;
        continue;
      }
      const uIn = smoothstep(w.start, w.start + 0.14, t);
      const uOut = 1.0 - smoothstep(w.end - 0.22, w.end, t);
      w.mat.opacity = Math.min(uIn, uOut);
      const pop = 0.72 + 0.34 * easeOutCubic(Math.min(1, (t - w.start) / 0.16));
      w.mesh.scale.setScalar(pop);
      w.mesh.position.y = w.y + Math.sin(t * 5.0 + w.start) * 0.012;
    }

    // Returns ray strength (builds up as dark red shifts to gold!)
    const moodNow = meltMat.uniforms.uMood.value;
    const rays = 0.12 + moodNow * 0.35 + Math.sin(mix * Math.PI) * 0.35;
    return { rays, mood: moodNow };
  }

  return { scene, camera, update, meltMat };
}
