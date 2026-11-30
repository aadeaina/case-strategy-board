import { Trash2, ShieldCheck, MapPin } from 'lucide-react';
import { useStore } from '../../lib/store';
import { SourceRefsField } from './SourceRefsField';
import type { Confidence } from '../../lib/types';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
        {label}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  'cb-input w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100';

export function InspectorPanel() {
  const selectedEntityId = useStore((s) => s.selectedEntityId);
  const selectedConnectionId = useStore((s) => s.selectedConnectionId);
  const entities = useStore((s) => s.entities);
  const connections = useStore((s) => s.connections);
  const entityTypes = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId)?.entityTypes ?? []);
  const relationshipTypes = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId)?.relationshipTypes ?? []);
  const updateEntity = useStore((s) => s.updateEntity);
  const deleteEntity = useStore((s) => s.deleteEntity);
  const updateConnection = useStore((s) => s.updateConnection);
  const deleteConnection = useStore((s) => s.deleteConnection);
  const setView = useStore((s) => s.setView);
  const setPlacingEntityId = useStore((s) => s.setPlacingEntityId);

  const entity = entities.find((e) => e.id === selectedEntityId);
  const connection = connections.find((c) => c.id === selectedConnectionId);

  if (!entity && !connection) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-neutral-400">
        <ShieldCheck size={22} className="text-neutral-300 dark:text-neutral-600" />
        Select an entity or a connection on the board to view and edit its details.
      </div>
    );
  }

  if (entity) {
    const type = entityTypes.find((t) => t.id === entity.typeId);
    return (
      <div className="flex h-full flex-col overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Entity</span>
          <button
            onClick={() => deleteEntity(entity.id)}
            className="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
            title="Delete entity"
          >
            <Trash2 size={15} />
          </button>
        </div>

        <Field label="Type">
          <select
            className={inputClass}
            value={entity.typeId}
            onChange={(e) => updateEntity(entity.id, { typeId: e.target.value })}
          >
            {entityTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Name">
          <input
            className={inputClass}
            value={entity.name}
            onChange={(e) => updateEntity(entity.id, { name: e.target.value })}
          />
        </Field>

        <Field label="Description">
          <textarea
            className={inputClass}
            rows={4}
            value={entity.description}
            onChange={(e) => updateEntity(entity.id, { description: e.target.value })}
          />
        </Field>

        <Field label="Date (for timeline)">
          <input
            type="date"
            className={inputClass}
            value={entity.dateISO ?? ''}
            onChange={(e) => updateEntity(entity.id, { dateISO: e.target.value || undefined })}
          />
        </Field>

        <Field label="Location (for map)">
          <div className="flex gap-2">
            <input
              type="number"
              step="any"
              placeholder="Latitude"
              className={inputClass}
              value={entity.geo?.lat ?? ''}
              onChange={(e) => {
                const lat = e.target.value === '' ? undefined : Number(e.target.value);
                updateEntity(entity.id, {
                  geo: lat === undefined ? undefined : { lat, lng: entity.geo?.lng ?? 0 },
                });
              }}
            />
            <input
              type="number"
              step="any"
              placeholder="Longitude"
              className={inputClass}
              value={entity.geo?.lng ?? ''}
              onChange={(e) => {
                const lng = e.target.value === '' ? undefined : Number(e.target.value);
                updateEntity(entity.id, {
                  geo: lng === undefined ? undefined : { lat: entity.geo?.lat ?? 0, lng },
                });
              }}
            />
          </div>
          <button
            onClick={() => {
              setView('map');
              setPlacingEntityId(entity.id);
            }}
            className="mt-1.5 flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
          >
            <MapPin size={12} /> Place on map
          </button>
        </Field>

        <Field label="Image URL">
          <input
            className={inputClass}
            value={entity.imageUrl ?? ''}
            onChange={(e) => updateEntity(entity.id, { imageUrl: e.target.value || undefined })}
            placeholder="https://…"
          />
        </Field>

        {type?.fields.map((f) => (
          <Field key={f.key} label={f.label}>
            <input
              className={inputClass}
              value={entity.customFields[f.key] ?? ''}
              onChange={(e) =>
                updateEntity(entity.id, { customFields: { ...entity.customFields, [f.key]: e.target.value } })
              }
            />
          </Field>
        ))}

        <SourceRefsField target={{ entityId: entity.id }} refs={entity.sourceRefs ?? []} />

        <div className="cb-meta mt-4 rounded-md bg-neutral-50 p-3 text-[11px] text-neutral-400 dark:bg-neutral-800/50">
          <p>
            Logged by {entity.createdBy}
            {entity.origin === 'ai' ? ' · from an AI suggestion' : ''}
          </p>
          <p>Created {new Date(entity.createdAt).toLocaleString()}</p>
          <p>Updated {new Date(entity.updatedAt).toLocaleString()}</p>
        </div>
      </div>
    );
  }

  if (connection) {
    const source = entities.find((e) => e.id === connection.sourceId);
    const target = entities.find((e) => e.id === connection.targetId);
    return (
      <div className="flex h-full flex-col overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Connection</span>
          <button
            onClick={() => deleteConnection(connection.id)}
            className="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
            title="Delete connection"
          >
            <Trash2 size={15} />
          </button>
        </div>

        <p className="mb-3 text-sm text-neutral-600 dark:text-neutral-300">
          <span className="font-semibold">{source?.name ?? '—'}</span> &rarr;{' '}
          <span className="font-semibold">{target?.name ?? '—'}</span>
        </p>

        <Field label="Relationship type">
          <select
            className={inputClass}
            value={connection.relationshipTypeId}
            onChange={(e) => updateConnection(connection.id, { relationshipTypeId: e.target.value })}
          >
            {relationshipTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Confidence">
          <select
            className={inputClass}
            value={connection.confidence ?? 'confirmed'}
            onChange={(e) => updateConnection(connection.id, { confidence: e.target.value as Confidence })}
          >
            <option value="confirmed">Confirmed</option>
            <option value="suspected">Suspected</option>
            <option value="disproven">Disproven</option>
          </select>
        </Field>

        <Field label="Note">
          <textarea
            className={inputClass}
            rows={4}
            value={connection.note}
            onChange={(e) => updateConnection(connection.id, { note: e.target.value })}
          />
        </Field>

        <SourceRefsField target={{ connectionId: connection.id }} refs={connection.sourceRefs ?? []} />

        <div className="cb-meta mt-4 rounded-md bg-neutral-50 p-3 text-[11px] text-neutral-400 dark:bg-neutral-800/50">
          <p>
            Logged by {connection.createdBy}
            {connection.origin === 'ai' ? ' · from an AI suggestion' : ''}
          </p>
          <p>Created {new Date(connection.createdAt).toLocaleString()}</p>
        </div>
      </div>
    );
  }

  return null;
}
