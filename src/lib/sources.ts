import type { SourceRecord } from './types';

/** Collapse whitespace and unify quote marks so a quote still matches after reflowing or smart-quote edits. */
function normalize(text: string) {
  return text
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Where a quote sits in a source, or -1. Matching is on normalised text, and
 * the returned range maps back onto the original so it can be highlighted.
 */
export function locateQuote(content: string, quote: string): { start: number; end: number } | null {
  const q = normalize(quote);
  if (!q) return null;
  // Build a normalised copy alongside an index map back to the original text.
  const map: number[] = [];
  let norm = '';
  let lastWasSpace = true;
  for (let i = 0; i < content.length; i++) {
    const ch = normalize(content[i]) || (/\s/.test(content[i]) ? ' ' : '');
    if (ch === ' ' || ch === '') {
      if (!lastWasSpace) {
        norm += ' ';
        map.push(i);
        lastWasSpace = true;
      }
      continue;
    }
    norm += ch;
    map.push(i);
    lastWasSpace = false;
  }
  const at = norm.indexOf(q);
  if (at === -1) return null;
  return { start: map[at], end: map[at + q.length - 1] + 1 };
}

/**
 * True when the quote is in the source word for word. A quote that elides
 * with "..." passes only if every fragment appears, in order.
 */
export function verifyQuote(source: SourceRecord | undefined, quote: string) {
  if (!source || !quote.trim()) return false;
  const fragments = quote
    .split(/\s*(?:\.\.\.|…)\s*/)
    .map((f) => f.trim())
    .filter((f) => f.length > 0);
  if (fragments.length === 0) return false;
  let from = 0;
  for (const fragment of fragments) {
    const hit = locateQuote(source.content.slice(from), fragment);
    if (!hit) return false;
    from += hit.end;
  }
  return true;
}

export interface Chunk {
  sourceId: string;
  sourceTitle: string;
  text: string;
}

/** Splits sources into ~900-character passages on paragraph, then sentence, boundaries. */
export function chunkSources(sources: SourceRecord[], size = 900): Chunk[] {
  const chunks: Chunk[] = [];
  sources.forEach((src) => {
    const paragraphs = src.content.split(/\n\s*\n/).flatMap((p) =>
      p.length <= size ? [p] : p.match(new RegExp(`[^.!?]{1,${size}}[.!?]*\\s*`, 'g')) ?? [p],
    );
    let buf = '';
    const flush = () => {
      if (buf.trim()) chunks.push({ sourceId: src.id, sourceTitle: src.title, text: buf.trim() });
      buf = '';
    };
    paragraphs.forEach((p) => {
      if (buf.length + p.length > size) flush();
      buf += (buf ? '\n\n' : '') + p;
    });
    flush();
  });
  return chunks;
}

const STOPWORDS = new Set(
  'a an the and or but if of to in on at by for with from as is are was were be been being it its this that these those what which who whom whose how why when where do does did has have had not no can could should would will shall may might must about into over under than then there their they them we you your our i me my he she his her'.split(
    ' ',
  ),
);

const terms = (text: string) =>
  normalize(text)
    .split(/[^a-z0-9$%.]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));

/**
 * Ranks passages against a query with BM25. Boards hold a handful of
 * documents, so lexical ranking in the browser is enough to pick what goes
 * into the prompt; no embedding service required.
 */
export function rankChunks(chunks: Chunk[], query: string, limit: number): Chunk[] {
  const q = [...new Set(terms(query))];
  if (q.length === 0 || chunks.length === 0) return chunks.slice(0, limit);
  const docs = chunks.map((c) => terms(c.text));
  const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length || 1;
  const df = new Map<string, number>();
  q.forEach((t) => df.set(t, docs.filter((d) => d.includes(t)).length));
  const k1 = 1.4;
  const b = 0.75;
  const scored = docs.map((d, i) => {
    let score = 0;
    q.forEach((t) => {
      const tf = d.filter((x) => x === t).length;
      if (!tf) return;
      const n = df.get(t) ?? 0;
      const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avg)));
    });
    return { chunk: chunks[i], score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b2) => b2.score - a.score)
    .slice(0, limit)
    .map((s) => s.chunk);
}
