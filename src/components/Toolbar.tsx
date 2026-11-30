import { useRef, useState } from 'react';
import { LayoutGrid, GanttChartSquare, Map, Settings, Moon, Sun, Download, Upload, MoreVertical, Sparkles, HelpCircle, Blend, Columns2, Database, Wand2, Library } from 'lucide-react';
import { useSkin, setSkin, openOtherSkinInNewTab } from '../lib/skin';
import { useStore } from '../lib/store';
import type { Peer } from '../lib/collab';
import { ExtractModal } from './extract/ExtractModal';

export function Toolbar({
  onOpenSettings,
  onOpenTour,
  collab,
}: {
  onOpenSettings: () => void;
  onOpenTour: () => void;
  collab: { connected: boolean; peers: Peer[] };
}) {
  const collabEnabled = useStore((s) => s.collabEnabled);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const activeCase = useStore((s) => s.cases.find((c) => c.id === activeCaseId));
  const updateCase = useStore((s) => s.updateCase);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const exportCase = useStore((s) => s.exportCase);
  const importCase = useStore((s) => s.importCase);
  const loadSampleBoards = useStore((s) => s.loadSampleBoards);
  const skin = useSkin();
  const assistantOpen = useStore((s) => s.assistantOpen);
  const setAssistantOpen = useStore((s) => s.setAssistantOpen);
  const openSources = useStore((s) => s.openSources);
  const sourceCount = useStore((s) => s.sources.filter((src) => src.caseId === s.activeCaseId).length);
  const otherSkinName = skin === 'glass' ? 'Classic' : 'Glass';

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [extractOpen, setExtractOpen] = useState(false);

  return (
    <header className="cb-toolbar flex h-14 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white px-4 dark:border-neutral-700 dark:bg-neutral-900">
      <input
        value={activeCase?.name ?? ''}
        onChange={(e) => activeCaseId && updateCase(activeCaseId, { name: e.target.value })}
        className="min-w-0 flex-1 truncate bg-transparent text-sm font-semibold text-neutral-800 outline-none dark:text-neutral-100"
      />

      {collabEnabled && (
        <div
          className="flex shrink-0 items-center gap-1.5"
          title={collab.connected ? 'Connected to sync server' : 'Not connected to sync server'}
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${collab.connected ? 'bg-green-500' : 'bg-neutral-300 dark:bg-neutral-600'}`} />
          <div className="flex -space-x-1.5">
            {collab.peers.slice(0, 5).map((p) => (
              <div
                key={p.clientId}
                title={p.name}
                className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[10px] font-semibold text-white dark:border-neutral-900"
                style={{ background: p.color }}
              >
                {p.name.slice(0, 2).toUpperCase()}
              </div>
            ))}
          </div>
        </div>
      )}

      <div
        className="cb-segment flex shrink-0 items-center rounded-md border border-neutral-200 p-0.5 dark:border-neutral-700"
        data-tour="tour-view-toggle"
      >
        <button
          onClick={() => setView('board')}
          className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
            view === 'board'
              ? 'is-active bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <LayoutGrid size={13} /> Board
        </button>
        <button
          onClick={() => setView('timeline')}
          className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
            view === 'timeline'
              ? 'is-active bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <GanttChartSquare size={13} /> Timeline
        </button>
        <button
          onClick={() => setView('map')}
          className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
            view === 'map'
              ? 'is-active bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <Map size={13} /> Map
        </button>
      </div>

      <button
        onClick={() => setAssistantOpen(!assistantOpen)}
        aria-pressed={assistantOpen}
        title="Assistant (⌘K)"
        className={`cb-assistant-btn flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
          assistantOpen
            ? 'is-active border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
            : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
        }`}
      >
        <Sparkles size={13} /> Assistant
        <kbd className="hidden font-sans text-[10px] opacity-60 lg:inline">⌘K</kbd>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 border-l border-neutral-200 pl-2 dark:border-neutral-700">
        <div className="relative" data-tour="tour-more">
          <button
            title="More actions"
            aria-label="More actions"
            onClick={() => setMoreOpen((v) => !v)}
            className={`rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
              moreOpen ? 'bg-neutral-100 dark:bg-neutral-800' : ''
            }`}
          >
            <MoreVertical size={16} />
          </button>

          {moreOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} />
              <div className="cb-menu absolute right-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-md border border-neutral-200 bg-white py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-800">
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    setExtractOpen(true);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <Wand2 size={14} /> Extract from text
                </button>
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    openSources();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <Library size={14} /> Sources{sourceCount ? ` (${sourceCount})` : ''}
                </button>
                <div className="my-1 border-t border-neutral-100 dark:border-neutral-700" />
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    if (!activeCaseId) return;
                    const json = exportCase(activeCaseId);
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${activeCase?.name ?? 'board'}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <Download size={14} /> Export board
                </button>
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <Upload size={14} /> Import board
                </button>
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    loadSampleBoards();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <Database size={14} /> Load sample boards
                </button>
                <div className="my-1 border-t border-neutral-100 dark:border-neutral-700" />
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    openOtherSkinInNewTab();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <Columns2 size={14} /> Compare with {otherSkinName}
                </button>
              </div>
            </>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            file.text().then(importCase).catch(() => alert('Could not read that file as a board export.'));
            e.target.value = '';
          }}
        />

        <button
          title={`Switch to ${otherSkinName} skin`}
          aria-label={`Switch to ${otherSkinName} skin`}
          aria-pressed={skin === 'glass'}
          onClick={() => setSkin(skin === 'glass' ? 'classic' : 'glass')}
          className={`rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
            skin === 'glass' ? 'is-active' : ''
          }`}
        >
          <Blend size={16} />
        </button>
        <button
          title="Toggle theme"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
        <button
          title="Board configuration"
          data-tour="tour-settings"
          onClick={onOpenSettings}
          className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <Settings size={16} />
        </button>
        <button
          title="Take the tour"
          onClick={onOpenTour}
          className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <HelpCircle size={16} />
        </button>
      </div>

      {extractOpen && <ExtractModal onClose={() => setExtractOpen(false)} />}
    </header>
  );
}
