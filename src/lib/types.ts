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
