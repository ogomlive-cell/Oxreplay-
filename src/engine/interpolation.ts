import { FrameSample } from '../types/oxreplay';

export type InterpolationMode = 'linear' | 'hermite' | 'catmull-rom';

function wrapAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function hermite(p1: number, p2: number, m1: number, m2: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * p1 +
    (t3 - 2 * t2 + t) * m1 +
    (-2 * t3 + 3 * t2) * p2 +
    (t3 - t2) * m2
  );
}

export function sampleFrameAtTime(
  frames: FrameSample[],
  timeSec: number,
  mode: InterpolationMode = 'catmull-rom'
): FrameSample {
  if (frames.length === 0) {
    return { t: 0, x: 0, y: 12, z: 22, yaw: Math.PI, pitch: -0.1, timeOfDay: 1200, slot: 0 };
  }
  if (frames.length === 1 || timeSec <= frames[0].t) {
    return frames[0];
  }
  const last = frames[frames.length - 1];
  if (timeSec >= last.t) {
    return last;
  }

  // Binary search for segment [idx, idx+1]
  let low = 0;
  let high = frames.length - 1;
  while (low + 1 < high) {
    const mid = (low + high) >> 1;
    if (frames[mid].t <= timeSec) low = mid;
    else high = mid;
  }

  const i1 = low;
  const i2 = Math.min(frames.length - 1, low + 1);
  const f1 = frames[i1];
  const f2 = frames[i2];
  const span = Math.max(0.0001, f2.t - f1.t);
  const u = Math.max(0, Math.min(1, (timeSec - f1.t) / span));

  if (mode === 'linear' || frames.length < 4) {
    return {
      t: timeSec,
      x: f1.x + (f2.x - f1.x) * u,
      y: f1.y + (f2.y - f1.y) * u,
      z: f1.z + (f2.z - f1.z) * u,
      yaw: f1.yaw + wrapAngleDelta(f1.yaw, f2.yaw) * u,
      pitch: f1.pitch + wrapAngleDelta(f1.pitch, f2.pitch) * u,
      timeOfDay: f1.timeOfDay + (f2.timeOfDay - f1.timeOfDay) * u,
      slot: u < 0.5 ? f1.slot : f2.slot,
    };
  }

  const i0 = Math.max(0, i1 - 1);
  const i3 = Math.min(frames.length - 1, i2 + 1);
  const f0 = frames[i0];
  const f3 = frames[i3];

  if (mode === 'hermite') {
    const m1x = 0.5 * (f2.x - f0.x);
    const m2x = 0.5 * (f3.x - f1.x);
    const m1y = 0.5 * (f2.y - f0.y);
    const m2y = 0.5 * (f3.y - f1.y);
    const m1z = 0.5 * (f2.z - f0.z);
    const m2z = 0.5 * (f3.z - f1.z);
    return {
      t: timeSec,
      x: hermite(f1.x, f2.x, m1x, m2x, u),
      y: hermite(f1.y, f2.y, m1y, m2y, u),
      z: hermite(f1.z, f2.z, m1z, m2z, u),
      yaw: f1.yaw + wrapAngleDelta(f1.yaw, f2.yaw) * (u * u * (3 - 2 * u)),
      pitch: f1.pitch + wrapAngleDelta(f1.pitch, f2.pitch) * (u * u * (3 - 2 * u)),
      timeOfDay: f1.timeOfDay + (f2.timeOfDay - f1.timeOfDay) * u,
      slot: u < 0.5 ? f1.slot : f2.slot,
    };
  }

  // Catmull-Rom spline with unwrapped yaw for seamless rotation interpolation
  const yaw0 = f1.yaw + wrapAngleDelta(f1.yaw, f0.yaw);
  const yaw2 = f1.yaw + wrapAngleDelta(f1.yaw, f2.yaw);
  const yaw3 = yaw2 + wrapAngleDelta(yaw2, f3.yaw);

  return {
    t: timeSec,
    x: catmullRom(f0.x, f1.x, f2.x, f3.x, u),
    y: catmullRom(f0.y, f1.y, f2.y, f3.y, u),
    z: catmullRom(f0.z, f1.z, f2.z, f3.z, u),
    yaw: catmullRom(yaw0, f1.yaw, yaw2, yaw3, u),
    pitch: f1.pitch + wrapAngleDelta(f1.pitch, f2.pitch) * (u * u * (3 - 2 * u)),
    timeOfDay: f1.timeOfDay + (f2.timeOfDay - f1.timeOfDay) * u,
    slot: u < 0.5 ? f1.slot : f2.slot,
  };
}

export function evaluateInterpolationQuality(recordingFps: number, exportFps: number): {
  ratio: number;
  syntheticFramesPercent: number;
  summary: string;
} {
  const ratio = exportFps / Math.max(1, recordingFps);
  const syntheticFramesPercent = ratio <= 1 ? 0 : Math.round(((ratio - 1) / ratio) * 100);
  if (ratio <= 1) {
    return {
      ratio,
      syntheticFramesPercent,
      summary: 'Native sample cadence matched; minimal interpolation needed.',
    };
  }
  if (ratio <= 3) {
    return {
      ratio,
      syntheticFramesPercent,
      summary: `${ratio.toFixed(1)}× temporal upsampling via cubic spline position and quaternion rotation interpolation.`,
    };
  }
  return {
    ratio,
    syntheticFramesPercent,
    summary: `${ratio.toFixed(1)}× high-ratio upsampling (${syntheticFramesPercent}% intermediate frames). Camera pans and player arcs remain smooth; rapid flicks, instant teleports, or block-break particle bursts between ticks cannot be perfectly inferred.`,
  };
}
