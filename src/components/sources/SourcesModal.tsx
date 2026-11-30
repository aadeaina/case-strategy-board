import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Link2, Upload, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useStore } from '../../lib/store';
import { locateQuote } from '../../lib/sources';
import type { SourceRecord } from '../../lib/types';

const TEXT_FILE_TYPES = '.txt,.md,.markdown,.csv,.json,.html,.htm,.log,.eml';

function htmlToText(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style').forEach((el) => el.remove());
  return doc.body.textContent?.replace(/\n{3,}/g, '\n\n').trim() ?? '';
}

export function SourcesModal() {
  const view = useStore((s) => s.sourcesView);
  const close = useStore((s) => s.closeSources);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const allSources = useStore((s) => s.sources);
  const sources = useMemo(() => allSources.filter((src) => src.caseId === activeCaseId), [allSources, activeCaseId]);
  const [selectedId, setSelectedId] = useState<string | 'new' | null>(view?.sourceId ?? sources[0]?.id ?? 'new');
  const selected = sources.find((s) => s.id === selectedId);

  return (
    <Modal title="Sources" onClose={close} width={860}>
      <div className="flex h-[min(62vh,560px)] gap-4">
        <div className="flex w-56 shrink-0 flex-col">
          <button
            onClick={() => setSelectedId('new')}
            className={`mb-2 flex items-center gap-1.5 rounded-md border border-dashed px-2.5 py-2 text-sm font-medium ${
              selectedId === 'new'
                ? 'border-neutral-900 text-neutral-900 dark:border-white dark:text-white'
                : 'border-neutral-300 text-neutral-500 hover:text-neutral-800 dark:border-neutral-600 dark:hover:text-neutral-200'
            }`}
          >
            <Plus size={14} /> Add source
          </button>
          <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
            {sources.length === 0 && (
              <p className="px-1 text-xs leading-relaxed text-neutral-400">
                Sources are the documents behind the board: reports, notes, transcripts, links. Entities and connections can cite
                them, and the assistant reads them when it answers.
              </p>
            )}
            {sources.map((src) => (
              <button
                key={src.id}
                onClick={() => setSelectedId(src.id)}
                className={`cb-board-row flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm ${
                  src.id === selectedId
                    ? 'is-active bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                    : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
                }`}
              >
                {src.kind === 'url' ? <Link2 size={14} className="mt-0.5 shrink-0" /> : <FileText size={14} className="mt-0.5 shrink-0" />}
                <span className="min-w-0">
                  <span className="block truncate">{src.title}</span>
                  <span className="block text-[11px] opacity-60">{src.content.length.toLocaleString()} characters</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-0 flex-1 border-l border-neutral-200 pl-4 dark:border-neutral-700">
          {selectedId === 'new' || !selected ? (
            <AddSourceForm onAdded={(id) => setSelectedId(id)} />
          ) : (
            <SourceViewer key={selected.id} source={selected} quote={view?.sourceId === selected.id ? view.quote : undefined} />
          )}
        </div>
      </div>
    </Modal>
  );
}

function AddSourceForm({ onAdded }: { onAdded: (id: string) => void }) {
  const addSource = useStore((s) => s.addSource);
  const [kind, setKind] = useState<SourceRecord['kind']>('text');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [fileError, setFileError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const canSave = content.trim().length > 0 && (kind !== 'url' || url.trim().length > 0);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex gap-1" role="tablist" aria-label="Source kind">
        {(
          [
            ['text', 'Paste text', FileText],
            ['url', 'Link + notes', Link2],
            ['file', 'Upload file', Upload],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={kind === id}
            onClick={() => setKind(id)}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium ${
              kind === id
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      <label className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-500">Title</label>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="e.g. Interview notes, 3 March"
        className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
      />

      {kind === 'url' && (
        <>
          <label className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-500">Link</label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
            className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
          />
        </>
      )}

      {kind === 'file' && (
        <div className="mb-3">
          <input
            ref={fileRef}
            type="file"
            accept={TEXT_FILE_TYPES}
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setFileError('');
              try {
                const raw = await file.text();
                setContent(/\.html?$/i.test(file.name) ? htmlToText(raw) : raw);
                if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
              } catch {
                setFileError('Could not read that file as text.');
              }
              e.target.value = '';
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm text-neutral-600 hover:bg-neutral-50 dark:border-neutral-600 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <Upload size={14} /> Choose a text file
          </button>
          <p className="mt-1 text-[11px] text-neutral-400">Plain text, Markdown, CSV, JSON, HTML or email (.eml). The text is stored on the board.</p>
          {fileError && <p className="mt-1 text-xs text-red-500">{fileError}</p>}
        </div>
      )}

      <label className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
        {kind === 'url' ? 'Notes or the page text' : 'Text'}
      </label>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={kind === 'url' ? 'Paste the relevant part of the page, or your notes on it…' : 'Paste a report, transcript or notes…'}
        className="cb-input min-h-0 w-full flex-1 resize-none rounded-md border border-neutral-300 bg-white px-2 py-1.5 font-mono text-[12.5px] leading-relaxed dark:border-neutral-600 dark:bg-neutral-800"
      />
      <div className="mt-3 flex justify-end">
        <button
          disabled={!canSave}
          onClick={() => onAdded(addSource({ title: title || (kind === 'url' ? url : ''), content, kind, url: kind === 'url' ? url : undefined }))}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          Add source
        </button>
      </div>
    </div>
  );
}

function SourceViewer({ source, quote }: { source: SourceRecord; quote?: string }) {
  const deleteSource = useStore((s) => s.deleteSource);
  const updateSource = useStore((s) => s.updateSource);
  const markRef = useRef<HTMLElement>(null);
  const range = quote ? locateQuote(source.content, quote) : null;
  const citedBy = useStore((s) =>
    [...s.entities, ...s.connections].filter((r) => r.sourceRefs?.some((ref) => ref.sourceId === source.id)).length,
  );

  useEffect(() => {
    markRef.current?.scrollIntoView({ block: 'center' });
  }, [quote]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-start gap-2">
        <input
          value={source.title}
          onChange={(e) => updateSource(source.id, { title: e.target.value })}
          aria-label="Source title"
          className="min-w-0 flex-1 bg-transparent text-base font-semibold text-neutral-800 outline-none dark:text-neutral-100"
        />
        <button
          onClick={() => {
            if (confirm(`Delete "${source.title}"? Citations pointing at it are removed too.`)) deleteSource(source.id);
          }}
          className="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
          title="Delete source"
          aria-label="Delete source"
        >
          <Trash2 size={15} />
        </button>
      </div>
      <p className="mb-3 text-xs text-neutral-400">
        Added by {source.createdBy} · {new Date(source.createdAt).toLocaleDateString()} · cited {citedBy} time{citedBy === 1 ? '' : 's'}
        {source.url && (
          <>
            {' · '}
            <a href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-neutral-700">
              open link
            </a>
          </>
        )}
      </p>
      {quote && !range && (
        <p className="mb-2 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          The cited passage is not in this source word for word: “{quote}”
        </p>
      )}
      <div className="cb-source-text min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap rounded-md bg-neutral-50 p-3 font-mono text-[12.5px] leading-relaxed text-neutral-700 dark:bg-neutral-800/50 dark:text-neutral-200">
        {range ? (
          <>
            {source.content.slice(0, range.start)}
            <mark ref={markRef} className="rounded bg-amber-200 px-0.5 text-neutral-900 dark:bg-amber-400/80">
              {source.content.slice(range.start, range.end)}
            </mark>
            {source.content.slice(range.end)}
          </>
        ) : (
          source.content
        )}
      </div>
    </div>
  );
}
