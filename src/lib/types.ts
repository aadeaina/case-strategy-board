export type IconName =
  | 'user'
  | 'users'
  | 'map-pin'
  | 'calendar'
  | 'fingerprint'
  | 'building-2'
  | 'car'
  | 'phone'
  | 'file-text'
  | 'dollar-sign'
  | 'camera'
  | 'shield-alert'
  | 'link'
  | 'circle'
  | 'lightbulb'
  | 'alert-triangle'
  | 'package'
  | 'trending-up'
  | 'flag'
  | 'layers'
  | 'git-branch'
  | 'check-circle';

export interface CustomFieldDef {
  key: string;
  label: string;
}

export interface EntityTypeConfig {
  id: string;
  name: string;
  color: string; // hex
  icon: IconName;
  fields: CustomFieldDef[];
}

export interface RelationshipTypeConfig {
  id: string;
  name: string;
  color: string; // hex
  dashed: boolean;
  directional: boolean;
}

/** How sure the board is that a connection holds. Undefined reads as confirmed (boards made before this existed). */
export type Confidence = 'confirmed' | 'suspected' | 'disproven';

/** A pointer from an entity or connection back to the passage in a source that supports it. */
export interface SourceRef {
  sourceId: string;
  quote: string;
  /** True when the quote was found verbatim in the source text. */
  verified: boolean;
}

/** Material attached to a board: pasted text, a link with notes, or an uploaded text file. */
export interface SourceRecord {
  id: string;
  caseId: string;
  title: string;
  kind: 'text' | 'url' | 'file';
  content: string;
  url?: string;
  createdAt: string;
  createdBy: string;
}

/** A labelled frame on the canvas. Entities inside it move with it. */
export interface GroupRecord {
  id: string;
  caseId: string;
  label: string;
  color: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
}

/** Empty arrays mean "no filter on this axis". */
export interface BoardFilters {
  typeIds: string[];
  confidences: Confidence[];
  dateFrom?: string;
  dateTo?: string;
  origin: 'all' | 'ai' | 'human';
}

export interface SavedView {
  id: string;
  caseId: string;
  name: string;
  filters: BoardFilters;
}

/** Nodes and edges to emphasise on the canvas; everything else is dimmed. */
export interface Highlight {
  kind: 'focus' | 'path' | 'ai';
  label: string;
  nodeIds: string[];
  edgeIds: string[];
}

export type AiProvider = 'claude' | 'ollama' | 'off';

export interface EntityRecord {
  id: string;
  caseId: string;
  typeId: string;
  name: string;
  description: string;
  imageUrl?: string;
  dateISO?: string; // used for timeline placement
  geo?: { lat: number; lng: number }; // used for map placement
  position: { x: number; y: number };
  customFields: Record<string, string>;
  sourceRefs?: SourceRef[];
  /** Set when the entity came from an AI suggestion the user accepted. */
  origin?: 'ai';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectionRecord {
  id: string;
  caseId: string;
  sourceId: string;
  targetId: string;
  relationshipTypeId: string;
  note: string;
  confidence?: Confidence;
  sourceRefs?: SourceRef[];
  origin?: 'ai';
  createdBy: string;
  createdAt: string;
}

export interface CaseRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  entityTypes: EntityTypeConfig[];
  relationshipTypes: RelationshipTypeConfig[];
}

export interface Preset {
  id: string;
  name: string;
  description: string;
  entityTypes: EntityTypeConfig[];
  relationshipTypes: RelationshipTypeConfig[];
}

export type ViewMode = 'board' | 'timeline' | 'map';
export type ThemeMode = 'light' | 'dark';
