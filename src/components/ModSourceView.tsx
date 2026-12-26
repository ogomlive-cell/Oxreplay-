import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Info,
} from 'lucide-react';
import { ModFile, OxreplayConfig } from '../types/oxreplay';
import { generateFabricModProject } from '../mod/fabricProjectGenerator';

interface ModSourceViewProps {
  config: OxreplayConfig;
  onNotify: (tone: 'info' | 'success' | 'warning' | 'error', title: string, detail?: string) => void;
}

export const ModSourceView: React.FC<ModSourceViewProps> = ({ config, onNotify }) => {
  const files = useMemo(() => generateFabricModProject(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path || '');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const selectedFile: ModFile =
    files.find((f) => f.path === selectedPath) || files[0];

  const categories = useMemo(() => {
    const map = new Map<string, ModFile[]>();
    files.forEach((f) => {
      const list = map.get(f.category) || [];
      list.push(f);
      map.set(f.category, list);
    });
    return Array.from(map.entries());
  }, [files]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(selectedFile.content).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
        onNotify('success', 'Copied file contents', selectedFile.path);
      },
      () => onNotify('warning', 'Copy unavailable in this browser context')
    );
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (const file of files) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'oxreplay-1.21.5-fabric-project.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify(
        'success',
        'Fabric mod project downloaded',
        'Extract and run ./gradlew build with JDK 21 to compile build/libs/oxreplay-1.0.0.jar.'
      );
    } catch {
      onNotify('error', 'Failed to bundle ZIP archive');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 ox-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Fabric 1.21.5 Mod Source
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            Complete Gradle project with all 15 Java 21 architecture modules, Fabric Mixins, and{' '}
            <code className="font-mono text-slate-300">config/oxreplay.json</code> synced live with
            your studio settings.
          </p>
        </div>
        <button
          onClick={handleDownloadZip}
          disabled={downloading}
          className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FolderArchive className="w-4 h-4" />
          {downloading ? 'Packaging ZIP...' : 'Download Project (.zip)'}
        </button>
      </div>

      {/* Honest build disclosure */}
      <div className="mt-5 flex items-start gap-3 rounded-xl bg-[#111520] border border-slate-800/80 p-4">
        <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
        <p className="text-xs text-slate-400 leading-relaxed">
          This web studio runs in a Node.js environment without JDK 21 or Gradle, so it cannot
          compile a <code className="font-mono text-slate-300">.jar</code> directly in-browser.
          Download the ZIP above and run <code className="font-mono text-slate-200">./gradlew build</code>{' '}
          locally to generate <code className="font-mono text-slate-200">build/libs/oxreplay-1.0.0.jar</code>.
        </p>
      </div>

      {/* IDE split */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-4 rounded-xl bg-[#111520] border border-slate-800/80 max-h-[680px] overflow-y-auto p-3 space-y-4">
          {categories.map(([cat, list]) => (
            <div key={cat}>
              <p className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                {cat}
              </p>
              <div className="space-y-0.5">
                {list.map((file) => {
                  const shortName = file.path.split('/').pop() || file.path;
                  const active = file.path === selectedFile.path;
                  return (
                    <button
                      key={file.path}
                      onClick={() => setSelectedPath(file.path)}
                      className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                        active
                          ? 'bg-[#3B82F6]/15 text-white border border-[#3B82F6]/40'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span className="font-mono truncate">{shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        <div className="lg:col-span-8 rounded-xl bg-[#0D1018] border border-slate-800/80 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#111520] border-b border-slate-800/80">
            <span className="text-xs font-mono text-slate-300 truncate">{selectedFile.path}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#171C2A] rounded-md transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => {
                  const blob = new Blob([selectedFile.content], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = selectedFile.path.split('/').pop() || 'file.txt';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-[#171C2A] rounded-md transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Save File
              </button>
            </div>
          </div>
          <pre className="p-5 text-[12px] leading-relaxed font-mono text-slate-200 overflow-x-auto max-h-[620px] overflow-y-auto">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
