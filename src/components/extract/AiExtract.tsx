import { useState } from 'react';
import { Wand2, BadgeCheck, CircleAlert, Link2 } from 'lucide-react';
import { useStore } from '../../lib/store';
import { extractFromText, type ExtractedConnection, type ExtractedEntity } from '../../lib/ai/tasks';
import { AiError } from '../../lib/ai/client';
import type { SourceRecord, SourceRef } from '../../lib/types';
import { Spinner } from '../common/Spinner';

const PROVISIONAL_SOURCE_ID = 'pending-source';

/**
 * Paste text → the model proposes entities and connections in this board's
 * own types → the user reviews every row → accepted rows are added with a
 * citation back to the text, which is saved as a source.
 */
export function AiExtract({ onClose }: { onClose: () => void }) {
  const activeCase = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId));
  const activeCaseId = useStore((s) => s.activeCaseId);
  const allEntities = useStore((s) => s.entities);
  const allConnections = useStore((s) => s.connections);
  const allSources = useStore((s) => s.sources);
  const officerName = useStore((s) => s.officerName);
  const addSource = useStore((s) => s.addSource);
  const bulkAddEntities = useStore((s) => s.bulkAddEntities);
  const bulkAddConnections = useStore((s) => s.bulkAddConnections);
  const linkSource = useStore((s) => s.linkSource);

  const entityTypes = activeCase?.entityTypes ?? [];
  const relationshipTypes = activeCase?.relationshipTypes ?? [];

  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ entities: ExtractedEntity[]; connections: ExtractedConnection[] } | null>(null);
  const [keepEntity, setKeepEntity] = useState<boolean[]>([]);
  const [keepConn, setKeepConn] = useState<boolean[]>([]);
  const [typeOf, setTypeOf] = useState<string[]>([]);

  const run = async () => {
    if (!activeCase) return;
    setBusy(true);
    setError('');
    const source: SourceRecord = {
      id: PROVISIONAL_SOURCE_ID,
      caseId: activeCaseId,
      title: title || 'Pasted text',
      kind: 'text',
      content: text,
      createdAt: new Date().toISOString(),
      createdBy: officerName,
    };
    try {
      const r = await extractFromText(
        {
          caseRecord: activeCase,
          entities: allEntities.filter((e) => e.caseId === activeCaseId),
          connections: allConnections.filter((c) => c.caseId === activeCaseId),
          sources: allSources.filter((s) => s.caseId === activeCaseId),
        },
        source,
      );
      setResult(r);
      setKeepEntity(r.entities.map(() => true));
      setKeepConn(r.connections.map((c) => c.confidence === 'confirmed'));
      setTypeOf(r.entities.map((e) => e.typeId));
    } catch (e) {
      setError(e instanceof AiError ? e.message : 'Extraction failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const add = () => {
    if (!result) return;
    const sourceId = addSource({ title: title || `Extracted ${new Date().toLocaleDateString()}`, content: text, kind: 'text' });
    const ref = (quote: string, verified: boolean): SourceRef[] => [{ sourceId, quote, verified: quote ? verified : true }];

    const accepted = result.entities.map((e, i) => ({ ...e, typeId: typeOf[i] })).filter((_, i) => keepEntity[i]);
    const fresh = accepted.filter((e) => !e.existingId);
    const newIds = bulkAddEntities(
      fresh.map((e) => ({
        typeId: e.typeId,
        name: e.name,
        description: e.description,
        dateISO: e.dateISO,
        sourceRefs: ref(e.quote, e.verified),
        origin: 'ai' as const,
      })),
    );
    // Entities that already exist get the new citation instead of a duplicate.
    accepted.filter((e) => e.existingId).forEach((e) => linkSource({ entityId: e.existingId! }, ref(e.quote, e.verified)[0]));

    const idByName = new Map<string, string>();
    allEntities.filter((e) => e.caseId === activeCaseId).forEach((e) => idByName.set(e.name.toLowerCase(), e.id));
    fresh.forEach((e, i) => idByName.set(e.name.toLowerCase(), newIds[i]));
    const conns = result.connections
      .filter((_, i) => keepConn[i])
      .map((c) => ({ ...c, s: idByName.get(c.source.toLowerCase()), t: idByName.get(c.target.toLowerCase()) }))
      .filter((c) => c.s && c.t);
    if (conns.length) {
      bulkAddConnections(
        conns.map((c) => ({
          sourceId: c.s!,
          targetId: c.t!,
          relationshipTypeId: c.relationshipTypeId,
          confidence: c.confidence,
          sourceRefs: ref(c.quote, c.verified),
          origin: 'ai' as const,
        })),
      );
    }
    onClose();
  };

  if (!result) {
    return (
      <>
        <p className="mb-3 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          The model reads the text and proposes entities and connections using this board’s types, each with the passage that
          supports it. You review everything before it is added; the text is saved as a source.
        </p>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title, e.g. Witness statement, 12 March"
          aria-label="Source title"
          className="cb-input mb-2 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          placeholder="Paste a report, interview notes, an email thread or a transcript…"
          aria-label="Text to extract from"
          className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        />
        {error && <p className="mb-2 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
        <div className="flex items-center justify-end gap-2">
          {busy && <span className="mr-auto text-xs text-neutral-400">Reading the text… this can take up to a minute.</span>}
          <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
            Cancel
          </button>
          <button
            onClick={run}
            disabled={!text.trim() || entityTypes.length === 0 || busy}
            className="flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40 dark:bg-white dark:text-neutral-900"
          >
            {busy ? <Spinner /> : <Wand2 size={14} />} Extract
          </button>
        </div>
        {entityTypes.length === 0 && (
          <p className="mt-2 text-xs text-red-500">This board has no entity types yet. Add some in Board configuration first.</p>
        )}
      </>
    );
  }

  const nEntities = keepEntity.filter(Boolean).length;
  const nConns = keepConn.filter(Boolean).length;
  const Quote = ({ quote, verified }: { quote: string; verified: boolean }) =>
    quote ? (
      <span className="mt-0.5 flex items-start gap-1 text-[11px] italic text-neutral-500 dark:text-neutral-400">
        {verified ? (
          <BadgeCheck size={12} className="mt-px shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Quote found in text" />
        ) : (
          <CircleAlert size={12} className="mt-px shrink-0 text-amber-600 dark:text-amber-400" aria-label="Quote not found in text" />
        )}
        <span className="line-clamp-2">“{quote}”</span>
      </span>
    ) : null;

  return (
    <>
      <div className="max-h-[52vh] space-y-4 overflow-y-auto pr-1">
        <section>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
            Entities ({nEntities} of {result.entities.length} selected)
          </p>
          {result.entities.length === 0 && <p className="text-sm text-neutral-400">The model found nothing that fits this board’s types.</p>}
          <div className="space-y-1.5">
            {result.entities.map((e, i) => (
              <label key={i} className="flex items-start gap-2 rounded-md border border-neutral-200 p-2 dark:border-neutral-700">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={keepEntity[i] ?? false}
                  onChange={(ev) => setKeepEntity((k) => k.map((v, j) => (j === i ? ev.target.checked : v)))}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-neutral-800 dark:text-neutral-100">{e.name}</span>
                    {e.dateISO && <span className="shrink-0 font-mono text-[11px] text-neutral-400">{e.dateISO}</span>}
                    {e.existingId && (
                      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                        <Link2 size={10} /> on board: adds citation
                      </span>
                    )}
                  </span>
                  {e.description && <span className="block text-xs text-neutral-500 dark:text-neutral-400">{e.description}</span>}
                  <Quote quote={e.quote} verified={e.verified} />
                </span>
                {!e.existingId && (
                  <select
                    aria-label={`Type for ${e.name}`}
                    value={typeOf[i]}
                    onChange={(ev) => setTypeOf((t) => t.map((v, j) => (j === i ? ev.target.value : v)))}
                    className="cb-input shrink-0 rounded border border-neutral-200 bg-white px-1.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
                  >
                    {entityTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            ))}
          </div>
        </section>

        {result.connections.length > 0 && (
          <section>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              Connections ({nConns} of {result.connections.length} selected; suspected ones start unticked)
            </p>
            <div className="space-y-1.5">
              {result.connections.map((c, i) => {
                const rel = relationshipTypes.find((r) => r.id === c.relationshipTypeId);
                return (
                  <label
                    key={i}
                    className={`flex items-start gap-2 rounded-md border p-2 ${
                      c.confidence === 'suspected' ? 'border-dashed' : ''
                    } border-neutral-200 dark:border-neutral-700`}
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={keepConn[i] ?? false}
                      onChange={(ev) => setKeepConn((k) => k.map((v, j) => (j === i ? ev.target.checked : v)))}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="text-sm text-neutral-700 dark:text-neutral-200">
                        <span className="font-medium">{c.source}</span>{' '}
                        <span style={{ color: rel?.color }} className="font-medium">
                          {rel?.name ?? 'related to'}
                        </span>{' '}
                        <span className="font-medium">{c.target}</span>
                        <span className="ml-1.5 text-[11px] text-neutral-400">{c.confidence}</span>
                      </span>
                      <Quote quote={c.quote} verified={c.verified} />
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <button onClick={() => setResult(null)} className="mr-auto rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          Back to text
        </button>
        <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          Cancel
        </button>
        <button
          onClick={add}
          disabled={nEntities + nConns === 0}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          Add to board
        </button>
      </div>
    </>
  );
}
