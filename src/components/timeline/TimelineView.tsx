import { useMemo } from 'react';
import { useStore } from '../../lib/store';
import { EntityCard } from '../board/EntityCard';

export function TimelineView() {
  const activeCaseId = useStore((s) => s.activeCaseId);
  const allEntities = useStore((s) => s.entities);
  const entities = useMemo(() => allEntities.filter((e) => e.caseId === activeCaseId), [allEntities, activeCaseId]);
  const searchQuery = useStore((s) => s.searchQuery.trim().toLowerCase());
  const selectedEntityId = useStore((s) => s.selectedEntityId);
  const selectEntity = useStore((s) => s.selectEntity);

  const filtered = useMemo(
    () =>
      entities.filter(
        (e) => !searchQuery || e.name.toLowerCase().includes(searchQuery) || e.description.toLowerCase().includes(searchQuery),
      ),
    [entities, searchQuery],
  );

  const dated = filtered
    .filter((e) => e.dateISO)
    .sort((a, b) => (a.dateISO! < b.dateISO! ? -1 : a.dateISO! > b.dateISO! ? 1 : 0));
  const undated = filtered.filter((e) => !e.dateISO);

  const groups = useMemo(() => {
    const map = new Map<string, typeof dated>();
    dated.forEach((e) => {
      const key = e.dateISO!;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    });
    return Array.from(map.entries());
  }, [dated]);

  if (filtered.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-neutral-400">
        No entities match your search.
      </div>
    );
  }

  return (
    <div className="cb-timeline h-full overflow-auto bg-neutral-50 p-8 dark:bg-neutral-900">
      {groups.length > 0 ? (
        <div className="relative flex min-w-max gap-10 pb-6">
          <div className="cb-timeline-rail absolute left-0 right-0 top-[46px] h-0.5 bg-neutral-300 dark:bg-neutral-700" />
          {groups.map(([date, items]) => (
            <div key={date} className="relative flex w-56 flex-col items-center">
              <div className="cb-date-pill mb-4 rounded-full bg-neutral-800 px-3 py-1 text-[11px] font-semibold text-white dark:bg-neutral-200 dark:text-neutral-900">
                {date}
              </div>
              <div className="cb-timeline-dot z-10 mb-4 h-3 w-3 rounded-full border-2 border-white bg-neutral-800 dark:border-neutral-900 dark:bg-neutral-200" />
              <div className="flex flex-col gap-4">
                {items.map((entity) => (
                  <EntityCard
                    key={entity.id}
                    entity={entity}
                    selected={entity.id === selectedEntityId}
                    onClick={() => selectEntity(entity.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {undated.length > 0 && (
        <div className="mt-10 border-t border-dashed border-neutral-300 pt-6 dark:border-neutral-700">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">Undated entities</p>
          <div className="flex flex-wrap gap-4">
            {undated.map((entity) => (
              <EntityCard
                key={entity.id}
                entity={entity}
                selected={entity.id === selectedEntityId}
                onClick={() => selectEntity(entity.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
