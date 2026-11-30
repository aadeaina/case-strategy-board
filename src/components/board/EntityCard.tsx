import { useStore } from '../../lib/store';
import { ICONS } from '../../lib/icons';
import type { EntityRecord } from '../../lib/types';

export function EntityCard({
  entity,
  selected,
  onClick,
  className = '',
}: {
  entity: EntityRecord;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const entityType = useStore((s) =>
    s.cases.find((c) => c.id === entity.caseId)?.entityTypes.find((t) => t.id === entity.typeId),
  );
  const color = entityType?.color ?? '#64748b';
  const Icon = ICONS[entityType?.icon ?? 'circle'];

  return (
    <div
      onClick={onClick}
      className={`cb-card ${selected ? 'is-selected' : ''} w-56 cursor-pointer rounded-lg border bg-white shadow-md transition-shadow hover:shadow-lg dark:bg-neutral-800 ${className}`}
      style={{
        ['--type-color' as string]: color,
        borderColor: selected ? color : '#d4d4d8',
        borderWidth: selected ? 2 : 1,
        boxShadow: selected ? `0 0 0 3px ${color}33` : undefined,
      }}
    >
      <div
        className="cb-card-head flex items-center gap-2 rounded-t-lg px-3 py-2"
        style={{ background: `${color}1a`, borderBottom: `1px solid ${color}44` }}
      >
        <div className="cb-card-icon flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: color }}>
          <Icon size={13} color="white" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="cb-card-title truncate text-xs font-semibold text-neutral-800 dark:text-neutral-100">{entity.name}</p>
          <p className="cb-card-type truncate text-[10px] uppercase tracking-wide" style={{ color }}>
            {entityType?.name ?? 'Unknown type'}
          </p>
        </div>
      </div>

      {entity.imageUrl ? <img src={entity.imageUrl} alt="" className="h-24 w-full object-cover" /> : null}

      <div className="cb-card-body px-3 py-2">
        <p className="cb-card-desc line-clamp-3 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
          {entity.description || 'No description yet.'}
        </p>
      </div>
    </div>
  );
}
