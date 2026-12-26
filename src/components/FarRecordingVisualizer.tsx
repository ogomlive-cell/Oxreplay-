import React, { useMemo, useState } from 'react';
import { Info, Layers, ShieldAlert } from 'lucide-react';
import { ChunkState, OxreplayConfig } from '../types/oxreplay';

interface FarRecordingVisualizerProps {
  config: OxreplayConfig;
  onUpdateFarConfig: (patch: Partial<OxreplayConfig['farRecording']>) => void;
}

const GRID_RADIUS = 16; // 33x33 visual radar covering up to 32-chunk diameter cleanly, mapped 1:2 at >16

export const FarRecordingVisualizer: React.FC<FarRecordingVisualizerProps> = ({
  config,
  onUpdateFarConfig,
}) => {
  const { sendDistance, loadDistance, serverViewDistanceCap, compressionLevel, storeIncrementalDeltas } =
    config.farRecording;
  const [hoveredCell, setHoveredCell] = useState<{ cx: number; cz: number; state: ChunkState } | null>(
    null
  );

  const scale = sendDistance > 16 || loadDistance > 16 || serverViewDistanceCap > 16 ? 2 : 1;
  const maxVisualRadius = 16;

  // Deterministic realistic chunk state map: respects serverViewDistanceCap honestly!
  const { gridCells, stats } = useMemo(() => {
    const cells: { cx: number; cz: number; state: ChunkState; key: string }[] = [];
    let received = 0;
    let captured = 0;
    let previously = 0;
    let missing = 0;

    // Evaluate over full send-distance circle for honest live counters
    for (let cx = -32; cx <= 32; cx++) {
      for (let cz = -32; cz <= 32; cz++) {
        const dist = Math.hypot(cx, cz);
        if (dist > sendDistance + 0.35) continue;

        const isLoaded = dist <= loadDistance + 0.35;
        const withinServerCap = dist <= serverViewDistanceCap + 0.35;
        // Simulate player previously having walked slightly north-west (realistic previously captured trail)
        const distPrevCenter = Math.hypot(cx + 5, cz + 4);
        const wasPreviouslyVisited =
          !withinServerCap && distPrevCenter <= Math.min(serverViewDistanceCap, 8) + 0.35;

        if (isLoaded && withinServerCap) {
          received++;
          captured++;
        } else if (withinServerCap) {
          received++;
          captured++;
        } else if (wasPreviouslyVisited) {
          previously++;
        } else {
          missing++;
        }
      }
    }

    // Visual 33x33 display grid mapped by scale (1 or 2 chunks per cell)
    for (let vz = -maxVisualRadius; vz <= maxVisualRadius; vz++) {
      for (let vx = -maxVisualRadius; vx <= maxVisualRadius; vx++) {
        const cx = vx * scale;
        const cz = vz * scale;
        const dist = Math.hypot(cx, cz);
        const withinSend = dist <= sendDistance + 0.5;
        const isLoaded = dist <= loadDistance + 0.5;
        const withinServerCap = dist <= serverViewDistanceCap + 0.5;
        const distPrevCenter = Math.hypot(cx + 5, cz + 4);
        const wasPreviouslyVisited =
          withinSend && !withinServerCap && distPrevCenter <= Math.min(serverViewDistanceCap, 8) + 0.5;

        let state: ChunkState = 'unavailable';
        if (isLoaded && withinServerCap) state = 'loaded';
        else if (withinSend && withinServerCap) state = 'captured';
        else if (wasPreviouslyVisited) state = 'previously-captured';
        else state = 'unavailable';

        cells.push({ cx, cz, state, key: `${vx},${vz}` });
      }
    }

    return {
      gridCells: cells,
      stats: {
        received,
        captured,
        stored: captured + previously,
        missing,
        effectiveCaptureRadius: Math.min(sendDistance, serverViewDistanceCap),
      },
    };
  }, [sendDistance, loadDistance, serverViewDistanceCap, scale]);

  const cellColor = (state: ChunkState) => {
    switch (state) {
      case 'loaded':
        return 'bg-[#3B82F6]';
      case 'captured':
        return 'bg-[#7C3AED]/80';
      case 'previously-captured':
        return 'bg-emerald-500/55';
      case 'unavailable':
      default:
        return 'bg-slate-800/45';
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 ox-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Far Recording Visualizer
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            Configure independent Send Distance and Load Distance. Oxreplay captures genuinely
            received chunk packets without forcing servers beyond their view distance limit.
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
          Grid scale: 1 cell = {scale}×{scale} chunks
        </div>
      </div>

      {/* Live counters strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Chunks received</p>
          <p className="text-2xl font-semibold text-white font-mono tabular-nums mt-1">
            {stats.received.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">Delivered by server</p>
        </div>
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Chunks captured</p>
          <p className="text-2xl font-semibold text-[#60A5FA] font-mono tabular-nums mt-1">
            {stats.captured.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">Active range ≤ {stats.effectiveCaptureRadius} ch</p>
        </div>
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Chunks stored</p>
          <p className="text-2xl font-semibold text-emerald-400 font-mono tabular-nums mt-1">
            {stats.stored.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">Including previous trail</p>
        </div>
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-4">
          <p className="text-xs text-slate-400">Missing chunks</p>
          <p className="text-2xl font-semibold text-amber-400 font-mono tabular-nums mt-1">
            {stats.missing.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1">Marked unavailable in replay</p>
        </div>
      </div>

      {/* Main split: Radar grid + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
        {/* Chunk grid */}
        <div className="lg:col-span-7 rounded-xl bg-[#111520] border border-slate-800/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Live Chunk Coverage Map</h2>
              <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {hoveredCell
                  ? `Chunk (${hoveredCell.cx}, ${hoveredCell.cz}) · ${hoveredCell.state.replace('-', ' ')}`
                  : 'Hover a cell to inspect chunk coordinate and capture status'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#3B82F6]" />
                Loaded
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#7C3AED]/85" />
                Captured
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500/60" />
                Previous
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-slate-800" />
                Unavailable
              </span>
            </div>
          </div>

          <div
            className="mx-auto aspect-square w-full max-w-[500px] grid gap-[2px] bg-[#0B0D12] p-2 rounded-lg border border-slate-800/70"
            style={{ gridTemplateColumns: `repeat(${GRID_RADIUS * 2 + 1}, minmax(0, 1fr))` }}
            onMouseLeave={() => setHoveredCell(null)}
          >
            {gridCells.map((cell) => {
              const isPlayer = cell.cx === 0 && cell.cz === 0;
              return (
                <div
                  key={cell.key}
                  onMouseEnter={() =>
                    setHoveredCell({ cx: cell.cx, cz: cell.cz, state: cell.state })
                  }
                  className={`rounded-[1px] transition-colors ${
                    isPlayer ? 'bg-white' : cellColor(cell.state)
                  }`}
                />
              );
            })}
          </div>
          <p className="text-center text-xs text-slate-500 mt-3">
            White center cell represents player position · Outer radius represents configured Send
            Distance ({sendDistance} chunks)
          </p>
        </div>

        {/* Independent distance controls */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5 space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#7C3AED]" />
                  Send Distance
                </label>
                <span className="font-mono text-sm font-semibold text-white tabular-nums">
                  {sendDistance} chunks
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={32}
                step={1}
                value={sendDistance}
                onChange={(e) => onUpdateFarConfig({ sendDistance: Number(e.target.value) })}
                className="w-full ox-slider"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
                <span>2</span>
                <span>Default: 32</span>
                <span>32</span>
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Desired outer radius of chunk packets, updates, lighting, and entities to archive
                whenever delivered by the server.
              </p>
            </div>

            <div className="border-t border-slate-800/80 pt-5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-white">Load Distance</label>
                <span className="font-mono text-sm font-semibold text-[#60A5FA] tabular-nums">
                  {loadDistance} chunks
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={32}
                step={1}
                value={loadDistance}
                onChange={(e) => onUpdateFarConfig({ loadDistance: Number(e.target.value) })}
                className="w-full ox-slider"
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
                <span>2</span>
                <span>Default: 2</span>
                <span>32</span>
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Active client rendering distance during live gameplay. Lower values dramatically cut
                RAM and GPU overhead on laptops and mobile Java launchers.
              </p>
            </div>

            <div className="border-t border-slate-800/80 pt-5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-200">
                  Simulated Server View Distance
                </label>
                <span className="font-mono text-sm text-amber-400 tabular-nums">
                  {serverViewDistanceCap} chunks
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={32}
                step={1}
                value={serverViewDistanceCap}
                onChange={(e) =>
                  onUpdateFarConfig({ serverViewDistanceCap: Number(e.target.value) })
                }
                className="w-full ox-slider"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Adjust to preview how multiplayer server view distance caps actual chunk capture.
              </p>
            </div>

            <div className="border-t border-slate-800/80 pt-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white">Incremental delta storage</p>
                <p className="text-xs text-slate-400">
                  Save block changes instead of rewriting entire chunks.
                </p>
              </div>
              <button
                onClick={() =>
                  onUpdateFarConfig({ storeIncrementalDeltas: !storeIncrementalDeltas })
                }
                aria-pressed={storeIncrementalDeltas}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  storeIncrementalDeltas ? 'bg-[#3B82F6]' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    storeIncrementalDeltas ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-slate-300">Compression</span>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D12] border border-slate-800">
                {(['fast', 'balanced', 'compact'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => onUpdateFarConfig({ compressionLevel: lvl })}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      compressionLevel === lvl
                        ? 'bg-[#171C2A] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
              <div className="text-xs text-slate-400 leading-relaxed">
                <span className="text-slate-200 font-medium">Send vs. Load Distance:</span> In
                Minecraft 1.21.5, server view distance, client simulation distance, and render
                distance are separate. Oxreplay listens to genuine{' '}
                <code className="font-mono text-slate-300">ChunkDataS2CPacket</code> and delta
                packets inside Send Distance while keeping your client render radius low.
              </div>
            </div>
            {sendDistance > serverViewDistanceCap && (
              <div className="flex items-start gap-2.5 pt-2 border-t border-slate-800/80">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200/85 leading-relaxed">
                  Server cap ({serverViewDistanceCap} ch) is below Send Distance ({sendDistance}{' '}
                  ch). Actual newly captured range is {stats.effectiveCaptureRadius} chunks; outer
                  chunks remain explicitly marked unavailable.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
