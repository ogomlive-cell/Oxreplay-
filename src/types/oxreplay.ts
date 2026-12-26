export type ViewRoute =
  | 'dashboard'
  | 'record'
  | 'far-recording'
  | 'replay'
  | 'export'
  | 'library'
  | 'settings'
  | 'mod-source';

export type CameraPerspective =
  | 'first-person'
  | 'third-person'
  | 'front-view'
  | 'free'
  | 'spectator';

export type ExportResolution = '720p' | '1080p' | '1440p' | '2160p';
export type ExportFps = 30 | 60 | 90 | 120;
export type ExportQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ExportCodec = 'h264' | 'h265';

export type BiomePreset = 'alpine' | 'harbor' | 'canyon';

export type ChunkState = 'loaded' | 'captured' | 'previously-captured' | 'unavailable';

export interface HudVisibility {
  showHud: boolean;
  showHotbar: boolean;
  showCrosshair: boolean;
  showCursor: boolean;
  showHand: boolean;
  showPlayerArm: boolean;
  showDebug: boolean;
}

export interface FrameSample {
  t: number; // seconds since start
  x: number;
  y: number;
  z: number;
  yaw: number; // radians
  pitch: number; // radians
  timeOfDay: number; // 0..24000 ticks
  slot: number; // selected hotbar slot 0..8
}

export interface ChunkCoord {
  cx: number;
  cz: number;
}

export interface WorldEvent {
  t: number;
  type: 'block_place' | 'block_break' | 'chunk_load' | 'chunk_unload' | 'weather_change';
  label: string;
  cx: number;
  cz: number;
}

export interface RecordingSession {
  id: string;
  name: string;
  createdAt: string; // ISO
  durationSec: number;
  recordingFps: number;
  resolution: ExportResolution;
  fileSizeBytes: number;
  sendDistance: number;
  loadDistance: number;
  serverViewDistance: number;
  capturedChunkCount: number;
  missingChunkCount: number;
  biome: BiomePreset;
  thumbnail: string;
  filePath: string;
  formatVersion: string;
  recovered: boolean;
  frames: FrameSample[];
  capturedChunks: ChunkCoord[];
  previouslyCapturedChunks: ChunkCoord[];
  events: WorldEvent[];
}

export interface ExportSettings {
  resolution: ExportResolution;
  fps: ExportFps;
  quality: ExportQuality;
  codec: ExportCodec;
  autoBitrate: boolean;
  bitrateMbps: number;
  includeAudio: boolean;
  useShaders: boolean;
  outputDir: string;
  hud: HudVisibility;
}

export interface ExportRecord {
  id: string;
  recordingId: string;
  recordingName: string;
  exportedAt: string;
  resolution: ExportResolution;
  fps: ExportFps;
  codec: ExportCodec;
  fileSizeBytes: number;
  filePath: string;
}

export interface OxreplayConfig {
  general: {
    minecraftVersion: string;
    autoRecoverInterrupted: boolean;
    confirmBeforeDelete: boolean;
    reducedUiAnimations: boolean;
    language: string;
  };
  recording: {
    targetFps: number;
    qualityPreset: ExportQuality;
    autoStartOnWorldJoin: boolean;
    recordEntities: boolean;
    recordBlockEntities: boolean;
    recordLightingUpdates: boolean;
    captureHudLayers: boolean;
    captureCursor: boolean;
  };
  farRecording: {
    enabled: boolean;
    sendDistance: number; // 2..32
    loadDistance: number; // 2..32
    serverViewDistanceCap: number; // simulated server limit in web visualizer
    compressionLevel: 'fast' | 'balanced' | 'compact';
    storeIncrementalDeltas: boolean;
  };
  replay: {
    renderDistance: number; // 2..32
    defaultSpeed: number;
    interpolationMode: 'linear' | 'hermite' | 'catmull-rom';
    streamFromDisk: boolean;
    showUnavailableChunkBounds: boolean;
  };
  camera: {
    defaultPerspective: CameraPerspective;
    speed: number;
    fov: number;
    smoothMovement: boolean;
    sensitivity: number;
  };
  rendering: {
    shadows: boolean;
    fogDensity: number;
    entityInterpolation: boolean;
    maxChunkUploadsPerFrame: number;
  };
  shaders: {
    enabledInReplay: boolean;
    enabledInExport: boolean;
    pipelinePreference: 'auto-iris' | 'built-in-atmosphere' | 'disabled';
    preset: 'golden-hour' | 'blue-hour' | 'crisp-daylight';
    exposure: number;
  };
  videoExport: ExportSettings;
  storage: {
    recordingsDir: string;
    exportsDir: string;
    totalBudgetGb: number;
    cleanupTempFiles: boolean;
    maxCacheMb: number;
  };
  performance: {
    asyncWriterThreads: number;
    ringBufferMb: number;
    lowRamMode: boolean;
    gcFriendlyPooling: boolean;
  };
  advanced: {
    binaryFormatVersion: number;
    debugOverlayByDefault: boolean;
    logPacketDrops: boolean;
    ffmpegPath: string;
  };
}

export interface ModFile {
  path: string;
  language: 'java' | 'gradle' | 'json' | 'properties' | 'md' | 'txt';
  category: 'Core' | 'Recording' | 'Replay' | 'Rendering' | 'Export' | 'Mixins' | 'Gradle' | 'Docs';
  content: string;
}

export interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
}
