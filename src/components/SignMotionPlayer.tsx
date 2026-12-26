import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FlipHorizontal2,
  Gauge,
  Hand,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Route,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SignPracticeItem } from '../types/entresinais';
import { createHandPhysicsState, resetHandPhysics, stepHandPhysics } from '../lib/libras3d/handPhysics';
import { createInterpreterRig, type InterpreterRig } from '../lib/libras3d/interpreterRig';
import { renderSign2D, type ViewAngle2D } from '../lib/libras3d/renderSign2D';
import { sampleSignPose } from '../lib/libras3d/signPoses';

interface SignMotionPlayerProps {
  item: SignPracticeItem;
  hideLabelSpoiler?: boolean;
  onStepChange?: (stepIdx: 0 | 1) => void;
}

type CameraPresetId = ViewAngle2D;
type ViewMode = '3d' | '2d';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  geral: {
    pos: [0, 1.41, 1.48],
    target: [0, 1.34, 0.14],
    label: 'Frente',
  },
  foco: {
    pos: [0.02, 1.4, 1.02],
    target: [0, 1.35, 0.22],
    label: 'Foco mãos/rosto',
  },
  lateral: {
    pos: [0.7, 1.42, 1.06],
    target: [0, 1.33, 0.2],
    label: 'Ângulo 3/4',
  },
};

interface WebGLStageBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  rig: InterpreterRig;
  gl2: WebGL2RenderingContext;
  hasFence: boolean;
  isSoftwareGl: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function SignMotionPlayer({
  item,
  hideLabelSpoiler = false,
  onStepChange,
}: SignMotionPlayerProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [isPlaying, setIsPlaying] = useState(true);
  const [slowMode, setSlowMode] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('geral');
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [mirrorMode, setMirrorMode] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('entresinais_mirror_mode_v1') === '1';
    } catch {
      return false;
    }
  });
  const [webglError, setWebglError] = useState<string | null>(null);

  const [activeStepIdx, setActiveStepIdx] = useState<0 | 1>(0);
  const [fingerLegend, setFingerLegend] = useState<string>(
    () => sampleSignPose(item.id, 0.12).fingerLegend
  );

  // Refs sincronizados para o loop único (3D + 2D + física) rodar sem recriar contexto
  const viewModeRef = useRef<ViewMode>(viewMode);
  const cameraPresetRef = useRef<CameraPresetId>(cameraPreset);
  const itemIdRef = useRef(item.id);
  const isPlayingRef = useRef(isPlaying);
  const slowModeRef = useRef(slowMode);
  const showTrajectoryRef = useRef(showTrajectory);
  const onStepChangeRef = useRef(onStepChange);
  const progressRef = useRef(0);
  const stepIdxRef = useRef<0 | 1>(0);
  const legendRef = useRef(fingerLegend);
  const physicsRef = useRef(createHandPhysicsState());
  const webglBundleRef = useRef<WebGLStageBundle | null>(null);
  const stageSizeRef = useRef<{ w: number; h: number }>({ w: 480, h: 360 });
  const dirtyFramesRef = useRef(6);
  const isVisibleRef = useRef(true);
  const isTabActiveRef = useRef(typeof document === 'undefined' ? true : !document.hidden);
  const wakeLoopRef = useRef<(() => void) | null>(null);
  const desiredCameraRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.geral.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.geral.target),
  });

  viewModeRef.current = viewMode;
  cameraPresetRef.current = cameraPreset;
  itemIdRef.current = item.id;
  isPlayingRef.current = isPlaying;
  slowModeRef.current = slowMode;
  showTrajectoryRef.current = showTrajectory;
  onStepChangeRef.current = onStepChange;

  useEffect(() => {
    try {
      window.localStorage.setItem('entresinais_mirror_mode_v1', mirrorMode ? '1' : '0');
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [mirrorMode]);

  // Marca quadros sujos ao trocar modo 3D/2D, reprodução ou trajetória enquanto pausado
  useEffect(() => {
    if (viewMode === '3d' && webglBundleRef.current) {
      const { w, h } = stageSizeRef.current;
      webglBundleRef.current.camera.aspect = w / h;
      webglBundleRef.current.camera.updateProjectionMatrix();
      webglBundleRef.current.renderer.setSize(w, h, false);
    }
    dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 10);
    wakeLoopRef.current?.();
  }, [isPlaying, viewMode, showTrajectory]);

  // Ao trocar de sinal, reinicia progresso e estado físico para evitar salto entre sinais
  useEffect(() => {
    progressRef.current = 0;
    stepIdxRef.current = 0;
    const initial = sampleSignPose(item.id, 0);
    resetHandPhysics(physicsRef.current, initial, item.id);
    dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 10);
    wakeLoopRef.current?.();
    setActiveStepIdx(0);
    onStepChangeRef.current?.(0);
    setFingerLegend(initial.fingerLegend);
    legendRef.current = initial.fingerLegend;
    if (progressBarRef.current) {
      progressBarRef.current.style.width = '0%';
    }
    setIsPlaying(true);
  }, [item.id]);

  // Atualiza alvo suave de câmera (funciona em 3D e 2D simultaneamente)
  const applyPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    const cfg = CAMERA_PRESETS[preset];
    const b = webglBundleRef.current;
    if (b && b.isSoftwareGl) {
      b.camera.position.set(...cfg.pos);
      b.controls.target.set(...cfg.target);
      b.controls.update();
      desiredCameraRef.current.active = false;
      dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 4);
    } else {
      desiredCameraRef.current.pos.set(...cfg.pos);
      desiredCameraRef.current.target.set(...cfg.target);
      desiredCameraRef.current.active = true;
      dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 45);
    }
    wakeLoopRef.current?.();
  };

  const ANGLE_ORDER: CameraPresetId[] = ['geral', 'foco', 'lateral'];

  const cyclePreset = (dir: -1 | 1) => {
    const idx = ANGLE_ORDER.indexOf(cameraPresetRef.current);
    const nextIdx = (idx + dir + ANGLE_ORDER.length) % ANGLE_ORDER.length;
    applyPreset(ANGLE_ORDER[nextIdx]);
  };

  const orbitCamera = (deltaAzimuth: number, deltaPolar: number, deltaDist: number) => {
    const b = webglBundleRef.current;
    if (!b) return;
    const basePos = desiredCameraRef.current.active
      ? desiredCameraRef.current.pos
      : b.camera.position;
    const target = desiredCameraRef.current.active
      ? desiredCameraRef.current.target
      : b.controls.target;

    const offset = basePos.clone().sub(target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta = THREE.MathUtils.clamp(
      spherical.theta + deltaAzimuth,
      -Math.PI * 0.48,
      Math.PI * 0.48
    );
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + deltaPolar,
      Math.PI * 0.22,
      Math.PI * 0.64
    );
    spherical.radius = THREE.MathUtils.clamp(spherical.radius + deltaDist, 0.58, 1.95);

    const nextPos = target.clone().add(new THREE.Vector3().setFromSpherical(spherical));
    if (b.isSoftwareGl) {
      b.camera.position.copy(nextPos);
      b.controls.target.copy(target);
      b.controls.update();
      desiredCameraRef.current.active = false;
      dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 4);
    } else {
      desiredCameraRef.current.pos.copy(nextPos);
      desiredCameraRef.current.target.copy(target);
      desiredCameraRef.current.active = true;
      dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 45);
    }
    wakeLoopRef.current?.();
  };

  // Inicializa palco WebGL 3D (uma única vez) + ResizeObserver para palco 3D e canvas 2D
  useEffect(() => {
    const stageEl = stageRef.current;
    const container = mountRef.current;
    if (!stageEl || !container) return;

    let disposed = false;
    let resizeRafId = 0;
    const initW = Math.max(stageEl.clientWidth, 320);
    const initH = Math.max(stageEl.clientHeight, 240);
    stageSizeRef.current = { w: initW, h: initH };

    // Ajusta resolução inicial do canvas 2D em High-DPI
    const syncCanvas2dSize = (w: number, h: number) => {
      const c2d = canvas2dRef.current;
      if (!c2d) return;
      const dpr2d = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(w * dpr2d);
      const targetH = Math.round(h * dpr2d);
      if (c2d.width !== targetW || c2d.height !== targetH) {
        c2d.width = targetW;
        c2d.height = targetH;
      }
    };
    syncCanvas2dSize(initW, initH);

    let bundle: WebGLStageBundle | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let floorGeo: THREE.BufferGeometry | null = null;
    let floorMat: THREE.Material | null = null;
    let handleControlStart: (() => void) | null = null;
    let handleControlChange: (() => void) | null = null;
    let handleContextLost: ((e: Event) => void) | null = null;
    let handleContextRestored: (() => void) | null = null;

    let isRenderingFrame = false;
    const isSoftwareGl = detectSoftwareWebGL();

    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });

      const gl = renderer.getContext();
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(initW, initH);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.replaceChildren(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x122740);
      scene.fog = new THREE.Fog(0x122740, 3.2, 6.2);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.65;
      roomEnv.dispose();
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 20);
      camera.position.set(...CAMERA_PRESETS.geral.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_PRESETS.geral.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.09;
      controls.enablePan = false;
      controls.enableRotate = false;
      controls.enableZoom = false;
      controls.minDistance = 0.58;
      controls.maxDistance = 1.95;
      controls.minPolarAngle = Math.PI * 0.22;
      controls.maxPolarAngle = Math.PI * 0.64;
      controls.minAzimuthAngle = -Math.PI * 0.48;
      controls.maxAzimuthAngle = Math.PI * 0.48;
      controls.update();

      handleControlStart = () => {
        desiredCameraRef.current.active = false;
        dirtyFramesRef.current = Math.max(dirtyFramesRef.current, isSoftwareGl ? 3 : 36);
        if (!isRenderingFrame) {
          wakeLoopRef.current?.();
        }
      };
      handleControlChange = () => {
        dirtyFramesRef.current = Math.max(dirtyFramesRef.current, isSoftwareGl ? 3 : 30);
        if (!isRenderingFrame) {
          wakeLoopRef.current?.();
        }
      };
      controls.addEventListener('start', handleControlStart);
      controls.addEventListener('change', handleControlChange);

      const hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x102238, 0.72);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
      keyLight.position.set(1.3, 2.4, 2.2);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(768, 768);
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 6;
        keyLight.shadow.camera.left = -0.68;
        keyLight.shadow.camera.right = 0.68;
        keyLight.shadow.camera.top = 0.95;
        keyLight.shadow.camera.bottom = -0.65;
        keyLight.shadow.bias = -0.0004;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x7cc4ff, 0.9);
      rimLight.position.set(-1.4, 1.9, -1.5);
      scene.add(rimLight);

      floorGeo = new THREE.CircleGeometry(2.2, 48);
      floorMat = new THREE.MeshStandardMaterial({
        color: 0x0f2136,
        roughness: 0.92,
        metalness: 0.04,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.72;
      floor.receiveShadow = !isSoftwareGl;
      scene.add(floor);

      const rig = createInterpreterRig();
      scene.add(rig.root);

      // Posiciona pose inicial e pré-compila shaders em GPU para evitar engasgo na primeira interação
      const initialSample = sampleSignPose(itemIdRef.current, progressRef.current);
      rig.applyPose(initialSample, false, showTrajectoryRef.current, { physicsSolved: true });
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError('Contexto gráfico 3D pausado pelo navegador. Use o modo 2D ou recarregue.');
      };
      handleContextRestored = () => {
        setWebglError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const gl2 = gl as WebGL2RenderingContext;
      const hasFence = isSoftwareGl && typeof gl2.fenceSync === 'function';

      bundle = {
        renderer,
        scene,
        camera,
        controls,
        rig,
        gl2,
        hasFence,
        isSoftwareGl,
      };
      webglBundleRef.current = bundle;
    } catch {
      setWebglError('Seu navegador não disponibilizou WebGL 3D. Use o modo de visualização 2D.');
    }

    // ResizeObserver único no palco principal com debounce via rAF (evita loop síncrono)
    let lastObsW = initW;
    let lastObsH = initH;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 240);
      const h = Math.max(Math.round(entry.contentRect.height), 180);
      if (w === lastObsW && h === lastObsH) return;
      lastObsW = w;
      lastObsH = h;
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        if (disposed) return;
        stageSizeRef.current = { w, h };
        syncCanvas2dSize(w, h);
        if (bundle) {
          bundle.camera.aspect = w / h;
          bundle.camera.updateProjectionMatrix();
          bundle.renderer.setSize(w, h, false);
        }
        dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 6);
        if (!isRenderingFrame) {
          wakeLoopRef.current?.();
        }
      });
    });
    resizeObserver.observe(stageEl);

    // Loop unificado (avança tempo + física das mãos + renderiza 3D ou 2D sob demanda quando pausado)
    let rafId = 0;
    let pendingTimeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const scheduleNextFrame = () => {
      if (disposed || !isVisibleRef.current || !isTabActiveRef.current) {
        rafId = 0;
        return;
      }
      if (!isPlayingRef.current && !desiredCameraRef.current.active && dirtyFramesRef.current <= 0) {
        rafId = 0;
        return;
      }
      if (rafId !== 0 || pendingTimeoutId !== null) {
        return;
      }
      afterDraw(animate);
    };

    const wakeLoop = () => {
      if (
        disposed ||
        isRenderingFrame ||
        rafId !== 0 ||
        pendingTimeoutId !== null ||
        !isVisibleRef.current ||
        !isTabActiveRef.current
      ) {
        return;
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    };
    wakeLoopRef.current = wakeLoop;

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const nextVisible = entry ? entry.isIntersecting : true;
        isVisibleRef.current = nextVisible;
        if (nextVisible) {
          dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 4);
          wakeLoop();
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(stageEl);

    const handleVisibilityChange = () => {
      isTabActiveRef.current = !document.hidden;
      if (isTabActiveRef.current) {
        dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 4);
        wakeLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const afterDraw = (cb: FrameRequestCallback) => {
      if (viewModeRef.current !== '3d' || !bundle || !bundle.hasFence) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const { gl2 } = bundle;
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        if (disposed) {
          pendingTimeoutId = null;
          if (sync) gl2.deleteSync(sync);
          return;
        }
        if (sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS) === gl2.UNSIGNALED) {
          pendingTimeoutId = setTimeout(poll, 4);
        } else {
          if (sync) gl2.deleteSync(sync);
          if (!isVisibleRef.current || !isTabActiveRef.current) {
            pendingTimeoutId = null;
            rafId = 0;
            return;
          }
          // Cede ~80ms após software rasterization para manter ponteiro/OrbitControls/UI fluidos
          pendingTimeoutId = setTimeout(() => {
            pendingTimeoutId = null;
            if (!disposed && isVisibleRef.current && isTabActiveRef.current) {
              rafId = requestAnimationFrame(cb);
            }
          }, 80);
        }
      };
      pendingTimeoutId = setTimeout(poll, 0);
    };

    const animate = (now: number) => {
      rafId = 0;
      if (disposed || !isVisibleRef.current || !isTabActiveRef.current) return;

      isRenderingFrame = true;
      try {
        const dtMs = Math.min(Math.max(now - lastTime, 0), 120);
        lastTime = now;

        const isActiveMotion = isPlayingRef.current || desiredCameraRef.current.active;
        const shouldRender = isActiveMotion || dirtyFramesRef.current > 0;

        if (!shouldRender) {
          return;
        }

        if (!isActiveMotion && dirtyFramesRef.current > 0) {
          dirtyFramesRef.current -= 1;
        }

        if (isPlayingRef.current) {
          const cycleMs = slowModeRef.current ? 6800 : 3900;
          progressRef.current = (progressRef.current + dtMs / cycleMs) % 1;
        }

        const p = progressRef.current;
        const isBlinking = p > 0.44 && p < 0.47;
        const rawPose = sampleSignPose(itemIdRef.current, p);
        const solvedPose = stepHandPhysics(
          physicsRef.current,
          rawPose,
          isPlayingRef.current ? dtMs / 1000 : 1 / 60,
          itemIdRef.current
        );

        if (viewModeRef.current === '3d' && bundle) {
          bundle.rig.applyPose(solvedPose, isBlinking, showTrajectoryRef.current, {
            physicsSolved: true,
          });

          if (desiredCameraRef.current.active) {
            const alpha = Math.min(1, Math.max(dtMs, 16) * 0.0085);
            bundle.camera.position.lerp(desiredCameraRef.current.pos, alpha);
            bundle.controls.target.lerp(desiredCameraRef.current.target, alpha);
            if (
              bundle.camera.position.distanceTo(desiredCameraRef.current.pos) < 0.003 &&
              bundle.controls.target.distanceTo(desiredCameraRef.current.target) < 0.003
            ) {
              bundle.camera.position.copy(desiredCameraRef.current.pos);
              bundle.controls.target.copy(desiredCameraRef.current.target);
              desiredCameraRef.current.active = false;
            }
            // Limpa inércia de arrasto anterior durante transição de preset
            bundle.controls.enableDamping = false;
            bundle.controls.update();
            bundle.controls.enableDamping = !bundle.isSoftwareGl;
          } else {
            bundle.controls.update();
          }

          bundle.renderer.render(bundle.scene, bundle.camera);
        } else if (viewModeRef.current === '2d' && canvas2dRef.current) {
          const c2d = canvas2dRef.current;
          const ctx = c2d.getContext('2d');
          if (ctx) {
            const { w, h } = stageSizeRef.current;
            const dpr2d = c2d.width / Math.max(1, w);
            ctx.setTransform(dpr2d, 0, 0, dpr2d, 0, 0);
            renderSign2D(
              ctx,
              w,
              h,
              solvedPose,
              isBlinking,
              showTrajectoryRef.current,
              cameraPresetRef.current
            );
          }
        }

        if (progressBarRef.current) {
          progressBarRef.current.style.width = `${Math.round(p * 100)}%`;
        }
        if (now - lastUiSync > 80) {
          lastUiSync = now;
          if (stepIdxRef.current !== solvedPose.stepIdx) {
            stepIdxRef.current = solvedPose.stepIdx;
            setActiveStepIdx(solvedPose.stepIdx);
            onStepChangeRef.current?.(solvedPose.stepIdx);
          }
          if (legendRef.current !== solvedPose.fingerLegend) {
            legendRef.current = solvedPose.fingerLegend;
            setFingerLegend(solvedPose.fingerLegend);
          }
        }
      } finally {
        isRenderingFrame = false;
      }

      scheduleNextFrame();
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      wakeLoopRef.current = null;
      webglBundleRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      if (pendingTimeoutId !== null) clearTimeout(pendingTimeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      if (bundle) {
        if (handleControlStart) bundle.controls.removeEventListener('start', handleControlStart);
        if (handleControlChange) bundle.controls.removeEventListener('change', handleControlChange);
        bundle.controls.dispose();
        if (handleContextLost) {
          bundle.renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        }
        if (handleContextRestored) {
          bundle.renderer.domElement.removeEventListener(
            'webglcontextrestored',
            handleContextRestored
          );
        }
        bundle.rig.dispose();
        floorGeo?.dispose();
        floorMat?.dispose();
        envRT?.dispose();
        bundle.renderer.dispose();
      }
      container.replaceChildren();
    };
  }, []);

  const activeStep = item.etapasMovimento[activeStepIdx] || item.etapasMovimento[0];

  const jumpToStep = (idx: 0 | 1) => {
    setIsPlaying(false);
    const targetProgress = idx === 0 ? 0.25 : 0.78;
    progressRef.current = targetProgress;
    stepIdxRef.current = idx;
    setActiveStepIdx(idx);
    onStepChangeRef.current?.(idx);
    const pose = sampleSignPose(item.id, targetProgress);
    resetHandPhysics(physicsRef.current, pose, item.id);
    dirtyFramesRef.current = Math.max(dirtyFramesRef.current, 6);
    wakeLoopRef.current?.();
    setFingerLegend(pose.fingerLegend);
    legendRef.current = pose.fingerLegend;
    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${Math.round(targetProgress * 100)}%`;
    }
  };

  return (
    <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] overflow-hidden">
      {/* Palco 3D WebGL ou 2D Vetorial sincronizado */}
      <div ref={stageRef} className="relative aspect-[4/3] w-full bg-[#122740]">
        {/* Camada WebGL 3D */}
        <div
          ref={mountRef}
          className={`h-full w-full cursor-default ${mirrorMode ? '-scale-x-100' : ''} ${
            viewMode === '3d' && !webglError ? 'block' : 'hidden'
          }`}
          aria-label={`Modelo 3D interativo da intérprete de Libras demonstrando o sinal: ${activeStep.descricao}${mirrorMode ? ' (modo espelho ativo)' : ''}`}
        />

        {/* Camada 2D Vetorial Sincronizada */}
        <canvas
          ref={canvas2dRef}
          className={`h-full w-full ${mirrorMode ? '-scale-x-100' : ''} ${viewMode === '2d' ? 'block' : 'hidden'}`}
          aria-label={`Visualização 2D ilustrada da intérprete de Libras demonstrando o sinal: ${activeStep.descricao}${mirrorMode ? ' (modo espelho ativo)' : ''}`}
        />

        {/* Fallback caso WebGL falhe enquanto usuário está no modo 3D */}
        {viewMode === '3d' && webglError && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <Hand className="h-9 w-9 text-[#F0B85C]" aria-hidden="true" />
            <p className="text-sm font-bold">{webglError}</p>
            <p className="text-xs text-white/80 max-w-md">{item.configuracaoMao}</p>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-[#F0B85C] px-3 py-1.5 text-xs font-bold text-[#0D2136] hover:brightness-105 cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Abrir visualização 2D</span>
            </button>
          </div>
        )}

        {/* Barra superior de etapa e modo ativo (3D / 2D) */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[11px] font-bold">
          <span className="rounded-md bg-[#0D2136]/92 border border-white/20 px-2.5 py-1 text-white truncate max-w-[70%]">
            {hideLabelSpoiler ? activeStep.labelSemSpoiler : activeStep.labelCompleta}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#0D2136]/92 border border-white/20 px-2 py-1 text-[#F0B85C] font-mono tabular-nums shrink-0">
            {viewMode === '3d' ? (
              <Box className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Layers className="h-3 w-3" aria-hidden="true" />
            )}
            <span>
              {viewMode.toUpperCase()} · {slowMode ? '0.5x' : '1x'}
              {mirrorMode ? ' · Espelho' : ''}
            </span>
          </span>
        </div>

        {/* Controles de ângulo da câmera por setas e ícones */}
        {viewMode === '3d' && !webglError && (
          <div
            role="group"
            aria-label="Mover ângulo da câmera 3D"
            className="absolute bottom-3 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none"
          >
            <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-lg bg-[#0D2136]/90 border border-white/20 p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => orbitCamera((mirrorMode ? 1 : -1) * Math.PI * 0.14, 0, 0)}
                aria-label="Girar câmera para a esquerda"
                title="Girar para a esquerda"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => orbitCamera(0, -Math.PI * 0.08, 0)}
                aria-label="Inclinar câmera para cima"
                title="Inclinar para cima"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => orbitCamera(0, Math.PI * 0.08, 0)}
                aria-label="Inclinar câmera para baixo"
                title="Inclinar para baixo"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => orbitCamera((mirrorMode ? -1 : 1) * Math.PI * 0.14, 0, 0)}
                aria-label="Girar câmera para a direita"
                title="Girar para a direita"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-lg bg-[#0D2136]/90 border border-white/20 p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => orbitCamera(0, 0, -0.24)}
                aria-label="Aproximar câmera"
                title="Aproximar (zoom +)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => orbitCamera(0, 0, 0.24)}
                aria-label="Afastar câmera"
                title="Afastar (zoom -)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => applyPreset('geral')}
                aria-label="Centralizar câmera de frente"
                title="Centralizar (Frente)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#F0B85C] hover:bg-white/20 active:bg-white/25 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {viewMode === '2d' && (
          <div className="absolute bottom-3 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-none flex items-center gap-1.5 rounded-md bg-[#0D2136]/90 border border-white/15 px-2.5 py-1 text-[10px] font-semibold text-white/85">
              <Layers className="h-3 w-3 text-[#5EEAD4]" aria-hidden="true" />
              <span>Modo 2D · Palma clara / Dorso escuro</span>
            </div>
            <div
              role="group"
              aria-label="Alternar ângulo 2D"
              className="pointer-events-auto inline-flex items-center gap-0.5 rounded-lg bg-[#0D2136]/90 border border-white/20 p-0.5 shadow-sm"
            >
              <button
                type="button"
                onClick={() => cyclePreset(-1)}
                aria-label="Ângulo 2D anterior"
                title="Ângulo anterior"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => cyclePreset(1)}
                aria-label="Próximo ângulo 2D"
                title="Próximo ângulo"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Barra contínua de progresso */}
        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/15">
          <div ref={progressBarRef} className="h-full bg-[#F0B85C] w-0" />
        </div>
      </div>

      {/* Controles pedagógicos, seletor 3D/2D e presets de ângulo */}
      <div className="p-3.5 space-y-2.5">
        <p className="text-xs font-bold text-[var(--es-blue-dark)]">
          Dedos nesta etapa:{' '}
          <span className="font-semibold text-[var(--es-text)]">{fingerLegend}</span>
        </p>
        <p className="text-xs text-[var(--es-text)] leading-relaxed">{activeStep.descricao}</p>

        {/* Controles de reprodução + passos */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reproduzir</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                slowMode
                  ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-green)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{slowMode ? '0.5x ativo' : 'Lento 0.5x'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTrajectory((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                showTrajectory
                  ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <Route className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trajetória</span>
            </button>

            <button
              type="button"
              onClick={() => setMirrorMode((m) => !m)}
              aria-pressed={mirrorMode}
              title="Espelhar intérprete horizontalmente (útil para canhotos e imitação)"
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                mirrorMode
                  ? 'border-[var(--es-amber)] bg-[var(--es-amber-soft)] text-[var(--es-amber-text)]'
                  : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{mirrorMode ? 'Espelho ativo' : 'Espelho'}</span>
            </button>
          </div>

          {/* Passos 1 e 2 */}
          <div className="flex items-center gap-1">
            {item.etapasMovimento.map((step, idx) => {
              const stepIdx = (idx === 0 ? 0 : 1) as 0 | 1;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => jumpToStep(stepIdx)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    activeStepIdx === stepIdx
                      ? 'bg-[var(--es-btn-blue)] text-white'
                      : 'border border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                  }`}
                  title={hideLabelSpoiler ? step.labelSemSpoiler : step.labelCompleta}
                >
                  Etapa {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Alternador de modo (3D / 2D) + Presets de Ângulo */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--es-border)]">
          <div
            role="group"
            aria-label="Ângulos rápidos da câmera"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-[11px] font-bold text-[var(--es-muted)] mr-0.5">
              Ângulo:
            </span>
            {ANGLE_ORDER.map((presetId) => {
              const isActive = cameraPreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`Ângulo ${CAMERA_PRESETS[presetId].label}`}
                  title={CAMERA_PRESETS[presetId].label}
                  onClick={() => applyPreset(presetId)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                      : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                  }`}
                >
                  {presetId === 'foco' ? (
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : presetId === 'lateral' ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{CAMERA_PRESETS[presetId].label}</span>
                </button>
              );
            })}
          </div>

          {/* Controle segmentado Modo 3D / Modo 2D */}
          <div
            role="group"
            aria-label="Modo de visualização do intérprete"
            className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--es-surface)] p-0.5 border border-[var(--es-border)]"
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              aria-pressed={viewMode === '3d'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === '3d'
                  ? 'bg-[var(--es-btn-blue)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
              }`}
            >
              <Box className="h-3 w-3" aria-hidden="true" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              aria-pressed={viewMode === '2d'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === '2d'
                  ? 'bg-[var(--es-btn-green)] text-white'
                  : 'text-[var(--es-text)] hover:bg-[var(--es-green-soft)]'
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>2D</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
