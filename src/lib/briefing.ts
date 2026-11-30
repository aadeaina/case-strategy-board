import type { Board, Briefing } from './ai/tasks';
import type { SourceRef } from './types';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * A self-contained, printable briefing page. The board's own facts (timeline,
 * entities by type, connections by confidence) are always included; an AI
 * draft, when there is one, adds the summary, findings, open questions and
 * next steps on top. Citations are numbered and listed as footnotes.
 */
export function buildBriefingHtml(board: Board, draft: Briefing | null, author: string) {
  const { caseRecord, entities, connections, sources } = board;
  const typeName = (id: string) => caseRecord.entityTypes.find((t) => t.id === id)?.name ?? 'Other';
  const typeColor = (id: string) => caseRecord.entityTypes.find((t) => t.id === id)?.color ?? '#64748b';
  const relName = (id: string) => caseRecord.relationshipTypes.find((r) => r.id === id)?.name ?? 'related to';
  const nameOf = (id: string) => entities.find((e) => e.id === id)?.name ?? 'unknown';
  const sourceTitle = (id: string) => sources.find((s) => s.id === id)?.title ?? 'Deleted source';

  const notes: SourceRef[] = [];
  const cite = (refs: SourceRef[]) =>
    refs
      .map((r) => {
        notes.push(r);
        return `<sup><a href="#n${notes.length}">${notes.length}</a></sup>`;
      })
      .join('');

  const dated = entities.filter((e) => e.dateISO).sort((a, b) => a.dateISO!.localeCompare(b.dateISO!));
  const byType = caseRecord.entityTypes
    .map((t) => ({ t, items: entities.filter((e) => e.typeId === t.id) }))
    .filter((g) => g.items.length);
  const conn = (level: 'confirmed' | 'suspected' | 'disproven') =>
    connections.filter((c) => (c.confidence ?? 'confirmed') === level);

  const connList = (list: typeof connections) =>
    list.length
      ? `<ul>${list
          .map(
            (c) =>
              `<li><strong>${esc(nameOf(c.sourceId))}</strong> ${esc(relName(c.relationshipTypeId).toLowerCase())} <strong>${esc(nameOf(c.targetId))}</strong>${c.note ? ` <span class="muted">(${esc(c.note)})</span>` : ''}${cite(c.sourceRefs?.filter((r) => r.quote) ?? [])}</li>`,
          )
          .join('')}</ul>`
      : '<p class="muted">None.</p>';

  const aiSections = draft
    ? `
    <section><p class="lede">${esc(draft.summary)}</p></section>
    <section><h2>Key findings</h2><ol class="findings">${draft.findings
      .map((f) => `<li>${esc(f.text)}${cite(f.refs)}${f.entityIds.length ? `<div class="tags">${f.entityIds.map((id) => `<span>${esc(nameOf(id))}</span>`).join('')}</div>` : ''}</li>`)
      .join('')}</ol></section>
    ${draft.openQuestions.length ? `<section><h2>Open questions</h2><ul>${draft.openQuestions.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section>` : ''}
    ${draft.nextSteps.length ? `<section><h2>Next steps</h2><ul>${draft.nextSteps.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section>` : ''}`
    : caseRecord.description
      ? `<section><p class="lede">${esc(caseRecord.description)}</p></section>`
      : '';

  const body = `
  <header>
    <div class="actions"><button onclick="window.print()">Print or save as PDF</button></div>
    <h1>${esc(draft?.title ?? caseRecord.name)}</h1>
    <p class="meta">${esc(caseRecord.name)} · prepared by ${esc(author)} · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}${draft ? ' · drafted with AI, review before sharing' : ''}</p>
    <p class="stats">${entities.length} entities · ${connections.length} connections (${conn('confirmed').length} confirmed, ${conn('suspected').length} suspected, ${conn('disproven').length} disproven) · ${sources.length} source${sources.length === 1 ? '' : 's'}</p>
  </header>
  ${aiSections}
  ${dated.length ? `<section><h2>Timeline</h2><table class="timeline">${dated.map((e) => `<tr><td class="date">${esc(e.dateISO!)}</td><td><span class="dot" style="background:${typeColor(e.typeId)}"></span><strong>${esc(e.name)}</strong> <span class="muted">${esc(typeName(e.typeId))}</span>${e.description ? `<br>${esc(e.description)}` : ''}</td></tr>`).join('')}</table></section>` : ''}
  <section><h2>Connections</h2><h3>Confirmed</h3>${connList(conn('confirmed'))}${conn('suspected').length ? `<h3>Suspected</h3>${connList(conn('suspected'))}` : ''}${conn('disproven').length ? `<h3>Disproven</h3>${connList(conn('disproven'))}` : ''}</section>
  <section><h2>Entities</h2>${byType.map((g) => `<h3><span class="dot" style="background:${g.t.color}"></span>${esc(g.t.name)}</h3><ul>${g.items.map((e) => `<li><strong>${esc(e.name)}</strong>${e.description ? `: ${esc(e.description)}` : ''}${cite(e.sourceRefs?.filter((r) => r.quote) ?? [])}</li>`).join('')}</ul>`).join('')}</section>
  ${notes.length ? `<section class="notes"><h2>Sources</h2><ol>${notes.map((r, i) => `<li id="n${i + 1}"><em>“${esc(r.quote)}”</em> ${esc(sourceTitle(r.sourceId))}${r.verified ? '' : ' <span class="warn">(not found word for word in the source)</span>'}</li>`).join('')}</ol></section>` : ''}`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(draft?.title ?? caseRecord.name)} · briefing</title>
<style>
  :root { --ink:#111827; --muted:#6b7280; --rule:#e5e7eb; --accent:#0f766e; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #f3f4f6; color: var(--ink); font: 15px/1.6 Georgia, 'Iowan Old Style', 'Times New Roman', serif; }
  main { max-width: 760px; margin: 32px auto; background: #fff; padding: 56px 64px; box-shadow: 0 1px 3px rgba(0,0,0,.06), 0 12px 40px -12px rgba(0,0,0,.18); }
  h1 { font: 600 30px/1.2 system-ui, sans-serif; letter-spacing: -0.02em; margin: 0 0 8px; }
  h2 { font: 600 13px/1.3 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; color: var(--accent); margin: 36px 0 10px; padding-top: 14px; border-top: 1px solid var(--rule); }
  h3 { font: 600 14px/1.3 system-ui, sans-serif; margin: 18px 0 6px; display: flex; align-items: center; gap: 6px; }
  .meta, .stats { font: 13px/1.5 system-ui, sans-serif; color: var(--muted); margin: 0; }
  .lede { font-size: 17px; margin: 28px 0 0; }
  ul, ol { padding-left: 20px; margin: 6px 0; } li { margin: 6px 0; }
  .findings li { margin-bottom: 12px; }
  .tags { margin-top: 4px; } .tags span { font: 11px system-ui, sans-serif; background: #f3f4f6; border-radius: 99px; padding: 1px 8px; margin-right: 4px; color: #374151; }
  .muted { color: var(--muted); }
  .warn { font: 12px system-ui, sans-serif; color: #b45309; }
  .dot { display: inline-block; width: 8px; height: 8px; border-radius: 99px; margin-right: 6px; vertical-align: middle; }
  table.timeline { border-collapse: collapse; width: 100%; } .timeline td { padding: 8px 0; border-bottom: 1px solid var(--rule); vertical-align: top; }
  .timeline td.date { font: 13px/1.6 ui-monospace, monospace; color: var(--muted); width: 120px; font-variant-numeric: tabular-nums; }
  sup a { color: var(--accent); text-decoration: none; font: 600 10px system-ui, sans-serif; margin-left: 1px; }
  .notes { font-size: 13px; } .notes li { color: #374151; }
  .actions { float: right; } .actions button { font: 500 13px system-ui, sans-serif; background: var(--ink); color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; }
  @media print { body { background: #fff; } main { box-shadow: none; margin: 0; padding: 0; max-width: none; } .actions { display: none; } h2 { break-after: avoid; } li, tr { break-inside: avoid; } }
  @media (max-width: 640px) { main { margin: 0; padding: 28px 20px; } }
</style></head><body><main>${body}</main></body></html>`;
}

export function openBriefing(html: string) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const win = window.open(url, '_blank');
  // Give the new tab time to load before the URL is released.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return win !== null;
}
