import { useEffect, useSyncExternalStore } from 'react';

/**
 * Visual skin, kept apart from the persisted board store on purpose:
 * a `?skin=` URL param wins per tab, so two tabs can show Classic and Glass
 * side by side against the same board data without fighting over localStorage.
 */
export type Skin = 'classic' | 'glass';

const STORAGE_KEY = 'case-board-skin';
const listeners = new Set<() => void>();

function parse(value: string | null | undefined): Skin | null {
  return value === 'classic' || value === 'glass' ? value : null;
}

function readStored(): Skin | null {
  try {
    return parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

let current: Skin = parse(new URLSearchParams(location.search).get('skin')) ?? readStored() ?? 'classic';

export function getSkin(): Skin {
  return current;
}

export function setSkin(next: Skin) {
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // storage unavailable (private mode); the skin still applies for this tab
  }
  const url = new URL(location.href);
  url.searchParams.set('skin', next);
  history.replaceState(null, '', url);
  listeners.forEach((l) => l());
}

/** Opens the other skin in a new tab so the two can be compared side by side. */
export function openOtherSkinInNewTab() {
  const url = new URL(location.href);
  url.searchParams.set('skin', current === 'glass' ? 'classic' : 'glass');
  window.open(url, '_blank', 'noopener');
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSkin(): Skin {
  const skin = useSyncExternalStore(subscribe, getSkin, getSkin);
  useEffect(() => {
    document.documentElement.dataset.skin = skin;
  }, [skin]);
  return skin;
}
