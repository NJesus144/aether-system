'use client';

/**
 * Painel "FOCO ABSOLUTO" (`absolutePanel` da V8): título, estado da quest, relógio grande,
 * controles e "Sair do foco absoluto", entre os enfeites `tracer` das bordas.
 */
import { Icon } from '@/components/aether/icons';
import { Btn, Mut, Row } from '@/components/aether/primitives';
import {
  Controls,
  CurrentBlock,
  TimerFace,
  usePanelQuest,
} from '@/features/focus/components/focus-panel';
import { useFocus } from '@/features/focus/components/focus-provider';
import { MODE_NAMES } from '@/features/focus/format';
import { useAbsolute } from '../absolute-provider';

/**
 * Enfeite de laser das bordas (`tracer`); o gradiente precisa de um id por lado. As cores e os
 * traçados são os da V8 (`absolute.js`), por fidelidade.
 */
function Tracer({ side }: { side: 'above' | 'below' }) {
  const id = `laser${side}`;
  return (
    <svg
      className={`tracer ${side}`}
      viewBox="0 0 1000 24"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#ff1246" stopOpacity="0" />
          <stop offset=".16" stopColor="#ff2450" />
          <stop offset=".47" stopColor="#ff5880" />
          <stop offset=".5" stopColor="#fff2f5" />
          <stop offset=".53" stopColor="#ff6585" />
          <stop offset=".84" stopColor="#ff2450" />
          <stop offset="1" stopColor="#ff1748" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`}>
        <path
          strokeWidth="2"
          d="M0 16H134L142 10H364L377 16H458L470 9H486L500 17L514 9H530L542 16H623L636 10H858L866 16H1000"
        />
        <path
          strokeWidth=".85"
          d="M0 19H322L343 22H409L423 19H577L591 22H657L678 19H1000M50 12H115L127 5H215L226 9H263M950 12H885L873 5H785L774 9H737M302 6H367L380 12H454L466 5H487L500 13L513 5H534L546 12H620L633 6H698"
        />
      </g>
      <path fill="#ffc6d2" stroke="#ff315d" d="M500 20L492 13 500 3 508 13Z" />
      <path
        stroke="#ff4566"
        strokeWidth="2"
        opacity=".86"
        d="M150 6l6-5m5 5 6-5m5 5 6-5m5 5 6-5 M850 6l-6-5m-5 5-6-5m-5 5-6-5m-5 5-6-5"
      />
    </svg>
  );
}

export function AbsolutePanel() {
  const { run, mode, actions } = useFocus();
  const { quest, title } = usePanelQuest();
  const { toggle, closeBar, focusHeading } = useAbsolute();

  const modeButton = run ? (
    <Mut>{MODE_NAMES[mode]}</Mut>
  ) : (
    <Btn className="pill" onClick={actions.openModes}>
      {MODE_NAMES[mode]}
      <Icon name="down" />
    </Btn>
  );

  return (
    <section className="absoluteFocus">
      <Tracer side="above" />
      <Tracer side="below" />
      <div className="absoluteGlass">
        <Row className="absoluteTop">
          <h2 tabIndex={-1} id="absoluteHeading" ref={focusHeading}>
            <Icon name="target" />
            Foco absoluto
          </h2>
          <Btn className="exitAbsolute" onClick={toggle}>
            <Icon name="leave" />
            Sair do foco absoluto
          </Btn>
        </Row>
        <div className="absoluteSplit">
          <div className="absoluteTask">
            <CurrentBlock quest={quest} title={title} />
            <div className="absoluteTools">
              <Btn className="link" onClick={() => actions.openManual({ questId: quest?.id })}>
                <Icon name="plus" />
                Tempo manual
              </Btn>
              <Btn
                className="link"
                onClick={() => {
                  closeBar();
                  actions.setCompact(true);
                }}
              >
                <Icon name="expand" />
                Modo reduzido
              </Btn>
            </div>
          </div>
          <div className="absoluteClock">
            <TimerFace info={modeButton} />
            <Controls quest={quest} />
          </div>
        </div>
      </div>
    </section>
  );
}
