import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SOUND_SETTINGS,
  EVENT_ID,
  IDLE_MESSAGE,
  MAIN_DELAY,
  planSounds,
  SoundEngine,
  XP_DELAY,
  type AudioContextLike,
  type SoundSettings,
} from './engine';
import { SAMPLES } from './samples';

/** Web Audio simulada: o relógio (`currentTime`) é controlado pelo teste e cada `start` fica registrado. */
class FakeAudio {
  currentTime = 10;
  state = 'running';
  starts: Array<{ file: string; at: number; source: FakeSource }> = [];
  gains: Array<{ value: number; at: number }> = [];
  decode = vi.fn(async (data: ArrayBuffer) => ({ duration: 1, data }));
  fetched: string[] = [];
  failNext = new Set<string>();

  context(): AudioContextLike {
    return new FakeContext(this) as unknown as AudioContextLike;
  }

  /** O arquivo de cada `fetch`, na ordem; o conteúdo é o nome do arquivo. */
  fetchSample = async (file: string) => {
    this.fetched.push(file);
    if (this.failNext.delete(file)) throw new Error('Som indisponível');
    return new TextEncoder().encode(file).buffer as ArrayBuffer;
  };

  /** Hora e arquivo de cada som iniciado. */
  get played() {
    return this.starts.map((s) => [s.file, +(s.at - this.currentTime).toFixed(3)] as const);
  }
}

class FakeContext {
  destination = {};
  bus = { gain: { value: 0, setTargetAtTime: vi.fn() }, connect: () => {} };
  constructor(private readonly audio: FakeAudio) {
    this.bus.gain.setTargetAtTime = vi.fn((value: number, at: number) =>
      audio.gains.push({ value, at }),
    );
  }
  get state() {
    return this.audio.state;
  }
  get currentTime() {
    return this.audio.currentTime;
  }
  createGain() {
    return this.bus;
  }
  createBufferSource() {
    return new FakeSource(this.audio);
  }
  decodeAudioData(data: ArrayBuffer) {
    return this.audio.decode(data);
  }
  async resume() {
    this.audio.state = 'running';
  }
  async close() {}
}

class FakeSource {
  buffer: { data: ArrayBuffer } | null = null;
  onended: (() => void) | null = null;
  stopped = false;
  effect?: number;
  constructor(private readonly audio: FakeAudio) {}
  connect() {}
  start(at = 0) {
    const data = this.buffer!.data;
    this.audio.starts.push({ file: new TextDecoder().decode(data), at, source: this });
  }
  stop() {
    this.stopped = true;
  }
  /** A amostra terminou de tocar. */
  end() {
    this.onended?.();
  }
}

const ON: SoundSettings = { ...DEFAULT_SOUND_SETTINGS, on: true };
const flush = () => vi.advanceTimersByTimeAsync(0);
const file = (id: number) => SAMPLES[id - 1].file;

let audio: FakeAudio;
let active: boolean;
let engine: SoundEngine;

function setup(settings: SoundSettings = ON) {
  engine = new SoundEngine({
    createContext: () => audio.context(),
    fetchSample: audio.fetchSample,
    hasUserActivation: () => active,
  });
  engine.configure(settings);
}

beforeEach(() => {
  vi.useFakeTimers();
  audio = new FakeAudio();
  active = true;
  setup();
});

afterEach(() => {
  engine.dispose();
  vi.useRealTimers();
});

describe('planSounds', () => {
  const all = () => true;

  it('plays confirm, XP after 85 ms and the main milestone after 410 ms', () => {
    expect(planSounds([15, 1, 3], all)).toEqual([
      [15, 0],
      [1, XP_DELAY],
      [3, MAIN_DELAY],
    ]);
    expect(XP_DELAY).toBe(0.085);
    expect(MAIN_DELAY).toBe(0.41);
  });

  it('puts the main milestone right after the confirm click when there is no XP', () => {
    expect(planSounds([15, 17], all)).toEqual([
      [15, 0],
      [17, 0.105],
    ]);
  });

  it('lets the most important reward win over the other milestones', () => {
    expect(planSounds([14, 3, 11, 12, 13], all)).toEqual([[13, 0]]);
    expect(planSounds([3, 11], all)).toEqual([[11, 0]]);
    expect(planSounds([12, 11], all)).toEqual([[12, 0]]);
  });

  it('plays a single interface sound only when nothing else is planned (open, close, navigate)', () => {
    expect(planSounds([19, 21, 20], all)).toEqual([[20, 0]]);
    expect(planSounds([19, 21], all)).toEqual([[21, 0]]);
    expect(planSounds([20, 11], all)).toEqual([[11, 0]]);
    expect(planSounds([20, 15], all)).toEqual([[15, 0]]);
  });

  it('skips the events that are turned off and falls back to the next one', () => {
    expect(planSounds([11, 3], (id) => id !== 11)).toEqual([[3, 0]]);
    expect(planSounds([19], (id) => id !== 19)).toEqual([]);
  });
});

describe('events', () => {
  it('quest completion: confirm first, XP 85 ms later (controlled clock)', async () => {
    engine.event(EVENT_ID.confirm);
    engine.event(EVENT_ID.xp);
    await flush();
    expect(audio.played).toEqual([
      [file(15), 0.005],
      [file(1), 0.09],
    ]);
  });

  it('quest completion that levels up: confirm, XP at 85 ms and the level at 410 ms', async () => {
    engine.event(EVENT_ID.confirm);
    engine.event(EVENT_ID.xp);
    engine.event(EVENT_ID.level);
    await flush();
    expect(audio.played).toEqual([
      [file(15), 0.005],
      [file(1), 0.09],
      [file(3), 0.415],
    ]);
  });

  it('uses the sample chosen for XP and level', async () => {
    setup({ ...ON, picks: { 1: 2, 3: 4 } });
    engine.event(EVENT_ID.xp);
    engine.event(EVENT_ID.level);
    await flush();
    expect(audio.played.map(([name]) => name)).toEqual([file(2), file(4)]);
  });

  it('plays nothing with the master switch off', async () => {
    setup({ ...ON, on: false });
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.starts).toEqual([]);
    expect(audio.fetched).toEqual([]);
  });

  it('plays nothing with volume 0', async () => {
    setup({ ...ON, volume: 0 });
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.starts).toEqual([]);
  });

  it('plays nothing before the browser has had a user interaction', async () => {
    active = false;
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.starts).toEqual([]);
  });

  it('the Navegar event turned off makes a screen change silent', async () => {
    setup({ ...ON, off: [19] });
    engine.event(EVENT_ID.navigate);
    await flush();
    expect(audio.starts).toEqual([]);
    engine.event(EVENT_ID.open);
    await flush();
    expect(audio.played).toEqual([[file(20), 0.005]]);
  });

  it('an event turned off does not take its sound out of the others in the same action', async () => {
    setup({ ...ON, off: [1] });
    engine.event(EVENT_ID.confirm);
    engine.event(EVENT_ID.xp);
    engine.event(EVENT_ID.level);
    await flush();
    expect(audio.played).toEqual([
      [file(15), 0.005],
      [file(3), 0.11],
    ]);
  });

  it('an important reward in the same action silences the panel opening sound', async () => {
    engine.event(EVENT_ID.open);
    engine.event(EVENT_ID.achievement);
    await flush();
    expect(audio.played).toEqual([[file(11), 0.005]]);
  });

  it('drops an interface sound that comes right after another one', async () => {
    engine.event(EVENT_ID.navigate);
    await flush();
    audio.currentTime += 0.1;
    engine.event(EVENT_ID.navigate);
    await flush();
    expect(audio.starts).toHaveLength(1);
    audio.currentTime += 0.5;
    engine.event(EVENT_ID.navigate);
    await flush();
    expect(audio.starts).toHaveLength(2);
  });

  it('downloads and decodes each sample once and reuses it', async () => {
    engine.event(EVENT_ID.confirm);
    await flush();
    audio.currentTime += 5;
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.fetched).toEqual([file(15)]);
    expect(audio.decode).toHaveBeenCalledTimes(1);
    expect(audio.starts).toHaveLength(2);
  });

  it('a failed download clears the cache of that sample and the next try works', async () => {
    audio.failNext.add(file(15));
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.starts).toEqual([]);
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.fetched).toEqual([file(15), file(15)]);
    expect(audio.played).toEqual([[file(15), 0.005]]);
  });

  it('a decoding failure clears the cache of that sample', async () => {
    audio.decode.mockRejectedValueOnce(new Error('decode'));
    engine.event(EVENT_ID.confirm);
    await flush();
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.decode).toHaveBeenCalledTimes(2);
    expect(audio.starts).toHaveLength(1);
  });

  it('applies the new volume to the bus without recreating the audio', async () => {
    engine.event(EVENT_ID.confirm);
    await flush();
    engine.configure({ ...ON, volume: 20 });
    expect(audio.gains.at(-1)?.value).toBeCloseTo(0.2);
  });

  it('silence() stops the sound still playing for that event', async () => {
    engine.event(EVENT_ID.level);
    await flush();
    engine.silence(EVENT_ID.level);
    expect(audio.starts[0].source.stopped).toBe(true);
  });
});

describe('previews', () => {
  it('play with the master switch off', async () => {
    setup({ ...ON, on: false });
    void engine.listen(1);
    await flush();
    // A prévia espera a amostra terminar de tocar.
    expect(audio.played).toEqual([[file(1), 0]]);
    expect(engine.getState().preview).toBe(1);
    audio.starts[0].source.end();
    await flush();
    expect(engine.getState()).toMatchObject({
      preview: 0,
      message: 'Prévia concluída · XP · Cristal',
    });
  });

  it('volume 0 silences the previews too', async () => {
    setup({ ...ON, on: false, volume: 0 });
    await engine.listen(1);
    expect(audio.starts).toEqual([]);
    expect(audio.fetched).toEqual([]);
    expect(engine.getState().message).toBe('Aumente o volume para ouvir.');
  });

  it('clicking the playing preview again stops it', async () => {
    void engine.listen(5);
    await flush();
    expect(engine.getState().preview).toBe(5);
    await engine.listen(5);
    expect(audio.starts[0].source.stopped).toBe(true);
    expect(engine.getState()).toMatchObject({ preview: 0, message: 'Prévia interrompida.' });
  });

  it('app events stay quiet while a preview plays', async () => {
    void engine.listen(5);
    await flush();
    engine.event(EVENT_ID.confirm);
    await flush();
    expect(audio.starts).toHaveLength(1);
  });

  it('the sequence plays the 22 samples with a gap between them and can be stopped', async () => {
    void engine.listen(1, true);
    await flush();
    expect(engine.getState()).toMatchObject({ preview: 1, all: true });
    audio.starts[0].source.end();
    await vi.advanceTimersByTimeAsync(329);
    expect(audio.starts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(audio.starts).toHaveLength(2);
    expect(engine.getState().preview).toBe(2);
    engine.stop();
    expect(engine.getState()).toMatchObject({ preview: 0, all: false });
    await vi.advanceTimersByTimeAsync(1000);
    expect(audio.starts).toHaveLength(2);
  });

  it('closing the panel (dismiss) stops the preview only while the board is open', async () => {
    void engine.listen(5);
    await flush();
    engine.dismiss();
    expect(engine.getState().preview).toBe(5);
    engine.mount();
    engine.dismiss();
    expect(engine.getState().preview).toBe(0);
    expect(audio.starts[0].source.stopped).toBe(true);
  });

  it('an unavailable audio shows the error message', async () => {
    audio.failNext.add(file(5));
    await engine.listen(5);
    expect(engine.getState().message).toBe(
      'Não foi possível reproduzir. Confira o áudio do navegador.',
    );
    expect(engine.getState().preview).toBe(0);
  });

  it('starts from the idle message', () => {
    expect(engine.getState().message).toBe(IDLE_MESSAGE);
  });
});
