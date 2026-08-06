import {
  User,
  MapPin,
  Calendar,
  Fingerprint,
  Building2,
  Car,
  Phone,
  FileText,
  DollarSign,
  Camera,
  ShieldAlert,
  Link as LinkIcon,
  Circle,
  type LucideIcon,
} from 'lucide-react';
import type { IconName } from './types';

export const ICONS: Record<IconName, LucideIcon> = {
  user: User,
  'map-pin': MapPin,
  calendar: Calendar,
  fingerprint: Fingerprint,
  'building-2': Building2,
  car: Car,
  phone: Phone,
  'file-text': FileText,
  'dollar-sign': DollarSign,
  camera: Camera,
  'shield-alert': ShieldAlert,
  link: LinkIcon,
  circle: Circle,
};

export const ICON_NAMES = Object.keys(ICONS) as IconName[];
