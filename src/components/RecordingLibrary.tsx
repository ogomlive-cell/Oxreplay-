import React, { useMemo, useState } from 'react';
import {
  Copy,
  Film,
  FolderOpen,
  Play,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { RecordingSession } from '../types/oxreplay';
import { formatBytes, formatDateShort, formatDuration } from '../data/defaultState';
import { ConfirmModal } from './ConfirmModal';

interface RecordingLibraryProps {
  recordings: RecordingSession[];
  confirmBeforeDelete: boolean;
  onOpenReplay: (id: string) => void;
  onOpenExport: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onStartNew: () => void;
  onNotify: (tone: 'info' | 'success' | 'warning' | 'error', title: string, detail?: string) => void;
}

type SortKey = 'date' | 'duration' | 'size' | 'chunks';

export const RecordingLibrary: React.FC<RecordingLibraryProps> = ({
  recordings,
  confirmBeforeDelete,
  onOpenReplay,
  onOpenExport,
  onRename,
  onDelete,
  onStartNew,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('date');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deletingTarget, setDeletingTarget] = useState<RecordingSession | null>(null);
  const [pathModal, setPathModal] = useState<RecordingSession | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = recordings.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.biome.toLowerCase().includes(q) ||
        r.filePath.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'duration') return b.durationSec - a.durationSec;
      if (sortBy === 'size') return b.fileSizeBytes - a.fileSizeBytes;
      if (sortBy === 'chunks') return b.capturedChunkCount - a.capturedChunkCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [recordings, query, sortBy]);

  const startRename = (rec: RecordingSession) => {
    setRenamingId(rec.id);
    setRenameDraft(rec.name);
  };

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      onRename(renamingId, renameDraft.trim());
    }
    setRenamingId(null);
  };

  const requestDelete = (rec: RecordingSession) => {
    if (confirmBeforeDelete) {
      setDeletingTarget(rec);
    } else {
      onDelete(rec.id);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 ox-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Recording Library</h1>
          <p className="text-sm text-slate-400 mt-1.5">
            {recordings.length} saved session{recordings.length === 1 ? '' : 's'} stored in{' '}
            <code className="font-mono text-slate-300">.minecraft/oxreplay/recordings/</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search recordings..."
              className="pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 bg-[#111520] border border-slate-800 rounded-lg outline-none focus:border-[#3B82F6] w-56"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort recordings"
            className="px-3 py-2 text-sm text-slate-200 bg-[#111520] border border-slate-800 rounded-lg outline-none focus:border-[#3B82F6]"
          >
            <option value="date">Newest first</option>
            <option value="duration">Longest duration</option>
            <option value="size">Largest file</option>
            <option value="chunks">Most chunks</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#111520] border border-slate-800/80 p-12 text-center mt-8">
          <p className="text-base font-medium text-white">
            {query ? 'No matching recordings found' : 'Your recording library is empty'}
          </p>
          <p className="text-sm text-slate-400 mt-1.5">
            {query
              ? 'Try clearing your search term.'
              : 'Capture your first session to replay perspectives and export MP4 video.'}
          </p>
          {!query && (
            <button
              onClick={onStartNew}
              className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors"
            >
              Start Recording
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
          {filtered.map((rec) => (
            <article
              key={rec.id}
              className="group rounded-xl bg-[#111520] border border-slate-800/80 overflow-hidden flex flex-col hover:border-slate-600/80 transition-colors"
            >
              <div
                onClick={() => onOpenReplay(rec.id)}
                className="relative aspect-[4/3] bg-[#0B0D12] overflow-hidden cursor-pointer"
              >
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

              <div className="p-4 flex-1 flex flex-col">
                {renamingId === rec.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename();
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1 text-sm text-white bg-[#0B0D12] border border-[#3B82F6] rounded-md outline-none"
                    />
                    <button
                      onClick={commitRename}
                      className="px-2.5 py-1 text-xs font-medium text-white bg-[#3B82F6] rounded-md shrink-0"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <h2 className="text-base font-semibold text-white truncate">{rec.name}</h2>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 tabular-nums">
                  <span>{formatDateShort(rec.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{formatBytes(rec.fileSizeBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{rec.capturedChunkCount} chunks</span>
                  {rec.recovered && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400">Recovered</span>
                    </>
                  )}
                </div>

                <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenReplay(rec.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Replay
                    </button>
                    <button
                      onClick={() => onOpenExport(rec.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#171C2A] hover:bg-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <Film className="w-3 h-3" />
                      Export
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => startRename(rec)}
                      title="Rename recording"
                      aria-label="Rename recording"
                      className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPathModal(rec)}
                      title="Show file location"
                      aria-label="Show file location"
                      className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => requestDelete(rec)}
                      title="Delete recording"
                      aria-label="Delete recording"
                      className="p-1.5 text-slate-400 hover:text-red-400 rounded-md hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletingTarget)}
        title="Delete recording?"
        description={`"${deletingTarget?.name ?? ''}" and its captured chunk snapshots will be removed from your local library. Exported MP4 files remain untouched.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => {
          if (deletingTarget) onDelete(deletingTarget.id);
          setDeletingTarget(null);
        }}
      />

      {pathModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-[#131824] border border-slate-700/60 p-6 shadow-2xl ox-view-enter">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-base font-semibold text-white">Recording file location</h3>
              <button
                onClick={() => setPathModal(null)}
                aria-label="Close"
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Inside Minecraft 1.21.5, Oxreplay saves versioned binary recordings at this path:
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#0B0D12] border border-slate-800 p-3">
              <code className="text-xs font-mono text-slate-200 flex-1 break-all">
                {pathModal.filePath}
              </code>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(pathModal.filePath);
                  onNotify('success', 'Path copied to clipboard');
                }}
                className="p-1.5 text-slate-400 hover:text-white shrink-0"
                aria-label="Copy path"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 text-xs text-slate-400 font-mono tabular-nums space-y-1">
              <p>Format: {pathModal.formatVersion} · Send {pathModal.sendDistance}ch / Load {pathModal.loadDistance}ch</p>
              <p>Captured chunks: {pathModal.capturedChunkCount} · Missing: {pathModal.missingChunkCount}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
