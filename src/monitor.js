import * as THREE from 'three';

/**
 * Builds the layered monitor shot where:
 *  - Behind the glass: live 3D corridor render target (already moving every frame!)
 *  - Mid layer: filled-in room background (monitor-bg.png) with screen window punched transparent
 *  - Front layer: Caleb cut out on his own layer (monitor-fg.png) for real over-the-shoulder parallax
 *
 * The camera settles behind Caleb, lifts slowly over his shoulder, and glides smoothly
 * into the screen glass over ~2.6 seconds, matching forward velocity into the corridor.
 */
export function createMonitorSequence(bgTex, fgTex, screenMeta, liveCorridorTex) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 100);

  // Dimensions of the monitor room plane in world units (16:9)
  const roomW = 16.0;
  const roomH = 9.0;

  // Screen window coordinates in world space (centered at 0,0)
  const nx1 = screenMeta.nx1;
  const ny1 = screenMeta.ny1;
  const nx2 = screenMeta.nx2;
  const ny2 = screenMeta.ny2;

  const sx1 = (nx1 - 0.5) * roomW;
  const sx2 = (nx2 - 0.5) * roomW;
  const sy1 = (0.5 - ny2) * roomH; // bottom
  const sy2 = (0.5 - ny1) * roomH; // top
  const sw = sx2 - sx1;
  const sh = sy2 - sy1;
  const scx = (sx1 + sx2) * 0.5;
  const scy = (sy1 + sy2) * 0.5;

  // 1) LIVE CORRIDOR WINDOW behind the monitor glass (already moving every frame!)
  const liveMat = new THREE.MeshBasicMaterial({
    map: liveCorridorTex,
    depthWrite: true,
  });
  const liveScreen = new THREE.Mesh(new THREE.PlaneGeometry(sw * 1.02, sh * 1.02), liveMat);
  liveScreen.position.set(scx, scy, -0.08);
  scene.add(liveScreen);

  // Subtle curved monitor glass reflection sheen + warm edge bezel tint
  const glassMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.28 },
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
      uniform float uTime;
      uniform float uOpacity;
      void main() {
        // Diagonal glass reflection glint
        float sheen = smoothstep(0.08, 0.0, abs((vUv.x * 0.7 + vUv.y) - 0.92 + sin(uTime * 0.6) * 0.03));
        // Subtle warm bezel inner vignette
        vec2 edge = abs(vUv - 0.5) * 2.0;
        float vig = smoothstep(0.65, 1.02, max(edge.x, edge.y));
        vec3 col = vec3(1.0, 0.92, 0.78) * sheen * 0.35 + vec3(0.18, 0.05, 0.02) * vig * 0.45;
        float alpha = (sheen * 0.22 + vig * 0.32) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), glassMat);
  glassMesh.position.set(scx, scy, -0.04);
  scene.add(glassMesh);

  // 2) ROOM BACKGROUND with transparent hole punched cleanly over the monitor screen
  const bgMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uMap: { value: bgTex },
      uBounds: { value: new THREE.Vector4(nx1, ny1, nx2, ny2) },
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
      uniform vec4 uBounds; // nx1, ny1(top), nx2, ny2(bottom)
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        // Flip Y for image-space top-down bounds
        float imgY = 1.0 - vUv.y;
        float dx = min(vUv.x - uBounds.x, uBounds.z - vUv.x);
        float dy = min(imgY - uBounds.y, uBounds.w - imgY);
        float inside = smoothstep(-0.002, 0.008, min(dx, dy));
        // Punch transparent screen opening so the live corridor shines right through!
        float alpha = 1.0 - inside;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(tex.rgb, alpha);
      }
    `,
  });
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomH), bgMat);
  bgMesh.position.set(0, 0, 0.0);
  scene.add(bgMesh);

  // 3) FOREGROUND PERSON LAYER (Caleb cut out separately for real 3D parallax!)
  const fgMat = new THREE.MeshBasicMaterial({
    map: fgTex,
    transparent: true,
    depthWrite: false,
  });
  const fgScale = 0.87;
  const fgMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW * fgScale, roomH * fgScale),
    fgMat
  );
  fgMesh.position.set(0, -0.14, 1.35);
  scene.add(fgMesh);

  // Smooth over-the-shoulder spline curve gliding into the screen window (~2.6s)
  // Notice the curve accelerates slightly smoothly into the screen to match the corridor velocity!
  const glideCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.35, 0.15, 11.4),  // Settle behind Caleb
      new THREE.Vector3(0.45,  0.95, 8.2),   // Lift slowly over his right shoulder
      new THREE.Vector3(scx + 0.35, scy + 0.72, 4.3), // Clearing his headphones
      new THREE.Vector3(scx + 0.08, scy + 0.25, 1.8), // Approaching glass
      new THREE.Vector3(scx, scy, 0.42),     // Passing through the glass into the corridor
    ],
    false,
    'centripetal'
  );

  function update(u, t, aspect) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    // Smooth monotonic glide with matched exit velocity (no stop, no jump!)
    const clamped = Math.max(0, Math.min(1, u));
    // Blend linear + easeIn slightly so entry speed matches the corridor flight speed seamlessly
    const s = clamped * 0.78 + clamped * clamped * 0.22;

    const pos = glideCurve.getPointAt(Math.min(0.999, s));
    camera.position.copy(pos);

    // Look smoothly into the center of the glowing live screen
    camera.lookAt(scx, scy + (1.0 - s) * 0.08, -2.5);

    glassMat.uniforms.uTime.value = t;
    // Fade glass sheen gently as camera penetrates the screen plane
    glassMat.uniforms.uOpacity.value = 0.32 * (1.0 - Math.max(0, (s - 0.72) / 0.28));

    // Slightly fade Caleb out only at the very edge as we pass over his shoulder
    fgMat.opacity = 1.0 - Math.max(0, (s - 0.58) / 0.22);

    // Subtle radial rays & motion blur increase as we pass through the screen
    const rays = 0.22 + s * 0.36;
    const blur = Math.pow(s, 2.2) * 0.38;
    return { rays, blur, progress: s };
  }

  return { scene, camera, update, screenCenter: { x: scx, y: scy } };
}
