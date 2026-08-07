import { useEffect, useState } from 'react';
import { useStore } from './lib/store';
import { useCollabPeers, setLocalSelection } from './lib/collab';
import { Sidebar } from './components/sidebar/Sidebar';
import { Toolbar } from './components/Toolbar';
import { BoardView } from './components/board/BoardView';
import { TimelineView } from './components/timeline/TimelineView';
import { MapView } from './components/map/MapView';
import { InspectorPanel } from './components/inspector/InspectorPanel';
import { SettingsModal } from './components/settings/SettingsModal';
import { ProductTour } from './components/tour/ProductTour';

function App() {
  const view = useStore((s) => s.view);
  const theme = useStore((s) => s.theme);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const selectedEntityId = useStore((s) => s.selectedEntityId);
  const hasSelection = useStore((s) => Boolean(s.selectedEntityId || s.selectedConnectionId));
  const onboardingComplete = useStore((s) => s.onboardingComplete);
  const setOnboardingComplete = useStore((s) => s.setOnboardingComplete);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const collab = useCollabPeers();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    setLocalSelection(selectedEntityId);
  }, [selectedEntityId]);

  useEffect(() => {
    if (!onboardingComplete && activeCaseId) setTourOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishTour = () => {
    setTourOpen(false);
    setOnboardingComplete(true);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-100 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar onOpenSettings={() => setSettingsOpen(true)} onOpenTour={() => setTourOpen(true)} collab={collab} />
        <div className="min-h-0 flex-1" data-tour="tour-canvas">
          {activeCaseId ? (
            view === 'board' ? (
              <BoardView peers={collab.peers} />
            ) : view === 'timeline' ? (
              <TimelineView />
            ) : (
              <MapView />
            )
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-neutral-400">
              Create a case to get started.
            </div>
          )}
        </div>
      </div>
      <div
        data-tour="tour-inspector"
        className={`shrink-0 overflow-hidden border-neutral-200 bg-white transition-[width] duration-200 ease-out dark:border-neutral-700 dark:bg-neutral-900 ${
          hasSelection ? 'w-72 border-l' : 'w-0 border-l-0'
        }`}
      >
        <div className="h-full w-72">
          <InspectorPanel />
        </div>
      </div>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {tourOpen && <ProductTour onFinish={finishTour} />}
    </div>
  );
}

export default App;
