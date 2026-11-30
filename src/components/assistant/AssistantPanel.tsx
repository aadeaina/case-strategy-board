import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Sparkles, X, CornerDownLeft, BadgeCheck, CircleAlert, Crosshair, Check, Merge, FileText, Link2 } from 'lucide-react';
import { useStore } from '../../lib/store';
import { askBoard, reviewBoard, draftBriefing, type BoardAnswer, type MissingLink, type Duplicate, type Issue, type Briefing } from '../../lib/ai/tasks';
import { AiError } from '../../lib/ai/client';
import { currentBoard } from '../../lib/ai/board';
import { edgesWithin } from '../../lib/graph';
import { buildBriefingHtml, openBriefing } from '../../lib/briefing';
import type { SourceRef } from '../../lib/types';
import { Spinner } from '../common/Spinner';

type Tab = 'ask' | 'review' | 'brief';

const errorText = (e: unknown) => (e instanceof AiError ? e.message : 'Something went wrong. Try again.');

/** Floating assistant over the canvas: ask the board, review it, draft a briefing. Opens with ⌘K / Ctrl+K. */
export function AssistantPanel() {
  const open = useStore((s) => s.assistantOpen);
  const setOpen = useStore((s) => s.setAssistantOpen);
  const aiProvider = useStore((s) => s.aiProvider);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const [tab, setTab] = useState<Tab>('ask');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useStore.getState().assistantOpen);
        setTab('ask');
      } else if (e.key === 'Escape' && useStore.getState().assistantOpen) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Assistant"
      className="cb-assistant pointer-events-auto absolute bottom-4 left-1/2 z-30 flex max-h-[min(70vh,640px)] w-[min(520px,calc(100%-32px))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-neutral-900"
    >
      <div className="flex items-center gap-1 border-b border-neutral-200 px-2 py-1.5 dark:border-neutral-700">
        <Sparkles size={15} className="ml-1 mr-1 text-neutral-400" />
        {(
          [
            ['ask', 'Ask'],
            ['review', 'Review board'],
            ['brief', 'Briefing'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              tab === id
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => setOpen(false)}
          aria-label="Close assistant"
          className="ml-auto rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
        >
          <X size={15} />
        </button>
      </div>

      {aiProvider === 'off' && tab !== 'brief' ? (
        <p className="p-4 text-sm text-neutral-500">AI is turned off. Choose Claude or a local model in Settings → Preferences.</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Keyed by board so a switch clears answers that belong to the previous board. */}
          {tab === 'ask' && <AskTab key={activeCaseId} />}
          {tab === 'review' && <ReviewTab key={activeCaseId} />}
          {tab === 'brief' && <BriefTab key={activeCaseId} />}
        </div>
      )}
    </div>
  );
}

function Citations({ refs }: { refs: SourceRef[] }) {
  const sources = useStore((s) => s.sources);
  const openSources = useStore((s) => s.openSources);
  if (!refs.length) return null;
  return (
    <div className="mt-2 space-y-1">
      {refs.map((r, i) => (
        <button
          key={i}
          onClick={() => openSources({ sourceId: r.sourceId, quote: r.quote })}
          className="cb-citation flex w-full items-start gap-1.5 rounded-md border border-neutral-200 px-2 py-1.5 text-left text-xs hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          {r.verified ? (
            <BadgeCheck size={13} className="mt-px shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Quote found in source" />
          ) : (
            <CircleAlert size={13} className="mt-px shrink-0 text-amber-600 dark:text-amber-400" aria-label="Quote not found in source" />
          )}
          <span className="min-w-0">
            <span className="italic text-neutral-600 dark:text-neutral-300">“{r.quote}”</span>
            <span className="ml-1 text-neutral-400">{sources.find((s) => s.id === r.sourceId)?.title ?? 'source'}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function useHighlighter() {
  const setHighlight = useStore((s) => s.setHighlight);
  const setView = useStore((s) => s.setView);
  return (label: string, nodeIds: string[], extraEdgeIds: string[] = []) => {
    const board = currentBoard();
    if (!board) return;
    setView('board');
    setHighlight({
      kind: 'ai',
      label,
      nodeIds,
      edgeIds: [...new Set([...extraEdgeIds, ...edgesWithin(nodeIds, board.connections)])],
    });
  };
}

// ---------------------------------------------------------------------------

const EXAMPLES = ['What connects the people on this board?', 'What is still unproven?', 'Summarise the timeline'];

function AskTab() {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<{ q: string; a: BoardAnswer }[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const highlight = useHighlighter();
  const nameOf = (id: string) => currentBoard()?.entities.find((e) => e.id === id)?.name;

  useEffect(() => inputRef.current?.focus(), []);

  const ask = async (q: string) => {
    const board = currentBoard();
    if (!q.trim() || !board) return;
    setBusy(true);
    setError('');
    try {
      const a = await askBoard(board, q.trim());
      setHistory((h) => [{ q: q.trim(), a }, ...h]);
      setQuestion('');
      if (a.entityIds.length) highlight(`Answer: ${q.trim()}`, a.entityIds, a.connectionIds);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3">
      <form
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <textarea
          ref={inputRef}
          rows={2}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              ask(question);
            }
          }}
          placeholder="Ask about this board…"
          aria-label="Question"
          className="cb-input w-full resize-none rounded-lg border border-neutral-300 bg-white py-2 pl-3 pr-10 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        />
        <button
          type="submit"
          disabled={!question.trim() || busy}
          aria-label="Ask"
          className="absolute bottom-2.5 right-2 rounded-md bg-neutral-900 p-1.5 text-white disabled:opacity-30 dark:bg-white dark:text-neutral-900"
        >
          {busy ? <Spinner size={13} /> : <CornerDownLeft size={13} />}
        </button>
      </form>

      {history.length === 0 && !busy && (
        <div className="mt-2 flex flex-wrap gap-1">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => ask(ex)}
              className="rounded-full border border-neutral-200 px-2.5 py-1 text-xs text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
      {busy && <p className="mt-2 text-xs text-neutral-400">Reading the board and its sources…</p>}
      {error && <p className="mt-2 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}

      <div className="mt-3 space-y-4">
        {history.map(({ q, a }, i) => (
          <article key={i} className="cb-answer">
            <p className="mb-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">{q}</p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800 dark:text-neutral-100">{a.answer}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className={`rounded-full px-2 py-0.5 font-medium ${
                  a.confidence === 'high'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : a.confidence === 'medium'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                      : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
                }`}
              >
                {a.confidence} confidence
              </span>
              {a.entityIds.length > 0 && (
                <button
                  onClick={() => highlight(`Answer: ${q}`, a.entityIds, a.connectionIds)}
                  className="flex items-center gap-1 rounded-full border border-neutral-200 px-2 py-0.5 text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <Crosshair size={11} /> Show {a.entityIds.length} on board
                </button>
              )}
              {a.entityIds.slice(0, 6).map((id) => (
                <span key={id} className="rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                  {nameOf(id)}
                </span>
              ))}
            </div>
            <Citations refs={a.citations} />
          </article>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="mb-4">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
        {title} ({count})
      </p>
      {count === 0 ? <p className="text-xs text-neutral-400">Nothing found.</p> : <div className="space-y-1.5">{children}</div>}
    </section>
  );
}

function ReviewTab() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ missingLinks: MissingLink[]; duplicates: Duplicate[]; issues: Issue[] } | null>(null);
  const bulkAddConnections = useStore((s) => s.bulkAddConnections);
  const mergeEntities = useStore((s) => s.mergeEntities);
  const caseRecord = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId));
  const entities = useStore((s) => s.entities);
  const highlight = useHighlighter();
  const nameOf = (id: string) => entities.find((e) => e.id === id)?.name ?? 'deleted entity';
  const rel = (id: string) => caseRecord?.relationshipTypes.find((r) => r.id === id);

  const run = async () => {
    const board = currentBoard();
    if (!board) return;
    setBusy(true);
    setError('');
    try {
      setResult(await reviewBoard(board));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const drop = <K extends 'missingLinks' | 'duplicates' | 'issues'>(key: K, index: number) =>
    setResult((r) => (r ? { ...r, [key]: r[key].filter((_, i) => i !== index) } : r));

  const card = 'rounded-lg border border-neutral-200 p-2.5 dark:border-neutral-700';
  const action =
    'flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800';

  return (
    <div className="p-3">
      <div className="mb-3 flex items-center gap-2">
        <p className="flex-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          Looks for connections the sources support but the board lacks, likely duplicates, gaps and contradictions. Nothing
          changes until you accept it; accepted links start as suspected.
        </p>
        <button
          onClick={run}
          disabled={busy}
          className="flex shrink-0 items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900"
        >
          {busy ? <Spinner size={13} /> : <Sparkles size={13} />} {result ? 'Review again' : 'Review board'}
        </button>
      </div>
      {error && <p className="mb-2 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      {busy && !result && <p className="text-xs text-neutral-400">Reviewing every entity, connection and source…</p>}

      {result && (
        <>
          <Section title="Missing connections" count={result.missingLinks.length}>
            {result.missingLinks.map((m, i) => (
              <div key={i} className={card}>
                <p className="text-sm text-neutral-800 dark:text-neutral-100">
                  <strong>{nameOf(m.sourceId)}</strong>{' '}
                  <span className="font-medium" style={{ color: rel(m.relationshipTypeId)?.color }}>
                    {rel(m.relationshipTypeId)?.name.toLowerCase() ?? 'related to'}
                  </span>{' '}
                  <strong>{nameOf(m.targetId)}</strong>
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{m.reason}</p>
                {m.ref && <Citations refs={[m.ref]} />}
                <div className="mt-1.5 flex gap-1">
                  <button
                    className={action}
                    onClick={() => {
                      bulkAddConnections([
                        {
                          sourceId: m.sourceId,
                          targetId: m.targetId,
                          relationshipTypeId: m.relationshipTypeId,
                          note: m.reason,
                          confidence: 'suspected',
                          sourceRefs: m.ref ? [m.ref] : undefined,
                          origin: 'ai',
                        },
                      ]);
                      drop('missingLinks', i);
                    }}
                  >
                    <Check size={12} /> Add as suspected
                  </button>
                  <button className={action} onClick={() => highlight('Suggested connection', [m.sourceId, m.targetId])}>
                    <Crosshair size={12} /> Show
                  </button>
                  <button className={`${action} ml-auto`} onClick={() => drop('missingLinks', i)}>
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </Section>

          <Section title="Possible duplicates" count={result.duplicates.length}>
            {result.duplicates.map((d, i) => (
              <div key={i} className={card}>
                <p className="text-sm text-neutral-800 dark:text-neutral-100">
                  <strong>{nameOf(d.dropId)}</strong> may be the same as <strong>{nameOf(d.keepId)}</strong>
                </p>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{d.reason}</p>
                <div className="mt-1.5 flex gap-1">
                  <button
                    className={action}
                    onClick={() => {
                      mergeEntities(d.keepId, d.dropId);
                      drop('duplicates', i);
                    }}
                    title={`Keeps ${nameOf(d.keepId)}; moves connections, details and citations over`}
                  >
                    <Merge size={12} /> Merge into {nameOf(d.keepId)}
                  </button>
                  <button className={action} onClick={() => highlight('Possible duplicate', [d.keepId, d.dropId])}>
                    <Crosshair size={12} /> Show
                  </button>
                  <button className={`${action} ml-auto`} onClick={() => drop('duplicates', i)}>
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </Section>

          <Section title="Gaps, contradictions and questions" count={result.issues.length}>
            {result.issues.map((issue, i) => (
              <div key={i} className={card}>
                <p className="text-sm text-neutral-800 dark:text-neutral-100">
                  <span
                    className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      issue.kind === 'contradiction'
                        ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                        : issue.kind === 'gap'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                          : 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                    }`}
                  >
                    {issue.kind}
                  </span>
                  {issue.text}
                </p>
                {issue.ref && <Citations refs={[issue.ref]} />}
                <div className="mt-1.5 flex gap-1">
                  {issue.entityIds.length > 0 && (
                    <button className={action} onClick={() => highlight(issue.text, issue.entityIds)}>
                      <Crosshair size={12} /> Show {issue.entityIds.length} on board
                    </button>
                  )}
                  <button className={`${action} ml-auto`} onClick={() => drop('issues', i)}>
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </Section>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function BriefTab() {
  const aiProvider = useStore((s) => s.aiProvider);
  const officerName = useStore((s) => s.officerName);
  const [audience, setAudience] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Briefing | null>(null);
  const [blocked, setBlocked] = useState(false);

  const open = (d: Briefing | null) => {
    const board = currentBoard();
    if (!board) return;
    setBlocked(!openBriefing(buildBriefingHtml(board, d, officerName)));
  };

  const run = async () => {
    const board = currentBoard();
    if (!board) return;
    setBusy(true);
    setError('');
    try {
      const d = await draftBriefing(board, audience.trim());
      setDraft(d);
      open(d);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3">
      <p className="mb-3 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
        A printable page with the timeline, connections by confidence and every entity, with citations as footnotes. With AI on,
        it opens with a summary, key findings, open questions and next steps. Save it as PDF from the print dialog.
      </p>
      {aiProvider !== 'off' && (
        <>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-neutral-500">Written for (optional)</label>
          <input
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="e.g. the deputy chief, the client, the exec team"
            className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
          />
        </>
      )}
      {error && <p className="mb-2 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      {blocked && <p className="mb-2 text-xs text-amber-700 dark:text-amber-300">The browser blocked the new tab. Allow pop-ups for this site and try again.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {aiProvider !== 'off' && (
          <button
            onClick={run}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900"
          >
            {busy ? <Spinner size={13} /> : <Sparkles size={13} />} Draft briefing with AI
          </button>
        )}
        <button
          onClick={() => open(null)}
          className="flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-600 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          <FileText size={13} /> Board facts only
        </button>
        {draft && (
          <button onClick={() => open(draft)} className="flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200">
            <Link2 size={12} /> Reopen last draft
          </button>
        )}
      </div>
      {busy && <p className="mt-2 text-xs text-neutral-400">Writing the briefing…</p>}
      {draft && (
        <div className="mt-3 rounded-lg border border-neutral-200 p-2.5 text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
          <p className="font-medium text-neutral-800 dark:text-neutral-100">{draft.title}</p>
          <p className="mt-0.5">
            {draft.findings.length} findings · {draft.openQuestions.length} open questions · {draft.nextSteps.length} next steps
          </p>
        </div>
      )}
    </div>
  );
}
