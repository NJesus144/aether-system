import { createDomain } from '@aether/domain';
import { setupInterface } from './interface.js';
import { setupToday } from './today.js';
import { setupFocus } from './focus.js';
import { setupQuests } from './quests.js';
import { setupProfile } from './profile.js';
import { setupDashboard } from './dashboard.js';
import { setupPreferences } from './preferences.js';
import { setupAbsolute } from './absolute.js';
import { setupSound } from './sound.js';
import { setupWaves } from './waves.js';
import { setupBackup } from './backup.js';
import { createStorage } from './storage.js';

function localDay() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function start(player, publish, onError, signal) {
  const today = localDay();
  const saved = player.state;
  const db = saved?.db ?? createDomain(null, today).newPlayer();
  const domain = createDomain(db, today);
  const ctx = {
    ...domain,
    db,
    today,
    tom: domain.add(today, 1),
    signal,
    publish,
    listen: (type, fn, options) => document.addEventListener(type, fn, { ...options, signal }),
    screenId: 'Hoje',
    view: today,
    tab: 0,
    sub: 0,
    profileTab: 0,
    queue: [],
    cycle: saved?.cycle || 0,
    run: saved?.run || null,
    mode: saved?.mode ?? db.cfg.mode,
    compact: false,
    absolute: false,
    barOpen: false,
    activeEvent: null,
    selected: null,
    stats: null,
  };
  // On reload count only time up to the last checkpoint, never time spent away.
  if (ctx.run && !ctx.run.pause) {
    const r = ctx.run;
    r.spent += Math.max(0, saved.checkpoint - r.since);
    if (r.limit) r.spent = Math.min(r.limit * 1000, r.spent);
    r.pause = Date.now();
  }
  if (ctx.run) {
    ctx.run.pause = Date.now();
    ctx.selected = ctx.run.id;
  }
  const store = createStorage(
    player,
    () => ({ db, run: ctx.run, mode: ctx.mode, cycle: ctx.cycle }),
    onError,
    signal,
  );
  ctx.store = store;
  ctx.save = store.save;
  for (const setup of [
    setupInterface,
    setupSound,
    setupAbsolute,
    setupToday,
    setupFocus,
    setupQuests,
    setupProfile,
    setupPreferences,
    setupDashboard,
    setupBackup,
    setupWaves,
  ])
    Object.assign(ctx, setup(ctx));
  ctx.catchUp();
  ctx.stats = ctx.ledger();
  ctx.update();
  ctx.filters = ctx.defaults();
  ctx.render();
  ctx.welcome();
  // The welcome dialog is always first. Navigation within the page never reopens it.
  ctx.dialog.addEventListener(
    'close',
    () => {
      if (!saved || db.onboarded === false) {
        db.onboarded = true;
        ctx.save();
        ctx.pop(
          'Primeiro acesso',
          ctx.field(
            'Como quer ser chamado?',
            ctx.input('firstName', '', 'text', 'maxlength="38" autofocus placeholder="Jogador"'),
          ) +
            ctx.buttons(
              ctx.primary('Continuar', () => {
                db.name = ctx.val('firstName') || 'Jogador';
                ctx.closePop();
                ctx.render();
              }),
              ctx.minor('Usar provisório', ctx.closePop),
            ),
        );
      } else if (ctx.run) {
        const r = ctx.run;
        const finish = () => {
          ctx.closePop();
          ctx.endRun();
        };
        const fix = () => ctx.manual(ctx.task(r.id), null, r);
        const resume = () => {
          ctx.closePop();
          ctx.pauseRun();
        };
        ctx.pop(
          'Sessão recuperada',
          ctx.ptext(ctx.esc(ctx.task(r.id).name)) +
            ctx.line('Tempo registrado', ctx.dur(ctx.elapsed())) +
            ctx.ptext('O relógio está pausado. Você pode ajustar o tempo pelo registro manual.') +
            ctx.buttons(
              r.day === today ? ctx.primary('Retomar', resume) : '',
              ctx.minor('Encerrar', finish),
              r.break ? '' : ctx.minor('Corrigir', fix),
            ),
        );
      }
    },
    { once: true, signal },
  );
  // Save checkpoints without writing to SQLite on every frame.
  const timer = setInterval(async () => {
    if (ctx.run && !ctx.run.pause) store.save(true);
    if (today !== localDay() && !ctx.dialog.open && !document.hidden) {
      try {
        await store.settle();
        if (!signal.aborted) location.reload();
      } catch {}
    }
  }, 10000);
  ctx.listen('visibilitychange', () => {
    if (document.hidden && ctx.run) store.save(true);
  });
  signal.addEventListener('abort', () => {
    clearInterval(timer);
    clearTimeout(ctx.toastId);
    ctx.dialog.close();
    document.body.className = '';
  });
  return { store, settings: ctx.settings };
}
