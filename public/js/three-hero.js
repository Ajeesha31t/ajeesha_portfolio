import { isDesktopFinePointer, isLowPowerDevice, prefersReducedMotion } from './animations.js';

let activeCleanup = null;

export function disposeHero3D() {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
}

function createArchShape(THREE, outerW, outerH, thickness) {
  const halfOuter = outerW / 2;
  const straightH = Math.max(0.2, outerH - halfOuter);
  const innerHalf = Math.max(0.2, halfOuter - thickness);

  const shape = new THREE.Shape();
  // Outer arch path (clockwise from bottom-left)
  shape.moveTo(-halfOuter, 0);
  shape.lineTo(-halfOuter, straightH);
  shape.absarc(0, straightH, halfOuter, Math.PI, 0, true);
  shape.lineTo(halfOuter, 0);

  // Inner cutout (counter-clockwise)
  shape.lineTo(innerHalf, 0);
  shape.lineTo(innerHalf, straightH);
  shape.absarc(0, straightH, innerHalf, 0, Math.PI, false);
  shape.lineTo(-innerHalf, 0);
  shape.closePath();

  return shape;
}

function createSolidArchShape(THREE, width, height) {
  const halfW = width / 2;
  const straightH = Math.max(0.2, height - halfW);
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfW, straightH);
  shape.absarc(0, straightH, halfW, Math.PI, 0, true);
  shape.lineTo(halfW, 0);
  shape.closePath();
  return shape;
}

export async function mountHero3D(stageEl) {
  disposeHero3D();
  if (!stageEl) return { mode: 'none' };

  const canvas = stageEl.querySelector('.hero-3d-canvas');
  const portraitWrap = stageEl.querySelector('.portrait-wrap');

  const forceFallback =
    new URLSearchParams(window.location.search).get('fallback3d') === '1' ||
    prefersReducedMotion() ||
    isLowPowerDevice();

  if (!canvas || forceFallback) {
    stageEl.classList.add('is-fallback');
    stageEl.dataset.renderMode = 'fallback';
    return { mode: 'fallback' };
  }

  let THREE;
  try {
    THREE = await import('/vendor/three.module.js');
  } catch {
    stageEl.classList.add('is-fallback');
    stageEl.dataset.renderMode = 'fallback';
    return { mode: 'fallback' };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    stageEl.classList.add('is-fallback');
    stageEl.dataset.renderMode = 'fallback';
    return { mode: 'fallback' };
  }

  const isMobile = window.innerWidth < 768;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
  camera.position.set(0, 1.55, isMobile ? 6.8 : 6.1);
  camera.lookAt(0, 1.45, 0);

  const updateSize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, rect.width || stageEl.clientWidth);
    const h = Math.max(280, rect.height || stageEl.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  updateSize();

  // Studio Lighting for Translucent Arches & Soft Edge Highlights
  const ambient = new THREE.AmbientLight(0xfffaf5, 1.25);
  const keyLight = new THREE.DirectionalLight(0xfff5ea, 1.85);
  keyLight.position.set(-3.5, 5.5, 5.0);
  const rimLight = new THREE.DirectionalLight(0xffb46d, 1.35);
  rimLight.position.set(4.0, 4.0, -2.5);
  const travelingLight = new THREE.PointLight(0xff803b, 1.5, 9);
  travelingLight.position.set(0, 2.5, 1.4);
  scene.add(ambient, keyLight, rimLight, travelingLight);

  const disposables = [];
  const track = (obj) => {
    disposables.push(obj);
    return obj;
  };

  // Materials: Soft Ivory, Translucent Peach, and Deep Orange Illuminated Edges
  const ivoryArchMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfaf8f6,
      roughness: 0.28,
      metalness: 0.06,
      clearcoat: 0.45,
      transparent: true,
      opacity: 0.92,
    })
  );

  const peachGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffb46d,
      emissive: 0xff803b,
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.62,
    })
  );

  const orangeRimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xff803b,
      emissive: 0xef681f,
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.22,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.78,
    })
  );

  const innerCoreMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffcfa0,
      emissive: 0xff803b,
      emissiveIntensity: 0.1,
      roughness: 0.22,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72,
    })
  );

  const portalGroup = new THREE.Group();
  portalGroup.position.y = -0.04;
  scene.add(portalGroup);

  const extrudeOpts = (depth) => ({
    depth,
    bevelEnabled: true,
    bevelSegments: isMobile ? 2 : 4,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    curveSegments: isMobile ? 24 : 40,
  });

  // 1. Outer Architectural Arch (Soft Ivory + Translucent Peach Frame)
  const outerGeo = track(new THREE.ExtrudeGeometry(createArchShape(THREE, 3.85, 3.25, 0.36), extrudeOpts(0.24)));
  const outerArch = new THREE.Mesh(outerGeo, ivoryArchMat);
  outerArch.position.set(0, 0, -0.55);
  portalGroup.add(outerArch);

  // 2. Middle Architectural Arch (Translucent Peach-Orange Glass)
  const midGeo = track(new THREE.ExtrudeGeometry(createArchShape(THREE, 3.12, 2.8, 0.32), extrudeOpts(0.28)));
  const middleArch = new THREE.Mesh(midGeo, peachGlassMat);
  middleArch.position.set(0, 0, -0.25);
  portalGroup.add(middleArch);

  // 3. Inner Illuminated Arch + Soft Core Backing
  const innerRimGeo = track(new THREE.ExtrudeGeometry(createArchShape(THREE, 2.42, 2.38, 0.14), extrudeOpts(0.2)));
  const innerArch = new THREE.Mesh(innerRimGeo, orangeRimMat);
  innerArch.position.set(0, 0, 0.02);
  portalGroup.add(innerArch);

  const innerCoreGeo = track(new THREE.ExtrudeGeometry(createSolidArchShape(THREE, 2.16, 2.24), extrudeOpts(0.06)));
  const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
  innerCore.position.set(0, 0, -0.32);
  portalGroup.add(innerCore);

  // Subtle ambient shadow strip at base of portal
  const baseShadowGeo = track(new THREE.PlaneGeometry(4.4, 0.55));
  const baseShadowMat = track(
    new THREE.MeshBasicMaterial({ color: 0xef681f, transparent: true, opacity: 0.09 })
  );
  const baseShadow = new THREE.Mesh(baseShadowGeo, baseShadowMat);
  baseShadow.rotation.x = -Math.PI / 2;
  baseShadow.position.set(0, 0.01, 0);
  portalGroup.add(baseShadow);

  // Entrance Animation Progress (Outer -> Middle -> Inner progressive reveal)
  const animStart = performance.now();
  outerArch.scale.set(0.92, 0.92, 1);
  middleArch.scale.set(0.88, 0.88, 1);
  innerArch.scale.set(0.84, 0.84, 1);

  // Pointer Parallax
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  const allowParallax = isDesktopFinePointer();

  const onPointerMove = (e) => {
    if (!allowParallax) return;
    targetX = (e.clientX / window.innerWidth - 0.5) * 2;
    targetY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  const onPointerLeave = () => {
    targetX = 0;
    targetY = 0;
  };

  if (allowParallax) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
  }

  let isVisible = true;
  let isInViewport = true;
  const onVisibility = () => {
    isVisible = document.visibilityState !== 'hidden';
  };
  document.addEventListener('visibilitychange', onVisibility);

  const observer = new IntersectionObserver(
    (entries) => {
      isInViewport = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.05 }
  );
  observer.observe(stageEl);

  const onResize = () => updateSize();
  window.addEventListener('resize', onResize, { passive: true });

  const onContextLost = (e) => {
    e.preventDefault();
    stageEl.classList.add('is-fallback');
    stageEl.dataset.renderMode = 'fallback';
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  let rafId = 0;
  const easeOutCubic = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  const animate = (now) => {
    rafId = window.requestAnimationFrame(animate);
    if (!isVisible || !isInViewport) return;

    const elapsed = (now - animStart) * 0.001;
    currentX += (targetX - currentX) * 0.06;
    currentY += (targetY - currentY) * 0.06;

    // Progressive 3-arch entrance
    const pOuter = easeOutCubic(elapsed / 0.7);
    const pMid = easeOutCubic((elapsed - 0.15) / 0.75);
    const pInner = easeOutCubic((elapsed - 0.3) / 0.8);

    const sOuter = 0.92 + 0.08 * pOuter;
    const sMid = 0.88 + 0.12 * pMid;
    const sInner = 0.84 + 0.16 * pInner;

    outerArch.scale.set(sOuter, sOuter, 1);
    middleArch.scale.set(sMid, sMid, 1);
    innerArch.scale.set(sInner, sInner, 1);

    // Layered depth parallax
    outerArch.position.x = currentX * -0.06;
    middleArch.position.x = currentX * 0.04;
    innerArch.position.x = currentX * 0.09;
    innerCore.position.x = currentX * 0.09;

    portalGroup.rotation.y = currentX * 0.065;
    portalGroup.rotation.x = -currentY * 0.035;

    // Soft light traveling gently along arch edges
    travelingLight.position.x = Math.sin(elapsed * 0.85) * 1.9;
    travelingLight.position.y = 2.1 + Math.cos(elapsed * 0.85) * 0.8;

    if (portraitWrap && allowParallax) {
      const tx = (currentX * 4.5).toFixed(1);
      const ty = (currentY * 2.5).toFixed(1);
      portraitWrap.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    }

    renderer.render(scene, camera);
  };

  rafId = window.requestAnimationFrame(animate);
  stageEl.classList.remove('is-fallback');
  stageEl.dataset.renderMode = 'webgl';

  activeCleanup = () => {
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('mouseleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    observer.disconnect();
    if (portraitWrap) portraitWrap.style.transform = '';
    for (const item of disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    renderer.dispose();
  };

  return { mode: 'webgl' };
}
