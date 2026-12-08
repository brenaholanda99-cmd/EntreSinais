import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  Compass,
  Eye,
  Gauge,
  Hand,
  Pause,
  Play,
  RotateCcw,
  Route,
  ZoomIn,
} from 'lucide-react';
import type { SignPracticeItem } from '../types/entresinais';
import { createInterpreterRig } from '../lib/libras3d/interpreterRig';
import { sampleSignPose } from '../lib/libras3d/signPoses';

interface SignMotionPlayerProps {
  item: SignPracticeItem;
  hideLabelSpoiler?: boolean;
}

type CameraPresetId = 'geral' | 'foco' | 'lateral';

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

export function SignMotionPlayer({ item, hideLabelSpoiler = false }: SignMotionPlayerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(
    () => !document.body.classList.contains('reduce-motion')
  );
  const [slowMode, setSlowMode] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('geral');
  const [showTrajectory, setShowTrajectory] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [activeStepIdx, setActiveStepIdx] = useState<0 | 1>(0);
  const [fingerLegend, setFingerLegend] = useState<string>(
    () => sampleSignPose(item.id, 0.12).fingerLegend
  );

  // Refs sincronizados para o loop WebGL rodar sem recriar cena ao trocar sinal ou estado de UI
  const itemIdRef = useRef(item.id);
  const isPlayingRef = useRef(isPlaying);
  const slowModeRef = useRef(slowMode);
  const showTrajectoryRef = useRef(showTrajectory);
  const progressRef = useRef(0);
  const stepIdxRef = useRef<0 | 1>(0);
  const legendRef = useRef(fingerLegend);
  const desiredCameraRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.geral.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.geral.target),
  });

  itemIdRef.current = item.id;
  isPlayingRef.current = isPlaying;
  slowModeRef.current = slowMode;
  showTrajectoryRef.current = showTrajectory;

  // Ao trocar de sinal, reinicia progresso de reprodução suavemente
  useEffect(() => {
    progressRef.current = 0;
    stepIdxRef.current = 0;
    const initial = sampleSignPose(item.id, 0);
    setActiveStepIdx(0);
    setFingerLegend(initial.fingerLegend);
    legendRef.current = initial.fingerLegend;
    if (progressBarRef.current) {
      progressBarRef.current.style.width = '0%';
    }
    setIsPlaying(!document.body.classList.contains('reduce-motion'));
  }, [item.id]);

  // Atualiza alvo suave de câmera ao escolher preset
  const applyPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    const cfg = CAMERA_PRESETS[preset];
    desiredCameraRef.current.pos.set(...cfg.pos);
    desiredCameraRef.current.target.set(...cfg.target);
    desiredCameraRef.current.active = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('Seu navegador não disponibilizou contexto WebGL 3D neste momento.');
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererString = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererString
    );

    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 240);

    renderer.setPixelRatio(dpr);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 20);
    camera.position.set(...CAMERA_PRESETS.geral.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.geral.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 0.58;
    controls.maxDistance = 1.95;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.64;
    controls.minAzimuthAngle = -Math.PI * 0.48;
    controls.maxAzimuthAngle = Math.PI * 0.48;
    controls.update();

    const handleControlStart = () => {
      desiredCameraRef.current.active = false;
    };
    controls.addEventListener('start', handleControlStart);

    // Iluminação de estúdio em 3 pontos para destacar relevo dos dedos e rosto
    const hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x102238, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
    keyLight.position.set(1.3, 2.4, 2.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 6;
      keyLight.shadow.camera.left = -1.1;
      keyLight.shadow.camera.right = 1.1;
      keyLight.shadow.camera.top = 1.2;
      keyLight.shadow.camera.bottom = -0.8;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7cc4ff, 0.9);
    rimLight.position.set(-1.4, 1.9, -1.5);
    scene.add(rimLight);

    // Chão de estúdio discreto
    const floorGeo = new THREE.CircleGeometry(2.2, 48);
    const floorMat = new THREE.MeshStandardMaterial({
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

    // ResizeObserver mantém aspect ratio perfeito em desktop, mobile e split views
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 240);
      const h = Math.max(Math.round(entry.contentRect.height), 180);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Sincronização compatível com Software GL / SwiftShader (evita acúmulo de frames)
    const gl2 = gl as WebGL2RenderingContext;
    const hasFence = isSoftwareGl && typeof gl2.fenceSync === 'function';
    let pendingTimeoutId: ReturnType<typeof setTimeout> | null = null;
    const afterDraw = (cb: FrameRequestCallback) => {
      if (!hasFence) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl2.deleteSync(sync);
          return;
        }
        if (sync && gl2.clientWaitSync(sync, 0, 0) === gl2.TIMEOUT_EXPIRED) {
          pendingTimeoutId = setTimeout(poll, 4);
        } else {
          if (sync) gl2.deleteSync(sync);
          rafId = requestAnimationFrame(cb);
        }
      };
      pendingTimeoutId = setTimeout(poll, 0);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Contexto gráfico 3D pausado pelo navegador. Recarregue ou reabra o painel.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const animate = (now: number) => {
      if (disposed) return;

      const dtMs = Math.min(now - lastTime, 100);
      lastTime = now;

      if (isPlayingRef.current) {
        const cycleMs = slowModeRef.current ? 6800 : 3900;
        progressRef.current = (progressRef.current + dtMs / cycleMs) % 1;
      }

      const p = progressRef.current;
      const isBlinking = p > 0.44 && p < 0.47;
      const pose = sampleSignPose(itemIdRef.current, p);
      rig.applyPose(pose, isBlinking, showTrajectoryRef.current);

      // Transição suave de câmera quando o usuário clica num preset
      if (desiredCameraRef.current.active) {
        const alpha = Math.min(1, dtMs * 0.0085);
        camera.position.lerp(desiredCameraRef.current.pos, alpha);
        controls.target.lerp(desiredCameraRef.current.target, alpha);
        if (
          camera.position.distanceTo(desiredCameraRef.current.pos) < 0.004 &&
          controls.target.distanceTo(desiredCameraRef.current.target) < 0.004
        ) {
          desiredCameraRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Atualiza barra DOM diretamente e sincroniza texto React somente quando muda ou a ~12fps
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${Math.round(p * 100)}%`;
      }
      if (now - lastUiSync > 80) {
        lastUiSync = now;
        if (stepIdxRef.current !== pose.stepIdx) {
          stepIdxRef.current = pose.stepIdx;
          setActiveStepIdx(pose.stepIdx);
        }
        if (legendRef.current !== pose.fingerLegend) {
          legendRef.current = pose.fingerLegend;
          setFingerLegend(pose.fingerLegend);
        }
      }

      afterDraw(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (pendingTimeoutId !== null) clearTimeout(pendingTimeoutId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      rig.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      envRT.dispose();
      renderer.dispose();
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
    const pose = sampleSignPose(item.id, targetProgress);
    setFingerLegend(pose.fingerLegend);
    legendRef.current = pose.fingerLegend;
    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${Math.round(targetProgress * 100)}%`;
    }
  };

  return (
    <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-bg)] overflow-hidden">
      {/* Palco WebGL 3D sem backdrop-blur sobre o canvas */}
      <div className="relative aspect-[4/3] w-full bg-[#122740]">
        {!webglError ? (
          <div
            ref={mountRef}
            className="h-full w-full cursor-grab active:cursor-grabbing"
            aria-label={`Modelo 3D interativo da intérprete de Libras demonstrando o sinal: ${activeStep.descricao}`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <Hand className="h-9 w-9 text-[#F0B85C]" aria-hidden="true" />
            <p className="text-sm font-bold">{webglError}</p>
            <p className="text-xs text-white/80 max-w-md">{item.configuracaoMao}</p>
          </div>
        )}

        {/* Barra superior de etapa e velocidade (sem backdrop-blur) */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[11px] font-bold">
          <span className="rounded-md bg-[#0D2136]/92 border border-white/20 px-2.5 py-1 text-white truncate max-w-[72%]">
            {hideLabelSpoiler ? activeStep.labelSemSpoiler : activeStep.labelCompleta}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#0D2136]/92 border border-white/20 px-2 py-1 text-[#F0B85C] font-mono tabular-nums shrink-0">
            <Box className="h-3 w-3" aria-hidden="true" />
            <span>3D · {slowMode ? '0.5x' : '1x'}</span>
          </span>
        </div>

        {/* Dica de interação orbital discreta no canto inferior */}
        {!webglError && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-md bg-[#0D2136]/90 border border-white/15 px-2.5 py-1 text-[10px] font-semibold text-white/85">
            <Compass className="h-3 w-3 text-[#5EEAD4]" aria-hidden="true" />
            <span>Arraste para girar · Roda do mouse para zoom</span>
          </div>
        )}

        {/* Barra contínua de progresso */}
        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/15">
          <div ref={progressBarRef} className="h-full bg-[#F0B85C] w-0" />
        </div>
      </div>

      {/* Controles pedagógicos e presets de câmera 3D */}
      <div className="p-3.5 space-y-2.5">
        <p className="text-xs font-bold text-[var(--es-blue-dark)]">
          Dedos nesta etapa:{' '}
          <span className="font-semibold text-[var(--es-text)]">{fingerLegend}</span>
        </p>
        <p className="text-xs text-[var(--es-text)] leading-relaxed">{activeStep.descricao}</p>

        {/* Controles de reprodução + câmera */}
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

        {/* Presets de Ângulo 3D */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--es-border)]">
          <span className="text-[11px] font-bold text-[var(--es-muted)] mr-1">Câmera 3D:</span>
          {(['geral', 'foco', 'lateral'] as CameraPresetId[]).map((presetId) => {
            const isActive = cameraPreset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                onClick={() => applyPreset(presetId)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                    : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                }`}
              >
                {presetId === 'foco' ? (
                  <ZoomIn className="h-3 w-3" aria-hidden="true" />
                ) : presetId === 'lateral' ? (
                  <Eye className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{CAMERA_PRESETS[presetId].label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
