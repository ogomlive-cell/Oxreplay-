import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BiomePreset,
  CameraPerspective,
  ChunkCoord,
  FrameSample,
  HudVisibility,
} from '../types/oxreplay';
import { InterpolationMode, sampleFrameAtTime } from '../engine/interpolation';
import {
  buildLandmarksGroup,
  buildRecordedChunkWorld,
  buildVoxelPlayerRig,
  createProceduralBlockTexture,
  getBiomePalette,
  sampleTerrainHeight,
} from '../engine/voxelWorld';

export interface ReplayViewportProps {
  mode: 'replay' | 'record';
  biome: BiomePreset;
  capturedChunks: ChunkCoord[];
  previouslyCapturedChunks: ChunkCoord[];
  renderDistance: number;
  showUnavailableBounds?: boolean;
  frames?: FrameSample[];
  currentTime?: number;
  interpolationMode?: InterpolationMode;
  perspective: CameraPerspective;
  fov: number;
  cameraSpeed: number;
  smoothCamera: boolean;
  sensitivity: number;
  shadersEnabled: boolean;
  shaderPreset?: 'golden-hour' | 'blue-hour' | 'crisp-daylight';
  exposure?: number;
  hud: HudVisibility;
  onLiveMetrics?: (metrics: { fps: number; x: number; y: number; z: number; yaw: number; pitch: number }) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  className?: string;
}

const HOTBAR_ITEMS = [
  { name: 'Pickaxe', color: '#38bdf8' },
  { name: 'Stone', color: '#94a3b8' },
  { name: 'Spruce', color: '#78350f' },
  { name: 'Lantern', color: '#fbbf24' },
  { name: 'Glass', color: '#bae6fd' },
  { name: 'Bricks', color: '#b45309' },
  { name: 'Compass', color: '#ef4444' },
  { name: 'Spyglass', color: '#a78bfa' },
  { name: 'Camera', color: '#3b82f6' },
];

// Reusable math objects outside the animation loop to minimize GC pressure
const _targetPos = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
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

export const ReplayViewport: React.FC<ReplayViewportProps> = ({
  mode,
  biome,
  capturedChunks,
  previouslyCapturedChunks,
  renderDistance,
  showUnavailableBounds = true,
  frames = [],
  currentTime = 0,
  interpolationMode = 'catmull-rom',
  perspective,
  fov,
  cameraSpeed,
  smoothCamera,
  sensitivity,
  shadersEnabled,
  shaderPreset = 'golden-hour',
  exposure = 1.12,
  hud,
  onLiveMetrics,
  onCanvasReady,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [debugInfo, setDebugInfo] = useState({ fps: 60, x: 0, y: 12, z: 22, slot: 0 });

  // Store changing props in refs so WebGL renderer is mounted only once
  const propsRef = useRef({
    mode,
    biome,
    capturedChunks,
    previouslyCapturedChunks,
    renderDistance,
    showUnavailableBounds,
    frames,
    currentTime,
    interpolationMode,
    perspective,
    fov,
    cameraSpeed,
    smoothCamera,
    sensitivity,
    shadersEnabled,
    shaderPreset,
    exposure,
    onLiveMetrics,
  });

  useEffect(() => {
    propsRef.current = {
      mode,
      biome,
      capturedChunks,
      previouslyCapturedChunks,
      renderDistance,
      showUnavailableBounds,
      frames,
      currentTime,
      interpolationMode,
      perspective,
      fov,
      cameraSpeed,
      smoothCamera,
      sensitivity,
      shadersEnabled,
      shaderPreset,
      exposure,
      onLiveMetrics,
    };
  }, [
    mode,
    biome,
    capturedChunks,
    previouslyCapturedChunks,
    renderDistance,
    showUnavailableBounds,
    frames,
    currentTime,
    interpolationMode,
    perspective,
    fov,
    cameraSpeed,
    smoothCamera,
    sensitivity,
    shadersEnabled,
    shaderPreset,
    exposure,
    onLiveMetrics,
  ]);

  const worldRebuildRef = useRef<(() => void) | null>(null);
  const lightingUpdateRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    worldRebuildRef.current?.();
  }, [biome, capturedChunks, previouslyCapturedChunks, renderDistance, showUnavailableBounds]);

  useEffect(() => {
    lightingUpdateRef.current?.();
  }, [biome, shadersEnabled, shaderPreset, exposure]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Required for clean frame capture / export
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = propsRef.current.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);
    onCanvasReady?.(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      propsRef.current.fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      600
    );

    const keyLight = new THREE.DirectionalLight(0xfff0d6, 2.2);
    keyLight.position.set(36, 48, 28);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -48;
    keyLight.shadow.camera.right = 48;
    keyLight.shadow.camera.top = 48;
    keyLight.shadow.camera.bottom = -48;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x9ab4d4, 0x2b362b, 1.0);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.7);
    rimLight.position.set(-40, 22, -32);
    scene.add(rimLight);

    const blockTexture = createProceduralBlockTexture(renderer);
    const playerRig = buildVoxelPlayerRig();
    scene.add(playerRig);

    let worldGroup: THREE.Group | null = null;
    let worldDispose: (() => void) | null = null;
    let landmarksGroup: THREE.Group | null = null;

    const rebuildWorld = () => {
      if (worldGroup) {
        scene.remove(worldGroup);
        worldDispose?.();
      }
      if (landmarksGroup) {
        scene.remove(landmarksGroup);
      }
      const p = propsRef.current;
      const result = buildRecordedChunkWorld(
        p.biome,
        p.capturedChunks,
        p.previouslyCapturedChunks,
        p.renderDistance,
        p.showUnavailableBounds,
        blockTexture
      );
      worldGroup = result.group;
      worldDispose = result.dispose;
      scene.add(worldGroup);

      landmarksGroup = buildLandmarksGroup(p.biome);
      scene.add(landmarksGroup);
    };

    const updateLighting = () => {
      const p = propsRef.current;
      const pal = getBiomePalette(p.biome);
      if (p.shadersEnabled) {
        if (p.shaderPreset === 'blue-hour') {
          scene.background = new THREE.Color(0x111a2e);
          scene.fog = new THREE.FogExp2(0x142038, 0.0085);
          keyLight.color.setHex(0x93c5fd);
          keyLight.intensity = 1.65;
          keyLight.position.set(-28, 30, -32);
          hemiLight.color.setHex(0x4b75b3);
          hemiLight.groundColor.setHex(0x0f172a);
          hemiLight.intensity = 0.95;
          rimLight.color.setHex(0xf59e0b);
          rimLight.intensity = 1.1;
        } else if (p.shaderPreset === 'crisp-daylight') {
          scene.background = new THREE.Color(0x476b99);
          scene.fog = new THREE.FogExp2(0x5277a6, 0.0065);
          keyLight.color.setHex(0xfff7e6);
          keyLight.intensity = 2.6;
          keyLight.position.set(42, 62, 26);
          hemiLight.color.setHex(0xbde0ff);
          hemiLight.groundColor.setHex(0x3a4a3a);
          hemiLight.intensity = 1.1;
          rimLight.color.setHex(0x93c5fd);
          rimLight.intensity = 0.65;
        } else {
          // golden-hour
          scene.background = new THREE.Color(pal.skyShader);
          scene.fog = new THREE.FogExp2(pal.fogShader, 0.0095);
          keyLight.color.setHex(pal.sunShader);
          keyLight.intensity = 2.75;
          keyLight.position.set(52, 24, -18);
          hemiLight.color.setHex(0x8899c4);
          hemiLight.groundColor.setHex(0x281e1a);
          hemiLight.intensity = 0.95;
          rimLight.color.setHex(0x7c3aed);
          rimLight.intensity = 0.85;
        }
        renderer.toneMappingExposure = p.exposure;
      } else {
        scene.background = new THREE.Color(pal.skyDay);
        scene.fog = new THREE.Fog(pal.fogDay, 42, Math.max(78, p.renderDistance * 12));
        keyLight.color.setHex(0xffffff);
        keyLight.intensity = 1.6;
        keyLight.position.set(28, 52, 28);
        hemiLight.color.setHex(0xd4e4f7);
        hemiLight.groundColor.setHex(0x475569);
        hemiLight.intensity = 1.15;
        rimLight.intensity = 0.2;
        renderer.toneMappingExposure = 1.0;
      }
    };

    worldRebuildRef.current = rebuildWorld;
    lightingUpdateRef.current = updateLighting;
    rebuildWorld();
    updateLighting();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Interactive free-cam / live recording state
    let freePos = new THREE.Vector3(0, 12, 26);
    let freeYaw = Math.PI;
    let freePitch = -0.18;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const keys = new Set<string>();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const sens = 0.005 * propsRef.current.sensitivity;
      freeYaw -= dx * sens;
      freePitch = Math.max(-1.35, Math.min(1.25, freePitch - dy * sens));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;
    let lastMetricsPush = performance.now();
    let liveAngle = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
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

      const p = propsRef.current;

      if (Math.abs(camera.fov - p.fov) > 0.1) {
        camera.fov = p.smoothCamera ? THREE.MathUtils.damp(camera.fov, p.fov, 10, dt) : p.fov;
        camera.updateProjectionMatrix();
      }

      // Compute player / camera pose
      let playerX = 0;
      let playerY = 8;
      let playerZ = 0;
      let playerYaw = 0;
      let playerPitch = 0;
      let slot = 0;

      if (p.mode === 'record') {
        const moveSpeed = 12 * p.cameraSpeed * dt;
        const fwdX = Math.sin(freeYaw);
        const fwdZ = Math.cos(freeYaw);
        const rightX = Math.cos(freeYaw);
        const rightZ = -Math.sin(freeYaw);

        let moved = false;
        if (keys.has('w')) {
          freePos.x += fwdX * moveSpeed;
          freePos.z += fwdZ * moveSpeed;
          moved = true;
        }
        if (keys.has('s')) {
          freePos.x -= fwdX * moveSpeed;
          freePos.z -= fwdZ * moveSpeed;
          moved = true;
        }
        if (keys.has('d')) {
          freePos.x -= rightX * moveSpeed;
          freePos.z -= rightZ * moveSpeed;
          moved = true;
        }
        if (keys.has('a')) {
          freePos.x += rightX * moveSpeed;
          freePos.z += rightZ * moveSpeed;
          moved = true;
        }
        if (keys.has(' ')) freePos.y += moveSpeed * 0.7;
        if (keys.has('shift')) freePos.y = Math.max(3, freePos.y - moveSpeed * 0.7);

        if (!moved && !dragging) {
          // Gentle scenic cruise so preview is immediately alive
          liveAngle += dt * 0.14;
          freePos.x = Math.cos(liveAngle) * 24;
          freePos.z = Math.sin(liveAngle) * 24;
          freePos.y = Math.max(10, sampleTerrainHeight(freePos.x, freePos.z, p.biome) + 6);
          freeYaw = Math.atan2(-freePos.x, -freePos.z);
          freePitch = -0.22;
        }

        playerX = freePos.x;
        playerY = freePos.y;
        playerZ = freePos.z;
        playerYaw = freeYaw;
        playerPitch = freePitch;
      } else {
        const sample = sampleFrameAtTime(p.frames, p.currentTime, p.interpolationMode);
        playerX = sample.x;
        playerY = sample.y;
        playerZ = sample.z;
        playerYaw = sample.yaw;
        playerPitch = sample.pitch;
        slot = sample.slot;

        // Free/Spectator camera keyboard navigation
        if (p.perspective === 'free' || p.perspective === 'spectator') {
          const moveSpeed = 16 * p.cameraSpeed * dt;
          const fwdX = Math.sin(freeYaw);
          const fwdZ = Math.cos(freeYaw);
          const rightX = Math.cos(freeYaw);
          const rightZ = -Math.sin(freeYaw);
          if (keys.has('w')) {
            freePos.x += fwdX * moveSpeed;
            freePos.z += fwdZ * moveSpeed;
          }
          if (keys.has('s')) {
            freePos.x -= fwdX * moveSpeed;
            freePos.z -= fwdZ * moveSpeed;
          }
          if (keys.has('d')) {
            freePos.x -= rightX * moveSpeed;
            freePos.z -= rightZ * moveSpeed;
          }
          if (keys.has('a')) {
            freePos.x += rightX * moveSpeed;
            freePos.z += rightZ * moveSpeed;
          }
          if (keys.has(' ')) freePos.y += moveSpeed * 0.7;
          if (keys.has('shift')) freePos.y = Math.max(2, freePos.y - moveSpeed * 0.7);
        }
      }

      // Position player rig
      playerRig.position.set(playerX, playerY - 2.2, playerZ);
      playerRig.rotation.y = playerYaw;
      playerRig.visible = p.perspective !== 'first-person';

      // Subtle walking arm swing
      const swing = Math.sin(now * 0.005) * 0.25;
      const leftArm = playerRig.getObjectByName('leftArm');
      const rightArm = playerRig.getObjectByName('rightArm');
      if (leftArm) leftArm.rotation.x = swing;
      if (rightArm) rightArm.rotation.x = -swing;

      const dampFactor = p.smoothCamera ? 10 : 60;

      if (p.perspective === 'first-person') {
        _desiredCamPos.set(playerX, playerY + 0.55, playerZ);
        _lookAtPos.set(
          playerX + Math.sin(playerYaw) * Math.cos(playerPitch) * 14,
          playerY + 0.55 + Math.sin(playerPitch) * 14,
          playerZ + Math.cos(playerYaw) * Math.cos(playerPitch) * 14
        );
      } else if (p.perspective === 'third-person') {
        _desiredCamPos.set(
          playerX - Math.sin(playerYaw) * 9.5,
          playerY + 4.4 - Math.sin(playerPitch) * 2.5,
          playerZ - Math.cos(playerYaw) * 9.5
        );
        _lookAtPos.set(playerX, playerY + 0.6, playerZ);
      } else if (p.perspective === 'front-view') {
        _desiredCamPos.set(
          playerX + Math.sin(playerYaw) * 8.5,
          playerY + 3.2,
          playerZ + Math.cos(playerYaw) * 8.5
        );
        _lookAtPos.set(playerX, playerY + 0.6, playerZ);
      } else if (p.perspective === 'spectator') {
        _desiredCamPos.copy(freePos);
        _targetPos.set(playerX, playerY + 0.8, playerZ);
        _lookAtPos.copy(_targetPos);
      } else {
        // free camera
        _desiredCamPos.copy(freePos);
        _lookAtPos.set(
          freePos.x + Math.sin(freeYaw) * Math.cos(freePitch) * 12,
          freePos.y + Math.sin(freePitch) * 12,
          freePos.z + Math.cos(freeYaw) * Math.cos(freePitch) * 12
        );
      }

      if (p.smoothCamera) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, dampFactor, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, dampFactor, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, dampFactor, dt);
      } else {
        camera.position.copy(_desiredCamPos);
      }
      camera.lookAt(_lookAtPos);

      renderer.render(scene, camera);

      fpsAccum += 1 / dt;
      fpsFrames++;
      if (now - lastMetricsPush > 250) {
        const avgFps = Math.max(1, Math.min(240, Math.round(fpsAccum / Math.max(1, fpsFrames))));
        fpsAccum = 0;
        fpsFrames = 0;
        lastMetricsPush = now;
        setDebugInfo({
          fps: avgFps,
          x: Math.round(playerX),
          y: Math.round(playerY),
          z: Math.round(playerZ),
          slot,
        });
        p.onLiveMetrics?.({
          fps: avgFps,
          x: playerX,
          y: playerY,
          z: playerZ,
          yaw: playerYaw,
          pitch: playerPitch,
        });
      }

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
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      worldDispose?.();
      blockTexture.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      onCanvasReady?.(null);
    };
  }, []);

  const activeSlot = debugInfo.slot;

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#0B0D12] select-none ${className}`}
      style={{ cursor: hud.showCursor ? 'crosshair' : 'default' }}
    >
      {/* Dedicated empty mount point for Three.js canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0B0D12]/95 text-center p-6">
          <p className="text-base font-semibold text-white">WebGL context interrupted</p>
          <p className="text-sm text-slate-400 mt-1">Waiting for graphics pipeline recovery...</p>
        </div>
      )}

      {/* Optional First-Person Hand / Player Arm layer */}
      {(hud.showHand || hud.showPlayerArm) && perspective === 'first-person' && (
        <div className="pointer-events-none absolute bottom-0 right-[18%] z-10 w-24 h-36 flex items-end justify-center">
          <div className="w-14 h-28 rounded-t-sm bg-gradient-to-t from-[#1e3a8a] via-[#2563eb] to-[#e6b89c] border border-black/30 shadow-2xl transform rotate-[-14deg] translate-y-4" />
        </div>
      )}

      {/* Optional Crosshair */}
      {hud.showHud && hud.showCrosshair && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="relative w-5 h-5">
            <span className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-5 bg-white/80 mix-blend-difference" />
            <span className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-5 bg-white/80 mix-blend-difference" />
          </div>
        </div>
      )}

      {/* Optional Captured Cursor Indicator */}
      {hud.showCursor && cursorPos && (
        <div
          className="pointer-events-none absolute z-20 w-4 h-4 rounded-full border-2 border-[#3B82F6] -translate-x-1/2 -translate-y-1/2"
          style={{ left: cursorPos.x, top: cursorPos.y }}
        />
      )}

      {/* Optional Minecraft Debug Overlay (F3-style compact, solid translucent backing) */}
      {hud.showHud && hud.showDebug && (
        <div className="pointer-events-none absolute top-4 left-4 z-10 rounded-md bg-black/75 border border-white/10 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-200 tabular-nums">
          <p>Oxreplay 1.21.5 (Fabric / Replay Reconstruction)</p>
          <p>
            XYZ: {debugInfo.x} / {debugInfo.y} / {debugInfo.z}
          </p>
          <p>
            Chunk: {Math.floor(debugInfo.x / 8)}, {Math.floor(debugInfo.z / 8)} · Dist: {renderDistance} ch
          </p>
          <p>
            Render: {debugInfo.fps} fps · Mode: {perspective}
          </p>
        </div>
      )}

      {/* Optional Hotbar Layer */}
      {hud.showHud && hud.showHotbar && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 rounded-md bg-black/70 border border-white/15 p-1">
          {HOTBAR_ITEMS.map((item, idx) => {
            const active = idx === activeSlot;
            return (
              <div
                key={item.name}
                className={`w-8 h-8 rounded-[3px] flex items-center justify-center border transition-colors ${
                  active ? 'border-white bg-white/15' : 'border-white/10 bg-black/30'
                }`}
                title={item.name}
              >
                <span
                  className="w-4 h-4 rounded-[2px]"
                  style={{ backgroundColor: item.color }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
