import { useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { Sidebar } from './components/sidebar/Sidebar';
import { Toolbar } from './components/Toolbar';
import { BoardView } from './components/board/BoardView';
import { TimelineView } from './components/timeline/TimelineView';
import { InspectorPanel } from './components/inspector/InspectorPanel';
import { SettingsModal } from './components/settings/SettingsModal';

function App() {
  const view = useStore((s) => s.view);
  const theme = useStore((s) => s.theme);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-100 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar onOpenSettings={() => setSettingsOpen(true)} />
        <div className="min-h-0 flex-1">
          {activeCaseId ? (
            view === 'board' ? <BoardView /> : <TimelineView />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-neutral-400">
              Create a case to get started.
            </div>
          )}
        </div>
      </div>
      <div className="w-72 shrink-0 border-l border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900">
        <InspectorPanel />
      </div>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

export default App;
