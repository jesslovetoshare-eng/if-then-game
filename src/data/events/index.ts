import type { EventDef } from '../../engine/eventTypes';
import { MEET_EVENTS } from './meet';
import { SPARK_EVENTS } from './spark';
import { DAILY_EVENTS } from './daily';
import { FAMILY_EVENTS } from './family';
import { CONFLICT_EVENTS } from './conflict';
import { LIFE_EVENTS } from './life';
import { FATE_EVENTS } from './fate';
import { OPENING_EVENTS } from './opening';
import { ARC_EVENTS } from './arc';

export const EVENTS: EventDef[] = [...MEET_EVENTS, ...SPARK_EVENTS, ...DAILY_EVENTS, ...FAMILY_EVENTS, ...CONFLICT_EVENTS, ...LIFE_EVENTS, ...FATE_EVENTS, ...OPENING_EVENTS, ...ARC_EVENTS];

export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

const ids = new Set<string>();
for (const e of EVENTS) {
  if (ids.has(e.id)) throw new Error('duplicate event id ' + e.id);
  ids.add(e.id);
}
