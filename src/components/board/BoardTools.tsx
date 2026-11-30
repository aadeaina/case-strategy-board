import { useEffect, useRef, useState } from 'react';
import { Crosshair, Route, Filter, Network, SquareDashed, X, Undo2, Bookmark, Trash2 } from 'lucide-react';
import { useStore, filtersActive, EMPTY_FILTERS } from '../../lib/store';
import type { Confidence } from '../../lib/types';

const CONFIDENCES: { id: Confidence; label: string }[] = [
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'suspected', label: 'Suspected' },
  { id: 'disproven', label: 'Disproven' },
];

const toolBtn =
  'flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-300 dark:hover:bg-neutral-800';
const activeBtn = 'is-active bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200';

export function BoardTools({
  focusHops,
  onFocus,
  pathMode,
  pathCount,
  onTogglePath,
  onLayout,
  canUndoLayout,
  onUndoLayout,
  onAddFrame,
}: {
  focusHops: 0 | 1 | 2;
  onFocus: () => void;
  pathMode: boolean;
  pathCount: number;
  onTogglePath: () => void;
  onLayout: () => void;
  canUndoLayout: boolean;
  onUndoLayout: () => void;
  onAddFrame: () => void;
}) {
  const selectedEntityId = useStore((s) => s.selectedEntityId);
  const highlight = useStore((s) => s.highlight);
  const setHighlight = useStore((s) => s.setHighlight);
  const filters = useStore((s) => s.filters);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  // Close on Escape or a press anywhere outside, sidebar and toolbar included.
  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [filterOpen]);

  return (
    <div className="cb-board-tools pointer-events-none absolute left-3 top-3 z-10 flex flex-col items-start gap-2">
      <div className="cb-tools-bar pointer-events-auto flex items-center gap-0.5 rounded-lg border border-neutral-200 bg-white p-1 shadow-sm dark:border-neutral-700 dark:bg-neutral-900">
        <button
          className={`${toolBtn} ${focusHops ? activeBtn : ''}`}
          onClick={onFocus}
          disabled={!selectedEntityId && !focusHops}
          title={selectedEntityId ? 'Focus on the selected entity (click again for 2 links out)' : 'Select an entity to focus on it'}
        >
          <Crosshair size={14} /> {focusHops === 2 ? 'Focus · 2 links' : focusHops === 1 ? 'Focus · 1 link' : 'Focus'}
        </button>
        <button
          className={`${toolBtn} ${pathMode ? activeBtn : ''}`}
          onClick={onTogglePath}
          title="Find how two entities are connected"
        >
          <Route size={14} /> {pathMode ? `Pick ${2 - pathCount} more` : 'Path'}
        </button>
        <div className="relative" ref={filterRef}>
          <button
            className={`${toolBtn} ${filtersActive(filters) ? activeBtn : ''}`}
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
          >
            <Filter size={14} /> Filter
          </button>
          {filterOpen && <FilterPopover />}
        </div>
        <span className="mx-0.5 h-5 w-px bg-neutral-200 dark:bg-neutral-700" />
        {canUndoLayout ? (
          <button className={toolBtn} onClick={onUndoLayout}>
            <Undo2 size={14} /> Undo layout
          </button>
        ) : (
          <button className={toolBtn} onClick={onLayout} title="Arrange entities left to right by their connections">
            <Network size={14} /> Tidy layout
          </button>
        )}
        <button className={toolBtn} onClick={onAddFrame} title="Add a labelled frame; entities inside move with it">
          <SquareDashed size={14} /> Frame
        </button>
      </div>

      {highlight && (
        <div className="cb-highlight-chip pointer-events-auto flex max-w-md items-center gap-2 rounded-full border border-neutral-200 bg-white py-1 pl-3 pr-1 text-xs text-neutral-700 shadow-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
          <span className="truncate">{highlight.label}</span>
          <button
            onClick={() => setHighlight(null)}
            aria-label="Clear highlight"
            className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
          >
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

function FilterPopover() {
  const activeCaseId = useStore((s) => s.activeCaseId);
  const entityTypes = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId)?.entityTypes ?? []);
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);
  const clearFilters = useStore((s) => s.clearFilters);
  const allViews = useStore((s) => s.savedViews);
  const views = allViews.filter((v) => v.caseId === activeCaseId);
  const saveView = useStore((s) => s.saveView);
  const deleteView = useStore((s) => s.deleteView);
  const [viewName, setViewName] = useState('');

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  return (
    <>
      <div
        role="dialog"
        aria-label="Filter the board"
        className="cb-menu absolute left-0 top-full z-50 mt-1.5 w-72 rounded-lg border border-neutral-200 bg-white p-3 text-sm shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
      >
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Entity types</p>
        <div className="mb-3 flex flex-wrap gap-1">
          {entityTypes.map((t) => {
            const on = filters.typeIds.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => setFilters({ typeIds: toggle(filters.typeIds, t.id) })}
                aria-pressed={on}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                  on
                    ? 'border-transparent text-white'
                    : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
                }`}
                style={on ? { background: t.color } : undefined}
              >
                {!on && <span className="h-2 w-2 rounded-full" style={{ background: t.color }} />}
                {t.name}
              </button>
            );
          })}
        </div>

        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Connection confidence</p>
        <div className="mb-3 flex gap-1">
          {CONFIDENCES.map((c) => {
            const on = filters.confidences.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => setFilters({ confidences: toggle(filters.confidences, c.id) })}
                aria-pressed={on}
                className={`rounded-full border px-2 py-0.5 text-xs ${
                  on
                    ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
                    : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Dated between</p>
        <div className="mb-3 flex items-center gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={filters.dateFrom ?? ''}
            onChange={(e) => setFilters({ dateFrom: e.target.value || undefined })}
            className="cb-input min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-1.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
          />
          <span className="text-xs text-neutral-400">to</span>
          <input
            type="date"
            aria-label="To date"
            value={filters.dateTo ?? ''}
            onChange={(e) => setFilters({ dateTo: e.target.value || undefined })}
            className="cb-input min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-1.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
          />
        </div>

        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Added by</p>
        <select
          aria-label="Added by"
          value={filters.origin}
          onChange={(e) => setFilters({ origin: e.target.value as typeof filters.origin })}
          className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-1.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
        >
          <option value="all">Anyone</option>
          <option value="human">People only</option>
          <option value="ai">Accepted AI suggestions only</option>
        </select>

        <div className="flex items-center justify-between border-t border-neutral-100 pt-2.5 dark:border-neutral-800">
          <button
            onClick={clearFilters}
            disabled={!filtersActive(filters)}
            className="text-xs font-medium text-neutral-500 hover:text-neutral-800 disabled:opacity-40 dark:hover:text-neutral-200"
          >
            Clear filters
          </button>
        </div>

        <p className="mb-1.5 mt-3 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Saved views</p>
        {views.length === 0 && <p className="mb-2 text-xs text-neutral-400">Save the filters above to switch back to them later.</p>}
        <div className="mb-2 space-y-0.5">
          {views.map((v) => (
            <div key={v.id} className="group flex items-center gap-1">
              <button
                onClick={() => setFilters({ ...EMPTY_FILTERS, ...v.filters })}
                className="flex min-w-0 flex-1 items-center gap-1.5 rounded px-1.5 py-1 text-left text-xs text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Bookmark size={12} className="shrink-0 text-neutral-400" />
                <span className="truncate">{v.name}</span>
              </button>
              <button
                onClick={() => deleteView(v.id)}
                aria-label={`Delete view ${v.name}`}
                className="rounded p-1 text-neutral-400 opacity-0 hover:text-red-500 group-hover:opacity-100"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            saveView(viewName);
            setViewName('');
          }}
        >
          <input
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            placeholder="Name this view"
            aria-label="View name"
            className="cb-input min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
          />
          <button
            type="submit"
            disabled={!filtersActive(filters) || !viewName.trim()}
            className="rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900"
          >
            Save
          </button>
        </form>
      </div>
    </>
  );
}
