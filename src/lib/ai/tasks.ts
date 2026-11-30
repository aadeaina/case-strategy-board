import { aiGenerate } from './client';
import { chunkSources, rankChunks, verifyQuote, type Chunk } from '../sources';
import type { CaseRecord, ConnectionRecord, EntityRecord, SourceRecord, SourceRef } from '../types';

/*
 * The four AI tasks. Each builds a prompt from the board, asks for JSON in a
 * schema built from this board's own vocabulary, and maps the answer back
 * onto real records. Quotes the model returns are checked against the source
 * text here, so nothing reaches the board labelled "verified" unless the
 * passage really is in the source.
 *
 * Entities, connections and sources are given short ids (e1, c1, s1) in the
 * prompt: models copy those reliably, unlike UUIDs.
 */

export interface Board {
  caseRecord: CaseRecord;
  entities: EntityRecord[];
  connections: ConnectionRecord[];
  sources: SourceRecord[];
}

const QUOTE_RULE =
  'A "quote" must be copied character for character from the source text, at most about 30 words, with no ellipses, paraphrase or added words. If no passage supports the claim, use an empty string.';

const str = { type: 'string' } as const;
const arr = (items: object) => ({ type: 'array', items }) as const;
const obj = (properties: Record<string, object>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const oneOf = (values: string[]) => (values.length ? { type: 'string', enum: values } : str);

// ---------------------------------------------------------------------------
// Serialising the board

function shortIds(board: Board) {
  const entityShort = new Map<string, string>();
  const entityLong = new Map<string, string>();
  board.entities.forEach((e, i) => {
    entityShort.set(e.id, `e${i + 1}`);
    entityLong.set(`e${i + 1}`, e.id);
  });
  const connLong = new Map<string, string>();
  const connShort = new Map<string, string>();
  board.connections.forEach((c, i) => {
    connShort.set(c.id, `c${i + 1}`);
    connLong.set(`c${i + 1}`, c.id);
  });
  const sourceLong = new Map<string, string>();
  const sourceShort = new Map<string, string>();
  board.sources.forEach((s, i) => {
    sourceShort.set(s.id, `s${i + 1}`);
    sourceLong.set(`s${i + 1}`, s.id);
  });
  return { entityShort, entityLong, connShort, connLong, sourceShort, sourceLong };
}
type Ids = ReturnType<typeof shortIds>;

function describeVocabulary(c: CaseRecord) {
  const types = c.entityTypes
    .map((t) => `- ${t.id}: ${t.name}${t.fields.length ? ` (fields: ${t.fields.map((f) => f.label).join(', ')})` : ''}`)
    .join('\n');
  const rels = c.relationshipTypes
    .map((r) => `- ${r.id}: ${r.name}${r.directional ? ' (directional: source → target)' : ''}`)
    .join('\n');
  return `Entity types:\n${types || '(none)'}\n\nRelationship types:\n${rels || '(none)'}`;
}

function describeBoard(board: Board, ids: Ids) {
  const typeName = (id: string) => board.caseRecord.entityTypes.find((t) => t.id === id)?.name ?? id;
  const relName = (id: string) => board.caseRecord.relationshipTypes.find((r) => r.id === id)?.name ?? id;
  const entities = board.entities
    .map((e) => {
      const fields = Object.entries(e.customFields)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
      return [
        `${ids.entityShort.get(e.id)} | ${typeName(e.typeId)} | ${e.name}`,
        e.dateISO ? `date ${e.dateISO}` : '',
        e.description ? e.description.replace(/\s+/g, ' ') : '',
        fields,
      ]
        .filter(Boolean)
        .join(' | ');
    })
    .join('\n');
  const connections = board.connections
    .map(
      (c) =>
        `${ids.connShort.get(c.id)} | ${ids.entityShort.get(c.sourceId)} → ${ids.entityShort.get(c.targetId)} | ${relName(c.relationshipTypeId)} | ${c.confidence ?? 'confirmed'}${c.note ? ` | ${c.note.replace(/\s+/g, ' ')}` : ''}`,
    )
    .join('\n');
  return `Board "${board.caseRecord.name}"${board.caseRecord.description ? `: ${board.caseRecord.description}` : ''}

Entities (id | type | name | details):
${entities || '(none)'}

Connections (id | from → to | relationship | confidence | note):
${connections || '(none)'}`;
}

function describeChunks(chunks: Chunk[], ids: Ids) {
  if (chunks.length === 0) return 'No source documents are attached to this board.';
  return chunks
    .map((c) => `<source id="${ids.sourceShort.get(c.sourceId)}" title="${c.sourceTitle.replace(/"/g, "'")}">\n${c.text}\n</source>`)
    .join('\n\n');
}

/** Small boards send every passage; larger ones send the passages that best match the query. */
function pickChunks(sources: SourceRecord[], query: string, limit: number) {
  const chunks = chunkSources(sources);
  const total = chunks.reduce((n, c) => n + c.text.length, 0);
  return total <= 24_000 ? chunks : rankChunks(chunks, query, limit);
}

function toRef(board: Board, ids: Ids, shortSourceId: string, quote: string): SourceRef | null {
  const sourceId = ids.sourceLong.get(shortSourceId);
  if (!sourceId) return null;
  const source = board.sources.find((s) => s.id === sourceId);
  return { sourceId, quote: quote.trim(), verified: verifyQuote(source, quote) };
}

const realEntityIds = (ids: Ids, short: string[]) =>
  short.map((s) => ids.entityLong.get(s)).filter((x): x is string => Boolean(x));

// ---------------------------------------------------------------------------
// 1. Extraction

export interface ExtractedEntity {
  name: string;
  typeId: string;
  description: string;
  dateISO?: string;
  quote: string;
  verified: boolean;
  /** Set when the name matches an entity already on the board. */
  existingId?: string;
}
export interface ExtractedConnection {
  source: string;
  target: string;
  relationshipTypeId: string;
  confidence: 'confirmed' | 'suspected';
  quote: string;
  verified: boolean;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function extractFromText(board: Board, source: SourceRecord) {
  const c = board.caseRecord;
  const schema = obj({
    entities: arr(
      obj({
        name: str,
        typeId: oneOf(c.entityTypes.map((t) => t.id)),
        description: str,
        date: { type: 'string', description: 'YYYY-MM-DD, or empty when the text gives no date' },
        quote: str,
      }),
    ),
    connections: arr(
      obj({
        source: { type: 'string', description: 'name of an entity in your list or already on the board' },
        target: str,
        relationshipTypeId: oneOf(c.relationshipTypes.map((r) => r.id)),
        confidence: { type: 'string', enum: ['confirmed', 'suspected'] },
        quote: str,
      }),
    ),
  });

  const system = `You turn documents into entries for a relationship board. You only record what the document states.

${describeVocabulary(c)}

Rules:
- Use only the entity and relationship type ids listed above. Skip anything that fits none of them.
- Name each entity the way the document does, in its fullest form. When an entity is already on the board, reuse its exact name instead of creating a variant.
- Description: one or two plain sentences from the document, no speculation.
- Connections: "confirmed" when the document states the relationship, "suspected" when it only implies it. For directional relationships, source is the actor.
- ${QUOTE_RULE}`;

  const existing = board.entities.map((e) => `- ${e.name}`).join('\n');
  const prompt = `Already on the board:\n${existing || '(nothing yet)'}\n\nDocument "${source.title}":\n<document>\n${source.content}\n</document>\n\nExtract the entities and connections in this document.`;

  const raw = await aiGenerate<{
    entities: { name: string; typeId: string; description: string; date: string; quote: string }[];
    connections: { source: string; target: string; relationshipTypeId: string; confidence: 'confirmed' | 'suspected'; quote: string }[];
  }>('extract', system, prompt, schema);

  const typeIds = new Set(c.entityTypes.map((t) => t.id));
  const relIds = new Set(c.relationshipTypes.map((r) => r.id));
  const seen = new Set<string>();
  const entities: ExtractedEntity[] = raw.entities
    .filter((e) => e.name.trim() && typeIds.has(e.typeId))
    .filter((e) => {
      const key = e.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((e) => ({
      name: e.name.trim(),
      typeId: e.typeId,
      description: e.description.trim(),
      dateISO: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : undefined,
      quote: e.quote.trim(),
      verified: verifyQuote(source, e.quote),
      existingId: board.entities.find((x) => sameName(x.name, e.name))?.id,
    }));
  const known = (name: string) => entities.some((e) => sameName(e.name, name)) || board.entities.some((e) => sameName(e.name, name));
  const connections: ExtractedConnection[] = raw.connections
    .filter((k) => relIds.has(k.relationshipTypeId) && known(k.source) && known(k.target) && !sameName(k.source, k.target))
    .map((k) => ({ ...k, quote: k.quote.trim(), verified: verifyQuote(source, k.quote) }));
  return { entities, connections };
}

// ---------------------------------------------------------------------------
// 2. Ask the board

export interface BoardAnswer {
  answer: string;
  confidence: 'high' | 'medium' | 'low';
  entityIds: string[];
  connectionIds: string[];
  citations: SourceRef[];
}

export async function askBoard(board: Board, question: string): Promise<BoardAnswer> {
  const ids = shortIds(board);
  const mentioned = board.entities.filter((e) => question.toLowerCase().includes(e.name.toLowerCase().split(' ')[0])).map((e) => e.name);
  const chunks = pickChunks(board.sources, `${question} ${mentioned.join(' ')}`, 8);
  const schema = obj({
    answer: { type: 'string', description: 'Plain prose, 2–6 sentences. Refer to entities by name, never by id.' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    entityIds: arr(oneOf([...ids.entityLong.keys()])),
    connectionIds: arr(oneOf([...ids.connLong.keys()])),
    citations: arr(obj({ sourceId: oneOf([...ids.sourceLong.keys()]), quote: str })),
  });

  const system = `You answer questions about a relationship board for the people working on it. The board and its source documents are your only evidence.

- Answer directly, then give the reasoning that connects the entities. Refer to entities by name.
- entityIds and connectionIds: the ids of every entity and connection your answer relies on; the app highlights them on the board.
- citations: passages from the sources that support the answer. ${QUOTE_RULE}
- If the board and sources do not answer the question, say so, say what is missing, and set confidence to "low". Never fill gaps with outside knowledge or guesses.`;

  const prompt = `${describeBoard(board, ids)}\n\nSource passages:\n${describeChunks(chunks, ids)}\n\nQuestion: ${question}`;

  const raw = await aiGenerate<{
    answer: string;
    confidence: BoardAnswer['confidence'];
    entityIds: string[];
    connectionIds: string[];
    citations: { sourceId: string; quote: string }[];
  }>('ask', system, prompt, schema);

  return {
    answer: raw.answer.trim(),
    confidence: raw.confidence,
    entityIds: realEntityIds(ids, raw.entityIds),
    connectionIds: raw.connectionIds.map((s) => ids.connLong.get(s)).filter((x): x is string => Boolean(x)),
    citations: raw.citations
      .filter((c) => c.quote.trim())
      .map((c) => toRef(board, ids, c.sourceId, c.quote))
      .filter((x): x is SourceRef => x !== null),
  };
}

// ---------------------------------------------------------------------------
// 3. Review: missing links, duplicates, gaps and contradictions

export interface MissingLink {
  sourceId: string;
  targetId: string;
  relationshipTypeId: string;
  reason: string;
  ref: SourceRef | null;
}
export interface Duplicate {
  keepId: string;
  dropId: string;
  reason: string;
}
export interface Issue {
  kind: 'gap' | 'contradiction' | 'question';
  text: string;
  entityIds: string[];
  ref: SourceRef | null;
}

export async function reviewBoard(board: Board) {
  const ids = shortIds(board);
  const chunks = pickChunks(board.sources, board.entities.map((e) => e.name).join(' '), 12);
  const entityEnum = oneOf([...ids.entityLong.keys()]);
  const sourceEnum = { type: 'string', description: 'source id, or empty when no passage applies' };
  const schema = obj({
    missingLinks: arr(
      obj({
        source: entityEnum,
        target: entityEnum,
        relationshipTypeId: oneOf(board.caseRecord.relationshipTypes.map((r) => r.id)),
        reason: str,
        sourceId: sourceEnum,
        quote: str,
      }),
    ),
    duplicates: arr(obj({ keep: entityEnum, drop: entityEnum, reason: str })),
    issues: arr(
      obj({
        kind: { type: 'string', enum: ['gap', 'contradiction', 'question'] },
        text: str,
        entityIds: arr(entityEnum),
        sourceId: sourceEnum,
        quote: str,
      }),
    ),
  });

  const system = `You review a relationship board the way a careful senior colleague would, and report what its owners should look at next.

${describeVocabulary(board.caseRecord)}

Report:
- missingLinks: relationships between two existing entities that the sources or the entity details support but the board does not record yet. Never repeat a connection the board already has. Give the reason in one sentence.
- duplicates: pairs of entities that are the same thing under different names. "keep" is the better-documented one.
- issues: "gap" for something important the board is missing (an alibi never verified, a risk with no owner, an objection with no answer); "contradiction" for facts that conflict (dates, amounts, accounts); "question" for the most useful open question to chase next.
- ${QUOTE_RULE}
Report only what you can ground in the board or the sources. An empty list is a good answer when nothing applies. At most 8 items per list, most important first.`;

  const prompt = `${describeBoard(board, ids)}\n\nSource passages:\n${describeChunks(chunks, ids)}\n\nReview this board.`;

  const raw = await aiGenerate<{
    missingLinks: { source: string; target: string; relationshipTypeId: string; reason: string; sourceId: string; quote: string }[];
    duplicates: { keep: string; drop: string; reason: string }[];
    issues: { kind: Issue['kind']; text: string; entityIds: string[]; sourceId: string; quote: string }[];
  }>('review', system, prompt, schema);

  const linked = new Set(board.connections.flatMap((c) => [`${c.sourceId}|${c.targetId}`, `${c.targetId}|${c.sourceId}`]));
  const missingLinks: MissingLink[] = raw.missingLinks
    .map((m) => ({
      sourceId: ids.entityLong.get(m.source) ?? '',
      targetId: ids.entityLong.get(m.target) ?? '',
      relationshipTypeId: m.relationshipTypeId,
      reason: m.reason.trim(),
      ref: m.quote.trim() ? toRef(board, ids, m.sourceId, m.quote) : null,
    }))
    .filter((m) => board.caseRecord.relationshipTypes.some((r) => r.id === m.relationshipTypeId))
    .filter((m) => m.sourceId && m.targetId && m.sourceId !== m.targetId && !linked.has(`${m.sourceId}|${m.targetId}`));
  const duplicates: Duplicate[] = raw.duplicates
    .map((d) => ({ keepId: ids.entityLong.get(d.keep) ?? '', dropId: ids.entityLong.get(d.drop) ?? '', reason: d.reason.trim() }))
    .filter((d) => d.keepId && d.dropId && d.keepId !== d.dropId);
  const issues: Issue[] = raw.issues
    .filter((i) => i.text.trim())
    .map((i) => ({
      kind: i.kind,
      text: i.text.trim(),
      entityIds: realEntityIds(ids, i.entityIds),
      ref: i.quote.trim() ? toRef(board, ids, i.sourceId, i.quote) : null,
    }));
  return { missingLinks, duplicates, issues };
}

// ---------------------------------------------------------------------------
// 4. Briefing

export interface Briefing {
  title: string;
  summary: string;
  findings: { text: string; entityIds: string[]; refs: SourceRef[] }[];
  openQuestions: string[];
  nextSteps: string[];
}

export async function draftBriefing(board: Board, audience: string): Promise<Briefing> {
  const ids = shortIds(board);
  const chunks = pickChunks(board.sources, board.entities.map((e) => e.name).join(' '), 14);
  const schema = obj({
    title: str,
    summary: { type: 'string', description: 'One paragraph, 3–5 sentences.' },
    findings: arr(
      obj({
        text: { type: 'string', description: 'One or two sentences.' },
        entityIds: arr(oneOf([...ids.entityLong.keys()])),
        citations: arr(obj({ sourceId: oneOf([...ids.sourceLong.keys()]), quote: str })),
      }),
    ),
    openQuestions: arr(str),
    nextSteps: arr(str),
  });

  const system = `You write briefings from a relationship board for ${audience || 'the people who need to act on it'}.

- Lead with what matters most. Plain, specific sentences; names, dates and amounts over adjectives.
- findings: 3–7 key findings, each grounded in the board. Separate what is confirmed from what is suspected; never present a suspected or disproven connection as fact.
- citations on each finding: supporting passages from the sources. ${QUOTE_RULE}
- openQuestions: what is still unknown. nextSteps: concrete actions, each starting with a verb.
- Use only the board and the sources.`;

  const prompt = `${describeBoard(board, ids)}\n\nSource passages:\n${describeChunks(chunks, ids)}\n\nWrite the briefing.`;

  const raw = await aiGenerate<{
    title: string;
    summary: string;
    findings: { text: string; entityIds: string[]; citations: { sourceId: string; quote: string }[] }[];
    openQuestions: string[];
    nextSteps: string[];
  }>('brief', system, prompt, schema);

  return {
    title: raw.title.trim() || board.caseRecord.name,
    summary: raw.summary.trim(),
    findings: raw.findings.map((f) => ({
      text: f.text.trim(),
      entityIds: realEntityIds(ids, f.entityIds),
      refs: f.citations
        .filter((c) => c.quote.trim())
        .map((c) => toRef(board, ids, c.sourceId, c.quote))
        .filter((x): x is SourceRef => x !== null),
    })),
    openQuestions: raw.openQuestions.map((q) => q.trim()).filter(Boolean),
    nextSteps: raw.nextSteps.map((q) => q.trim()).filter(Boolean),
  };
}
