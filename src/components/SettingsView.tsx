import React, { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { CameraPerspective, ExportQuality, OxreplayConfig } from '../types/oxreplay';
import { DEFAULT_CONFIG } from '../data/defaultState';

interface SettingsViewProps {
  config: OxreplayConfig;
  onUpdateConfig: (patch: Partial<OxreplayConfig>) => void;
  onResetConfig: () => void;
  onNotify: (tone: 'info' | 'success' | 'warning' | 'error', title: string, detail?: string) => void;
}

type CategoryId =
  | 'general'
  | 'recording'
  | 'far-recording'
  | 'replay'
  | 'camera'
  | 'rendering'
  | 'shaders'
  | 'video-export'
  | 'storage'
  | 'performance'
  | 'advanced';

const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'recording', label: 'Recording' },
  { id: 'far-recording', label: 'Far Recording' },
  { id: 'replay', label: 'Replay' },
  { id: 'camera', label: 'Camera' },
  { id: 'rendering', label: 'Rendering' },
  { id: 'shaders', label: 'Shaders' },
  { id: 'video-export', label: 'Video Export' },
  { id: 'storage', label: 'Storage' },
  { id: 'performance', label: 'Performance' },
  { id: 'advanced', label: 'Advanced' },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-4 border-b border-slate-800/70 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="text-xs text-slate-400 mt-0.5">{description}</p>
      </div>
      <button
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-[#3B82F6]' : 'bg-slate-700'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="py-4 border-b border-slate-800/70 last:border-b-0">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-white">{label}</span>
        <span className="font-mono text-sm text-[#60A5FA] tabular-nums">
          {step < 1 ? value.toFixed(2) : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full ox-slider"
      />
    </div>
  );
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onUpdateConfig,
  onResetConfig,
  onNotify,
}) => {
  const [category, setCategory] = useState<CategoryId>('far-recording');

  const exportConfigJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oxreplay.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'Exported oxreplay.json');
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 ox-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Settings</h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Every change persists locally and updates the downloadable{' '}
            <code className="font-mono text-slate-300">config/oxreplay.json</code>.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              onResetConfig();
              onNotify('info', 'Restored default configuration', `Send ${DEFAULT_CONFIG.farRecording.sendDistance}ch / Load ${DEFAULT_CONFIG.farRecording.loadDistance}ch`);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#111520] hover:bg-[#171C2A] border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            onClick={exportConfigJson}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export oxreplay.json
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
        {/* Category sidebar */}
        <nav className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-2.5 rounded-lg text-left text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-[#171C2A] text-white border border-slate-700/80'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#111520] border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </nav>

        {/* Active category form */}
        <div className="lg:col-span-9 rounded-xl bg-[#111520] border border-slate-800/80 px-6 py-2">
          {category === 'general' && (
            <>
              <div className="py-4 border-b border-slate-800/70 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-white">Target Minecraft version</p>
                  <p className="text-xs text-slate-400 mt-0.5">Fabric Loader 0.16.10 · Java 21</p>
                </div>
                <span className="font-mono text-sm text-slate-200">
                  {config.general.minecraftVersion}
                </span>
              </div>
              <ToggleRow
                label="Recover interrupted recordings"
                description="Scan .oxr frame trailers after a crash and salvage completed chunks."
                checked={config.general.autoRecoverInterrupted}
                onChange={(v) =>
                  onUpdateConfig({ general: { ...config.general, autoRecoverInterrupted: v } })
                }
              />
              <ToggleRow
                label="Confirm before deleting recordings"
                description="Show a confirmation modal prior to removing local recording files."
                checked={config.general.confirmBeforeDelete}
                onChange={(v) =>
                  onUpdateConfig({ general: { ...config.general, confirmBeforeDelete: v } })
                }
              />
              <ToggleRow
                label="Reduced UI animations"
                description="Keep transitions minimal on low-power laptops and mobile Java launchers."
                checked={config.general.reducedUiAnimations}
                onChange={(v) =>
                  onUpdateConfig({ general: { ...config.general, reducedUiAnimations: v } })
                }
              />
            </>
          )}

          {category === 'recording' && (
            <>
              <SliderRow
                label="Recording sample rate"
                value={config.recording.targetFps}
                min={5}
                max={60}
                step={5}
                unit=" FPS"
                onChange={(v) =>
                  onUpdateConfig({ recording: { ...config.recording, targetFps: v } })
                }
              />
              <div className="py-4 border-b border-slate-800/70 flex items-center justify-between">
                <span className="text-sm font-medium text-white">Default quality preset</span>
                <select
                  value={config.recording.qualityPreset}
                  onChange={(e) =>
                    onUpdateConfig({
                      recording: {
                        ...config.recording,
                        qualityPreset: e.target.value as ExportQuality,
                      },
                    })
                  }
                  className="px-3 py-1.5 text-sm bg-[#0B0D12] border border-slate-800 rounded-lg text-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="ultra">Ultra</option>
                </select>
              </div>
              <ToggleRow
                label="Record entities & rotations"
                description="Capture entity motion for smooth replay interpolation."
                checked={config.recording.recordEntities}
                onChange={(v) =>
                  onUpdateConfig({ recording: { ...config.recording, recordEntities: v } })
                }
              />
              <ToggleRow
                label="Record block entities"
                description="Include signs, chests, banners, and supported block entity states."
                checked={config.recording.recordBlockEntities}
                onChange={(v) =>
                  onUpdateConfig({ recording: { ...config.recording, recordBlockEntities: v } })
                }
              />
              <ToggleRow
                label="Record lighting updates"
                description="Archive sky/block light updates to preserve accurate replay shading."
                checked={config.recording.recordLightingUpdates}
                onChange={(v) =>
                  onUpdateConfig({ recording: { ...config.recording, recordLightingUpdates: v } })
                }
              />
              <ToggleRow
                label="Capture HUD as separate layer"
                description="Toggle hotbar, crosshair, and HUD independently during export."
                checked={config.recording.captureHudLayers}
                onChange={(v) =>
                  onUpdateConfig({ recording: { ...config.recording, captureHudLayers: v } })
                }
              />
              <ToggleRow
                label="Capture cursor position"
                description="Record screen-space pointer coordinates when supported."
                checked={config.recording.captureCursor}
                onChange={(v) =>
                  onUpdateConfig({ recording: { ...config.recording, captureCursor: v } })
                }
              />
            </>
          )}

          {category === 'far-recording' && (
            <>
              <ToggleRow
                label="Enable Oxreplay Far Recording"
                description="Capture available packets inside Send Distance while keeping Load Distance low."
                checked={config.farRecording.enabled}
                onChange={(v) =>
                  onUpdateConfig({ farRecording: { ...config.farRecording, enabled: v } })
                }
              />
              <SliderRow
                label="Send Distance"
                value={config.farRecording.sendDistance}
                min={2}
                max={32}
                unit=" chunks"
                onChange={(v) =>
                  onUpdateConfig({ farRecording: { ...config.farRecording, sendDistance: v } })
                }
              />
              <SliderRow
                label="Load Distance"
                value={config.farRecording.loadDistance}
                min={2}
                max={32}
                unit=" chunks"
                onChange={(v) =>
                  onUpdateConfig({ farRecording: { ...config.farRecording, loadDistance: v } })
                }
              />
              <ToggleRow
                label="Incremental delta storage"
                description="Compress only block changes instead of saving full chunks repeatedly."
                checked={config.farRecording.storeIncrementalDeltas}
                onChange={(v) =>
                  onUpdateConfig({
                    farRecording: { ...config.farRecording, storeIncrementalDeltas: v },
                  })
                }
              />
            </>
          )}

          {category === 'replay' && (
            <>
              <SliderRow
                label="Default replay render distance"
                value={config.replay.renderDistance}
                min={2}
                max={32}
                unit=" chunks"
                onChange={(v) =>
                  onUpdateConfig({ replay: { ...config.replay, renderDistance: v } })
                }
              />
              <div className="py-4 border-b border-slate-800/70 flex items-center justify-between">
                <span className="text-sm font-medium text-white">Interpolation engine</span>
                <select
                  value={config.replay.interpolationMode}
                  onChange={(e) =>
                    onUpdateConfig({
                      replay: {
                        ...config.replay,
                        interpolationMode: e.target.value as OxreplayConfig['replay']['interpolationMode'],
                      },
                    })
                  }
                  className="px-3 py-1.5 text-sm bg-[#0B0D12] border border-slate-800 rounded-lg text-white"
                >
                  <option value="linear">Linear</option>
                  <option value="hermite">Hermite</option>
                  <option value="catmull-rom">Catmull-Rom Spline</option>
                </select>
              </div>
              <ToggleRow
                label="Stream replay data from disk"
                description="Avoid loading entire .oxr archives into RAM."
                checked={config.replay.streamFromDisk}
                onChange={(v) =>
                  onUpdateConfig({ replay: { ...config.replay, streamFromDisk: v } })
                }
              />
              <ToggleRow
                label="Mark unavailable chunk bounds"
                description="Outline uncaptured chunks so missing terrain is never disguised."
                checked={config.replay.showUnavailableChunkBounds}
                onChange={(v) =>
                  onUpdateConfig({
                    replay: { ...config.replay, showUnavailableChunkBounds: v },
                  })
                }
              />
            </>
          )}

          {category === 'camera' && (
            <>
              <div className="py-4 border-b border-slate-800/70 flex items-center justify-between">
                <span className="text-sm font-medium text-white">Default perspective</span>
                <select
                  value={config.camera.defaultPerspective}
                  onChange={(e) =>
                    onUpdateConfig({
                      camera: {
                        ...config.camera,
                        defaultPerspective: e.target.value as CameraPerspective,
                      },
                    })
                  }
                  className="px-3 py-1.5 text-sm bg-[#0B0D12] border border-slate-800 rounded-lg text-white"
                >
                  <option value="first-person">First Person</option>
                  <option value="third-person">Third Person</option>
                  <option value="front-view">Front View</option>
                  <option value="free">Free Camera</option>
                  <option value="spectator">Spectator</option>
                </select>
              </div>
              <SliderRow
                label="Field of View"
                value={config.camera.fov}
                min={40}
                max={110}
                unit="°"
                onChange={(v) => onUpdateConfig({ camera: { ...config.camera, fov: v } })}
              />
              <SliderRow
                label="Camera speed"
                value={config.camera.speed}
                min={0.2}
                max={3}
                step={0.1}
                unit="×"
                onChange={(v) => onUpdateConfig({ camera: { ...config.camera, speed: v } })}
              />
              <SliderRow
                label="Look sensitivity"
                value={config.camera.sensitivity}
                min={0.3}
                max={2.5}
                step={0.1}
                unit="×"
                onChange={(v) => onUpdateConfig({ camera: { ...config.camera, sensitivity: v } })}
              />
              <ToggleRow
                label="Smooth camera damping"
                description="Apply exponential damping to perspective switches and pans."
                checked={config.camera.smoothMovement}
                onChange={(v) =>
                  onUpdateConfig({ camera: { ...config.camera, smoothMovement: v } })
                }
              />
            </>
          )}

          {category === 'rendering' && (
            <>
              <ToggleRow
                label="Directional shadows"
                description="Enable soft shadow mapping during replay playback."
                checked={config.rendering.shadows}
                onChange={(v) =>
                  onUpdateConfig({ rendering: { ...config.rendering, shadows: v } })
                }
              />
              <SliderRow
                label="Max chunk uploads per frame"
                value={config.rendering.maxChunkUploadsPerFrame}
                min={1}
                max={16}
                onChange={(v) =>
                  onUpdateConfig({
                    rendering: { ...config.rendering, maxChunkUploadsPerFrame: v },
                  })
                }
              />
              <ToggleRow
                label="Entity interpolation"
                description="Smooth entity movement between captured server ticks."
                checked={config.rendering.entityInterpolation}
                onChange={(v) =>
                  onUpdateConfig({ rendering: { ...config.rendering, entityInterpolation: v } })
                }
              />
            </>
          )}

          {category === 'shaders' && (
            <>
              <ToggleRow
                label="Enable shaders in replay"
                description="Never required during live gameplay recording."
                checked={config.shaders.enabledInReplay}
                onChange={(v) =>
                  onUpdateConfig({ shaders: { ...config.shaders, enabledInReplay: v } })
                }
              />
              <ToggleRow
                label="Enable shaders during export"
                description="Apply atmospheric shader pipeline when rendering MP4 frames."
                checked={config.shaders.enabledInExport}
                onChange={(v) =>
                  onUpdateConfig({ shaders: { ...config.shaders, enabledInExport: v } })
                }
              />
              <div className="py-4 border-b border-slate-800/70 flex items-center justify-between">
                <span className="text-sm font-medium text-white">Atmosphere preset</span>
                <select
                  value={config.shaders.preset}
                  onChange={(e) =>
                    onUpdateConfig({
                      shaders: {
                        ...config.shaders,
                        preset: e.target.value as OxreplayConfig['shaders']['preset'],
                      },
                    })
                  }
                  className="px-3 py-1.5 text-sm bg-[#0B0D12] border border-slate-800 rounded-lg text-white"
                >
                  <option value="golden-hour">Golden Hour</option>
                  <option value="blue-hour">Blue Hour</option>
                  <option value="crisp-daylight">Crisp Daylight</option>
                </select>
              </div>
              <SliderRow
                label="Tone-mapping exposure"
                value={config.shaders.exposure}
                min={0.7}
                max={1.6}
                step={0.05}
                onChange={(v) => onUpdateConfig({ shaders: { ...config.shaders, exposure: v } })}
              />
            </>
          )}

          {category === 'video-export' && (
            <>
              <div className="py-4 border-b border-slate-800/70 flex items-center justify-between">
                <span className="text-sm font-medium text-white">Default export FPS</span>
                <select
                  value={config.videoExport.fps}
                  onChange={(e) =>
                    onUpdateConfig({
                      videoExport: {
                        ...config.videoExport,
                        fps: Number(e.target.value) as OxreplayConfig['videoExport']['fps'],
                      },
                    })
                  }
                  className="px-3 py-1.5 text-sm font-mono bg-[#0B0D12] border border-slate-800 rounded-lg text-white"
                >
                  <option value={30}>30</option>
                  <option value={60}>60</option>
                  <option value={90}>90</option>
                  <option value={120}>120</option>
                </select>
              </div>
              <ToggleRow
                label="Auto-configure bitrate"
                description="Compute target Mbps from resolution, FPS, quality, and codec."
                checked={config.videoExport.autoBitrate}
                onChange={(v) =>
                  onUpdateConfig({ videoExport: { ...config.videoExport, autoBitrate: v } })
                }
              />
              <ToggleRow
                label="Include audio track"
                description="Mux captured audio into the final MP4 container."
                checked={config.videoExport.includeAudio}
                onChange={(v) =>
                  onUpdateConfig({ videoExport: { ...config.videoExport, includeAudio: v } })
                }
              />
            </>
          )}

          {category === 'storage' && (
            <>
              <div className="py-4 border-b border-slate-800/70">
                <label className="text-sm font-medium text-white block mb-1.5">
                  Recordings directory
                </label>
                <input
                  type="text"
                  value={config.storage.recordingsDir}
                  onChange={(e) =>
                    onUpdateConfig({
                      storage: { ...config.storage, recordingsDir: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono text-slate-200 bg-[#0B0D12] border border-slate-800 rounded-lg"
                />
              </div>
              <div className="py-4 border-b border-slate-800/70">
                <label className="text-sm font-medium text-white block mb-1.5">
                  Exports directory
                </label>
                <input
                  type="text"
                  value={config.storage.exportsDir}
                  onChange={(e) =>
                    onUpdateConfig({ storage: { ...config.storage, exportsDir: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs font-mono text-slate-200 bg-[#0B0D12] border border-slate-800 rounded-lg"
                />
              </div>
              <SliderRow
                label="Chunk cache limit"
                value={config.storage.maxCacheMb}
                min={64}
                max={1024}
                step={64}
                unit=" MB"
                onChange={(v) =>
                  onUpdateConfig({ storage: { ...config.storage, maxCacheMb: v } })
                }
              />
              <ToggleRow
                label="Clean up temporary files"
                description="Remove intermediate export buffers after successful MP4 creation."
                checked={config.storage.cleanupTempFiles}
                onChange={(v) =>
                  onUpdateConfig({ storage: { ...config.storage, cleanupTempFiles: v } })
                }
              />
            </>
          )}

          {category === 'performance' && (
            <>
              <ToggleRow
                label="Low-RAM mode"
                description="Recommended for low-memory laptops and mobile Java launchers."
                checked={config.performance.lowRamMode}
                onChange={(v) =>
                  onUpdateConfig({ performance: { ...config.performance, lowRamMode: v } })
                }
              />
              <SliderRow
                label="Async disk writer threads"
                value={config.performance.asyncWriterThreads}
                min={1}
                max={4}
                onChange={(v) =>
                  onUpdateConfig({
                    performance: { ...config.performance, asyncWriterThreads: v },
                  })
                }
              />
              <SliderRow
                label="Bounded ring buffer"
                value={config.performance.ringBufferMb}
                min={8}
                max={128}
                step={8}
                unit=" MB"
                onChange={(v) =>
                  onUpdateConfig({ performance: { ...config.performance, ringBufferMb: v } })
                }
              />
            </>
          )}

          {category === 'advanced' && (
            <>
              <div className="py-4 border-b border-slate-800/70">
                <label className="text-sm font-medium text-white block mb-1.5">
                  FFmpeg executable path
                </label>
                <input
                  type="text"
                  value={config.advanced.ffmpegPath}
                  onChange={(e) =>
                    onUpdateConfig({ advanced: { ...config.advanced, ffmpegPath: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-xs font-mono text-slate-200 bg-[#0B0D12] border border-slate-800 rounded-lg"
                />
              </div>
              <ToggleRow
                label="Log packet drops"
                description="Write warnings to latest.log when bounded writer queue drops frames."
                checked={config.advanced.logPacketDrops}
                onChange={(v) =>
                  onUpdateConfig({ advanced: { ...config.advanced, logPacketDrops: v } })
                }
              />
              <ToggleRow
                label="Debug overlay by default"
                description="Start replay sessions with F3-style coordinate readout enabled."
                checked={config.advanced.debugOverlayByDefault}
                onChange={(v) =>
                  onUpdateConfig({
                    advanced: { ...config.advanced, debugOverlayByDefault: v },
                  })
                }
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
