import { useSyncExternalStore } from 'react';

export const counterRoutes = {
  newUnit: { page: 'new-unit', name: 'New Unit', href: '#/counter/incoming/new-unit' },
} as const;

export type CounterPage = 'workspace' | typeof counterRoutes[keyof typeof counterRoutes]['page'];

export const dashboardHref = '#/';

function readPage(): CounterPage {
  return window.location.hash === counterRoutes.newUnit.href ? 'new-unit' : 'workspace';
}

function subscribe(callback: () => void) {
  function onHashChange() {
    if (window.location.hash === '#/counter' || window.location.hash === '#/counter/incoming') {
      window.history.replaceState(null, '', dashboardHref);
    }
    callback();
  }

  window.addEventListener('hashchange', onHashChange);
  onHashChange();
  return () => window.removeEventListener('hashchange', onHashChange);
}

export function useCounterPage() {
  return useSyncExternalStore(subscribe, readPage);
}

export function resetCounterPage() {
  if (!window.location.hash) return;
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
