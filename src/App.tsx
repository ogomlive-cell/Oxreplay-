import { useCallback, useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import {
  ExportRecord,
  OxreplayConfig,
  RecordingSession,
  ToastMessage,
  ViewRoute,
} from './types/oxreplay';
import {
  DEFAULT_CONFIG,
  loadConfig,
  loadExports,
  loadRecordings,
  saveConfig,
  saveExports,
  saveRecordings,
} from './data/defaultState';
import { DashboardView } from './components/DashboardView';
import { RecordingStudio } from './components/RecordingStudio';
import { FarRecordingVisualizer } from './components/FarRecordingVisualizer';
import { ReplayStudio } from './components/ReplayStudio';
import { ExportCenter } from './components/ExportCenter';
import { RecordingLibrary } from './components/RecordingLibrary';
import { SettingsView } from './components/SettingsView';
import { ModSourceView } from './components/ModSourceView';
import { ToastHost } from './components/Toast';

const NAV_LINKS: { route: ViewRoute; label: string }[] = [
  { route: 'dashboard', label: 'Dashboard' },
  { route: 'far-recording', label: 'Far Recording' },
  { route: 'library', label: 'Library' },
  { route: 'export', label: 'Export' },
  { route: 'settings', label: 'Settings' },
];

export default function App() {
  const [route, setRoute] = useState<ViewRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<OxreplayConfig>(() => loadConfig());
  const [recordings, setRecordings] = useState<RecordingSession[]>(() => loadRecordings());
  const [exportsHistory, setExportsHistory] = useState<ExportRecord[]>(() => loadExports());
  const [activeRecordingId, setActiveRecordingId] = useState<string>(
    () => loadRecordings()[0]?.id || ''
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    saveRecordings(recordings);
  }, [recordings]);

  useEffect(() => {
    saveExports(exportsHistory);
  }, [exportsHistory]);

  const notify = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateConfig = useCallback((patch: Partial<OxreplayConfig>) => {
    setConfig((prev) => ({
      ...prev,
      ...patch,
    }));
  }, []);

  const updateFarConfig = useCallback((patch: Partial<OxreplayConfig['farRecording']>) => {
    setConfig((prev) => ({
      ...prev,
      farRecording: { ...prev.farRecording, ...patch },
    }));
  }, []);

  const handleNavigate = (next: ViewRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenReplay = (id: string) => {
    setActiveRecordingId(id);
    handleNavigate('replay');
  };

  const handleOpenExport = (id: string) => {
    setActiveRecordingId(id);
    handleNavigate('export');
  };

  const handleSaveRecording = (rec: RecordingSession) => {
    setRecordings((prev) => [rec, ...prev]);
    setActiveRecordingId(rec.id);
    notify(
      'success',
      'Recording saved',
      `${rec.name} · ${rec.capturedChunkCount} chunks archived.`
    );
  };

  const handleRenameRecording = (id: string, name: string) => {
    setRecordings((prev) => prev.map((r) => (r.id === id ? { ...r, name } : r)));
    notify('success', 'Recording renamed', name);
  };

  const handleDeleteRecording = (id: string) => {
    setRecordings((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (activeRecordingId === id) setActiveRecordingId(next[0]?.id || '');
      return next;
    });
    notify('info', 'Recording deleted');
  };

  const handleRecordExport = (record: ExportRecord) => {
    setExportsHistory((prev) => [record, ...prev.slice(0, 24)]);
  };

  const activeRecording =
    recordings.find((r) => r.id === activeRecordingId) || recordings[0] || null;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0D12] text-[#F8FAFC]">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#0B0D12]/95 border-b border-slate-800/80 px-5 sm:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          onClick={() => handleNavigate('dashboard')}
          className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#60A5FA] transition-colors"
        >
          Oxreplay
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {NAV_LINKS.map((item) => {
            const active =
              route === item.route ||
              (route === 'replay' && item.route === 'library') ||
              (route === 'mod-source' && item.route === 'settings');
            return (
              <button
                key={item.route}
                onClick={() => handleNavigate(item.route)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-[#3B82F6]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile drawer button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => handleNavigate('record')}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Start Recording
          </button>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg bg-[#111520] border border-slate-800"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile navigation dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#111520] border-b border-slate-800 px-5 py-3 flex flex-col gap-1 z-30">
          {NAV_LINKS.map((item) => (
            <button
              key={item.route}
              onClick={() => handleNavigate(item.route)}
              className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                route === item.route ? 'bg-[#171C2A] text-white' : 'text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            onClick={() => handleNavigate('mod-source')}
            className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              route === 'mod-source' ? 'bg-[#171C2A] text-white' : 'text-slate-300'
            }`}
          >
            Fabric Mod Source
          </button>
          <button
            onClick={() => handleNavigate('record')}
            className="mt-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#3B82F6]"
          >
            Start Recording
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {route === 'dashboard' && (
          <DashboardView
            recordings={recordings}
            exportsHistory={exportsHistory}
            config={config}
            onNavigate={handleNavigate}
            onOpenReplay={handleOpenReplay}
            onOpenExport={handleOpenExport}
          />
        )}

        {route === 'record' && (
          <RecordingStudio
            config={config}
            onSaveRecording={handleSaveRecording}
            onOpenReplay={handleOpenReplay}
            onOpenFarRecording={() => handleNavigate('far-recording')}
          />
        )}

        {route === 'far-recording' && (
          <FarRecordingVisualizer config={config} onUpdateFarConfig={updateFarConfig} />
        )}

        {route === 'replay' && activeRecording && (
          <ReplayStudio
            recording={activeRecording}
            config={config}
            onUpdateConfig={updateConfig}
            onOpenExport={handleOpenExport}
            onBackToLibrary={() => handleNavigate('library')}
          />
        )}

        {route === 'replay' && !activeRecording && (
          <div className="max-w-lg mx-auto px-6 py-20 text-center">
            <h2 className="text-xl font-semibold text-white">No recording selected</h2>
            <p className="text-sm text-slate-400 mt-2">
              Start a new recording or pick one from the library.
            </p>
            <button
              onClick={() => handleNavigate('record')}
              className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-[#3B82F6] rounded-lg"
            >
              Start Recording
            </button>
          </div>
        )}

        {route === 'export' && (
          <ExportCenter
            recordings={recordings}
            selectedRecordingId={activeRecordingId}
            onSelectRecording={setActiveRecordingId}
            config={config}
            onUpdateConfig={updateConfig}
            onRecordExport={handleRecordExport}
            onNotify={notify}
          />
        )}

        {route === 'library' && (
          <RecordingLibrary
            recordings={recordings}
            confirmBeforeDelete={config.general.confirmBeforeDelete}
            onOpenReplay={handleOpenReplay}
            onOpenExport={handleOpenExport}
            onRename={handleRenameRecording}
            onDelete={handleDeleteRecording}
            onStartNew={() => handleNavigate('record')}
            onNotify={notify}
          />
        )}

        {route === 'settings' && (
          <SettingsView
            config={config}
            onUpdateConfig={updateConfig}
            onResetConfig={() => setConfig(DEFAULT_CONFIG)}
            onNotify={notify}
          />
        )}

        {route === 'mod-source' && <ModSourceView config={config} onNotify={notify} />}
      </main>

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
