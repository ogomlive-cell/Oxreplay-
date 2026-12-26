import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Camera,
  Layers,
  Monitor,
  ChevronRight,
} from 'lucide-react';
import {
  CameraPerspective,
  HudVisibility,
  OxreplayConfig,
  RecordingSession,
} from '../types/oxreplay';
import { formatDuration } from '../data/defaultState';
import { evaluateInterpolationQuality } from '../engine/interpolation';
import { ReplayViewport } from './ReplayViewport';

interface ReplayStudioProps {
  recording: RecordingSession;
  config: OxreplayConfig;
  onUpdateConfig: (patch: Partial<OxreplayConfig>) => void;
  onOpenExport: (recordingId: string) => void;
  onBackToLibrary: () => void;
}

const PERSPECTIVES: { id: CameraPerspective; label: string }[] = [
  { id: 'first-person', label: 'First Person' },
  { id: 'third-person', label: 'Third Person' },
  { id: 'front-view', label: 'Front View' },
  { id: 'free', label: 'Free Camera' },
  { id: 'spectator', label: 'Spectator' },
];

export const ReplayStudio: React.FC<ReplayStudioProps> = ({
  recording,
  config,
  onUpdateConfig,
  onOpenExport,
  onBackToLibrary,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(config.replay.defaultSpeed);
  const [perspective, setPerspective] = useState<CameraPerspective>(
    config.camera.defaultPerspective
  );
  const [renderDistance, setRenderDistance] = useState(config.replay.renderDistance);
  const [cameraSpeed, setCameraSpeed] = useState(config.camera.speed);
  const [fov, setFov] = useState(config.camera.fov);
  const [smoothCamera, setSmoothCamera] = useState(config.camera.smoothMovement);
  const [sensitivity, setSensitivity] = useState(config.camera.sensitivity);
  const [shadersEnabled, setShadersEnabled] = useState(config.shaders.enabledInReplay);
  const [shaderPreset, setShaderPreset] = useState(config.shaders.preset);
  const [hud, setHud] = useState<HudVisibility>(config.videoExport.hud);
  const [panelOpen, setPanelOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'camera' | 'world' | 'hud'>('camera');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Playback loop advancing time cleanly (no React spam per frame beyond ~30Hz)
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let last = performance.now();
    let accum = 0;

    const step = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      accum += dt;
      if (accum >= 0.032) {
        const delta = accum * playbackSpeed;
        accum = 0;
        setCurrentTime((t) => {
          const next = t + delta;
          return next >= recording.durationSec ? 0 : next;
        });
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playing, playbackSpeed, recording.durationSec]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      wrapperRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const interpInfo = useMemo(
    () => evaluateInterpolationQuality(recording.recordingFps, config.videoExport.fps),
    [recording.recordingFps, config.videoExport.fps]
  );

  const toggleHudKey = (key: keyof HudVisibility) => {
    const next = { ...hud, [key]: !hud[key] };
    setHud(next);
    onUpdateConfig({
      videoExport: { ...config.videoExport, hud: next },
    });
  };

  const progressPct =
    recording.durationSec > 0 ? Math.min(100, (currentTime / recording.durationSec) * 100) : 0;

  return (
    <div
      ref={wrapperRef}
      className="relative w-full h-[calc(100vh-64px)] overflow-hidden bg-[#0B0D12]"
    >
      {/* Dominant 3D Replay Viewport */}
      <ReplayViewport
        mode="replay"
        biome={recording.biome}
        capturedChunks={recording.capturedChunks}
        previouslyCapturedChunks={recording.previouslyCapturedChunks}
        renderDistance={renderDistance}
        showUnavailableBounds={config.replay.showUnavailableChunkBounds}
        frames={recording.frames}
        currentTime={currentTime}
        interpolationMode={config.replay.interpolationMode}
        perspective={perspective}
        fov={fov}
        cameraSpeed={cameraSpeed}
        smoothCamera={smoothCamera}
        sensitivity={sensitivity}
        shadersEnabled={shadersEnabled}
        shaderPreset={shaderPreset}
        exposure={config.shaders.exposure}
        hud={hud}
      />

      {/* Compact top-left replay title bar */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-3 rounded-lg bg-[#0B0D12]/88 border border-slate-700/60 px-3.5 py-2 max-w-[min(460px,70vw)]">
        <button
          onClick={onBackToLibrary}
          className="text-xs text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Library
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
        <span className="text-xs font-medium text-white truncate">{recording.name}</span>
        <span className="text-slate-600 hidden sm:inline">·</span>
        <span className="text-xs font-mono text-slate-400 tabular-nums hidden sm:inline whitespace-nowrap shrink-0">
          Rec {recording.loadDistance}ch → View {renderDistance}ch
        </span>
      </div>

      {/* Top-right inspector toggle & Export shortcut */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <button
          onClick={() => setPanelOpen((o) => !o)}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0B0D12]/88 hover:bg-[#171C2A] border border-slate-700/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {panelOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {panelOpen ? 'Hide Inspector' : 'Inspector'}
        </button>
        <button
          onClick={() => onOpenExport(recording.id)}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export MP4
        </button>
      </div>

      {/* Collapsible Side Inspector (solid translucent dark backing, no backdrop-blur over WebGL) */}
      {panelOpen && (
        <aside className="absolute top-16 right-4 bottom-24 z-10 w-[min(300px,88vw)] rounded-xl bg-[#0E121B]/95 border border-slate-700/65 flex flex-col overflow-hidden shadow-2xl ox-view-enter">
          <div className="flex items-center border-b border-slate-800/90 p-1.5 gap-1">
            <button
              onClick={() => setActiveTab('camera')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'camera'
                  ? 'bg-[#171C2A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Camera
            </button>
            <button
              onClick={() => setActiveTab('world')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'world'
                  ? 'bg-[#171C2A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              World
            </button>
            <button
              onClick={() => setActiveTab('hud')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'hud'
                  ? 'bg-[#171C2A] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              HUD
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {activeTab === 'camera' && (
              <>
                <div>
                  <p className="text-xs font-medium text-slate-300 mb-2">Perspective</p>
                  <div className="grid grid-cols-1 gap-1">
                    {PERSPECTIVES.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setPerspective(p.id)}
                        className={`text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                          perspective === p.id
                            ? 'bg-[#3B82F6] text-white'
                            : 'bg-[#151A26] text-slate-300 hover:bg-[#1D2436]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 border-t border-slate-800 pt-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300">Field of View</span>
                      <span className="font-mono text-white tabular-nums">{fov}°</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={110}
                      value={fov}
                      onChange={(e) => setFov(Number(e.target.value))}
                      className="w-full ox-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300">Camera speed</span>
                      <span className="font-mono text-white tabular-nums">
                        {cameraSpeed.toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={3}
                      step={0.1}
                      value={cameraSpeed}
                      onChange={(e) => setCameraSpeed(Number(e.target.value))}
                      className="w-full ox-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-300">Sensitivity</span>
                      <span className="font-mono text-white tabular-nums">
                        {sensitivity.toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={2.5}
                      step={0.1}
                      value={sensitivity}
                      onChange={(e) => setSensitivity(Number(e.target.value))}
                      className="w-full ox-slider"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Smooth camera damping</span>
                    <button
                      onClick={() => setSmoothCamera((s) => !s)}
                      aria-pressed={smoothCamera}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                        smoothCamera ? 'bg-[#3B82F6]' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                          smoothCamera ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
                {(perspective === 'free' || perspective === 'spectator') && (
                  <p className="text-[11px] text-slate-400 leading-relaxed border-t border-slate-800 pt-3">
                    Drag inside the viewport to rotate view. Use WASD, Space, and Shift to move.
                  </p>
                )}
              </>
            )}

            {activeTab === 'world' && (
              <>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-200 font-medium">Replay render distance</span>
                    <span className="font-mono text-[#60A5FA] tabular-nums">
                      {renderDistance} chunks
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={32}
                    step={1}
                    value={renderDistance}
                    onChange={(e) => setRenderDistance(Number(e.target.value))}
                    className="w-full ox-slider"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                    Independent of recording Load Distance ({recording.loadDistance} ch). Missing
                    chunks outside captured packets show faint wire bounds instead of invented
                    terrain.
                  </p>
                </div>

                <div className="border-t border-slate-800 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
                      Shader pipeline
                    </span>
                    <button
                      onClick={() => setShadersEnabled((s) => !s)}
                      aria-pressed={shadersEnabled}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                        shadersEnabled ? 'bg-[#3B82F6]' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                          shadersEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  {shadersEnabled && (
                    <div className="grid grid-cols-1 gap-1">
                      {(
                        [
                          { id: 'golden-hour', label: 'Golden Hour Atmosphere' },
                          { id: 'blue-hour', label: 'Blue Hour Twilight' },
                          { id: 'crisp-daylight', label: 'Crisp Daylight' },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          onClick={() => setShaderPreset(preset.id)}
                          className={`text-left px-3 py-1.5 text-xs rounded-md transition-colors ${
                            shaderPreset === preset.id
                              ? 'bg-[#7C3AED]/30 text-white border border-[#7C3AED]/60'
                              : 'bg-[#151A26] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-800 pt-4 space-y-2">
                  <p className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    Temporal interpolation
                  </p>
                  <p className="text-[11px] font-mono text-slate-300 tabular-nums">
                    {recording.recordingFps} FPS recorded → {config.videoExport.fps} FPS export
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {interpInfo.summary}
                  </p>
                </div>

                <div className="border-t border-slate-800 pt-4 text-[11px] text-slate-400 space-y-1 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>Captured chunks</span>
                    <span className="text-emerald-400">{recording.capturedChunkCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Unavailable chunks</span>
                    <span className="text-amber-400">{recording.missingChunkCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Format</span>
                    <span className="text-slate-200">{recording.formatVersion}</span>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'hud' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Layers are stored independently so you can toggle interface elements during replay
                  and MP4 export.
                </p>
                {(
                  [
                    { key: 'showHud', label: 'Minecraft HUD' },
                    { key: 'showHotbar', label: 'Hotbar' },
                    { key: 'showCrosshair', label: 'Crosshair' },
                    { key: 'showCursor', label: 'Cursor overlay' },
                    { key: 'showHand', label: 'First-person hand' },
                    { key: 'showPlayerArm', label: 'Player arm' },
                    { key: 'showDebug', label: 'Debug info (F3)' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="flex items-center justify-between py-1">
                    <span className="text-xs text-slate-200">{item.label}</span>
                    <button
                      onClick={() => toggleHudKey(item.key)}
                      aria-pressed={hud[item.key]}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                        hud[item.key] ? 'bg-[#3B82F6]' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                          hud[item.key] ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Floating Bottom Control Bar (no timeline/keyframe editing — pure playback & perspective) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(920px,95vw)] rounded-xl bg-[#0E121B]/95 border border-slate-700/65 px-4 py-3 shadow-2xl">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <button
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause replay' : 'Play replay'}
            className="w-9 h-9 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white flex items-center justify-center transition-colors shrink-0"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <span className="font-mono text-xs text-white tabular-nums w-11 shrink-0">
            {formatDuration(currentTime)}
          </span>

          {/* Simple playback progress bar (scrub only, no clip trimming/keyframes) */}
          <div className="relative flex-1 min-w-[120px] flex items-center">
            <div className="absolute inset-x-0 h-1 rounded-full bg-slate-700/70 pointer-events-none">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, recording.durationSec)}
              step={0.05}
              value={currentTime}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              aria-label="Replay progress"
              className="relative z-10 w-full opacity-0 hover:opacity-100 cursor-pointer h-4"
            />
          </div>

          <span className="font-mono text-xs text-slate-400 tabular-nums w-11 text-right shrink-0">
            {formatDuration(recording.durationSec)}
          </span>

          <select
            value={playbackSpeed}
            onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
            aria-label="Playback speed"
            className="px-2 py-1.5 text-xs font-mono text-slate-200 bg-[#090B10] border border-slate-800 rounded-md outline-none focus:border-[#3B82F6] shrink-0"
          >
            <option value={0.25}>0.25×</option>
            <option value={0.5}>0.5×</option>
            <option value={1}>1.0×</option>
            <option value={1.5}>1.5×</option>
            <option value={2}>2.0×</option>
          </select>

          <select
            value={perspective}
            onChange={(e) => setPerspective(e.target.value as CameraPerspective)}
            aria-label="Camera perspective"
            className="hidden sm:block px-2 py-1.5 text-xs text-slate-200 bg-[#090B10] border border-slate-800 rounded-md outline-none focus:border-[#3B82F6] shrink-0"
          >
            {PERSPECTIVES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="p-2 text-slate-300 hover:text-white bg-[#151A26] hover:bg-[#1D2436] rounded-lg transition-colors shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
