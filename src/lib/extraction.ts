// Offline, dependency-free heuristic extraction. No network calls — everything
// here runs on regex/string matching so pasted case text never leaves the browser.

export type CandidateKind = 'name' | 'date' | 'amount' | 'address';

export interface EntityCandidate {
  id: string;
  kind: CandidateKind;
  text: string;
  dateISO?: string;
  sentenceIndex: number;
}

export interface ConnectionCandidate {
  id: string;
  sourceCandidateId: string;
  targetCandidateId: string;
  reason: string;
}

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

function toISODate(raw: string): string | undefined {
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const [, m, d, y] = slash;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return raw;
  const monthName = raw.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (monthName) {
    const idx = MONTHS.indexOf(monthName[1].toLowerCase());
    if (idx >= 0) {
      return `${monthName[3]}-${String(idx + 1).padStart(2, '0')}-${monthName[2].padStart(2, '0')}`;
    }
  }
  return undefined;
}

const COMMON_SENTENCE_STARTERS = new Set([
  'The', 'A', 'An', 'This', 'That', 'These', 'Those', 'He', 'She', 'They', 'It',
  'On', 'At', 'In', 'When', 'While', 'After', 'Before', 'According',
]);

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

let counter = 0;
const nextId = () => `cand-${Date.now()}-${counter++}`;

export function extractCandidates(text: string): { entities: EntityCandidate[]; connections: ConnectionCandidate[] } {
  const sentences = splitSentences(text);
  const entities: EntityCandidate[] = [];
  const seen = new Map<string, EntityCandidate>();

  const addCandidate = (kind: CandidateKind, raw: string, sentenceIndex: number, dateISO?: string) => {
    const clean = raw.trim().replace(/[.,;:]+$/, '');
    if (!clean || clean.length < 2) return;
    const key = `${kind}:${clean.toLowerCase()}`;
    if (seen.has(key)) return;
    const candidate: EntityCandidate = { id: nextId(), kind, text: clean, dateISO, sentenceIndex };
    seen.set(key, candidate);
    entities.push(candidate);
  };

  sentences.forEach((sentence, sentenceIndex) => {
    // Proper-noun phrases (2+ consecutive Capitalized Words) -> candidate names
    const nameMatches = sentence.matchAll(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/g);
    for (const m of nameMatches) {
      const phrase = m[1];
      const firstWord = phrase.split(' ')[0];
      if (COMMON_SENTENCE_STARTERS.has(firstWord) && m.index === sentence.indexOf(phrase) && m.index === 0) continue;
      addCandidate('name', phrase, sentenceIndex);
    }

    // Dates: MM/DD/YYYY, YYYY-MM-DD, Month DD, YYYY
    const dateMatches = sentence.matchAll(
      /\b(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2}|[A-Z][a-z]+ \d{1,2},? \d{4})\b/g,
    );
    for (const m of dateMatches) {
      addCandidate('date', m[1], sentenceIndex, toISODate(m[1]));
    }

    // Dollar amounts
    const amountMatches = sentence.matchAll(/\$[\d,]+(?:\.\d+)?\s?(?:million|thousand|[MKk])?/g);
    for (const m of amountMatches) {
      addCandidate('amount', m[0], sentenceIndex);
    }

    // Street addresses
    const addressMatches = sentence.matchAll(
      /\b\d+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way)\.?\b/g,
    );
    for (const m of addressMatches) {
      addCandidate('address', m[0], sentenceIndex);
    }
  });

  // Co-occurrence connections: two "name" candidates mentioned in the same sentence
  const connections: ConnectionCandidate[] = [];
  const bySentence = new Map<number, EntityCandidate[]>();
  entities
    .filter((e) => e.kind === 'name')
    .forEach((e) => {
      if (!bySentence.has(e.sentenceIndex)) bySentence.set(e.sentenceIndex, []);
      bySentence.get(e.sentenceIndex)!.push(e);
    });

  bySentence.forEach((names) => {
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        connections.push({
          id: nextId(),
          sourceCandidateId: names[i].id,
          targetCandidateId: names[j].id,
          reason: 'mentioned in the same sentence',
        });
      }
    }
  });

  return { entities: entities.slice(0, 40), connections: connections.slice(0, 20) };
}
