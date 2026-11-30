import { useState } from 'react';
import { BadgeCheck, CircleAlert, Plus, X } from 'lucide-react';
import { useStore } from '../../lib/store';
import { verifyQuote } from '../../lib/sources';
import type { SourceRef } from '../../lib/types';

type Target = { entityId: string } | { connectionId: string };

/** The "where did this come from" list on an entity or connection, plus a small form to cite a source. */
export function SourceRefsField({ target, refs }: { target: Target; refs: SourceRef[] }) {
  const activeCaseId = useStore((s) => s.activeCaseId);
  const allSources = useStore((s) => s.sources);
  const sources = allSources.filter((s) => s.caseId === activeCaseId);
  const linkSource = useStore((s) => s.linkSource);
  const unlinkSource = useStore((s) => s.unlinkSource);
  const openSources = useStore((s) => s.openSources);
  const [adding, setAdding] = useState(false);
  const [sourceId, setSourceId] = useState('');
  const [quote, setQuote] = useState('');

  const chosen = sourceId || sources[0]?.id || '';

  return (
    <div className="mb-3">
      <div className="mb-1 flex items-center justify-between">
        <label className="block text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
          Sources
        </label>
        {!adding && (
          <button
            onClick={() => (sources.length ? setAdding(true) : openSources())}
            className="flex items-center gap-0.5 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
          >
            <Plus size={12} /> {sources.length ? 'Cite' : 'Add a source'}
          </button>
        )}
      </div>

      {refs.length === 0 && !adding && <p className="text-xs text-neutral-400">Nothing cited yet.</p>}

      <div className="space-y-1.5">
        {refs.map((ref, i) => {
          const src = sources.find((s) => s.id === ref.sourceId);
          return (
            <div key={i} className="cb-citation group relative rounded-md border border-neutral-200 p-2 dark:border-neutral-700">
              <button className="block w-full text-left" onClick={() => openSources({ sourceId: ref.sourceId, quote: ref.quote })}>
                <span className="mb-0.5 flex items-center gap-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  {ref.verified ? (
                    <BadgeCheck size={12} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Quote found in source" />
                  ) : (
                    <CircleAlert size={12} className="shrink-0 text-amber-600 dark:text-amber-400" aria-label="Quote not found in source" />
                  )}
                  <span className="truncate">{src?.title ?? 'Deleted source'}</span>
                </span>
                {ref.quote && <span className="line-clamp-3 text-xs italic text-neutral-600 dark:text-neutral-300">“{ref.quote}”</span>}
              </button>
              <button
                onClick={() => unlinkSource(target, i)}
                aria-label="Remove citation"
                className="absolute right-1 top-1 rounded p-0.5 text-neutral-400 opacity-0 hover:text-red-500 group-hover:opacity-100"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>

      {adding && (
        <div className="mt-1.5 rounded-md border border-neutral-200 p-2 dark:border-neutral-700">
          <select
            aria-label="Source"
            value={chosen}
            onChange={(e) => setSourceId(e.target.value)}
            className="cb-input mb-1.5 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
          >
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <textarea
            aria-label="Quote"
            rows={3}
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="Paste the supporting passage (optional)"
            className="cb-input mb-1.5 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
          />
          <div className="flex justify-end gap-1.5">
            <button onClick={() => setAdding(false)} className="rounded px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              Cancel
            </button>
            <button
              onClick={() => {
                const src = sources.find((s) => s.id === chosen);
                linkSource(target, { sourceId: chosen, quote: quote.trim(), verified: !quote.trim() || verifyQuote(src, quote) });
                setQuote('');
                setAdding(false);
              }}
              disabled={!chosen}
              className="rounded bg-neutral-900 px-2 py-1 text-xs font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900"
            >
              Cite
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
