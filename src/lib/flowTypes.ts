import type { Node, Edge } from '@xyflow/react';
import type { EntityRecord, ConnectionRecord } from './types';

export type EntityFlowNode = Node<{ entity: EntityRecord; peerColors: string[] }, 'entity'>;
export type RelationshipFlowEdge = Edge<{ connection: ConnectionRecord }, 'relationship'>;
