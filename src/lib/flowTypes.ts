import type { Node, Edge } from '@xyflow/react';
import type { EntityRecord, ConnectionRecord } from './types';

export type EntityFlowNode = Node<{ entity: EntityRecord; peerColors: string[] }, 'entity'>;
export type RelationshipFlowEdge = Edge<{ connection: ConnectionRecord; dimmed?: boolean; lit?: boolean }, 'relationship'>;
import type { GroupRecord } from './types';

export type GroupFlowNode = Node<{ group: GroupRecord }, 'frame'>;
export type BoardFlowNode = EntityFlowNode | GroupFlowNode;

/** Frames share React Flow's node id space with entities, so they carry a prefix. */
export const GROUP_NODE_PREFIX = 'group:';
