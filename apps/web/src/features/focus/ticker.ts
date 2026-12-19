'use client';

import { useSyncExternalStore } from 'react';

/**
 * Relógio da tela: atualiza a cada 250 ms (como o `tick` da V8). Só os componentes que mostram
 * tempo assinam, para a página inteira não redesenhar quatro vezes por segundo.
 */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let current = Date.now();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((fn) => fn());
    }, 250);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const snapshot = () => current;
const serverSnapshot = () => 0;

/** Agora (ms), atualizado a cada 250 ms. */
export function useTick(): number {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
