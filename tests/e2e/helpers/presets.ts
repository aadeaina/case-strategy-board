import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRESETS_DIR = path.resolve(__dirname, '../../../src/presets');

export interface PresetEntityType {
  id: string;
  name: string;
  color: string;
  icon: string;
  fields: { key: string; label: string }[];
}

export interface PresetRelationshipType {
  id: string;
  name: string;
  color: string;
  dashed: boolean;
  directional: boolean;
}

export interface PresetFixture {
  id: string;
  name: string;
  description: string;
  entityTypes: PresetEntityType[];
  relationshipTypes: PresetRelationshipType[];
}

// Reads the same YAML files the app itself ships (src/presets/*.yaml), so
// these tests assert against the real source of truth instead of a
// hand-maintained copy that could silently drift out of sync.
export function loadAllPresets(): PresetFixture[] {
  const files = readdirSync(PRESETS_DIR).filter((f) => f.endsWith('.yaml'));
  return files
    .map((file) => load(readFileSync(path.join(PRESETS_DIR, file), 'utf-8')) as PresetFixture)
    .sort((a, b) => a.id.localeCompare(b.id));
}
