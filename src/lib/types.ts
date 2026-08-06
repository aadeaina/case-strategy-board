export type IconName =
  | 'user'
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
  | 'circle';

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

export interface EntityRecord {
  id: string;
  caseId: string;
  typeId: string;
  name: string;
  description: string;
  imageUrl?: string;
  dateISO?: string; // used for timeline placement
  position: { x: number; y: number };
  customFields: Record<string, string>;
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
  createdBy: string;
  createdAt: string;
}

export interface CaseRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export type ViewMode = 'board' | 'timeline';
export type ThemeMode = 'light' | 'dark';
