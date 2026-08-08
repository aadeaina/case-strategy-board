import { load } from 'js-yaml';
import type { Preset } from './types';

import investigationYaml from '../presets/investigation.yaml?raw';
import productDiscoveryYaml from '../presets/product-discovery.yaml?raw';
import salesWarRoomYaml from '../presets/sales-war-room.yaml?raw';
import incidentPostmortemYaml from '../presets/incident-postmortem.yaml?raw';
import programRiskMapYaml from '../presets/program-risk-map.yaml?raw';
import storyBibleYaml from '../presets/story-bible.yaml?raw';
import cbtThoughtRecordYaml from '../presets/cbt-thought-record.yaml?raw';

const RAW_PRESETS = [
  investigationYaml,
  productDiscoveryYaml,
  salesWarRoomYaml,
  incidentPostmortemYaml,
  programRiskMapYaml,
  storyBibleYaml,
  cbtThoughtRecordYaml,
];

export const PRESETS: Preset[] = RAW_PRESETS.map((raw) => load(raw) as Preset);

export const getPreset = (id: string): Preset | undefined => PRESETS.find((p) => p.id === id);

export const BLANK_PRESET: Preset = {
  id: 'blank',
  name: 'Blank board',
  description: 'Start with no entity or relationship types and define your own from Settings.',
  entityTypes: [],
  relationshipTypes: [],
};
