/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ThreeMenuBackdrop.tsx - Fundo 3D contínuo para Cinemática (A.3) e Menu Principal (A.6).
 * Renderiza ilhas flutuantes procedurais de "O Poço" com ruínas, cristais de éter e braseiros.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type BackdropMode = 'cinematic' | 'menu';

interface ThreeMenuBackdropProps {
  mode: BackdropMode;
  chapterIndex?: number;
}

const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ThreeMenuBackdrop: React.FC<ThreeMenuBackdropProps> = ({
  mode,
  chapterIndex = 0,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<BackdropMode>(mode);
  const chapterRef = useRef<number>(chapterIndex);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    chapterRef.current = chapterIndex;
  }, [chapterIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgHex = 0x070a12;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.022);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 180);
    _camPos.set(0, 12, 26);
    _lookAt.set(0, 1.5, 0);
    camera.position.copy(_camPos);
    camera.lookAt(_lookAt);

    // Mandatory studio environment map for metallic & crystal reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/cool 3-point atmospheric rig
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdca8, 2.2);
    keyLight.position.set(18, 26, 14);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 75;
      keyLight.shadow.camera.left = -22;
      keyLight.shadow.camera.right = 22;
      keyLight.shadow.camera.top = 22;
      keyLight.shadow.camera.bottom = -22;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.9);
    rimLight.position.set(-20, 10, -18);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xf59e0b, 3.2, 24, 1.6);
    coreLight.position.set(0, 3.8, 0);
    scene.add(coreLight);

    // Track geometries & materials for deterministic cleanup
    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposables.push(m);
      return m;
    };

    // Shared PBR Materials (varied roughness & metalness)
    const rockDarkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e2433, roughness: 0.88, metalness: 0.08 })
    );
    const rockTopMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c364c, roughness: 0.78, metalness: 0.12 })
    );
    const mossMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x164e3b, roughness: 0.92, metalness: 0.02 })
    );
    const woodMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85, metalness: 0.04 })
    );
    const goldTrimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.28, metalness: 0.86 })
    );
    const crystalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.45,
      })
    );
    const emberGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.3,
        metalness: 0.1,
      })
    );

    const floatingIslands: Array<{ group: THREE.Group; baseY: number; phase: number; amp: number }> = [];
    const crystalMeshes: THREE.Mesh[] = [];

    const buildDungeonIsland = (
      x: number,
      y: number,
      z: number,
      radius: number,
      hasArch: boolean,
      hasCrystal: boolean,
      phase: number
    ) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // 1. Primary silhouette: tapered stone underside cone
      const undersideGeo = trackGeo(new THREE.ConeGeometry(radius * 0.96, radius * 1.45, 7));
      const underside = new THREE.Mesh(undersideGeo, rockDarkMat);
      underside.rotation.x = Math.PI;
      underside.position.y = -radius * 0.72;
      underside.castShadow = !isSoftwareGl;
      underside.receiveShadow = !isSoftwareGl;
      group.add(underside);

      // 2. Secondary silhouette: top terraced stone slab
      const slabGeo = trackGeo(new THREE.CylinderGeometry(radius, radius * 0.92, 0.55, 8));
      const slab = new THREE.Mesh(slabGeo, rockTopMat);
      slab.position.y = 0.25;
      slab.castShadow = !isSoftwareGl;
      slab.receiveShadow = !isSoftwareGl;
      group.add(slab);

      // 3. Moss / soil cap
      const capGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.82, radius * 0.86, 0.14, 8));
      const cap = new THREE.Mesh(capGeo, mossMat);
      cap.position.y = 0.56;
      cap.receiveShadow = !isSoftwareGl;
      group.add(cap);

      // 4. Ruin pillars & optional portal arch
      const pillarGeo = trackGeo(new THREE.BoxGeometry(0.42, 2.2, 0.42));
      const plinthGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.25, 0.62));
      const pillarPositions = hasArch
        ? [
            [-1.3, 0],
            [1.3, 0],
          ]
        : [
            [-radius * 0.45, -radius * 0.3],
            [radius * 0.42, radius * 0.32],
          ];

      for (const [px, pz] of pillarPositions) {
        const plinth = new THREE.Mesh(plinthGeo, rockDarkMat);
        plinth.position.set(px, 0.72, pz);
        group.add(plinth);

        const pillar = new THREE.Mesh(pillarGeo, rockTopMat);
        pillar.position.set(px, 1.85, pz);
        pillar.castShadow = !isSoftwareGl;
        group.add(pillar);

        const trim = new THREE.Mesh(plinthGeo, goldTrimMat);
        trim.position.set(px, 3.0, pz);
        group.add(trim);
      }

      if (hasArch) {
        const lintelGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.45, 0.58));
        const lintel = new THREE.Mesh(lintelGeo, rockTopMat);
        lintel.position.set(0, 3.3, 0);
        lintel.castShadow = !isSoftwareGl;
        group.add(lintel);

        // Brazier on central island
        const brazierGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.2, 0.42, 6));
        const brazier = new THREE.Mesh(brazierGeo, goldTrimMat);
        brazier.position.set(0, 0.84, 1.35);
        group.add(brazier);

        const flameGeo = trackGeo(new THREE.OctahedronGeometry(0.24, 0));
        const flame = new THREE.Mesh(flameGeo, emberGlowMat);
        flame.position.set(0, 1.24, 1.35);
        group.add(flame);
        crystalMeshes.push(flame);
      }

      if (hasCrystal) {
        const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));
        const shard = new THREE.Mesh(shardGeo, crystalMat);
        shard.scale.set(0.65, 1.75, 0.65);
        shard.position.set(0, 1.65, 0);
        group.add(shard);
        crystalMeshes.push(shard);
      }

      // 5. Timber bridge stub
      const plankGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.1, 0.34));
      for (let i = 0; i < 3; i++) {
        const plank = new THREE.Mesh(plankGeo, woodMat);
        plank.position.set(radius * 0.72 + i * 0.42, 0.56 - i * 0.03, 0.4);
        plank.rotation.y = 0.25;
        group.add(plank);
      }

      scene.add(group);
      floatingIslands.push({ group, baseY: y, phase, amp: 0.22 });
    };

    // Build tiered abyssal islands representing O Poço
    buildDungeonIsland(0, 0, 0, 3.8, true, true, 0.0);
    buildDungeonIsland(-9.5, 2.2, -5.5, 2.5, false, true, 1.1);
    buildDungeonIsland(10.2, -1.6, -4.8, 2.7, true, false, 2.3);
    buildDungeonIsland(6.8, 3.1, 7.6, 2.1, false, true, 3.4);
    buildDungeonIsland(-7.4, -2.5, 8.2, 2.3, false, false, 4.7);
    buildDungeonIsland(0.5, -5.8, -12.5, 3.1, false, true, 5.5);

    // Instanced drifting abyssal motes / stars
    const moteCount = 120;
    const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.08, 0));
    const moteMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.75 })
    );
    const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    const moteSeeds: Array<{ x: number; y: number; z: number; speed: number; phase: number }> = [];
    for (let i = 0; i < moteCount; i++) {
      const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const ry = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const rz = (Math.sin(i * 39.425) * 43758.5453) % 1;
      const sx = ((rx + 1) % 1 - 0.5) * 44;
      const sy = ((ry + 1) % 1 - 0.5) * 22;
      const sz = ((rz + 1) % 1 - 0.5) * 44;
      moteSeeds.push({ x: sx, y: sy, z: sz, speed: 0.35 + (i % 5) * 0.12, phase: i * 0.4 });
      _dummy.position.set(sx, sy, sz);
      _dummy.updateMatrix();
      moteMesh.setMatrixAt(i, _dummy.matrix);
    }
    moteMesh.instanceMatrix.needsUpdate = true;
    moteMesh.computeBoundingSphere();
    moteMesh.frustumCulled = false;
    scene.add(moteMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += reducedMotion ? 0 : dt;

      // Animate floating islands & crystals
      for (const isl of floatingIslands) {
        isl.group.position.y = isl.baseY + Math.sin(elapsed * 0.65 + isl.phase) * isl.amp;
      }
      for (let i = 0; i < crystalMeshes.length; i++) {
        crystalMeshes[i].rotation.y = elapsed * (0.75 + (i % 3) * 0.2);
      }

      // Animate drifting motes
      if (!reducedMotion) {
        for (let i = 0; i < moteCount; i++) {
          const m = moteSeeds[i];
          const py = ((m.y + elapsed * m.speed + 11) % 22) - 11;
          _dummy.position.set(m.x + Math.sin(elapsed * 0.4 + m.phase) * 0.35, py, m.z);
          const s = 0.6 + 0.4 * Math.sin(elapsed * 1.5 + m.phase);
          _dummy.scale.setScalar(s);
          _dummy.updateMatrix();
          moteMesh.setMatrixAt(i, _dummy.matrix);
        }
        moteMesh.instanceMatrix.needsUpdate = true;
      }

      // Smooth camera choreography
      const activeMode = modeRef.current;
      if (activeMode === 'cinematic') {
        const ch = chapterRef.current % 3;
        if (ch === 0) {
          const ang = elapsed * 0.14;
          _targetCamPos.set(Math.sin(ang) * 18, 8.5 + Math.sin(elapsed * 0.25) * 1.2, Math.cos(ang) * 18);
          _targetLookAt.set(0, 1.8, 0);
        } else if (ch === 1) {
          _targetCamPos.set(-13 + Math.sin(elapsed * 0.22) * 3, 6.2, 6 + Math.cos(elapsed * 0.2) * 3);
          _targetLookAt.set(2, 1.2, -2);
        } else {
          _targetCamPos.set(11 + Math.cos(elapsed * 0.18) * 3, 9.2, 12);
          _targetLookAt.set(-1.5, 1.5, -1.5);
        }
      } else {
        // Slow continuous orbital camera for Main Menu & Auth
        const orbitAngle = elapsed * 0.085;
        _targetCamPos.set(Math.sin(orbitAngle) * 19.5, 7.6 + Math.sin(elapsed * 0.2) * 0.8, Math.cos(orbitAngle) * 19.5);
        _targetLookAt.set(0, 1.6, 0);
      }

      const dampFactor = 1 - Math.exp(-2.4 * dt);
      _camPos.lerp(_targetCamPos, dampFactor);
      _lookAt.lerp(_targetLookAt, dampFactor);
      camera.position.copy(_camPos);
      camera.lookAt(_lookAt);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        className="fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_top,#1a2238_0%,#090d16_55%,#04060b_100%)]"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 overflow-hidden bg-[#070a12]"
      aria-hidden="true"
    />
  );
};
