/**
 * Ícones do Aether: traçados SVG próprios (24×24, traço herdado da cor do texto).
 * Os caminhos são os da versão aprovada (V8). Para um ícone novo, acrescente aqui no mesmo estilo.
 */
export const iconPaths = {
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  quest: 'M9 5H5v17h14V5h-4 M9 3h6v4H9z M8 14l3 3 5-6',
  skill: 'M12 2 2 8v9l10 5 10-5V8z M2 8l10 6 10-6 M12 14v8 M7 5l10 6',
  log: 'M3 5v5h5 M3 10a9 9 0 1 1 1 7 M12 7v6l4 2',
  timer: 'M12 5a8 8 0 1 0 .01 0 M10 2h4 M12 9v5l3-2 M18 7l2-2',
  bell: 'M5 11a7 7 0 0 1 14 0v4l2 3H3l2-3z M10 21h4',
  off: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m-6 0 6-6',
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  gift: 'M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9Q2 8 6 4Q10 1 12 9Q14 1 18 4Q22 8 12 9',
  check: 'M5 12l4 4L19 6',
  gem: 'M12 2 4 12l8 10 8-10z M12 2v20',
  play: 'M6 4v16l13-8z',
  pause: 'M8 5v14M16 5v14',
  dash: 'M3 20V9h4v11z M10 20V3h4v17z M17 20V6h4v14z',
  cog: 'M10 2h4l1 3 3 1 3 0 1 4-2 2 2 3-2 3-3 0-2 2-1 2h-4l-1-3-3-1-3 0-1-4 2-2-2-3 2-3 3 0 2-2z M12 8a4 4 0 1 0 .01 0',
  plus: 'M12 5v14M5 12h14',
  star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
  cup: 'M6 3h12v5a6 7 0 0 1-12 0z M6 5H2q0 7 6 7 M18 5h4q0 7-6 7 M12 15v5m-5 1h10',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  calendar: 'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  cloud: 'M6 18a4 4 0 1 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8Z',
  code: 'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  bag: 'M3 7h18v13H3z M8 7V4h8v3M3 12h18M12 11v3',
  heart: 'M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5Z',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  flag: 'M5 22V3q4-2 7 0t8 0v11q-4 2-8 0t-7 0',
  stop: 'M5 5h14v14H5z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  edit: 'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
  down: 'M5 9l7 7 7-7',
  filter: 'M3 6h18M6 12h12M9 18h6',
  target:
    'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  leave: 'M10 5H4v14h6m-1-7h12m-5-5 5 5-5 5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  STR: 'M7 9v6M17 9v6M7 12h10 M4 7h3v10H4zM17 7h3v10h-3z M2 10v4M22 10v4',
  INT: 'M12 7Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 2v13M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  FE: 'M10 3h4v5h5v4h-5v9h-4v-9H5V8h5z M4 4l1 1M20 4l-1 1M4 17l1-1m15 1-1-1',
  stats: 'M12 2 21 8 18 19 6 19 3 8Z M12 2v10L3 8m9 4 9-4m-9 4-6 7m6-7 6 7',
  user: 'M16 8a4 4 0 1 0-8 0 4 4 0 0 0 8 0M4 21v-1a8 6 0 0 1 16 0v1',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
} as const;

export type IconName = keyof typeof iconPaths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  );
}

/** Logo do cabeçalho (losango ciano). */
export function LogoMark() {
  return (
    <svg viewBox="0 0 40 44" stroke="none" style={{ stroke: 'none' }} aria-hidden="true">
      <path fill="#64eaff" d="M20 0 39 36 28 30 20 13 12 30 1 36Z" />
      <path fill="#348dff" d="M20 20 26 33 20 43 14 33Z" />
    </svg>
  );
}
