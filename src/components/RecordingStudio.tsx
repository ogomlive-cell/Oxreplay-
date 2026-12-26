import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Pause,
  Play,
  Square,
  SlidersHorizontal,
  Disc,
} from 'lucide-react';
import {
  BiomePreset,
  ChunkCoord,
  ExportQuality,
  FrameSample,
  OxreplayConfig,
  RecordingSession,
} from '../types/oxreplay';
import { THUMB_ALPINE, THUMB_CANYON, THUMB_HARBOR, formatBytes, formatDuration } from '../data/defaultState';
import { ReplayViewport } from './ReplayViewport';

interface RecordingStudioProps {
  config: OxreplayConfig;
  onSaveRecording: (recording: RecordingSession) => void;
  onOpenReplay: (recordingId: string) => void;
  onOpenFarRecording: () => void;
}

type RecStatus = 'idle' | 'recording' | 'paused';

function generateCaptureRing(radius: number): ChunkCoord[] {
  const out: ChunkCoord[] = [];
  for (let cx = -radius; cx <= radius; cx++) {
    for (let cz = -radius; cz <= radius; cz++) {
      if (Math.hypot(cx, cz) <= radius + 0.35) out.push({ cx, cz });
    }
  }
  return out;
}

export const RecordingStudio: React.FC<RecordingStudioProps> = ({
  config,
  onSaveRecording,
  onOpenReplay,
  onOpenFarRecording,
}) => {
  const [status, setStatus] = useState<RecStatus>('idle');
  const [panelVisible, setPanelVisible] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [quality, setQuality] = useState<ExportQuality>(config.recording.qualityPreset);
  const [biome, setBiome] = useState<BiomePreset>('alpine');
  const [currentFps, setCurrentFps] = useState(60);
  const [avgFps, setAvgFps] = useState(60);
  const [fileSizeBytes, setFileSizeBytes] = useState(0);
  const [capturedCount, setCapturedCount] = useState(0);

  const fpsHistoryRef = useRef<number[]>([]);
  const samplesRef = useRef<FrameSample[]>([]);
  const lastSampleTimeRef = useRef(0);
  const elapsedRef = useRef(0);
  const statusRef = useRef<RecStatus>('idle');

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  // Keyboard shortcut H to toggle floating panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement)) {
        setPanelVisible((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const effectiveRadius = Math.min(
    config.farRecording.sendDistance,
    config.farRecording.serverViewDistanceCap
  );

  const capturedChunks = useMemo(
    () => generateCaptureRing(Math.min(effectiveRadius, 7)),
    [effectiveRadius]
  );

  const handleLiveMetrics = useCallback(
    (m: { fps: number; x: number; y: number; z: number; yaw: number; pitch: number }) => {
      setCurrentFps(m.fps);
      if (statusRef.current === 'recording') {
        fpsHistoryRef.current.push(m.fps);
        if (fpsHistoryRef.current.length > 120) fpsHistoryRef.current.shift();
        const sum = fpsHistoryRef.current.reduce((a, b) => a + b, 0);
        setAvgFps(Math.round(sum / fpsHistoryRef.current.length));

        const interval = 1 / Math.max(5, config.recording.targetFps);
        if (elapsedRef.current - lastSampleTimeRef.current >= interval) {
          lastSampleTimeRef.current = elapsedRef.current;
          samplesRef.current.push({
            t: Number(elapsedRef.current.toFixed(3)),
            x: Number(m.x.toFixed(3)),
            y: Number(m.y.toFixed(3)),
            z: Number(m.z.toFixed(3)),
            yaw: Number(m.yaw.toFixed(4)),
            pitch: Number(m.pitch.toFixed(4)),
            timeOfDay: 1200 + Math.round(elapsedRef.current * 20),
            slot: Math.floor(elapsedRef.current / 3) % 9,
          });
        }
      }
    },
    [config.recording.targetFps]
  );

  // Recording clock & byte counter
  useEffect(() => {
    if (status !== 'recording') return;
    const bytesPerSec =
      quality === 'ultra' ? 1_150_000 : quality === 'high' ? 760_000 : quality === 'medium' ? 420_000 : 210_000;

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 0.1;
        setFileSizeBytes(Math.round(next * bytesPerSec * (config.farRecording.storeIncrementalDeltas ? 0.65 : 1)));
        const maxChunks = Math.PI * effectiveRadius * effectiveRadius;
        setCapturedCount((c) => Math.min(Math.round(maxChunks), Math.max(c, Math.round(capturedChunks.length * Math.min(1, 0.35 + next * 0.18)))));
        return next;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [status, quality, config.farRecording.storeIncrementalDeltas, effectiveRadius, capturedChunks.length]);

  const handleStart = () => {
    samplesRef.current = [];
    fpsHistoryRef.current = [];
    lastSampleTimeRef.current = -1;
    setElapsedSec(0);
    setFileSizeBytes(0);
    setCapturedCount(Math.round(capturedChunks.length * 0.4));
    setStatus('recording');
  };

  const handleStopAndSave = () => {
    const duration = Math.max(1, Number(elapsedSec.toFixed(1)));
    const recId = `rec-live-${Date.now()}`;
    const thumb =
      biome === 'harbor' ? THUMB_HARBOR : biome === 'canyon' ? THUMB_CANYON : THUMB_ALPINE;
    const cleanName = `${biome[0].toUpperCase() + biome.slice(1)} Capture ${new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;

    const fullFrames =
      samplesRef.current.length >= 2
        ? samplesRef.current
        : [
            { t: 0, x: 24, y: 12, z: 0, yaw: -Math.PI / 2, pitch: -0.2, timeOfDay: 1200, slot: 0 },
            { t: duration, x: 0, y: 13, z: 24, yaw: Math.PI, pitch: -0.18, timeOfDay: 1400, slot: 1 },
          ];

    const newRec: RecordingSession = {
      id: recId,
      name: cleanName,
      createdAt: new Date().toISOString(),
      durationSec: duration,
      recordingFps: config.recording.targetFps,
      resolution: config.videoExport.resolution,
      fileSizeBytes: Math.max(128_000, fileSizeBytes),
      sendDistance: config.farRecording.sendDistance,
      loadDistance: config.farRecording.loadDistance,
      serverViewDistance: config.farRecording.serverViewDistanceCap,
      capturedChunkCount: capturedCount || capturedChunks.length,
      missingChunkCount: Math.max(
        0,
        Math.round(Math.PI * config.farRecording.sendDistance ** 2) - (capturedCount || capturedChunks.length)
      ),
      biome,
      thumbnail: thumb,
      filePath: `.minecraft/oxreplay/recordings/${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.oxr`,
      formatVersion: 'OXR-1.0',
      recovered: false,
      frames: fullFrames,
      capturedChunks,
      previouslyCapturedChunks: [
        { cx: -7, cz: -1 },
        { cx: 6, cz: -4 },
      ],
      events: [
        { t: 0, type: 'chunk_load', label: `Started capture (Load ${config.farRecording.loadDistance}ch / Send ${config.farRecording.sendDistance}ch)`, cx: 0, cz: 0 },
        { t: Number((duration * 0.5).toFixed(1)), type: 'block_place', label: 'Recorded incremental chunk delta', cx: 1, cz: -1 },
      ],
    };

    setStatus('idle');
    onSaveRecording(newRec);
    onOpenReplay(newRec.id);
  };

  const estimatedRamMb = Math.round(
    (config.performance.lowRamMode ? 240 : 520) +
      config.farRecording.loadDistance * 18 +
      (status === 'recording' ? config.performance.ringBufferMb : 0)
  );

  const storageUsedGb = Math.max(0.2, fileSizeBytes / 1_000_000_000 + 0.42);
  const availableGb = Math.max(1, config.storage.totalBudgetGb - storageUsedGb);

  return (
    <div className="relative w-full h-[calc(100vh-64px)] overflow-hidden bg-[#0B0D12]">
      {/* Large central live preview */}
      <ReplayViewport
        mode="record"
        biome={biome}
        capturedChunks={capturedChunks}
        previouslyCapturedChunks={[]}
        renderDistance={Math.max(4, config.farRecording.loadDistance + 4)}
        showUnavailableBounds={false}
        perspective="free"
        fov={config.camera.fov}
        cameraSpeed={config.camera.speed}
        smoothCamera={true}
        sensitivity={config.camera.sensitivity}
        shadersEnabled={config.shaders.enabledInReplay}
        shaderPreset={config.shaders.preset}
        exposure={config.shaders.exposure}
        hud={{
          showHud: true,
          showHotbar: false,
          showCrosshair: false,
          showCursor: false,
          showHand: false,
          showPlayerArm: false,
          showDebug: false,
        }}
        onLiveMetrics={handleLiveMetrics}
      />

      {/* Minimal top-left status readout */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-3 rounded-lg bg-[#0B0D12]/88 border border-slate-700/60 px-3.5 py-2">
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            status === 'recording'
              ? 'bg-red-500'
              : status === 'paused'
                ? 'bg-amber-400'
                : 'bg-slate-500'
          }`}
        />
        <span className="text-xs font-medium text-white">
          {status === 'recording' ? 'Recording' : status === 'paused' ? 'Paused' : 'Standby'}
        </span>
        <span className="text-slate-600">·</span>
        <span className="font-mono text-xs text-slate-200 tabular-nums">
          {formatDuration(elapsedSec)}
        </span>
        <span className="text-slate-600 hidden sm:inline">·</span>
        <span className="font-mono text-xs text-slate-400 tabular-nums hidden sm:inline">
          WASD move · Drag look · H hide panel
        </span>
      </div>

      {/* Top-right panel toggle */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <button
          onClick={onOpenFarRecording}
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0B0D12]/88 hover:bg-[#171C2A] border border-slate-700/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#60A5FA]" />
          Send {config.farRecording.sendDistance} / Load {config.farRecording.loadDistance}
        </button>
        <button
          onClick={() => setPanelVisible((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0B0D12]/88 hover:bg-[#171C2A] border border-slate-700/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {panelVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {panelVisible ? 'Hide Panel' : 'Show Panel'}
        </button>
      </div>

      {/* Floating bottom control dock (solid translucent rgba backing, zero backdrop-blur over WebGL) */}
      {panelVisible && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 w-[min(980px,95vw)] rounded-xl bg-[#0E121B]/95 border border-slate-700/65 p-4 shadow-2xl ox-view-enter">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Transport controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {status === 'idle' && (
                <button
                  onClick={handleStart}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Disc className="w-4 h-4" />
                  Start Recording
                </button>
              )}
              {status === 'recording' && (
                <button
                  onClick={() => setStatus('paused')}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Pause className="w-4 h-4" />
                  Pause
                </button>
              )}
              {status === 'paused' && (
                <button
                  onClick={() => setStatus('recording')}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" />
                  Resume
                </button>
              )}
              {status !== 'idle' && (
                <button
                  onClick={handleStopAndSave}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop &amp; Open Replay
                </button>
              )}

              {/* Biome world switch when idle */}
              {status === 'idle' && (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090B10] border border-slate-800">
                  {(['alpine', 'harbor', 'canyon'] as const).map((b) => (
                    <button
                      key={b}
                      onClick={() => setBiome(b)}
                      className={`px-2.5 py-1 text-xs font-medium capitalize rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        biome === b
                          ? 'bg-[#171C2A] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}

              {/* Recording quality selector */}
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as ExportQuality)}
                disabled={status !== 'idle'}
                className="px-2.5 py-2 text-xs font-medium text-slate-200 bg-[#090B10] border border-slate-800 rounded-lg outline-none focus:border-[#3B82F6] disabled:opacity-50"
                aria-label="Recording quality"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="ultra">Ultra</option>
              </select>
            </div>

            {/* Live compact metrics */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-x-4 gap-y-2 text-left lg:text-right font-mono tabular-nums">
              <div>
                <p className="text-[11px] font-sans text-slate-500">FPS</p>
                <p className="text-sm font-medium text-white">{currentFps}</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-slate-500">Avg FPS</p>
                <p className="text-sm font-medium text-slate-200">{avgFps}</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-slate-500">Chunks</p>
                <p className="text-sm font-medium text-[#60A5FA]">
                  {status === 'idle' ? capturedChunks.length : capturedCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-slate-500">Size</p>
                <p className="text-sm font-medium text-slate-200">{formatBytes(fileSizeBytes)}</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-slate-500">RAM</p>
                <p className="text-sm font-medium text-slate-200">{estimatedRamMb} MB</p>
              </div>
              <div>
                <p className="text-[11px] font-sans text-slate-500">Free</p>
                <p className="text-sm font-medium text-emerald-400">{availableGb.toFixed(1)} GB</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
