/**
 * Motor de som (porte de `sound.js` da V8: `fxUnlock`, `fxRead`, `fxPlan`, `fxEvent`, `fxListen`,
 * `fxStop`, `fxDismiss`). Não conhece React nem o DOM: recebe a Web Audio, o `fetch` e a leitura
 * da ativação do usuário por injeção, o que deixa tudo testável com uma Web Audio simulada.
 */
import { SAMPLES } from './samples';

export type SoundEvent =
  | 'xp'
  | 'level'
  | 'absoluteIn'
  | 'absoluteOut'
  | 'start'
  | 'pause'
  | 'resume'
  | 'end'
  | 'achievement'
  | 'secret'
  | 'rank'
  | 'day'
  | 'confirm'
  | 'undo'
  | 'priorities'
  | 'goal'
  | 'navigate'
  | 'open'
  | 'close'
  | 'title';

/** Id (1 a 22) de cada evento na identidade sonora. XP e Nível têm duas amostras (ver `picks`). */
export const EVENT_ID: Record<SoundEvent, number> = {
  xp: 1,
  level: 3,
  absoluteIn: 5,
  absoluteOut: 6,
  start: 7,
  pause: 8,
  resume: 9,
  end: 10,
  achievement: 11,
  secret: 12,
  rank: 13,
  day: 14,
  confirm: 15,
  undo: 16,
  priorities: 17,
  goal: 18,
  navigate: 19,
  open: 20,
  close: 21,
  title: 22,
};

export interface SoundSettings {
  /** Interruptor geral. */
  on: boolean;
  /** 0 a 100. */
  volume: number;
  /** Ids de eventos desligados. */
  off: readonly number[];
  /** Amostra escolhida para XP (chave 1) e Nível (chave 3). */
  picks: Readonly<Partial<Record<number, number>>>;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  on: false,
  volume: 65,
  off: [],
  picks: { 1: 1, 3: 3 },
};

/** Atraso do XP depois do clique de confirmação e do marco depois do XP (segundos). */
export const XP_DELAY = 0.085;
export const MAIN_DELAY = 0.41;
/** Sem XP, o marco espera só o clique de confirmação. */
const CONFIRM_ONLY_DELAY = 0.105;
const UI_SOUNDS = [19, 20, 21];
/** Marcos em ordem de precedência: o primeiro habilitado da lista ganha dos demais. */
const MAIN_ORDER = [13, 12, 11, 3, 10, 17, 18, 14, 22, 5, 6, 16, 7, 8, 9];
/** Toques de interface repetidos em menos que isto (segundos) são descartados. */
const UI_MAX_GAP = 0.44;
const SEQUENCE_GAP_MS = 330;

/**
 * Decide o que tocar numa mesma ação, com o atraso de cada som em segundos: clique de confirmação
 * primeiro, XP após 85 ms, marco principal após 410 ms (ou 105 ms sem XP). Sem nada disso, um só
 * toque de interface (abrir, fechar, navegar, nessa ordem de precedência).
 */
export function planSounds(
  events: readonly number[],
  enabled: (id: number) => boolean,
): Array<[id: number, offset: number]> {
  const on = (id: number) => events.includes(id) && enabled(id);
  const out: Array<[number, number]> = [];
  if (on(15)) out.push([15, 0]);
  if (on(1)) out.push([1, on(15) ? XP_DELAY : 0]);
  const main = MAIN_ORDER.find(on);
  if (main) out.push([main, on(1) ? MAIN_DELAY : on(15) ? CONFIRM_ONLY_DELAY : 0]);
  if (!out.length) {
    const ui = [20, 21, 19].find(on);
    if (ui) out.push([ui, 0]);
  }
  return out;
}

/** O que a Web Audio precisa ter para o motor funcionar (subconjunto de `AudioContext`). */
export interface AudioNodeLike {
  connect(destination: unknown): unknown;
}
export interface GainLike extends AudioNodeLike {
  gain: { value: number; setTargetAtTime(value: number, at: number, constant: number): unknown };
}
export interface SourceLike extends AudioNodeLike {
  buffer: unknown;
  onended: (() => void) | null;
  start(at?: number): void;
  stop(): void;
}
export interface AudioContextLike {
  state: string;
  currentTime: number;
  destination: unknown;
  createGain(): GainLike;
  createBufferSource(): SourceLike;
  decodeAudioData(data: ArrayBuffer): Promise<{ duration: number }>;
  resume(): Promise<void>;
  close(): Promise<void>;
}

export interface EngineDeps {
  createContext: () => AudioContextLike;
  /** Baixa o arquivo da amostra (nome relativo a `/sons`). */
  fetchSample: (file: string) => Promise<ArrayBuffer>;
  /** O navegador só libera o áudio depois de uma interação do usuário. */
  hasUserActivation: () => boolean;
}

export interface PreviewState {
  /** Id da amostra em prévia (0 = nenhuma). */
  preview: number;
  /** A sequência "ouvir todos" está rodando. */
  all: boolean;
  /** Mensagem da região `#fxStatus`. */
  message: string;
}

export const IDLE_MESSAGE = 'As prévias funcionam mesmo com os sons do sistema desligados.';

type Decoded = { duration: number };

interface Voice extends SourceLike {
  effect?: number;
}

export class SoundEngine {
  private settings = DEFAULT_SOUND_SETTINGS;
  private ctx: AudioContextLike | null = null;
  private bus: GainLike | null = null;
  private pending: number[] = [];
  private waiting = false;
  private serial = 0;
  private nextUi = 0;
  private mounted = false;
  private readonly decoded = new Map<number, Promise<Decoded>>();
  private readonly voices = new Set<Voice>();
  private readonly listeners = new Set<() => void>();
  private state: PreviewState = { preview: 0, all: false, message: IDLE_MESSAGE };

  constructor(private readonly deps: EngineDeps) {}

  /* ---- estado observável (useSyncExternalStore) ---- */

  getState = (): PreviewState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private patch(next: Partial<PreviewState>): void {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((fn) => fn());
  }

  say(message: string): void {
    if (this.state.message !== message) this.patch({ message });
  }

  /* ---- preferências ---- */

  configure(settings: SoundSettings): void {
    this.settings = settings;
    if (this.ctx && this.bus) {
      this.bus.gain.setTargetAtTime(settings.volume / 100, this.ctx.currentTime, 0.015);
    }
  }

  private pick(id: number): number {
    return this.settings.picks[id] || id;
  }

  /** Evento ligado: geral ligado, volume maior que zero e interruptor do evento. */
  allowed = (id: number): boolean =>
    this.settings.on && this.settings.volume > 0 && !this.settings.off.includes(id);

  /* ---- Web Audio ---- */

  unlock(): void {
    if (!this.ctx) {
      this.ctx = this.deps.createContext();
      this.bus = this.ctx.createGain();
      this.bus.gain.value = this.settings.volume / 100;
      this.bus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  /** Baixa e decodifica uma vez; falha limpa o cache daquela amostra. */
  private read(id: number): Promise<Decoded> {
    let request = this.decoded.get(id);
    if (!request) {
      const ctx = this.ctx;
      request = this.deps
        .fetchSample(SAMPLES[id - 1].file)
        .then((data) => {
          if (!ctx) throw new Error('Áudio indisponível');
          return ctx.decodeAudioData(data);
        })
        .catch((error: unknown) => {
          this.decoded.delete(id);
          throw error;
        });
      this.decoded.set(id, request);
    }
    return request;
  }

  private startVoice(buffer: Decoded, at: number, id: number, after?: () => void): void {
    const ctx = this.ctx!;
    const source: Voice = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.bus);
    source.effect = id;
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      after?.();
    };
    source.start(at);
  }

  /** Para tudo o que toca (prévias e eventos) e zera a sequência. */
  stop(): void {
    ++this.serial;
    this.pending = [];
    this.nextUi = 0;
    for (const voice of this.voices) {
      voice.onended = null;
      try {
        voice.stop();
      } catch {
        // a fonte já terminou
      }
    }
    this.voices.clear();
    if (this.state.preview || this.state.all) this.patch({ preview: 0, all: false });
  }

  /* ---- prévias ---- */

  /** Botão ouvir da galeria (ou a sequência de todos). Volume 0 silencia também as prévias. */
  async listen(id: number, sequence = false): Promise<void> {
    const stopping = this.state.preview === id && !sequence;
    this.stop();
    if (stopping) return this.say('Prévia interrompida.');
    if (!this.settings.volume) return this.say('Aumente o volume para ouvir.');
    const ticket = this.serial;
    this.patch({ all: sequence });
    try {
      this.unlock();
      const ids = sequence ? SAMPLES.map((s) => s.id) : [id];
      for (const key of ids) {
        if (ticket !== this.serial) return;
        const sample = SAMPLES[key - 1];
        this.patch({
          preview: key,
          message: `${String(key).padStart(2, '0')} / 22  ·  ${sample.name}`,
        });
        const buffer = await this.read(key);
        if (ticket !== this.serial) return;
        await new Promise<void>((resolve) =>
          this.startVoice(buffer, this.ctx!.currentTime, key, resolve),
        );
        if (sequence) await new Promise((resolve) => setTimeout(resolve, SEQUENCE_GAP_MS));
      }
      if (ticket === this.serial) {
        this.patch({
          preview: 0,
          all: false,
          message: sequence ? 'Sequência concluída.' : `Prévia concluída · ${SAMPLES[id - 1].name}`,
        });
      }
    } catch {
      if (ticket === this.serial) {
        this.stop();
        this.say('Não foi possível reproduzir. Confira o áudio do navegador.');
      }
    }
  }

  /** Um evento do app desligado na galeria interrompe o som que ainda toca. */
  silence(id: number): void {
    if (this.state.preview === this.pick(id)) this.stop();
    for (const voice of this.voices) {
      if (voice.effect === id) {
        try {
          voice.stop();
        } catch {
          // a fonte já terminou
        }
      }
    }
  }

  /** A galeria está na tela: fechar o painel interrompe a prévia. */
  mount(): void {
    this.mounted = true;
  }

  dismiss(): void {
    if (!this.mounted) return;
    this.mounted = false;
    if (this.state.preview) this.stop();
  }

  /* ---- eventos do app ---- */

  /**
   * Pede o som de um evento. Os pedidos da mesma ação (mesma microtarefa) viram um plano único:
   * clique, XP e marco com seus atrasos, ou um toque de interface se não houver mais nada.
   */
  event(id: number): void {
    if (
      !this.settings.on ||
      !this.settings.volume ||
      !this.deps.hasUserActivation() ||
      this.state.preview
    ) {
      return;
    }
    this.pending.push(id);
    if (this.waiting) return;
    this.waiting = true;
    queueMicrotask(() => void this.flush());
  }

  private async flush(): Promise<void> {
    this.waiting = false;
    const events = this.pending.splice(0);
    const plan = planSounds(events, this.allowed);
    if (!plan.length || this.state.preview) return;
    const serial = this.serial;
    try {
      this.unlock();
      const todo = await Promise.all(
        plan.map(async ([id, offset]) => [id, offset, await this.read(this.pick(id))] as const),
      );
      if (serial !== this.serial || this.state.preview) return;
      const now = this.ctx!.currentTime;
      if (todo.every(([id]) => UI_SOUNDS.includes(id)) && now < this.nextUi) return;
      for (const [id, offset, buffer] of todo) {
        if (!this.allowed(id)) continue;
        this.startVoice(buffer, now + 0.005 + offset, id);
        this.nextUi = now + offset + Math.min(UI_MAX_GAP, buffer.duration * 0.5);
      }
    } catch {
      // sem áudio ou sem o arquivo: o app segue em silêncio
    }
  }

  dispose(): void {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.bus = null;
    this.listeners.clear();
  }
}
