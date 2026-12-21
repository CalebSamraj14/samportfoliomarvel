import * as THREE from 'three';

/**
 * Tall condensed bold industrial sans-serif glyph definitions (normalized to height = 1.0).
 * Crisp curved outer contours and tight horizontal spacing matching the bold brushed-steel
 * rectangular cutout plate aesthetic: CALEB cut deep through the plate, PORTFOLIO solid beside it.
 */
function rectPoly(x, y, w, h) {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

function shapeFromPath(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function holeFromPath(pts) {
  const p = new THREE.Path();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
}

function pillArcPts(cx, cy, rx, ry, a0, a1, segs = 12) {
  const out = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (a1 - a0) * (i / segs);
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/**
 * Builds sleek tall condensed capital glyph contours (with smooth curves for C, B, P, O, R).
 */
export function buildGlyphShapes(char, ox = 0, oy = 0, w = 0.62, h = 1.0) {
  const t = 0.165 * h;       // bold vertical stroke thickness (slightly thicker vertically)
  const tx = w * 0.295;      // crisp condensed horizontal stroke width
  const shift = (pts) => pts.map(([x, y]) => [ox + x, oy + y]);

  switch (char) {
    case 'C': {
      // Tall condensed bold rounded C
      const rx = w * 0.5;
      const ry = h * 0.24;
      const outer = [
        ...pillArcPts(rx, h - ry, rx, ry, Math.PI * 0.06, Math.PI, 12),
        ...pillArcPts(rx, ry, rx, ry, Math.PI, Math.PI * 1.94, 12),
        [w - tx * 0.85, ry * 0.92],
        ...pillArcPts(rx, ry, rx - tx, ry - t * 0.45, Math.PI * 1.88, Math.PI, 10),
        ...pillArcPts(rx, h - ry, rx - tx, ry - t * 0.45, Math.PI, Math.PI * 0.12, 10),
      ];
      return [{ outer: shift(outer), holes: [] }];
    }
    case 'A': {
      const outer = [
        [0, 0],
        [tx * 0.92, 0],
        [tx * 1.18, h * 0.22],
        [w - tx * 1.18, h * 0.22],
        [w - tx * 0.92, 0],
        [w, 0],
        [w * 0.65, h],
        [w * 0.35, h],
      ];
      const hole = [
        [tx * 1.32, h * 0.37],
        [w - tx * 1.32, h * 0.37],
        [w * 0.5, h * 0.79],
      ];
      return [{ outer: shift(outer), holes: [shift(hole)] }];
    }
    case 'L': {
      const outer = [
        [0, 0],
        [w * 0.96, 0],
        [w * 0.96, t * 0.96],
        [tx, t * 0.96],
        [tx, h],
        [0, h],
      ];
      return [{ outer: shift(outer), holes: [] }];
    }
    case 'E': {
      const midY = h * 0.5 - t * 0.46;
      const outer = [
        [0, 0],
        [w, 0],
        [w, t * 0.96],
        [tx, t * 0.96],
        [tx, midY],
        [w * 0.9, midY],
        [w * 0.9, midY + t * 0.92],
        [tx, midY + t * 0.92],
        [tx, h - t * 0.96],
        [w, h - t * 0.96],
        [w, h],
        [0, h],
      ];
      return [{ outer: shift(outer), holes: [] }];
    }
    case 'B': {
      const rTop = h * 0.22;
      const rBot = h * 0.245;
      const outer = [
        [0, 0],
        [w * 0.52, 0],
        ...pillArcPts(w * 0.52, rBot, w * 0.48, rBot, -Math.PI * 0.5, Math.PI * 0.5, 10),
        ...pillArcPts(w * 0.5, h - rTop, w * 0.45, rTop, -Math.PI * 0.5, Math.PI * 0.5, 10),
        [0, h],
      ];
      const h1 = [
        [tx, t * 0.85],
        [w * 0.52, t * 0.85],
        ...pillArcPts(w * 0.52, rBot, Math.max(0.03, w * 0.48 - tx), Math.max(0.03, rBot - t * 0.72), -Math.PI * 0.5, Math.PI * 0.5, 8),
        [tx, h * 0.425],
      ];
      const h2 = [
        [tx, h * 0.565],
        [w * 0.5, h * 0.565],
        ...pillArcPts(w * 0.5, h - rTop, Math.max(0.03, w * 0.45 - tx), Math.max(0.03, rTop - t * 0.72), -Math.PI * 0.5, Math.PI * 0.5, 8),
        [tx, h - t * 0.82],
      ];
      return [{ outer: shift(outer), holes: [shift(h1), shift(h2)] }];
    }
    case 'P': {
      const ry = h * 0.28;
      const outer = [
        [0, 0],
        [tx, 0],
        [tx, h - ry * 2],
        [w * 0.48, h - ry * 2],
        ...pillArcPts(w * 0.48, h - ry, w * 0.52, ry, -Math.PI * 0.5, Math.PI * 0.5, 12),
        [0, h],
      ];
      const hole = [
        [tx, h - ry * 2 + t * 0.76],
        [w * 0.48, h - ry * 2 + t * 0.76],
        ...pillArcPts(w * 0.48, h - ry, Math.max(0.03, w * 0.52 - tx), Math.max(0.03, ry - t * 0.76), -Math.PI * 0.5, Math.PI * 0.5, 10),
        [tx, h - t * 0.76],
      ];
      return [{ outer: shift(outer), holes: [shift(hole)] }];
    }
    case 'O': {
      const rx = w * 0.5;
      const ry = h * 0.245;
      const outer = [
        ...pillArcPts(rx, h - ry, rx, ry, 0, Math.PI, 12),
        ...pillArcPts(rx, ry, rx, ry, Math.PI, Math.PI * 2, 12),
      ];
      const hole = [
        ...pillArcPts(rx, h - ry, Math.max(0.03, rx - tx), Math.max(0.03, ry - t * 0.76), 0, Math.PI, 10),
        ...pillArcPts(rx, ry, Math.max(0.03, rx - tx), Math.max(0.03, ry - t * 0.76), Math.PI, Math.PI * 2, 10),
      ];
      return [{ outer: shift(outer), holes: [shift(hole)] }];
    }
    case 'R': {
      const ry = h * 0.27;
      const outer = [
        [0, 0],
        [tx, 0],
        [tx, h - ry * 2],
        [w * 0.46, h - ry * 2],
        [w - tx * 0.96, 0],
        [w, 0],
        [w * 0.76, h - ry * 2 + t * 0.14],
        ...pillArcPts(w * 0.48, h - ry, w * 0.50, ry, -Math.PI * 0.36, Math.PI * 0.5, 12),
        [0, h],
      ];
      const hole = [
        [tx, h - ry * 2 + t * 0.76],
        [w * 0.48, h - ry * 2 + t * 0.76],
        ...pillArcPts(w * 0.48, h - ry, Math.max(0.03, w * 0.50 - tx), Math.max(0.03, ry - t * 0.76), -Math.PI * 0.5, Math.PI * 0.5, 10),
        [tx, h - t * 0.76],
      ];
      return [{ outer: shift(outer), holes: [shift(hole)] }];
    }
    case 'T': {
      const cx = (w - tx) * 0.5;
      const outer = [
        [cx, 0],
        [cx + tx, 0],
        [cx + tx, h - t * 0.96],
        [w, h - t * 0.96],
        [w, h],
        [0, h],
        [0, h - t * 0.96],
        [cx, h - t * 0.96],
      ];
      return [{ outer: shift(outer), holes: [] }];
    }
    case 'F': {
      const midY = h * 0.48;
      const outer = [
        [0, 0],
        [tx, 0],
        [tx, midY],
        [w * 0.88, midY],
        [w * 0.88, midY + t * 0.9],
        [tx, midY + t * 0.9],
        [tx, h - t * 0.96],
        [w, h - t * 0.96],
        [w, h],
        [0, h],
      ];
      return [{ outer: shift(outer), holes: [] }];
    }
    case 'I': {
      const iw = tx * 1.05;
      const x0 = (w - iw) * 0.5;
      const outer = rectPoly(x0, 0, iw, h);
      return [{ outer: shift(outer), holes: [] }];
    }
    default:
      return [{ outer: shift(rectPoly(0, 0, w, h)), holes: [] }];
  }
}

/**
 * Builds the sleek rectangular brushed-metal plate with tall condensed "CALEB" cut cleanly through it
 * (tight vertical borders just like the brushed steel box logo reference).
 */
export function buildCutoutNamePlate(metalMaterial, options = {}) {
  const {
    word = 'CALEB',
    letterW = 1.26,
    letterH = 2.65,
    gap = 0.16,
    padX = 0.28,
    padY = 0.24,
    depth = 1.85,
  } = options;

  const totalW = word.length * letterW + (word.length - 1) * gap;
  const plateW = totalW + padX * 2;
  const plateH = letterH + padY * 2;

  const hw = plateW * 0.5;
  const hh = plateH * 0.5;
  const plateShape = new THREE.Shape();
  plateShape.moveTo(-hw, -hh);
  plateShape.lineTo(hw, -hh);
  plateShape.lineTo(hw, hh);
  plateShape.lineTo(-hw, hh);
  plateShape.closePath();

  const letterCenters = [];
  let cursorX = -totalW * 0.5;
  const baseY = -letterH * 0.5;

  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const glyphs = buildGlyphShapes(ch, cursorX, baseY, letterW, letterH);
    for (const g of glyphs) {
      plateShape.holes.push(holeFromPath(g.outer));
    }
    letterCenters.push({
      char: ch,
      x: cursorX + letterW * 0.5,
      y: 0,
      w: letterW,
      h: letterH,
    });
    cursorX += letterW + gap;
  }

  const geo = new THREE.ExtrudeGeometry(plateShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();

  // Planar horizontal brushed-steel UV mapping
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + hw) / plateW, (pos.getY(i) + hh) / plateH);
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, metalMaterial);
  mesh.name = 'CalebCutoutPlate';

  // Floating inner counter islands (A triangle, B loops) flush inside the plate
  const islands = new THREE.Group();
  cursorX = -totalW * 0.5;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const glyphs = buildGlyphShapes(ch, cursorX, baseY, letterW, letterH);
    for (const g of glyphs) {
      for (const hPts of g.holes) {
        const s = shapeFromPath(hPts);
        const hGeo = new THREE.ExtrudeGeometry(s, {
          depth: depth * 0.98,
          bevelEnabled: true,
          bevelThickness: 0.028,
          bevelSize: 0.018,
          bevelSegments: 1,
          curveSegments: 12,
        });
        hGeo.translate(0, 0, -depth * 0.49);
        islands.add(new THREE.Mesh(hGeo, metalMaterial));
      }
    }
    cursorX += letterW + gap;
  }

  // Soft dark cast shadow plane right behind the brushed steel plate
  const shadowGeo = new THREE.PlaneGeometry(plateW * 1.03, plateH * 1.04);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x3b0205,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const plateShadow = new THREE.Mesh(shadowGeo, shadowMat);
  plateShadow.position.set(0.24, -0.26, -depth * 0.58);

  const group = new THREE.Group();
  group.add(plateShadow);
  group.add(mesh);
  group.add(islands);

  return {
    group,
    plateMesh: mesh,
    plateW,
    plateH,
    depth,
    letterCenters,
  };
}

/**
 * Builds solid tall condensed brushed-metal letters for "PORTFOLIO" of the exact same height
 * right beside the CALEB rectangular plate. Each letter is hinged on its left edge.
 */
export function buildPortfolioLetters(metalMaterial, options = {}) {
  const {
    word = 'PORTFOLIO',
    letterW = 0.90,
    letterH = 3.13, // matches plateH = letterH + padY*2
    gap = 0.12,
    depth = 0.42,
  } = options;

  const group = new THREE.Group();
  const pivots = [];
  let cursorX = 0;

  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const w = ch === 'I' ? letterW * 0.42 : ch === 'T' || ch === 'F' || ch === 'L' ? letterW * 0.88 : letterW;
    const glyphs = buildGlyphShapes(ch, 0, -letterH * 0.5, w, letterH);
    const pivot = new THREE.Group();
    pivot.position.set(cursorX, 0, 0);

    for (const g of glyphs) {
      const shape = shapeFromPath(g.outer);
      for (const hPts of g.holes) shape.holes.push(holeFromPath(hPts));
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 2,
        curveSegments: 16,
      });
      geo.translate(0, 0, -depth * 0.5);
      // Horizontal brushed grain UV continuity
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let k = 0; k < pos.count; k++) {
        uv.setXY(k, (pos.getX(k) + cursorX) * 0.14, (pos.getY(k) + letterH * 0.5) / letterH);
      }
      uv.needsUpdate = true;

      const mesh = new THREE.Mesh(geo, metalMaterial);
      pivot.add(mesh);

      // Subtle dark cast shadow duplicate offset down-right on red backdrop
      const shMat = new THREE.MeshBasicMaterial({
        color: 0x3b0205,
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
      });
      const shMesh = new THREE.Mesh(geo, shMat);
      shMesh.position.set(0.22, -0.24, -depth * 0.72);
      pivot.add(shMesh);
    }

    group.add(pivot);
    pivots.push(pivot);
    cursorX += w + gap;
  }

  return { group, pivots, totalWidth: cursorX - gap };
}

/**
 * Builds the job title plaque in brushed metal texture on a hinged pivot
 * so it swings open smoothly as PORTFOLIO swings shut.
 */
export function buildJobTitlePlaque(metalMaterial, brushedMap) {
  const c = document.createElement('canvas');
  c.width = 2000;
  c.height = 560;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // Subtle horizontal metallic framing rules + full name billing
  const ruleGrad = ctx.createLinearGradient(28, 0, 1520, 0);
  ruleGrad.addColorStop(0.0, '#ffcb57');
  ruleGrad.addColorStop(0.35, '#ffffff');
  ruleGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.35)');
  ruleGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(30, 32, 1340, 4);

  // Full name eyebrow above main title
  ctx.font = '700 38px "Orbitron", "Space Grotesk", sans-serif';
  ctx.fillStyle = '#ffcf6b';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('CALEB SAMRAJ', 32, -8 < 0 ? 44 : 0);

  // Main headline: commanding heroic wide-tracked beveled chrome capitals
  ctx.font = '800 104px "Cinzel", "Orbitron", Georgia, serif';

  // Deep dramatic cinema extrusion shadow
  for (let i = 10; i >= 1; i--) {
    ctx.fillStyle = `rgba(14, 2, 4, ${0.42 + (10 - i) * 0.04})`;
    ctx.fillText('SOFTWARE DEVELOPER', 28 + i * 1.4, 96 + i * 2.1);
  }

  // Sharp beveled metallic dark outline
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#180406';
  ctx.lineJoin = 'miter';
  ctx.strokeText('SOFTWARE DEVELOPER', 28, 96);

  // Bright multi-band brushed chrome/platinum reflection gradient
  const chrome = ctx.createLinearGradient(0, 96, 0, 212);
  chrome.addColorStop(0.0, '#ffffff');
  chrome.addColorStop(0.28, '#f0f4f9');
  chrome.addColorStop(0.49, '#8c96a5');
  chrome.addColorStop(0.53, '#dce2ea');
  chrome.addColorStop(0.80, '#f4f7fb');
  chrome.addColorStop(1.0, '#a8b1be');
  ctx.fillStyle = chrome;
  ctx.fillText('SOFTWARE DEVELOPER', 28, 96);

  // Crisp luminous platinum top edge highlight
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 246, 224, 0.85)';
  ctx.strokeText('SOFTWARE DEVELOPER', 27, 94);

  // Bottom metallic rule framing the headline
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(30, 226, 1340, 4);

  // Wide-tracked futuristic subtitles
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.font = '700 40px "Orbitron", "Space Grotesk", sans-serif';
  ctx.fillStyle = '#f8f9fc';
  ctx.fillText('PYTHON & AI-INTEGRATED APPLICATIONS', 32, 258);
  ctx.font = '600 36px "Orbitron", "Space Grotesk", sans-serif';
  ctx.fillStyle = '#ffcf6b';
  ctx.fillText('DATA ANALYTICS & AUTOMATION', 32, 318);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    metalness: 0.45,
    roughness: 0.24,
    bumpMap: brushedMap,
    bumpScale: 0.014,
    emissive: new THREE.Color('#4c505a'),
    emissiveIntensity: 0.56,
    transparent: true,
    alphaTest: 0.02,
    side: THREE.DoubleSide,
  });

  const w = 12.2;
  const h = w * (c.height / c.width);
  const geo = new THREE.PlaneGeometry(w, h);
  geo.translate(w * 0.5, 0, 0);

  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(geo, mat);
  pivot.add(mesh);

  return { pivot, mesh, width: w, height: h };
}
