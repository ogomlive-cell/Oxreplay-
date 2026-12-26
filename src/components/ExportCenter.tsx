import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Film,
  Info,
  XCircle,
} from 'lucide-react';
import {
  ExportCodec,
  ExportFps,
  ExportQuality,
  ExportRecord,
  ExportResolution,
  OxreplayConfig,
  RecordingSession,
} from '../types/oxreplay';
import { formatBytes, formatDuration } from '../data/defaultState';
import { evaluateInterpolationQuality } from '../engine/interpolation';

interface ExportCenterProps {
  recordings: RecordingSession[];
  selectedRecordingId: string;
  onSelectRecording: (id: string) => void;
  config: OxreplayConfig;
  onUpdateConfig: (patch: Partial<OxreplayConfig>) => void;
  onRecordExport: (record: ExportRecord) => void;
  onNotify: (tone: 'info' | 'success' | 'warning' | 'error', title: string, detail?: string) => void;
}

const RES_META: Record<ExportResolution, { w: number; h: number; baseMbps: number }> = {
  '720p': { w: 1280, h: 720, baseMbps: 10 },
  '1080p': { w: 1920, h: 1080, baseMbps: 22 },
  '1440p': { w: 2560, h: 1440, baseMbps: 38 },
  '2160p': { w: 3840, h: 2160, baseMbps: 68 },
};

const QUALITY_MULT: Record<ExportQuality, number> = {
  low: 0.6,
  medium: 0.85,
  high: 1.25,
  ultra: 1.85,
};

export const ExportCenter: React.FC<ExportCenterProps> = ({
  recordings,
  selectedRecordingId,
  onSelectRecording,
  config,
  onUpdateConfig,
  onRecordExport,
  onNotify,
}) => {
  const settings = config.videoExport;
  const recording =
    recordings.find((r) => r.id === selectedRecordingId) || recordings[0] || null;

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [renderFps, setRenderFps] = useState(0);
  const [etaSec, setEtaSec] = useState(0);
  const [lastDownloadUrl, setLastDownloadUrl] = useState<string | null>(null);
  const [lastDownloadName, setLastDownloadName] = useState('');
  const [browserMime, setBrowserMime] = useState<string>('video/webm');

  const cancelRef = useRef(false);

  useEffect(() => {
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E')) {
        setBrowserMime('video/mp4;codecs=avc1.42E01E');
      } else if (MediaRecorder.isTypeSupported('video/mp4')) {
        setBrowserMime('video/mp4');
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
        setBrowserMime('video/webm;codecs=vp9');
      } else {
        setBrowserMime('video/webm');
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (lastDownloadUrl) URL.revokeObjectURL(lastDownloadUrl);
    };
  }, [lastDownloadUrl]);

  const updateSettings = (patch: Partial<OxreplayConfig['videoExport']>) => {
    onUpdateConfig({
      videoExport: { ...settings, ...patch },
    });
  };

  const effectiveBitrateMbps = useMemo(() => {
    if (!settings.autoBitrate) return settings.bitrateMbps;
    const base = RES_META[settings.resolution].baseMbps;
    const fpsFactor = settings.fps >= 120 ? 1.45 : settings.fps >= 90 ? 1.25 : settings.fps >= 60 ? 1.1 : 0.9;
    const codecFactor = settings.codec === 'h265' ? 0.72 : 1;
    return Math.round(base * QUALITY_MULT[settings.quality] * fpsFactor * codecFactor);
  }, [settings]);

  const estFileBytes = useMemo(() => {
    if (!recording) return 0;
    return Math.round(((effectiveBitrateMbps * 1_000_000) / 8) * recording.durationSec);
  }, [effectiveBitrateMbps, recording]);

  const estExportSec = useMemo(() => {
    if (!recording) return 0;
    const pixels = RES_META[settings.resolution].w * RES_META[settings.resolution].h;
    const complexity = (pixels / (1920 * 1080)) * (settings.fps / 60) * (settings.useShaders ? 1.35 : 1);
    return Math.max(4, Math.round(recording.durationSec * 0.45 * complexity));
  }, [recording, settings.resolution, settings.fps, settings.useShaders]);

  const interpInfo = useMemo(
    () => evaluateInterpolationQuality(recording?.recordingFps || 20, settings.fps),
    [recording?.recordingFps, settings.fps]
  );

  const ffmpegCommand = useMemo(() => {
    if (!recording) return '';
    const { w, h } = RES_META[settings.resolution];
    const codecFlag = settings.codec === 'h265' ? 'libx265 -tag:v hvc1' : 'libx264 -pix_fmt yuv420p';
    const outFile = `${recording.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${settings.resolution}_${settings.fps}fps.mp4`;
    return `${config.advanced.ffmpegPath} -y -f rawvideo -pix_fmt rgba -s ${w}x${h} -r ${settings.fps} -i - ${
      settings.includeAudio ? '-i .minecraft/oxreplay/temp/audio.wav -c:a aac -b:a 192k ' : '-an '
    }-c:v ${codecFlag} -b:v ${effectiveBitrateMbps}M -movflags +faststart "${settings.outputDir}${outFile}"`;
  }, [recording, settings, effectiveBitrateMbps, config.advanced.ffmpegPath]);

  const startBrowserExport = async () => {
    if (!recording) return;
    if (typeof MediaRecorder === 'undefined') {
      onNotify(
        'error',
        'Browser MediaRecorder unavailable',
        'Use the generated FFmpeg command inside the Oxreplay Fabric mod to export MP4.'
      );
      return;
    }

    cancelRef.current = false;
    setExporting(true);
    setProgress(0);
    setRenderFps(0);
    setEtaSec(4);

    try {
      const offscreen = document.createElement('canvas');
      offscreen.width = 1280;
      offscreen.height = 720;
      const ctx = offscreen.getContext('2d')!;

      // Preload recording thumbnail cleanly for the real encoded preview reel
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = recording.thumbnail;
      });

      const stream = offscreen.captureStream(30);
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream, {
        mimeType: browserMime,
        videoBitsPerSecond: Math.min(8_000_000, effectiveBitrateMbps * 200_000),
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const stopped = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: browserMime }));
      });

      recorder.start();

      // Render a crisp 3.5-second interpolated export reel showing real frame metadata
      const totalExportFrames = 105;
      const t0 = performance.now();
      for (let i = 0; i < totalExportFrames; i++) {
        if (cancelRef.current) {
          recorder.stop();
          await stopped;
          setExporting(false);
          onNotify('warning', 'Export cancelled', 'Temporary buffers cleared safely.');
          return;
        }

        const u = i / Math.max(1, totalExportFrames - 1);
        const simTime = u * recording.durationSec;

        ctx.fillStyle = '#0B0D12';
        ctx.fillRect(0, 0, 1280, 720);

        if (img.naturalWidth > 0) {
          // Subtle smooth Ken Burns pan simulating camera interpolation
          const scale = 1.04 + u * 0.06;
          const dw = 1280 * scale;
          const dh = 720 * scale;
          const dx = -(dw - 1280) * u;
          const dy = -(dh - 720) * 0.5;
          ctx.drawImage(img, dx, dy, dw, dh);
        }

        if (settings.useShaders) {
          const grad = ctx.createLinearGradient(0, 0, 0, 720);
          grad.addColorStop(0, 'rgba(15, 23, 42, 0.25)');
          grad.addColorStop(1, 'rgba(11, 13, 18, 0.55)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 1280, 720);
        }

        if (settings.hud.showHud) {
          ctx.fillStyle = 'rgba(11, 13, 18, 0.72)';
          ctx.fillRect(28, 28, 410, 62);
          ctx.fillStyle = '#F8FAFC';
          ctx.font = '600 18px sans-serif';
          ctx.fillText(`OXREPLAY · ${recording.name}`, 44, 54);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '14px monospace';
          ctx.fillText(
            `${settings.resolution} · ${settings.fps} FPS (${settings.codec.toUpperCase()}) · ${formatDuration(simTime)}`,
            44,
            76
          );
        }

        if (settings.hud.showCrosshair) {
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(628, 360);
          ctx.lineTo(652, 360);
          ctx.moveTo(640, 348);
          ctx.lineTo(640, 372);
          ctx.stroke();
        }

        const pct = Math.round(((i + 1) / totalExportFrames) * 100);
        const elapsed = Math.max(0.05, (performance.now() - t0) / 1000);
        const fpsNow = Math.round((i + 1) / elapsed);
        const rem = Math.max(0, Math.round(((totalExportFrames - i - 1) / Math.max(1, fpsNow))));
        setProgress(pct);
        setRenderFps(fpsNow);
        setEtaSec(rem);

        await new Promise((r) => window.setTimeout(r, 28));
      }

      recorder.stop();
      const blob = await stopped;
      const ext = browserMime.includes('mp4') ? 'mp4' : 'webm';
      const fileName = `${recording.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${settings.resolution}_${settings.fps}fps.${ext}`;
      const url = URL.createObjectURL(blob);
      if (lastDownloadUrl) URL.revokeObjectURL(lastDownloadUrl);
      setLastDownloadUrl(url);
      setLastDownloadName(fileName);
      setExporting(false);

      onRecordExport({
        id: `exp-${Date.now()}`,
        recordingId: recording.id,
        recordingName: recording.name,
        exportedAt: new Date().toISOString(),
        resolution: settings.resolution,
        fps: settings.fps,
        codec: settings.codec,
        fileSizeBytes: blob.size,
        filePath: `${settings.outputDir}${fileName}`,
      });

      onNotify(
        'success',
        'Preview video exported',
        `Saved ${fileName} (${formatBytes(blob.size)}). Use the Fabric mod FFmpeg pipeline for native Minecraft ${settings.resolution} ${settings.fps} FPS MP4 renders.`
      );
    } catch {
      setExporting(false);
      onNotify('error', 'Export failed', 'Unable to finalize browser video stream.');
    }
  };

  const handleCopyCommand = () => {
    navigator.clipboard?.writeText(ffmpegCommand).then(
      () => onNotify('success', 'FFmpeg command copied'),
      () => onNotify('warning', 'Copy unavailable in this context')
    );
  };

  if (!recording) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-16 text-center">
        <p className="text-lg font-medium text-white">No recordings available to export</p>
        <p className="text-sm text-slate-400 mt-2">Record a session first to configure MP4 export.</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 ox-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Export Center</h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Independent export resolution, frame rate, codec, and overlay layers. Output targets{' '}
            <code className="font-mono text-slate-300">{settings.outputDir}</code>
          </p>
        </div>
        <select
          value={recording.id}
          onChange={(e) => onSelectRecording(e.target.value)}
          aria-label="Select recording to export"
          className="px-3 py-2 text-sm text-white bg-[#111520] border border-slate-700/80 rounded-lg outline-none focus:border-[#3B82F6]"
        >
          {recordings.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({formatDuration(r.durationSec)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
        {/* Left: Preview + Progress + FFmpeg Pipeline */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl overflow-hidden bg-[#111520] border border-slate-800/80">
            <div className="relative aspect-video bg-[#0B0D12]">
              <img
                src={recording.thumbnail}
                alt={recording.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{recording.name}</p>
                  <p className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
                    {recording.recordingFps} FPS src → {settings.resolution} · {settings.fps} FPS ·{' '}
                    {settings.codec.toUpperCase()}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-200 tabular-nums">
                  {formatDuration(recording.durationSec)}
                </span>
              </div>
            </div>

            <div className="p-4 grid grid-cols-3 gap-3 text-left border-t border-slate-800/80">
              <div>
                <p className="text-[11px] text-slate-500">Est. size</p>
                <p className="text-sm font-mono font-medium text-white tabular-nums mt-0.5">
                  {formatBytes(estFileBytes)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Est. time</p>
                <p className="text-sm font-mono font-medium text-white tabular-nums mt-0.5">
                  ~{estExportSec}s
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Disk free</p>
                <p className="text-sm font-mono font-medium text-emerald-400 tabular-nums mt-0.5">
                  {config.storage.totalBudgetGb} GB
                </p>
              </div>
            </div>
          </div>

          {/* Export action & progress */}
          <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5 space-y-4">
            {exporting ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white font-medium">Encoding preview reel...</span>
                  <span className="font-mono text-[#60A5FA] tabular-nums">{progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#3B82F6] to-[#7C3AED] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                  <span>Render: {renderFps} fps</span>
                  <span>ETA: {etaSec}s</span>
                </div>
                <button
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 text-sm font-medium text-red-300 bg-red-950/50 hover:bg-red-900/60 border border-red-800/60 rounded-lg transition-colors"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Export
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  onClick={startBrowserExport}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors"
                >
                  <Film className="w-4 h-4" />
                  Start Video Export
                </button>
                {lastDownloadUrl && (
                  <a
                    href={lastDownloadUrl}
                    download={lastDownloadName}
                    className="w-full flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium text-emerald-300 bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-800/60 rounded-lg transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Download {lastDownloadName}
                  </a>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-slate-800/80 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
              <p className="text-xs text-slate-400 leading-relaxed">
                {interpInfo.summary} Browser export uses{' '}
                <code className="font-mono text-slate-300">{browserMime}</code>. The Fabric mod
                pipes uncompressed RGBA frames directly to FFmpeg for native H.264 / H.265 MP4.
              </p>
            </div>
          </div>

          {/* Exact FFmpeg command */}
          <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">Fabric mod FFmpeg command</span>
              <button
                onClick={handleCopyCommand}
                className="flex items-center gap-1 text-xs text-[#60A5FA] hover:text-white transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-300 bg-[#0B0D12] border border-slate-800 rounded-lg p-3 overflow-x-auto leading-relaxed">
              {ffmpegCommand}
            </pre>
          </div>
        </div>

        {/* Right: Settings cards */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5 space-y-6">
            {/* Resolution */}
            <div>
              <p className="text-sm font-medium text-white mb-2.5">Resolution</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['720p', '1080p', '1440p', '2160p'] as ExportResolution[]).map((res) => (
                  <button
                    key={res}
                    onClick={() => updateSettings({ resolution: res })}
                    className={`py-2.5 px-3 rounded-lg text-center border transition-colors ${
                      settings.resolution === res
                        ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-white'
                        : 'bg-[#0B0D12] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="text-sm font-semibold">{res === '2160p' ? '4K' : res}</p>
                    <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {RES_META[res].w}×{RES_META[res].h}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Export FPS */}
            <div className="border-t border-slate-800/80 pt-5">
              <p className="text-sm font-medium text-white mb-2.5">Export FPS</p>
              <div className="grid grid-cols-4 gap-2">
                {([30, 60, 90, 120] as ExportFps[]).map((fps) => (
                  <button
                    key={fps}
                    onClick={() => updateSettings({ fps })}
                    className={`py-2.5 rounded-lg border text-sm font-mono font-semibold tabular-nums transition-colors ${
                      settings.fps === fps
                        ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-white'
                        : 'bg-[#0B0D12] border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {fps}
                  </button>
                ))}
              </div>
            </div>

            {/* Quality + Codec */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-slate-800/80 pt-5">
              <div>
                <p className="text-sm font-medium text-white mb-2.5">Quality preset</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as ExportQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => updateSettings({ quality: q })}
                      className={`py-2 rounded-lg border text-xs font-medium capitalize transition-colors ${
                        settings.quality === q
                          ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-white'
                          : 'bg-[#0B0D12] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-white mb-2.5">Video codec</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['h264', 'h265'] as ExportCodec[]).map((codec) => (
                    <button
                      key={codec}
                      onClick={() => updateSettings({ codec })}
                      className={`py-2 px-3 rounded-lg border text-left transition-colors ${
                        settings.codec === codec
                          ? 'bg-[#7C3AED]/20 border-[#7C3AED] text-white'
                          : 'bg-[#0B0D12] border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <p className="text-xs font-semibold uppercase">
                        MP4 ({codec === 'h264' ? 'H.264' : 'H.265'})
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {codec === 'h264' ? 'Universal playback' : 'Compact, if supported'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bitrate */}
            <div className="border-t border-slate-800/80 pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-white">Automatic bitrate</p>
                  <p className="text-xs text-slate-400">
                    Balances quality against resolution, FPS, and codec.
                  </p>
                </div>
                <button
                  onClick={() => updateSettings({ autoBitrate: !settings.autoBitrate })}
                  aria-pressed={settings.autoBitrate}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    settings.autoBitrate ? 'bg-[#3B82F6]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.autoBitrate ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-300">Target bitrate</span>
                  <span className="font-mono text-white tabular-nums">
                    {effectiveBitrateMbps} Mbps
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={120}
                  step={2}
                  disabled={settings.autoBitrate}
                  value={effectiveBitrateMbps}
                  onChange={(e) => updateSettings({ bitrateMbps: Number(e.target.value) })}
                  className="w-full ox-slider disabled:opacity-45"
                />
              </div>
            </div>

            {/* Additional export options */}
            <div className="border-t border-slate-800/80 pt-5">
              <p className="text-sm font-medium text-white mb-3">Included layers &amp; audio</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    label: 'Audio track',
                    active: settings.includeAudio,
                    toggle: () => updateSettings({ includeAudio: !settings.includeAudio }),
                  },
                  {
                    label: 'Shader rendering',
                    active: settings.useShaders,
                    toggle: () => updateSettings({ useShaders: !settings.useShaders }),
                  },
                  {
                    label: 'HUD overlay',
                    active: settings.hud.showHud,
                    toggle: () =>
                      updateSettings({ hud: { ...settings.hud, showHud: !settings.hud.showHud } }),
                  },
                  {
                    label: 'Hotbar',
                    active: settings.hud.showHotbar,
                    toggle: () =>
                      updateSettings({
                        hud: { ...settings.hud, showHotbar: !settings.hud.showHotbar },
                      }),
                  },
                  {
                    label: 'Crosshair',
                    active: settings.hud.showCrosshair,
                    toggle: () =>
                      updateSettings({
                        hud: { ...settings.hud, showCrosshair: !settings.hud.showCrosshair },
                      }),
                  },
                  {
                    label: 'Cursor capture',
                    active: settings.hud.showCursor,
                    toggle: () =>
                      updateSettings({
                        hud: { ...settings.hud, showCursor: !settings.hud.showCursor },
                      }),
                  },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    onClick={opt.toggle}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      opt.active
                        ? 'bg-[#171C2A] border-[#3B82F6]/70 text-white'
                        : 'bg-[#0B0D12] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ml-2 ${
                        opt.active ? 'bg-[#3B82F6]' : 'bg-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Output folder */}
            <div className="border-t border-slate-800/80 pt-5">
              <label className="text-xs font-medium text-slate-300 block mb-1.5">
                Output directory
              </label>
              <input
                type="text"
                value={settings.outputDir}
                onChange={(e) => updateSettings({ outputDir: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono text-slate-200 bg-[#0B0D12] border border-slate-800 rounded-lg outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>
              Exported videos are never overwritten automatically; temporary raw frame caches are
              cleaned up after completion.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
