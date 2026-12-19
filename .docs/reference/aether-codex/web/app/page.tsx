'use client';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { loadPlayer } from '../src/storage';
import { start } from '../src/controller';

type NavModel = {
  screen: string;
  absolute: boolean;
  showTimer: boolean;
  paths: Record<string, string>;
  go: (route: string) => void;
  settings: (page: number) => void;
  openProfile: () => void;
  toggleAbsolute: () => void;
};
const pages = [
  ['Hoje', 'home'],
  ['Dashboard', 'dash'],
  ['Perfil', 'skill'],
] as const;

function Header({ model: m }: { model: NavModel | null }) {
  const icon = (key: string) => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={m?.paths[key]} />
    </svg>
  );
  return (
    <>
      <button
        id="menuHandle"
        type="button"
        aria-label="Mostrar ou ocultar menu"
        aria-controls="mainHeader"
        aria-expanded="false"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 5h18M3 12h18M3 19h18" />
        </svg>
      </button>
      <header id="mainHeader">
        <div className="wrap">
          <div className="logo">
            <svg viewBox="0 0 40 44" stroke="none" style={{ stroke: 'none' }}>
              <path fill="#64eaff" d="M20 0 39 36 28 30 20 13 12 30 1 36Z" />
              <path fill="#348dff" d="M20 20 26 33 20 43 14 33Z" />
            </svg>
            AETHER
          </div>
          <nav id="nav" aria-label="Navegação principal">
            {m &&
              pages.map(([name, key]) => (
                <button
                  type="button"
                  key={name}
                  className={m.screen === name ? 'active' : ''}
                  aria-current={m.screen === name ? 'page' : false}
                  onClick={() => (name === 'Perfil' ? m.openProfile() : m.go(name))}
                >
                  {icon(key)}
                  {name}
                </button>
              ))}
          </nav>
          <div className="tools" id="tools">
            {m?.absolute && (
              <button className="link navExit" onClick={m.toggleAbsolute}>
                {icon('leave')}Sair do foco absoluto
              </button>
            )}
            {m?.showTimer && (
              <button className="cyan" aria-label="Voltar ao foco" onClick={() => m.go('Hoje')}>
                <span id="navtime" />
              </button>
            )}
            {m && (
              <>
                <button className="ico" title="Sons" aria-label="Sons" onClick={() => m.settings(6)}>
                  {icon('sound')}
                </button>
                <button
                  className="ico"
                  title="Configurações"
                  aria-label="Configurações"
                  onClick={() => m.settings(0)}
                >
                  {icon('cog')}
                </button>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
function DialogHost() {
  return (
    <dialog aria-labelledby="mt" id="modal">
      <div className="inner">
        <div className="row">
          <button className="iconbtn" id="close" aria-label="Fechar">
            ✕
          </button>
        </div>
        <div id="content" />
      </div>
      <div id="ornaments" aria-hidden="true" />
    </dialog>
  );
}
export default function Home() {
  const [nav, publish] = useState<NavModel | null>(null);
  const [error, report] = useState('');
  const session = useRef<ReturnType<typeof start> | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    loadPlayer(ac.signal)
      .then((player) => {
        if (ac.signal.aborted) return;
        session.current = start(
          player,
          (model: NavModel) => {
            if (!ac.signal.aborted) flushSync(() => publish(model));
          },
          report,
          ac.signal,
        );
      })
      .catch((err) => {
        if (!ac.signal.aborted) {
          console.error(err);
          report('Não foi possível abrir o perfil. Verifique a API local e recarregue.');
        }
      });
    return () => ac.abort();
  }, []);
  return (
    <>
      <div id="shiftEdge" aria-hidden="true" />
      <div id="shiftVeil" aria-hidden="true" />
      <canvas aria-hidden="true" />
      <Header model={nav} />
      {!nav && <div className="loading">AETHER CODEX</div>}
      <div className="wrap" id="app" tabIndex={-1} />
      <div role="status" id="notice" />
      <DialogHost />
      {error && (
        <aside className="syncError" role="alert">
          {error}
          {nav && (
            <>
              <button onClick={() => session.current?.store.retry()}>Tentar novamente</button>
              <button onClick={() => session.current?.settings(5)}>Exportar cópia</button>
            </>
          )}
          <button onClick={() => location.reload()}>Recarregar</button>
        </aside>
      )}
    </>
  );
}
