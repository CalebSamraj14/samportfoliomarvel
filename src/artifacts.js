import * as THREE from 'three';

/**
 * Original 3D heroic energy & metallic emblems that pop in, spin, and vanish cleanly
 * behind each scrolling chapter as the user moves through the portfolio.
 */
export function createScrollArtifacts() {
  const root = new THREE.Group();
  root.position.set(0, 0, 5.5);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc857,
    emissive: 0xff8a18,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.22,
    transparent: true,
    opacity: 0.0,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf2f5fa,
    emissive: 0x3b4860,
    emissiveIntensity: 0.32,
    metalness: 0.9,
    roughness: 0.18,
    transparent: true,
    opacity: 0.0,
  });

  const energyMat = new THREE.MeshBasicMaterial({
    color: 0xffbe55,
    wireframe: true,
    transparent: true,
    opacity: 0.0,
  });

  const crimsonGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2a36,
    wireframe: true,
    transparent: true,
    opacity: 0.0,
  });

  // 0) About — Concentric Arc Energy Core Rings
  const arcGroup = new THREE.Group();
  arcGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.11, 16, 72), goldMat.clone()));
  arcGroup.add(new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.07, 12, 64), chromeMat.clone()));
  arcGroup.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 12, 48), goldMat.clone()));
  arcGroup.position.set(6.2, 0.2, 0);
  root.add(arcGroup);

  // 1) Skills — Hex Shield Star Core
  const shieldGroup = new THREE.Group();
  shieldGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.22, 6), chromeMat.clone()));
  const sRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.09, 12, 6), goldMat.clone());
  shieldGroup.add(sRing);
  shieldGroup.rotation.x = Math.PI * 0.5;
  shieldGroup.position.set(-6.4, 0.3, 0);
  root.add(shieldGroup);

  // 2) Experience — Orbiting Tech Globe
  const globeGroup = new THREE.Group();
  globeGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 2), energyMat.clone()));
  globeGroup.add(new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.05, 10, 64), goldMat.clone()));
  const orb2 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.04, 10, 64), chromeMat.clone());
  orb2.rotation.x = Math.PI * 0.38;
  globeGroup.add(orb2);
  globeGroup.position.set(6.4, 0.1, 0);
  root.add(globeGroup);

  // 3) Projects — Floating Tesseract Energy Cube
  const cubeGroup = new THREE.Group();
  cubeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), energyMat.clone()));
  cubeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), goldMat.clone()));
  cubeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 3.2), crimsonGlowMat.clone()));
  cubeGroup.position.set(-6.3, 0.0, 0);
  root.add(cubeGroup);

  // 4) Education — Golden Crest Octahedron
  const crestGroup = new THREE.Group();
  crestGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), goldMat.clone()));
  crestGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.06, 12, 48), chromeMat.clone()));
  crestGroup.position.set(6.3, 0.2, 0);
  root.add(crestGroup);

  // 5) Contact — Convergence Pulse Rings
  const pulseGroup = new THREE.Group();
  pulseGroup.add(new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 12, 56), goldMat.clone()));
  pulseGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.06, 12, 64), crimsonGlowMat.clone()));
  pulseGroup.add(new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.05, 12, 72), chromeMat.clone()));
  pulseGroup.position.set(0.0, 0.0, -0.5);
  root.add(pulseGroup);

  const items = [arcGroup, shieldGroup, globeGroup, cubeGroup, crestGroup, pulseGroup];
  items.forEach((g) => {
    g.visible = false;
    g.scale.setScalar(0.01);
  });

  function setGroupOpacity(g, op) {
    g.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material.opacity = op;
      }
    });
  }

  /**
   * Updates pop-in / spin / vanish for each chapter based on normalized scroll index.
   * scrollIndex: 0 = hero, 1 = about, 2 = skills, 3 = experience, 4 = projects, 5 = education, 6 = contact
   */
  function update(scrollIndex, clockT, isPortrait = false) {
    items.forEach((g, idx) => {
      const targetIdx = idx + 1;
      const dist = Math.abs(scrollIndex - targetIdx);
      if (dist > 0.92) {
        g.visible = false;
        return;
      }
      g.visible = true;
      // Sharp heroic pop-in & vanish curve (bold & vividly visible!)
      const life = Math.max(0, 1 - dist / 0.95);
      const pop = life * life * (3 - 2 * life);
      const baseScale = isPortrait ? 0.62 : 1.0;
      const springScale = (0.42 + pop * 1.15) * baseScale;
      g.scale.setScalar(springScale);
      setGroupOpacity(g, pop * (isPortrait ? 0.72 : 0.92));

      // Keep emblems centered on portrait mobile so they never clip off-screen
      if (isPortrait) {
        g.position.x = 0.0;
        g.position.y = 0.4;
      } else {
        const defaultX = [6.2, -6.4, 6.4, -6.3, 6.3, 0.0][idx];
        const defaultY = [0.2, 0.3, 0.1, 0.0, 0.2, 0.0][idx];
        g.position.x = defaultX;
        g.position.y = defaultY;
      }

      // Unique continuous cinematic rotation
      g.rotation.y = clockT * (0.45 + idx * 0.08) + (scrollIndex - targetIdx) * 1.4;
      g.rotation.x = Math.sin(clockT * 0.35 + idx) * 0.28 + (idx === 1 ? Math.PI * 0.5 : 0);
      if (idx === 5) {
        const pulse = 1.0 + Math.sin(clockT * 2.2) * 0.08;
        g.scale.setScalar(springScale * pulse);
      }
    });
  }

  return { group: root, update };
}
