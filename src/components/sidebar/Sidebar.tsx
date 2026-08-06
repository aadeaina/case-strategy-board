import { useState } from 'react';
import { Search, Plus, Folder, Trash2 } from 'lucide-react';
import { useStore } from '../../lib/store';
import { ICONS } from '../../lib/icons';
import { NewCaseModal } from './NewCaseModal';

export function Sidebar() {
  const cases = useStore((s) => s.cases);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const setActiveCase = useStore((s) => s.setActiveCase);
  const deleteCase = useStore((s) => s.deleteCase);
  const entityTypes = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId)?.entityTypes ?? []);
  const addEntity = useStore((s) => s.addEntity);
  const searchQuery = useStore((s) => s.searchQuery);
  const setSearchQuery = useStore((s) => s.setSearchQuery);

  const [newCaseOpen, setNewCaseOpen] = useState(false);

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900">
      <div className="border-b border-neutral-200 p-3 dark:border-neutral-700">
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-neutral-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search entities…"
            className="w-full rounded-md border border-neutral-300 bg-neutral-50 py-1.5 pl-8 pr-2 text-sm dark:border-neutral-600 dark:bg-neutral-800"
          />
        </div>
      </div>

      <div className="border-b border-neutral-200 p-3 dark:border-neutral-700">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Boards</span>
          <button
            onClick={() => setNewCaseOpen(true)}
            title="New board"
            aria-label="New board"
            className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
          >
            <Plus size={14} />
          </button>
        </div>
        <div className="space-y-0.5">
          {cases.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer ${
                c.id === activeCaseId
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
              }`}
              onClick={() => setActiveCase(c.id)}
            >
              <Folder size={13} className="shrink-0" />
              <span className="flex-1 truncate">{c.name}</span>
              {cases.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete board "${c.name}"? This removes all its entities and connections.`)) {
                      deleteCase(c.id);
                    }
                  }}
                  className="hidden shrink-0 group-hover:block"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
          Add to board
        </span>
        {entityTypes.length === 0 && (
          <p className="text-xs text-neutral-400">
            No entity types yet. Add some in <span className="font-medium">Board configuration</span>.
          </p>
        )}
        <div className="space-y-1">
          {entityTypes.map((type) => {
            const Icon = ICONS[type.icon];
            return (
              <button
                key={type.id}
                onClick={() =>
                  addEntity(type.id, {
                    x: 120 + Math.random() * 280,
                    y: 120 + Math.random() * 200,
                  })
                }
                className="flex w-full items-center gap-2 rounded-md border border-neutral-200 px-2.5 py-2 text-left text-sm text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <div
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                  style={{ background: type.color }}
                >
                  <Icon size={11} color="white" />
                </div>
                {type.name}
              </button>
            );
          })}
        </div>
      </div>

      {newCaseOpen && <NewCaseModal onClose={() => setNewCaseOpen(false)} />}
    </aside>
  );
}
