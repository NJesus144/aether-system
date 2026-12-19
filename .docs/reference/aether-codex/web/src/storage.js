async function request(route, method = 'GET', data, signal) {
  const res = await fetch('/api/' + route, {
    method,
    cache: 'no-store',
    signal,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!res.ok) {
    const info = await res.json().catch(() => ({}));
    throw new Error(info.message || 'Não foi possível salvar. Verifique a API local.');
  }
  return res.json();
}

export function loadPlayer(signal) {
  return request('state', 'GET', undefined, signal);
}

// Only one write in flight. The most recent state supersedes intermediate changes.
export function createStorage(player, getState, onError, signal) {
  let revision = player.revision;
  let pending = null,
    writing = null,
    blocked = false,
    replacing = false;
  const signature = (s) => JSON.stringify([s.db, s.run, s.mode, s.cycle]);
  let previous = player.state ? signature(player.state) : '';
  function snapshot() {
    return structuredClone({ ...getState(), checkpoint: Date.now() });
  }
  function flush() {
    if (writing || blocked || !pending) return;
    writing = (async () => {
      try {
        while (pending) {
          const state = pending;
          pending = null;
          const res = await request('state', 'PUT', { revision, state });
          revision = res.revision;
        }
      } catch (err) {
        blocked = true;
        pending = snapshot();
        onError(err.message);
      } finally {
        writing = null;
      }
    })();
  }
  function save(force = false) {
    if (replacing || signal.aborted) return;
    const data = getState(),
      key = signature(data);
    if (!force && key === previous) return;
    previous = key;
    pending = snapshot();
    flush();
  }
  function retry() {
    blocked = false;
    onError('');
    save(true);
  }
  async function settle() {
    if (writing) await writing;
    if (blocked || pending)
      throw Error('Há alterações pendentes. Resolva o erro de gravação antes de continuar.');
  }
  async function restore(backup) {
    await settle();
    replacing = true;
    try {
      await request('backup/restore', 'POST', { revision, backup });
    } catch (error) {
      replacing = false;
      throw error;
    }
  }
  window.addEventListener(
    'beforeunload',
    (e) => {
      if (!replacing && (blocked || pending || writing)) {
        e.preventDefault();
        e.returnValue = true;
      }
    },
    { signal },
  );
  const inspect = (backup) => request('backup/preview', 'POST', backup);
  return { save, snapshot, settle, restore, inspect, retry };
}
