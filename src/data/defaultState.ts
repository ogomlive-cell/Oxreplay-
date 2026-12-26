import {
  BiomePreset,
  ChunkCoord,
  ExportRecord,
  FrameSample,
  OxreplayConfig,
  RecordingSession,
  WorldEvent,
} from '../types/oxreplay';

export const HERO_IMAGE = '/src/assets/images/oxreplay_hero_vista_1798318487452.jpg';
export const THUMB_ALPINE = '/src/assets/images/thumb_alpine_citadel_1798318487968.jpg';
export const THUMB_HARBOR = '/src/assets/images/thumb_harbor_dusk_1798318488133.jpg';
export const THUMB_CANYON = '/src/assets/images/thumb_canyon_bridge_1798318487318.jpg';

export const STORAGE_KEYS = {
  config: 'oxreplay_config_v1',
  recordings: 'oxreplay_recordings_v1',
  exports: 'oxreplay_exports_v1',
};

export const DEFAULT_CONFIG: OxreplayConfig = {
  general: {
    minecraftVersion: '1.21.5',
    autoRecoverInterrupted: true,
    confirmBeforeDelete: true,
    reducedUiAnimations: false,
    language: 'English (US)',
  },
  recording: {
    targetFps: 20,
    qualityPreset: 'high',
    autoStartOnWorldJoin: false,
    recordEntities: true,
    recordBlockEntities: true,
    recordLightingUpdates: true,
    captureHudLayers: true,
    captureCursor: true,
  },
  farRecording: {
    enabled: true,
    sendDistance: 32,
    loadDistance: 2,
    serverViewDistanceCap: 10,
    compressionLevel: 'balanced',
    storeIncrementalDeltas: true,
  },
  replay: {
    renderDistance: 12,
    defaultSpeed: 1,
    interpolationMode: 'catmull-rom',
    streamFromDisk: true,
    showUnavailableChunkBounds: true,
  },
  camera: {
    defaultPerspective: 'third-person',
    speed: 1.0,
    fov: 75,
    smoothMovement: true,
    sensitivity: 1.0,
  },
  rendering: {
    shadows: true,
    fogDensity: 0.011,
    entityInterpolation: true,
    maxChunkUploadsPerFrame: 6,
  },
  shaders: {
    enabledInReplay: true,
    enabledInExport: true,
    pipelinePreference: 'auto-iris',
    preset: 'golden-hour',
    exposure: 1.12,
  },
  videoExport: {
    resolution: '1080p',
    fps: 120,
    quality: 'high',
    codec: 'h264',
    autoBitrate: true,
    bitrateMbps: 28,
    includeAudio: true,
    useShaders: true,
    outputDir: '.minecraft/oxreplay/exports/',
    hud: {
      showHud: true,
      showHotbar: true,
      showCrosshair: false,
      showCursor: false,
      showHand: true,
      showPlayerArm: true,
      showDebug: false,
    },
  },
  storage: {
    recordingsDir: '.minecraft/oxreplay/recordings/',
    exportsDir: '.minecraft/oxreplay/exports/',
    totalBudgetGb: 64,
    cleanupTempFiles: true,
    maxCacheMb: 256,
  },
  performance: {
    asyncWriterThreads: 2,
    ringBufferMb: 32,
    lowRamMode: true,
    gcFriendlyPooling: true,
  },
  advanced: {
    binaryFormatVersion: 1,
    debugOverlayByDefault: false,
    logPacketDrops: true,
    ffmpegPath: 'ffmpeg',
  },
};

function generateCircularChunks(radius: number, skipOuterWedge = false): ChunkCoord[] {
  const list: ChunkCoord[] = [];
  for (let cx = -radius; cx <= radius; cx++) {
    for (let cz = -radius; cz <= radius; cz++) {
      const dist = Math.hypot(cx, cz);
      if (dist <= radius + 0.35) {
        if (skipOuterWedge && dist > radius - 1.5 && cx > 2 && cz < -2) {
          continue;
        }
        list.push({ cx, cz });
      }
    }
  }
  return list;
}

function generateOrbitFrames(
  durationSec: number,
  fps: number,
  radius: number,
  baseY: number,
  biome: BiomePreset
): FrameSample[] {
  const frames: FrameSample[] = [];
  const totalSamples = Math.max(12, Math.round(durationSec * Math.min(fps, 20)));
  for (let i = 0; i <= totalSamples; i++) {
    const t = (i / totalSamples) * durationSec;
    const progress = i / totalSamples;
    const angle = progress * Math.PI * 1.45 - 0.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = baseY + Math.sin(progress * Math.PI * 3) * 1.8 + (biome === 'alpine' ? 2.4 : 0);
    const lookX = Math.cos(angle + 0.35) * (radius * 0.25);
    const lookZ = Math.sin(angle + 0.35) * (radius * 0.25);
    const yaw = Math.atan2(lookX - x, lookZ - z);
    const pitch = -0.14 + Math.sin(progress * Math.PI * 2) * 0.08;
    const timeOfDay =
      biome === 'harbor'
        ? 13200 + progress * 400
        : biome === 'canyon'
          ? 11400 + progress * 600
          : 500 + progress * 1200;

    frames.push({
      t: Number(t.toFixed(3)),
      x: Number(x.toFixed(3)),
      y: Number(y.toFixed(3)),
      z: Number(z.toFixed(3)),
      yaw: Number(yaw.toFixed(4)),
      pitch: Number(pitch.toFixed(4)),
      timeOfDay: Math.round(timeOfDay),
      slot: Math.floor(progress * 5) % 9,
    });
  }
  return frames;
}

function buildSampleEvents(durationSec: number, biome: BiomePreset): WorldEvent[] {
  return [
    {
      t: 0.2,
      type: 'chunk_load',
      label: `Initial ring captured (${biome} region)`,
      cx: 0,
      cz: 0,
    },
    {
      t: Math.min(4.2, durationSec * 0.22),
      type: 'block_place',
      label: 'Placed stone_bricks at (12, 18, -4)',
      cx: 0,
      cz: -1,
    },
    {
      t: Math.min(9.5, durationSec * 0.48),
      type: 'chunk_unload',
      label: 'Client evicted distant chunk (8, -5) — retained in archive',
      cx: 8,
      cz: -5,
    },
    {
      t: Math.min(14.1, durationSec * 0.72),
      type: 'block_break',
      label: 'Cleared oak_leaves at (-6, 14, 9)',
      cx: -1,
      cz: 0,
    },
    {
      t: Math.min(18.0, durationSec * 0.88),
      type: 'weather_change',
      label: 'Sky state updated to clear atmospheric dusk',
      cx: 0,
      cz: 0,
    },
  ];
}

export function createSeedRecordings(): RecordingSession[] {
  const alpineCaptured = generateCircularChunks(6, true);
  const harborCaptured = generateCircularChunks(5, false);
  const canyonCaptured = generateCircularChunks(7, true);

  const serverRadiusCap = 10;
  const fullGridCount = (serverRadiusCap * 2 + 1) * (serverRadiusCap * 2 + 1);

  return [
    {
      id: 'rec-alpine-01',
      name: 'Alpine Citadel Flyover',
      createdAt: '2026-12-24T18:42:00.000Z',
      durationSec: 24,
      recordingFps: 20,
      resolution: '1080p',
      fileSizeBytes: 18_420_000,
      sendDistance: 32,
      loadDistance: 2,
      serverViewDistance: 10,
      capturedChunkCount: alpineCaptured.length,
      missingChunkCount: Math.max(0, fullGridCount - alpineCaptured.length),
      biome: 'alpine',
      thumbnail: THUMB_ALPINE,
      filePath: '.minecraft/oxreplay/recordings/alpine_citadel_flyover.oxr',
      formatVersion: 'OXR-1.0',
      recovered: false,
      frames: generateOrbitFrames(24, 20, 26, 13, 'alpine'),
      capturedChunks: alpineCaptured,
      previouslyCapturedChunks: [
        { cx: -7, cz: -2 },
        { cx: -7, cz: -1 },
        { cx: -6, cz: -4 },
        { cx: 5, cz: -5 },
        { cx: 6, cz: -4 },
      ],
      events: buildSampleEvents(24, 'alpine'),
    },
    {
      id: 'rec-harbor-02',
      name: 'Blue Hour Harbor Tour',
      createdAt: '2026-12-22T21:15:00.000Z',
      durationSec: 20,
      recordingFps: 20,
      resolution: '1440p',
      fileSizeBytes: 14_780_000,
      sendDistance: 24,
      loadDistance: 3,
      serverViewDistance: 8,
      capturedChunkCount: harborCaptured.length,
      missingChunkCount: Math.max(0, 17 * 17 - harborCaptured.length),
      biome: 'harbor',
      thumbnail: THUMB_HARBOR,
      filePath: '.minecraft/oxreplay/recordings/blue_hour_harbor_tour.oxr',
      formatVersion: 'OXR-1.0',
      recovered: false,
      frames: generateOrbitFrames(20, 20, 22, 9, 'harbor'),
      capturedChunks: harborCaptured,
      previouslyCapturedChunks: [
        { cx: 5, cz: 3 },
        { cx: -6, cz: 1 },
        { cx: 4, cz: -5 },
      ],
      events: buildSampleEvents(20, 'harbor'),
    },
    {
      id: 'rec-canyon-03',
      name: 'Redrock Viaduct Run',
      createdAt: '2026-12-19T14:08:00.000Z',
      durationSec: 18,
      recordingFps: 20,
      resolution: '2160p',
      fileSizeBytes: 22_950_000,
      sendDistance: 32,
      loadDistance: 2,
      serverViewDistance: 12,
      capturedChunkCount: canyonCaptured.length,
      missingChunkCount: Math.max(0, 25 * 25 - canyonCaptured.length),
      biome: 'canyon',
      thumbnail: THUMB_CANYON,
      filePath: '.minecraft/oxreplay/recordings/redrock_viaduct_run.oxr',
      formatVersion: 'OXR-1.0',
      recovered: true,
      frames: generateOrbitFrames(18, 20, 30, 12, 'canyon'),
      capturedChunks: canyonCaptured,
      previouslyCapturedChunks: [
        { cx: -8, cz: 0 },
        { cx: 7, cz: -3 },
        { cx: 8, cz: 2 },
        { cx: 0, cz: -8 },
      ],
      events: buildSampleEvents(18, 'canyon'),
    },
  ];
}

export const INITIAL_EXPORTS: ExportRecord[] = [
  {
    id: 'exp-01',
    recordingId: 'rec-alpine-01',
    recordingName: 'Alpine Citadel Flyover',
    exportedAt: '2026-12-25T10:20:00.000Z',
    resolution: '1080p',
    fps: 120,
    codec: 'h264',
    fileSizeBytes: 94_200_000,
    filePath: '.minecraft/oxreplay/exports/alpine_citadel_1080p_120fps.mp4',
  },
];

export function loadConfig(): OxreplayConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.config);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OxreplayConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      general: { ...DEFAULT_CONFIG.general, ...parsed.general },
      recording: { ...DEFAULT_CONFIG.recording, ...parsed.recording },
      farRecording: { ...DEFAULT_CONFIG.farRecording, ...parsed.farRecording },
      replay: { ...DEFAULT_CONFIG.replay, ...parsed.replay },
      camera: { ...DEFAULT_CONFIG.camera, ...parsed.camera },
      rendering: { ...DEFAULT_CONFIG.rendering, ...parsed.rendering },
      shaders: { ...DEFAULT_CONFIG.shaders, ...parsed.shaders },
      videoExport: {
        ...DEFAULT_CONFIG.videoExport,
        ...parsed.videoExport,
        hud: { ...DEFAULT_CONFIG.videoExport.hud, ...parsed.videoExport?.hud },
      },
      storage: { ...DEFAULT_CONFIG.storage, ...parsed.storage },
      performance: { ...DEFAULT_CONFIG.performance, ...parsed.performance },
      advanced: { ...DEFAULT_CONFIG.advanced, ...parsed.advanced },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: OxreplayConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecordings(): RecordingSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.recordings);
    if (!raw) return createSeedRecordings();
    const parsed = JSON.parse(raw) as RecordingSession[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createSeedRecordings();
    return parsed;
  } catch {
    return createSeedRecordings();
  }
}

export function saveRecordings(recordings: RecordingSession[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.recordings, JSON.stringify(recordings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadExports(): ExportRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.exports);
    if (!raw) return INITIAL_EXPORTS;
    const parsed = JSON.parse(raw) as ExportRecord[];
    return Array.isArray(parsed) ? parsed : INITIAL_EXPORTS;
  } catch {
    return INITIAL_EXPORTS;
  }
}

export function saveExports(exportsList: ExportRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.exports, JSON.stringify(exportsList));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins % 60).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
