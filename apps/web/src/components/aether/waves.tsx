'use client';

/**
 * Fundo procedural do Aether (Canvas 2D): filamentos de luz, névoa e 4.200 partículas.
 * Porte fiel de `.docs/reference/aether-codex/web/src/waves.js`. Velocidade das ondas ×0,7,
 * 30 fps, densidade de pixels limitada a 1,5, pausa com a aba oculta e respeita o movimento reduzido.
 */
import { useEffect, useRef } from 'react';

interface WavesProps {
  absolute: boolean;
  /** Movimento reduzido escolhido pelo usuário (além da preferência do sistema). */
  still: boolean;
  /** Cenário 2 desliga o fundo. */
  bg: number;
}

export function Waves({ absolute, still, bg }: WavesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ absolute, still, bg });
  const resize = useRef<() => void>(() => {});

  useEffect(() => {
    live.current = { absolute, still, bg };
    resize.current();
  }, [absolute, still, bg]);

  useEffect(() => {
    const c = canvasRef.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const { sin, cos } = Math;
    let W = 0,
      H = 0,
      scale = 1,
      handle = 0,
      last = -100,
      shade: CanvasGradient | null = null;
    let seed = 561;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const dust = Array.from({ length: 4200 }, () => [rnd(), rnd(), 0.15 + rnd() ** 5, rnd()] as const);

    function fog(x: number, y: number, r: number) {
      const abs = live.current.absolute;
      const m = g!.createRadialGradient(x, y, 0, x, y, r);
      m.addColorStop(0, abs ? '#ed123952' : '#1155c05a');
      m.addColorStop(0.46, abs ? '#b4062927' : '#1341962a');
      m.addColorStop(1, abs ? '#81052100' : '#091f7000');
      g!.fillStyle = m;
      g!.fillRect(x - r, y - r, 2 * r, 2 * r);
    }

    function wave(t: number, side: number, base: number, phase: number, power: number, spread: number) {
      const abs = live.current.absolute;
      t *= 0.7;
      const sideway = side !== 0,
        L = sideway ? H : W,
        steps = Math.ceil(L / 3.5) + 120,
        k = scale;
      g!.save();
      if (sideway) g!.transform(0, 1, side, 0, side < 0 ? W : 0, 0);
      const count = W < 700 ? 17 : 23;
      for (let n = 0; n < count; n++) {
        const q = (n / (count - 1) - 0.5) * 2,
          p = phase + q * 0.47,
          drift = t * 0.34;
        const bright = n === 3 || n === count - 2 || n === 10;
        g!.beginPath();
        for (let j = -60; j < steps - 59; j++) {
          const x = j * 3.5,
            v = (x / k) * 0.007,
            twist = v + 1.2 * sin(0.68 * v + phase - drift) + p;
          const f = twist + q * 0.51 + drift * 0.76;
          const bend = sin(f * 1.52 + p) + 0.42 * sin(f * 3.7 - drift * 0.9) + 0.13 * sin(8 * f + p + t * 0.31);
          const roll = 2.9 * twist + 1.25 * bend + t * 0.35 + q * 0.8;
          const rip = roll + sin(f * 5.3 - t * 0.45) * 0.85;
          const a = x + k * (36 * sin(roll) + 11 * sin(2.3 * rip + p) + 3.4 * sin(5 * rip - drift));
          const b =
            base +
            k *
              (spread * (65 * sin(twist + drift) + 39 * bend + q * (43 + 18 * sin(v * 2 + drift))) +
                21 * cos(roll) +
                7 * cos(2.4 * rip + p) +
                2.5 * sin(5.2 * rip + t * 0.39));
          g!.lineTo(a, b);
        }
        g!.globalAlpha = power * (bright ? 0.43 : 0.115) * (0.82 + 0.18 * sin(phase + n * 2 + drift));
        g!.strokeStyle = abs
          ? bright
            ? '#ff516a'
            : n % 3
              ? '#ff1439'
              : '#ff969a'
          : bright
            ? '#69beff'
            : n % 3
              ? '#488ffa'
              : '#a6cfff';
        g!.lineWidth = bright ? 1.15 : 0.68;
        g!.stroke();
        if (bright) {
          g!.globalAlpha = 0.068 * power;
          g!.strokeStyle = abs ? '#ff0d31' : '#287bff';
          g!.lineWidth = 9;
          g!.stroke();
          g!.lineWidth = 26;
          g!.globalAlpha = 0.028 * power;
          g!.stroke();
        }
      }
      g!.restore();
    }

    function draw(ms: number) {
      const { bg: scenario, still: userStill, absolute: abs } = live.current;
      if (scenario === 2) {
        g!.clearRect(0, 0, W, H);
        return;
      }
      if (!(motion.matches || userStill) && !document.hidden) handle = requestAnimationFrame(draw);
      if (ms - last < 33 && ms > 0) return;
      last = ms;
      const t = ms * 0.001;
      g!.clearRect(0, 0, W, H);
      g!.globalCompositeOperation = 'lighter';
      fog(W * (0.79 + 0.13 * cos(t * 0.19)), H * 0.19, scale * 454);
      fog(W * 0.05, H * (0.48 + 0.25 * sin(t * 0.21)), scale * 405);
      fog(W * 0.92, H * 0.91, scale * 420);
      wave(t, 1, W * 0.037, 1.9, 0.88, 0.86);
      wave(t, -1, W * 0.045, 5.32, 0.96, 1);
      wave(t, 0, H * 0.23, 3.3, 1.05, 1.04);
      wave(t, 0, H * 0.31, 1.2, 0.66, 1.3);
      wave(t, 0, H * 0.86, 4.75, 0.88, 1.25);
      g!.fillStyle = abs ? '#ff9983' : '#8bcfff';
      for (const [a, b, r, s] of dust) {
        const x = W * a + 12 * sin(b * 15 + t * 0.16),
          y = H * ((b + 1 - ((t * 0.014 * r) % 1)) % 1);
        g!.globalAlpha = (0.18 + 0.38 * r) * (0.72 + 0.28 * sin(s * 35 + t * 0.97));
        g!.fillRect(x, y, r + 0.34, r + 0.34);
      }
      g!.globalCompositeOperation = 'source-over';
      g!.globalAlpha = 1;
      g!.fillStyle = shade!;
      g!.fillRect(0, 0, W, H);
    }

    function size() {
      cancelAnimationFrame(handle);
      W = innerWidth;
      H = innerHeight;
      const D = Math.min(1.5, devicePixelRatio || 1, 1920 / W);
      scale = Math.max(0.45, Math.min(1.45, W / 1220));
      c!.width = W * D;
      c!.height = H * D;
      c!.style.width = W + 'px';
      c!.style.height = H + 'px';
      g!.setTransform(D, 0, 0, D, 0, 0);
      shade = g!.createLinearGradient(0, 0, W, 0);
      for (const [stop, color] of [
        [0, '#02092405'],
        [0.15, '#030b208a'],
        [0.34, '#02091fcb'],
        [0.52, '#02092477'],
        [0.74, '#050b2300'],
        [1, '#060d2812'],
      ] as const)
        shade.addColorStop(stop, live.current.absolute ? '#13070c' + color.slice(-2) : color);
      last = -100;
      draw(performance.now());
    }

    const onVisibility = () => {
      cancelAnimationFrame(handle);
      if (!document.hidden) size();
    };
    resize.current = size;
    addEventListener('resize', size);
    motion.addEventListener('change', size);
    document.addEventListener('visibilitychange', onVisibility);
    size();
    return () => {
      cancelAnimationFrame(handle);
      resize.current = () => {};
      removeEventListener('resize', size);
      motion.removeEventListener('change', size);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" />;
}
