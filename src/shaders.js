import * as THREE from 'three';

/**
 * Generates procedural brushed metal albedo, bump, and roughness textures.
 */
export function createBrushedMetalMaps(width = 1024, height = 512) {
  const cColor = document.createElement('canvas');
  cColor.width = width;
  cColor.height = height;
  const ctxC = cColor.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = width;
  cBump.height = height;
  const ctxB = cBump.getContext('2d');

  // Base metallic gradient
  const grad = ctxC.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0.0, '#c8ced6');
  grad.addColorStop(0.3, '#e3e7ec');
  grad.addColorStop(0.55, '#b6bec8');
  grad.addColorStop(0.8, '#dce1e7');
  grad.addColorStop(1.0, '#adb5bf');
  ctxC.fillStyle = grad;
  ctxC.fillRect(0, 0, width, height);

  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, width, height);

  // Horizontal fine brushed grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4200; i++) {
    const y = rand() * height;
    const x = rand() * width;
    const len = 80 + rand() * 340;
    const alpha = 0.03 + rand() * 0.09;
    const light = rand() > 0.5;
    ctxC.strokeStyle = light
      ? `rgba(255,255,255,${alpha})`
      : `rgba(30,34,42,${alpha})`;
    ctxC.lineWidth = 0.6 + rand() * 1.1;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + len, y + (rand() - 0.5) * 0.8);
    ctxC.stroke();

    ctxB.strokeStyle = light
      ? `rgba(220,220,220,${alpha * 2.2})`
      : `rgba(40,40,40,${alpha * 2.2})`;
    ctxB.lineWidth = 0.8 + rand() * 1.0;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    ctxB.lineTo(x + len, y);
    ctxB.stroke();
  }

  const map = new THREE.CanvasTexture(cColor);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/**
 * Golden-light dissolve shader for the comic opening & eyes->monitor melt.
 * Old image softens into coloured golden light -> bright parts of new image shine through first -> sharpens.
 */
export function createGoldenMeltMaterial() {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTexA: { value: null },
      uTexB: { value: null },
      uTexASize: { value: new THREE.Vector2(1600, 900) },
      uTexBSize: { value: new THREE.Vector2(1600, 900) },
      uUvA: { value: new THREE.Vector4(0, 0, 1, 1) }, // cx, cy, zoom, rot
      uUvB: { value: new THREE.Vector4(0, 0, 1, 1) },
      uMix: { value: 0.0 },
      uMood: { value: 0.0 }, // 0 = dark red, 1 = gold
      uFlash: { value: 0.0 },
      uAspect: { value: 16 / 9 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform vec2 uTexASize;
      uniform vec2 uTexBSize;
      uniform vec4 uUvA;
      uniform vec4 uUvB;
      uniform float uMix;
      uniform float uMood;
      uniform float uFlash;
      uniform float uAspect;
      uniform float uTime;

      vec2 transformUv(vec2 uv, vec4 tr, vec2 texSize) {
        vec2 p = uv - 0.5;
        // Cover aspect ratio correction
        float texAspect = texSize.x / max(texSize.y, 1.0);
        if (uAspect > texAspect) {
          p.y *= texAspect / uAspect;
        } else {
          p.x *= uAspect / texAspect;
        }
        // Subtle rotation
        float c = cos(tr.w);
        float s = sin(tr.w);
        p = mat2(c, -s, s, c) * p;
        // Zoom & focal center
        p = p / max(tr.z, 0.001) + tr.xy;
        return clamp(p, 0.001, 0.999);
      }

      vec3 softBlur(sampler2D tex, vec2 uv, float radius) {
        vec3 col = texture2D(tex, uv).rgb * 0.28;
        vec2 off = vec2(radius / uAspect, radius);
        col += texture2D(tex, clamp(uv + vec2( off.x, 0.0), 0.001, 0.999)).rgb * 0.12;
        col += texture2D(tex, clamp(uv + vec2(-off.x, 0.0), 0.001, 0.999)).rgb * 0.12;
        col += texture2D(tex, clamp(uv + vec2(0.0,  off.y), 0.001, 0.999)).rgb * 0.12;
        col += texture2D(tex, clamp(uv + vec2(0.0, -off.y), 0.001, 0.999)).rgb * 0.12;
        col += texture2D(tex, clamp(uv + vec2( off.x,  off.y) * 0.72, 0.001, 0.999)).rgb * 0.06;
        col += texture2D(tex, clamp(uv + vec2(-off.x,  off.y) * 0.72, 0.001, 0.999)).rgb * 0.06;
        col += texture2D(tex, clamp(uv + vec2( off.x, -off.y) * 0.72, 0.001, 0.999)).rgb * 0.06;
        col += texture2D(tex, clamp(uv + vec2(-off.x, -off.y) * 0.72, 0.001, 0.999)).rgb * 0.06;
        return col;
      }

      float luma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      void main() {
        float m = clamp(uMix, 0.0, 1.0);
        // Old image softens into coloured light
        float blurA = smoothstep(0.0, 0.65, m) * 0.032;
        // New image starts soft and sharpens as melt finishes
        float blurB = (1.0 - smoothstep(0.25, 1.0, m)) * 0.028;

        vec2 uvA = transformUv(vUv, uUvA, uTexASize);
        vec2 uvB = transformUv(vUv, uUvB, uTexBSize);

        vec3 colA = blurA > 0.001 ? softBlur(uTexA, uvA, blurA) : texture2D(uTexA, uvA).rgb;
        vec3 colB = blurB > 0.001 ? softBlur(uTexB, uvB, blurB) : texture2D(uTexB, uvB).rgb;

        // Bright parts of the new picture shine through FIRST
        float bLum = luma(colB);
        float revealThreshold = clamp((m - 0.10) * 1.38 + (bLum - 0.45) * 0.65, 0.0, 1.0);
        float mask = smoothstep(0.15, 0.85, revealThreshold);

        // Bell curve for golden light melt peak
        float meltGlow = sin(m * 3.14159265);
        meltGlow = meltGlow * meltGlow;

        vec3 col = mix(colA, colB, mask);

        // Dark red -> warm gold mood tinting
        vec3 redTint = vec3(1.06, 0.76, 0.72);
        vec3 goldTint = vec3(1.06, 0.97, 0.82);
        col *= mix(redTint, goldTint, uMood);

        // Melt blooms through rich golden light
        vec3 lightColor = mix(vec3(0.95, 0.28, 0.10), vec3(1.0, 0.78, 0.30), 0.35 + 0.65 * uMood);
        col = mix(col, lightColor * 1.15, meltGlow * 0.56);
        col += lightColor * (meltGlow * (0.20 + 0.35 * max(luma(colA), bLum)));
        col += vec3(1.0, 0.88, 0.58) * uFlash;

        // Subtle cinematic vignette
        float d = length((vUv - 0.5) * vec2(1.25, 1.15));
        col *= 1.0 - smoothstep(0.45, 1.18, d) * 0.42;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Inside-letter corridor wall shader:
 * - Slow continuous drift on every picture
 * - 1.5s cross-fade: old picture blurs into coloured light -> bright parts of new shine through first -> sharpens
 * - Supports golden far-wall glow that dims as camera approaches
 * - Supports shadow dimming on side walls until camera rises
 */
export function createCorridorWallMaterial(texA, texB, tint = 0xffb84a) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTexA: { value: texA },
      uTexB: { value: texB },
      uMix: { value: 0.0 },
      uTime: { value: 0.0 },
      uSeed: { value: Math.random() * 100.0 },
      uBrightness: { value: 1.0 },
      uGoldenGlow: { value: 0.0 },
      uGlowColor: { value: new THREE.Color(tint) },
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
      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform float uMix;
      uniform float uTime;
      uniform float uSeed;
      uniform float uBrightness;
      uniform float uGoldenGlow;
      uniform vec3 uGlowColor;

      vec3 blurSample(sampler2D tex, vec2 uv, float r) {
        vec3 s = texture2D(tex, uv).rgb * 0.30;
        s += texture2D(tex, clamp(uv + vec2( r, 0.0), 0.01, 0.99)).rgb * 0.14;
        s += texture2D(tex, clamp(uv + vec2(-r, 0.0), 0.01, 0.99)).rgb * 0.14;
        s += texture2D(tex, clamp(uv + vec2(0.0,  r), 0.01, 0.99)).rgb * 0.14;
        s += texture2D(tex, clamp(uv + vec2(0.0, -r), 0.01, 0.99)).rgb * 0.14;
        s += texture2D(tex, clamp(uv + vec2( r,  r) * 0.7, 0.01, 0.99)).rgb * 0.035;
        s += texture2D(tex, clamp(uv + vec2(-r,  r) * 0.7, 0.01, 0.99)).rgb * 0.035;
        s += texture2D(tex, clamp(uv + vec2( r, -r) * 0.7, 0.01, 0.99)).rgb * 0.035;
        s += texture2D(tex, clamp(uv + vec2(-r, -r) * 0.7, 0.01, 0.99)).rgb * 0.035;
        return s;
      }

      float luma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      void main() {
        // Every picture drifts slowly and rolls continuously inside the letter corridor
        vec2 driftA = vec2(sin(uTime * 0.16 + uSeed) * 0.04, fract(uTime * 0.045 + uSeed * 0.13) * 0.08 - 0.04);
        vec2 driftB = vec2(cos(uTime * 0.15 + uSeed * 0.7) * 0.04, fract(uTime * 0.045 + uSeed * 0.21 + 0.35) * 0.08 - 0.04);
        vec2 uvA = clamp((vUv - 0.5) * 0.84 + 0.5 + driftA, 0.01, 0.99);
        vec2 uvB = clamp((vUv - 0.5) * 0.84 + 0.5 + driftB, 0.01, 0.99);

        float m = clamp(uMix, 0.0, 1.0);
        float blurA = smoothstep(0.0, 0.62, m) * 0.04;
        float blurB = (1.0 - smoothstep(0.28, 1.0, m)) * 0.036;

        vec3 colA = blurA > 0.001 ? blurSample(uTexA, uvA, blurA) : texture2D(uTexA, uvA).rgb;
        vec3 colB = blurB > 0.001 ? blurSample(uTexB, uvB, blurB) : texture2D(uTexB, uvB).rgb;

        // Bright parts of new picture show through first
        float lumB = luma(colB);
        float lumA = luma(colA);
        float reveal = smoothstep(0.18, 0.86, (m - 0.08) * 1.36 + (lumB - 0.42) * 0.65);

        vec3 col = mix(colA, colB, reveal);

        // Soft coloured light wash during the 1.5s cross-fade
        float midLight = sin(m * 3.14159265);
        midLight *= midLight;
        vec3 washColor = mix(uGlowColor, vec3(1.0, 0.72, 0.28), 0.5);
        col = mix(col, washColor * (0.65 + 0.55 * max(lumA, lumB)), midLight * 0.58);

        // Apply wall shadow/brightness
        col *= uBrightness;

        // Far wall golden light glow (dims as camera gets closer)
        float rad = length(vUv - 0.5);
        float centerBloom = 1.0 - smoothstep(0.0, 0.78, rad);
        vec3 golden = vec3(1.0, 0.76, 0.34) * (0.85 + 0.55 * centerBloom);
        col = mix(col, golden, clamp(uGoldenGlow, 0.0, 0.96));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Side-by-side color + matte video shader for Caleb walking in front of the red wall.
 * Left half = despilled RGB color, right half = grayscale alpha matte.
 */
export function createSideBySideVideoMaterial(videoTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: videoTex },
      uOpacity: { value: 1.0 },
      uRimStrength: { value: 0.22 },
      uRedColor: { value: new THREE.Color('#D4121A') },
      uLightDir: { value: new THREE.Vector2(0.0, 0.0) },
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
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform float uRimStrength;
      uniform vec3 uRedColor;
      uniform vec2 uLightDir;

      void main() {
        vec2 colorUv = vec2(vUv.x * 0.5, vUv.y);
        vec2 matteUv = vec2(vUv.x * 0.5 + 0.5, vUv.y);

        vec3 rgb = texture2D(uMap, colorUv).rgb;
        float alpha = texture2D(uMap, matteUv).r;

        // Clean edge threshold to eliminate compression noise halo
        alpha = smoothstep(0.08, 0.92, alpha) * uOpacity;
        // Silky bottom fade so legs dissolve smoothly into the crimson stage (no hard cut!)
        float bottomFade = smoothstep(0.0, 0.26, vUv.y);
        alpha *= bottomFade;
        if (alpha < 0.01) discard;

        // Soft warm red bounce along edges so he sits naturally inside the #D4121A stage
        float aLeft  = texture2D(uMap, matteUv + vec2(-0.008, 0.0)).r;
        float aRight = texture2D(uMap, matteUv + vec2( 0.008, 0.0)).r;
        float edge = clamp((1.0 - min(aLeft, aRight)) * alpha, 0.0, 1.0);

        // Subtle dynamic brightness boost following mouse light + gentle lower atmospheric fade
        float shade = 0.96 + 0.08 * clamp(vUv.x - 0.5 + uLightDir.x * 0.4, -0.5, 0.5);
        rgb *= shade;
        rgb = mix(rgb, uRedColor * 0.42, (1.0 - smoothstep(0.02, 0.30, vUv.y)) * 0.55);
        rgb = mix(rgb, rgb + uRedColor * 0.35, edge * uRimStrength);

        gl_FragColor = vec4(rgb, alpha);
      }
    `,
  });
}

/**
 * Soft shadow silhouette on the red wall behind Caleb.
 */
export function createWallShadowMaterial(videoTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: videoTex },
      uOpacity: { value: 0.32 },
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
      uniform sampler2D uMap;
      uniform float uOpacity;

      void main() {
        // Multi-tap blur on the matte half for a soft cinema shadow
        vec2 base = vec2(vUv.x * 0.5 + 0.5, vUv.y);
        float s = 0.0;
        s += texture2D(uMap, clamp(base, vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.24;
        float rx = 0.012;
        float ry = 0.022;
        s += texture2D(uMap, clamp(base + vec2( rx, 0.0), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.12;
        s += texture2D(uMap, clamp(base + vec2(-rx, 0.0), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.12;
        s += texture2D(uMap, clamp(base + vec2(0.0,  ry), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.12;
        s += texture2D(uMap, clamp(base + vec2(0.0, -ry), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.12;
        s += texture2D(uMap, clamp(base + vec2( rx,  ry), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.07;
        s += texture2D(uMap, clamp(base + vec2(-rx,  ry), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.07;
        s += texture2D(uMap, clamp(base + vec2( rx, -ry), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.07;
        s += texture2D(uMap, clamp(base + vec2(-rx, -ry), vec2(0.502, 0.002), vec2(0.998, 0.998))).r * 0.07;
        float a = smoothstep(0.05, 0.95, s) * uOpacity * smoothstep(0.0, 0.28, vUv.y);
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.18, 0.01, 0.02, a);
      }
    `,
  });
}

/**
 * Full-screen cinematic post-processing overlay:
 * - Soft golden light rays
 * - Radial motion blur on fast moves
 * - Subtle film grain
 */
export function createPostFxMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uScene: { value: null },
      uTime: { value: 0.0 },
      uGrain: { value: 0.045 },
      uBlur: { value: 0.0 },
      uRays: { value: 0.0 },
      uRayCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uRayColor: { value: new THREE.Color('#ffbe55') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uScene;
      uniform float uTime;
      uniform float uGrain;
      uniform float uBlur;
      uniform float uRays;
      uniform vec2 uRayCenter;
      uniform vec3 uRayColor;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 dir = vUv - uRayCenter;
        vec3 col = texture2D(uScene, vUv).rgb;

        // Directional radial blur on fast camera moves
        if (uBlur > 0.001) {
          vec3 acc = col;
          for (int i = 1; i <= 5; i++) {
            float fi = float(i) / 5.0;
            acc += texture2D(uScene, clamp(vUv - dir * uBlur * fi * 0.075, 0.001, 0.999)).rgb;
          }
          col = acc / 6.0;
        }

        // Soft volumetric golden light rays
        if (uRays > 0.002) {
          float angle = atan(dir.y, dir.x);
          float dist = length(dir);
          float beam = pow(abs(sin(angle * 7.0 + uTime * 0.22)), 4.0) * 0.65
                     + pow(abs(sin(angle * 13.0 - uTime * 0.14)), 6.0) * 0.35;
          float falloff = smoothstep(0.95, 0.05, dist) * (0.45 + 0.55 * beam);
          col += uRayColor * falloff * uRays * 0.42;
        }

        // Subtle film grain
        float g = (hash(vUv * 1280.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
        col += vec3(g);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
}
