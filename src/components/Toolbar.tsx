import { useRef, useState } from 'react';
import { LayoutGrid, GanttChartSquare, Settings, Moon, Sun, Download, Upload, MoreVertical } from 'lucide-react';
import { useStore } from '../lib/store';

export function Toolbar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const activeCaseId = useStore((s) => s.activeCaseId);
  const activeCase = useStore((s) => s.cases.find((c) => c.id === activeCaseId));
  const updateCase = useStore((s) => s.updateCase);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const exportCase = useStore((s) => s.exportCase);
  const importCase = useStore((s) => s.importCase);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white px-4 dark:border-neutral-700 dark:bg-neutral-900">
      <input
        value={activeCase?.name ?? ''}
        onChange={(e) => activeCaseId && updateCase(activeCaseId, { name: e.target.value })}
        className="min-w-0 flex-1 truncate bg-transparent text-sm font-semibold text-neutral-800 outline-none dark:text-neutral-100"
      />

      <div className="flex shrink-0 items-center rounded-md border border-neutral-200 p-0.5 dark:border-neutral-700">
        <button
          onClick={() => setView('board')}
          className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
            view === 'board'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <LayoutGrid size={13} /> Board
        </button>
        <button
          onClick={() => setView('timeline')}
          className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium ${
            view === 'timeline'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
              : 'text-neutral-500 hover:text-neutral-800'
          }`}
        >
          <GanttChartSquare size={13} /> Timeline
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 border-l border-neutral-200 pl-2 dark:border-neutral-700">
        <div className="relative">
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
              <div className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-md border border-neutral-200 bg-white py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-800">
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
          title="Toggle theme"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
        <button
          title="Board configuration"
          onClick={onOpenSettings}
          className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
}
