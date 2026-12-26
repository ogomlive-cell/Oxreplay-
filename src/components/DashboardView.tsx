import React from 'react';
import {
  ArrowRight,
  Disc,
  Film,
  FolderArchive,
  FolderOpen,
  Play,
} from 'lucide-react';
import { ExportRecord, OxreplayConfig, RecordingSession, ViewRoute } from '../types/oxreplay';
import { HERO_IMAGE, formatBytes, formatDateShort, formatDuration } from '../data/defaultState';

interface DashboardViewProps {
  recordings: RecordingSession[];
  exportsHistory: ExportRecord[];
  config: OxreplayConfig;
  onNavigate: (route: ViewRoute) => void;
  onOpenReplay: (id: string) => void;
  onOpenExport: (id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  recordings,
  exportsHistory,
  config,
  onNavigate,
  onOpenReplay,
  onOpenExport,
}) => {
  const totalDuration = recordings.reduce((sum, r) => sum + r.durationSec, 0);
  const totalUsedBytes =
    recordings.reduce((sum, r) => sum + r.fileSizeBytes, 0) +
    exportsHistory.reduce((sum, e) => sum + e.fileSizeBytes, 0);
  const freeGb = Math.max(1, config.storage.totalBudgetGb - totalUsedBytes / 1_000_000_000);
  const recentExport = exportsHistory[0] || null;
  const recentRecordings = recordings.slice(0, 3);

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 sm:py-8 ox-view-enter">
      {/* Cinematic Hero Preview */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-800/80 min-h-[380px] sm:min-h-[430px] flex items-end bg-[#111520]">
        <img
          src={HERO_IMAGE}
          alt="Oxreplay cinematic mountain citadel landscape"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D12] via-[#0B0D12]/60 to-[#0B0D12]/15" />
        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl">
            <h1
              className="text-4xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Record light. Replay far. Export directly to MP4.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed max-w-lg">
              Built for Minecraft Java Edition 1.21.5 on Fabric. Capture up to{' '}
              {config.farRecording.sendDistance} chunks while rendering{' '}
              {config.farRecording.loadDistance}, switch camera perspectives cleanly, and export up
              to 4K 120 FPS.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate('record')}
              className="flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Disc className="w-4 h-4" />
              Start Recording
            </button>
            <button
              onClick={() => onNavigate('mod-source')}
              className="flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-100 bg-[#171C2A]/90 hover:bg-[#22293d] border border-slate-600/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FolderArchive className="w-4 h-4" />
              Fabric Mod Source
            </button>
          </div>
        </div>
      </section>

      {/* Statistics strip (full-width 4-column row below hero) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5">
          <p className="text-xs text-slate-400">Total recordings</p>
          <p className="text-2xl font-semibold text-white font-mono tabular-nums mt-1.5">
            {recordings.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Stored in .oxr binary format</p>
        </div>
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5">
          <p className="text-xs text-slate-400">Total recording time</p>
          <p className="text-2xl font-semibold text-white font-mono tabular-nums mt-1.5">
            {formatDuration(totalDuration)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Interpolated up to 120 FPS</p>
        </div>
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5">
          <p className="text-xs text-slate-400">Available storage</p>
          <p className="text-2xl font-semibold text-emerald-400 font-mono tabular-nums mt-1.5">
            {freeGb.toFixed(1)} GB
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {formatBytes(totalUsedBytes)} used of {config.storage.totalBudgetGb} GB
          </p>
        </div>
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-5">
          <p className="text-xs text-slate-400">Recent export</p>
          <p className="text-lg font-semibold text-white truncate mt-2">
            {recentExport ? `${recentExport.resolution} · ${recentExport.fps} FPS` : 'None yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {recentExport ? recentExport.recordingName : 'Open Export Center to render MP4'}
          </p>
        </div>
      </section>

      {/* Four core studio cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        {[
          {
            title: 'Start Recording',
            desc: `Low-overhead capture with Load ${config.farRecording.loadDistance} ch / Send ${config.farRecording.sendDistance} ch.`,
            icon: Disc,
            action: () => onNavigate('record'),
            cta: 'Open recorder',
          },
          {
            title: 'Recent Recordings',
            desc: 'Search, rename, inspect captured chunks, and locate .oxr files.',
            icon: FolderOpen,
            action: () => onNavigate('library'),
            cta: 'Browse library',
          },
          {
            title: 'Replay Studio',
            desc: 'Switch perspectives, adjust replay render distance, and preview shaders.',
            icon: Play,
            action: () => {
              if (recordings[0]) onOpenReplay(recordings[0].id);
              else onNavigate('record');
            },
            cta: 'Open viewer',
          },
          {
            title: 'Export Center',
            desc: 'Configure 720p–4K, 30–120 FPS, H.264/H.265 MP4, and HUD layers.',
            icon: Film,
            action: () => {
              if (recordings[0]) onOpenExport(recordings[0].id);
              else onNavigate('export');
            },
            cta: 'Configure export',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              onClick={card.action}
              className="group text-left rounded-xl bg-[#111520] border border-slate-800/80 hover:border-[#3B82F6]/60 p-5 transition-colors flex flex-col"
            >
              <div className="w-9 h-9 rounded-lg bg-[#171C2A] text-[#60A5FA] flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-white mt-4">{card.title}</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed flex-1">{card.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] group-hover:translate-x-0.5 transition-transform">
                {card.cta}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          );
        })}
      </section>

      {/* Recent Recordings preview grid */}
      <section className="mt-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-white">Recent Recordings</h2>
          <button
            onClick={() => onNavigate('library')}
            className="text-xs font-medium text-[#60A5FA] hover:text-white transition-colors"
          >
            View all
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {recentRecordings.map((rec) => (
            <article
              key={rec.id}
              onClick={() => onOpenReplay(rec.id)}
              className="group cursor-pointer rounded-xl bg-[#111520] border border-slate-800/80 hover:border-slate-600/80 overflow-hidden transition-colors"
            >
              <div className="relative aspect-[4/3] bg-[#0B0D12] overflow-hidden">
                <img
                  src={rec.thumbnail}
                  alt={rec.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <span className="absolute bottom-3 right-3 font-mono text-xs text-white bg-black/75 px-2 py-0.5 rounded tabular-nums">
                  {formatDuration(rec.durationSec)}
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-semibold text-white truncate">{rec.name}</h3>
                <p className="text-xs text-slate-400 mt-1 tabular-nums">
                  {rec.resolution} · {rec.recordingFps} FPS · {formatDateShort(rec.createdAt)}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
